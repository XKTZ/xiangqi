import { z } from 'zod';
import { GameCode, RoomCode, Username } from './primitives.ts';

export const RequestKind = z.enum(['undo', 'redo', 'swap', 'draw', 'load']);
export type RequestKind = z.infer<typeof RequestKind>;

const PendingBase = { id: z.string(), by: Username, createdAt: z.int() };

/** 待对方同意的请求。 */
export const PendingRequest = z.discriminatedUnion('kind', [
  z.object({ ...PendingBase, kind: z.literal(['undo', 'redo']), plies: z.int().min(1) }),
  z.object({ ...PendingBase, kind: z.literal(['swap', 'draw']) }),
  z.object({ ...PendingBase, kind: z.literal('load'), code: GameCode }),
]);
export type PendingRequest = z.infer<typeof PendingRequest>;

export const SeatView = z.object({ name: Username, online: z.boolean() });
export type SeatView = z.infer<typeof SeatView>;

/** 发给客户端的房间完整快照。对局以棋局码传输，客户端自行解码。 */
export const RoomView = z.object({
  code: RoomCode,
  gameId: z.string(),
  game: GameCode,
  seats: z.object({ red: SeatView.nullable(), black: SeatView.nullable() }),
  spectators: z.array(Username),
  pending: PendingRequest.nullable(),
  version: z.int(),
});
export type RoomView = z.infer<typeof RoomView>;
