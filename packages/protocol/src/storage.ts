import { z } from 'zod';
import { EndReason, GameCode, GameResult, RoomCode, SideTimes, TimeControl, Username } from './primitives.ts';
import { PendingRequest } from './room.ts';

/** 存储里的时钟（与 @xq/engine 的 Clock 同形）。runningSince 是服务器时间戳。 */
export const StoredClock = z.object({ control: TimeControl, remaining: SideTimes, runningSince: z.int().nullable() });

/**
 * RoomDO 存储里的房间状态。整局棋就是一个棋局码。
 * 新加的字段一律带默认值：读回旧快照失败会让房间被当成空房间重建。
 */
export const RoomSnapshot = z.object({
  code: RoomCode,
  gameId: z.string(),
  game: GameCode,
  seats: z.object({ red: Username.nullable(), black: Username.nullable() }),
  pending: PendingRequest.nullable(),
  /** null = 不限时。 */
  clock: StoredClock.nullable().default(null),
  version: z.int(),
  startedAt: z.int(),
  lastActivity: z.int(),
});
export type RoomSnapshot = z.infer<typeof RoomSnapshot>;

/** 等待 alarm 写入 D1 games 表的历史对局。 */
export const ArchiveItem = z.object({
  id: z.string(),
  room: RoomCode,
  red: Username.nullable(),
  black: Username.nullable(),
  code: GameCode,
  result: GameResult,
  reason: EndReason.nullable(),
  plies: z.int(),
  startedAt: z.int(),
  endedAt: z.int(),
});
export type ArchiveItem = z.infer<typeof ArchiveItem>;
export const ArchiveQueue = z.array(ArchiveItem);

/** D1 games 行（列名为 snake_case）。 */
export const GameRow = z.object({
  id: z.string(),
  room: RoomCode,
  red: Username.nullable(),
  black: Username.nullable(),
  code: GameCode,
  result: GameResult,
  reason: EndReason.nullable(),
  plies: z.coerce.number().int(),
  ended_at: z.coerce.number().int(),
});

export const RoomRow = z.object({
  code: RoomCode,
  status: z.enum(['idle', 'waiting', 'playing', 'finished']),
  red: Username.nullable(),
  black: Username.nullable(),
  plies: z.coerce.number().int(),
  online: z.coerce.number().int(),
  updated_at: z.coerce.number().int(),
});
