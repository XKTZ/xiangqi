import { z } from 'zod';
import { GameCode, RoomCode, SideTimes, TimeControl, Username } from './primitives.ts';

export const RequestKind = z.enum(['undo', 'redo', 'swap', 'draw', 'load']);
export type RequestKind = z.infer<typeof RequestKind>;

const PendingBase = { id: z.string(), by: Username, createdAt: z.int() };

/** 待对方同意的请求。 */
export const PendingRequest = z.discriminatedUnion('kind', [
  z.object({ ...PendingBase, kind: z.literal(['undo', 'redo']), plies: z.int().min(1) }),
  z.object({ ...PendingBase, kind: z.literal(['swap', 'draw']) }),
  // timeControl 带默认值：旧版本存下来的待处理请求没有这个字段
  z.object({ ...PendingBase, kind: z.literal('load'), code: GameCode, timeControl: TimeControl.nullable().default(null) }),
]);
export type PendingRequest = z.infer<typeof PendingRequest>;

export const SeatView = z.object({ name: Username, online: z.boolean() });
export type SeatView = z.infer<typeof SeatView>;

/**
 * 发给客户端的时钟：remaining 是服务器发出这条快照那一刻的剩余时间。
 * 客户端从收到时起自己倒数（running 时只倒数行棋方），不需要和服务器对表。
 */
export const ClockView = z.object({ control: TimeControl, remaining: SideTimes, running: z.boolean() });
export type ClockView = z.infer<typeof ClockView>;

/** 发给客户端的房间完整快照。对局以棋局码传输，客户端自行解码。 */
export const RoomView = z.object({
  code: RoomCode,
  gameId: z.string(),
  game: GameCode,
  seats: z.object({ red: SeatView.nullable(), black: SeatView.nullable() }),
  spectators: z.array(Username),
  pending: PendingRequest.nullable(),
  /** null = 不限时。 */
  clock: ClockView.nullable(),
  version: z.int(),
});
export type RoomView = z.infer<typeof RoomView>;
