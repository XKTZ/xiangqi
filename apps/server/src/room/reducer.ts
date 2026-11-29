import {
  agreeDraw,
  currentPosition,
  decodeGame,
  isFlagged,
  newClock,
  opponent,
  outcomeOf,
  parseIccs,
  playMove,
  redoMoves,
  resign,
  type Side,
  settleClock,
  timeout,
  undoMoves,
} from '@xq/engine';
import type { ArchiveItem, ClientMsg, ErrorCode, Notice, PendingRequest } from '@xq/protocol';
import { archiveOf, clockRunning, type RoomState, sideOf } from './state.ts';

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
  const result = reduceRoom(state, msg, ctx);
  if (!result.ok || result.state === state) return result;
  return { ...result, state: syncClock(state, result.state, msg.t === 'move', ctx.now) };
}

/**
 * 每次房间状态变化后统一结算时钟，各条消息的处理逻辑不用关心计时：
 * 扣掉变化前行棋方的用时（走子还要加秒），再按新状态决定时钟是否继续走。
 * 悔棋 / 重做不退还时间；有人离座、对局结束时时钟停下。
 */
function syncClock(before: RoomState, after: RoomState, isMoveMsg: boolean, now: number): RoomState {
  const clock = after.clock;
  if (!clock) return after;
  const running = clockRunning(after);
  // 载入了新局：时钟是新建的，只需决定是否开始走
  if (before.gameId !== after.gameId || !before.clock) return { ...after, clock: { ...clock, runningSince: running ? now : null } };
  const moved = isMoveMsg && after.game.head === before.game.head + 1;
  return { ...after, clock: settleClock(clock, currentPosition(before.game).turn, now, { moved, running }) };
}

/** 行棋方时间已用完：判超时负并归档。 */
function timedOut(state: RoomState, ctx: ReduceContext): ReduceResult | null {
  const turn = currentPosition(state.game).turn;
  if (!state.clock || outcomeOf(state.game) || !isFlagged(state.clock, turn, ctx.now)) return null;
  const next = { ...state, game: timeout(state.game, turn), pending: null };
  return ok(next, [], [archiveOf(next, ctx.now)]);
}

function reduceRoom(state: RoomState, msg: ClientMsg, ctx: ReduceContext): ReduceResult {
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
      // 时间到了才落子：这步不算，直接判超时
      const late = timedOut(state, ctx);
      if (late) return late;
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
          pending = { ...base, kind: 'load', code: msg.code, timeControl: msg.timeControl };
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

    case 'flag':
      // 谁都可以报（包括观战者）；没超时就当没发生，不报错
      return timedOut(state, ctx) ?? ok(state);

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
      const clock = p.timeControl ? newClock(p.timeControl) : null;
      const next: RoomState = { ...base, gameId: ctx.newId(), game: decoded.game, clock, startedAt: ctx.now };
      return ok(next, notices, [old]);
    }
    default:
      return assertNever(p);
  }
}
