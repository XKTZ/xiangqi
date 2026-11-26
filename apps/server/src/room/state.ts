import { decodeGame, encodeGame, type GameRecord, newGame, outcomeOf, type Side } from '@xq/engine';
import type { ArchiveItem, EndReason, PendingRequest, RoomSnapshot, RoomStatus, RoomView } from '@xq/protocol';

/** RoomDO 内存中的房间状态（纯数据，reducer 只读写它）。 */
export interface RoomState {
  readonly code: string;
  readonly gameId: string;
  readonly game: GameRecord;
  readonly seats: Readonly<Record<Side, string | null>>;
  readonly pending: PendingRequest | null;
  readonly version: number;
  readonly startedAt: number;
  readonly lastActivity: number;
}

export function initialState(code: string, gameId: string, now: number): RoomState {
  return {
    code,
    gameId,
    game: newGame(),
    seats: { red: null, black: null },
    pending: null,
    version: 0,
    startedAt: now,
    lastActivity: now,
  };
}

export function toSnapshot(s: RoomState): RoomSnapshot {
  return {
    code: s.code,
    gameId: s.gameId,
    game: encodeGame(s.game),
    seats: { red: s.seats.red, black: s.seats.black },
    pending: s.pending,
    version: s.version,
    startedAt: s.startedAt,
    lastActivity: s.lastActivity,
  };
}

export function fromSnapshot(snap: RoomSnapshot): RoomState | null {
  const decoded = decodeGame(snap.game);
  if (!decoded.ok) return null;
  return {
    code: snap.code,
    gameId: snap.gameId,
    game: decoded.game,
    seats: snap.seats,
    pending: snap.pending,
    version: snap.version,
    startedAt: snap.startedAt,
    lastActivity: snap.lastActivity,
  };
}

export const sideOf = (s: RoomState, name: string): Side | null => (s.seats.red === name ? 'red' : s.seats.black === name ? 'black' : null);

/** 生成一条历史对局；没有着法的局不归档。未分胜负时用 unfinishedReason 说明原因。 */
export function archiveOf(s: RoomState, now: number, unfinishedReason: EndReason | null = null): ArchiveItem | null {
  if (s.game.moves.length === 0) return null;
  const outcome = outcomeOf(s.game);
  return {
    id: s.gameId,
    room: s.code,
    red: s.seats.red,
    black: s.seats.black,
    code: encodeGame(s.game),
    result: outcome ? outcome.winner : 'unfinished',
    reason: outcome ? outcome.reason : unfinishedReason,
    plies: s.game.head,
    startedAt: s.startedAt,
    endedAt: now,
  };
}

export function roomStatus(s: RoomState): RoomStatus {
  if (outcomeOf(s.game)) return 'finished';
  if (s.seats.red && s.seats.black) return s.game.head > 0 ? 'playing' : 'waiting';
  if (s.seats.red || s.seats.black || s.game.head > 0) return 'waiting';
  return 'idle';
}

export function toView(s: RoomState, online: ReadonlySet<string>): RoomView {
  const seat = (name: string | null) => (name ? { name, online: online.has(name) } : null);
  return {
    code: s.code,
    gameId: s.gameId,
    game: encodeGame(s.game),
    seats: { red: seat(s.seats.red), black: seat(s.seats.black) },
    spectators: [...online].filter((n) => n !== s.seats.red && n !== s.seats.black).sort(),
    pending: s.pending,
    version: s.version,
  };
}
