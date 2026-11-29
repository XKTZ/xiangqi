import { z } from 'zod';

export const Side = z.enum(['red', 'black']);
export type Side = z.infer<typeof Side>;

/** 坐标着法，例如 "h2e2"。 */
export const Iccs = z.string().regex(/^[a-i][0-9][a-i][0-9]$/);

/** 棋局码的形状；是否真的合法由 @xq/engine 的 decodeGame 判断。 */
export const GameCode = z
  .string()
  .max(4096)
  .regex(/^XQ1-[A-Za-z0-9_-]+$/);
export type GameCode = z.infer<typeof GameCode>;

export const RoomCode = z.string().regex(/^\d{4}$/);
export type RoomCode = z.infer<typeof RoomCode>;

export const Username = z
  .string()
  .trim()
  .min(1)
  .max(16)
  .regex(/^[^\s<>"'&]+$/);
export type Username = z.infer<typeof Username>;

export const GameResult = z.enum(['red', 'black', 'draw', 'unfinished']);
export type GameResult = z.infer<typeof GameResult>;

export const EndReason = z.enum(['mate', 'stalemate', 'resign', 'timeout', 'draw', 'idle', 'replaced']);
export type EndReason = z.infer<typeof EndReason>;

/** 计时规则：每方总时间 + 每步加秒。不限时用 null。 */
export const TimeControl = z.object({
  baseMs: z
    .int()
    .min(60_000)
    .max(3 * 60 * 60_000),
  incMs: z.int().min(0).max(60_000),
});
export type TimeControl = z.infer<typeof TimeControl>;

/** 双方剩余毫秒。 */
export const SideTimes = z.object({ red: z.int().nonnegative(), black: z.int().nonnegative() });

export const ErrorCode = z.enum([
  'BAD_MESSAGE',
  'NOT_SEATED',
  'SEAT_TAKEN',
  'NOT_YOUR_TURN',
  'GAME_OVER',
  'ILLEGAL_MOVE',
  'STALE_PLY',
  'PENDING_EXISTS',
  'NO_SUCH_REQUEST',
  'CANNOT_UNDO',
  'CANNOT_REDO',
  'INVALID_GAME_CODE',
  'UNAUTHORIZED',
  'WRONG_PASSWORD',
  'BAD_REQUEST',
  'SERVER_ERROR',
]);
export type ErrorCode = z.infer<typeof ErrorCode>;
