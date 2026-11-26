import { z } from 'zod';
import { EndReason, ErrorCode, GameCode, GameResult, RoomCode, Username } from './primitives.ts';

export const LoginBody = z.object({ name: Username, password: z.string().min(1).max(200) });
export type LoginBody = z.infer<typeof LoginBody>;

export const Me = z.object({ name: Username });
export type Me = z.infer<typeof Me>;

export const ApiError = z.object({ code: ErrorCode });
export type ApiError = z.infer<typeof ApiError>;

export const RoomStatus = z.enum(['idle', 'waiting', 'playing', 'finished']);
export type RoomStatus = z.infer<typeof RoomStatus>;

export const RoomSummary = z.object({
  code: RoomCode,
  status: RoomStatus,
  red: Username.nullable(),
  black: Username.nullable(),
  plies: z.int(),
  online: z.int(),
  updatedAt: z.int(),
});
export type RoomSummary = z.infer<typeof RoomSummary>;
export const RoomList = z.object({ rooms: z.array(RoomSummary) });

export const GamesQuery = z.object({
  player: Username.optional(),
  opponent: Username.optional(),
  result: z.enum(['finished', 'unfinished']).optional(),
  /** 上一页最后一条的 endedAt。 */
  before: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type GamesQuery = z.output<typeof GamesQuery>;
export type GamesQueryInput = z.input<typeof GamesQuery>;

export const GameSummary = z.object({
  id: z.string(),
  room: RoomCode,
  red: Username.nullable(),
  black: Username.nullable(),
  code: GameCode,
  result: GameResult,
  reason: EndReason.nullable(),
  plies: z.int(),
  endedAt: z.int(),
});
export type GameSummary = z.infer<typeof GameSummary>;
export const GamesPage = z.object({ games: z.array(GameSummary), nextBefore: z.int().nullable() });
export type GamesPage = z.infer<typeof GamesPage>;

export const PlayerList = z.object({ players: z.array(Username) });
