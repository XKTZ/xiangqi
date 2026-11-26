import {
  agreeDraw,
  currentPosition,
  decodeGame,
  opponent,
  outcomeOf,
  parseIccs,
  playMove,
  redoMoves,
  resign,
  type Side,
  undoMoves,
} from '@xq/engine';
import type { ArchiveItem, ClientMsg, ErrorCode, Notice, PendingRequest } from '@xq/protocol';
import { archiveOf, type RoomState, sideOf } from './state.ts';

export interface ReduceContext {
  readonly actor: string;
  /** 当前有连接的用户名。 */
  readonly online: ReadonlySet<string>;
  readonly now: number;
  readonly newId: () => string;
}

export type ReduceResult =
  | { readonly ok: true; readonly state: RoomState; readonly notices: readonly Notice[]; readonly archive: readonly ArchiveItem[] }
  | { readonly ok: false; readonly error: ErrorCode };

const fail = (error: ErrorCode): ReduceResult => ({ ok: false, error });
const ok = (state: RoomState, notices: readonly Notice[] = [], archive: readonly (ArchiveItem | null)[] = []): ReduceResult => ({
  ok: true,
  state,
  notices,
  archive: archive.filter((a): a is ArchiveItem => a !== null),
});

const assertNever = (value: never): never => {
  throw new Error(`unhandled: ${JSON.stringify(value)}`);
};

/** 房间逻辑：纯函数，不碰 IO。返回的 state 与输入相同表示无变化。 */
export function reduce(state: RoomState, msg: ClientMsg, ctx: ReduceContext): ReduceResult {
  const { actor } = ctx;
  const mySide = sideOf(state, actor);

  switch (msg.t) {
    case 'sit': {
      const holder = state.seats[msg.side];
      if (holder === actor) return ok(state);
      // 座位上的人离线时可以抢座
      if (holder !== null && ctx.online.has(holder)) return fail('SEAT_TAKEN');
      const seats = {
        red: state.seats.red === actor ? null : state.seats.red,
        black: state.seats.black === actor ? null : state.seats.black,
        [msg.side]: actor,
      };
      return ok({ ...state, seats, pending: null });
    }

    case 'stand': {
      if (!mySide) return ok(state);
      return ok({ ...state, seats: { ...state.seats, [mySide]: null }, pending: null });
    }

    case 'move': {
      if (!mySide) return fail('NOT_SEATED');
      if (outcomeOf(state.game)) return fail('GAME_OVER');
      if (state.pending) return fail('PENDING_EXISTS');
      if (msg.atPly !== state.game.head) return fail('STALE_PLY');
      if (currentPosition(state.game).turn !== mySide) return fail('NOT_YOUR_TURN');
      const move = parseIccs(msg.move);
      const game = move ? playMove(state.game, move) : null;
      if (!game) return fail('ILLEGAL_MOVE');
      const next = { ...state, game };
      return ok(next, [], outcomeOf(game) ? [archiveOf(next, ctx.now)] : []);
    }

    case 'request': {
      if (!mySide) return fail('NOT_SEATED');
      if (state.pending) return fail('PENDING_EXISTS');
      const base = { id: ctx.newId(), by: actor, createdAt: ctx.now };
      let pending: PendingRequest;
      switch (msg.kind) {
        case 'undo':
          if (!undoMoves(state.game, msg.plies)) return fail('CANNOT_UNDO');
          pending = { ...base, kind: 'undo', plies: msg.plies };
          break;
        case 'redo':
          if (!redoMoves(state.game, msg.plies)) return fail('CANNOT_REDO');
          pending = { ...base, kind: 'redo', plies: msg.plies };
          break;
        case 'draw':
          if (outcomeOf(state.game)) return fail('GAME_OVER');
          pending = { ...base, kind: 'draw' };
          break;
        case 'swap':
          pending = { ...base, kind: 'swap' };
          break;
        case 'load':
          if (!decodeGame(msg.code).ok) return fail('INVALID_GAME_CODE');
          pending = { ...base, kind: 'load', code: msg.code };
          break;
        default:
          return assertNever(msg);
      }
      // 对手座位空、或对手不在线：不需要同意，直接执行
      const rival = state.seats[opponent(mySide)];
      if (rival === null || rival === actor || !ctx.online.has(rival)) return execute(state, pending, ctx, []);
      return ok({ ...state, pending });
    }

    case 'respond': {
      const pending = state.pending;
      if (!pending || pending.id !== msg.id) return fail('NO_SUCH_REQUEST');
      if (!mySide || pending.by === actor) return fail('NOT_SEATED');
      const cleared = { ...state, pending: null };
      if (!msg.accept) return ok(cleared, [{ kind: 'declined', request: pending.kind, by: actor }]);
      return execute(cleared, pending, ctx, [{ kind: 'accepted', request: pending.kind, by: actor }]);
    }

    case 'cancel': {
      const pending = state.pending;
      if (!pending || pending.id !== msg.id || pending.by !== actor) return fail('NO_SUCH_REQUEST');
      return ok({ ...state, pending: null }, [{ kind: 'cancelled', request: pending.kind, by: actor }]);
    }

    case 'resign': {
      if (!mySide) return fail('NOT_SEATED');
      if (outcomeOf(state.game)) return fail('GAME_OVER');
      const next = { ...state, game: resign(state.game, mySide), pending: null };
      return ok(next, [{ kind: 'resigned', by: actor }], [archiveOf(next, ctx.now)]);
    }

    default:
      return assertNever(msg);
  }
}

function execute(state: RoomState, p: PendingRequest, ctx: ReduceContext, notices: readonly Notice[]): ReduceResult {
  const base = { ...state, pending: null };
  switch (p.kind) {
    case 'undo': {
      const game = undoMoves(state.game, p.plies);
      return game ? ok({ ...base, game }, notices) : fail('CANNOT_UNDO');
    }
    case 'redo': {
      const game = redoMoves(state.game, p.plies);
      if (!game) return fail('CANNOT_REDO');
      const next = { ...base, game };
      return ok(next, notices, outcomeOf(game) ? [archiveOf(next, ctx.now)] : []);
    }
    case 'swap': {
      const seats: Record<Side, string | null> = { red: state.seats.black, black: state.seats.red };
      return ok({ ...base, seats }, notices);
    }
    case 'draw': {
      const next = { ...base, game: agreeDraw(state.game) };
      return ok(next, notices, [archiveOf(next, ctx.now)]);
    }
    case 'load': {
      const decoded = decodeGame(p.code);
      if (!decoded.ok) return fail('INVALID_GAME_CODE');
      // 旧局有着法则先归档（已分胜负的保留结果，否则记为被替换）
      const old = archiveOf(state, ctx.now, 'replaced');
      const next: RoomState = { ...base, gameId: ctx.newId(), game: decoded.game, startedAt: ctx.now };
      return ok(next, notices, [old]);
    }
    default:
      return assertNever(p);
  }
}
