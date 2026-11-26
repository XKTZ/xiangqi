import {
  type ArchiveItem,
  GameRow,
  type GamesPage,
  type GamesQuery,
  RoomRow,
  type RoomStatus,
  type RoomSummary,
  Username,
} from '@xq/protocol';
import { z } from 'zod';

export async function upsertUser(db: D1Database, name: string, now: number): Promise<void> {
  await db
    .prepare('INSERT INTO users (name, last_seen) VALUES (?1, ?2) ON CONFLICT(name) DO UPDATE SET last_seen = excluded.last_seen')
    .bind(name, now)
    .run();
}

export async function listPlayers(db: D1Database): Promise<string[]> {
  const { results } = await db.prepare('SELECT name FROM users ORDER BY name').all();
  return z
    .array(z.object({ name: Username }))
    .parse(results)
    .map((r) => r.name);
}

export async function listRooms(db: D1Database): Promise<RoomSummary[]> {
  const { results } = await db
    .prepare(
      `SELECT code, status, red, black, plies, online, updated_at FROM rooms
       WHERE status <> 'idle' OR online > 0 ORDER BY updated_at DESC LIMIT 50`,
    )
    .all();
  return z
    .array(RoomRow)
    .parse(results)
    .map((r) => ({
      code: r.code,
      status: r.status,
      red: r.red,
      black: r.black,
      plies: r.plies,
      online: r.online,
      updatedAt: r.updated_at,
    }));
}

export async function listGames(db: D1Database, query: GamesQuery): Promise<GamesPage> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  const { player, opponent, result, before, limit } = query;
  const people = [player, opponent].filter((p): p is string => typeof p === 'string');
  const [a, b] = people;
  if (a !== undefined && b !== undefined) {
    where.push('((red = ? AND black = ?) OR (red = ? AND black = ?))');
    params.push(a, b, b, a);
  } else if (a !== undefined) {
    where.push('(red = ? OR black = ?)');
    params.push(a, a);
  }
  if (result === 'finished') where.push("result <> 'unfinished'");
  if (result === 'unfinished') where.push("result = 'unfinished'");
  if (before !== undefined) {
    where.push('ended_at < ?');
    params.push(before);
  }
  const sql = `SELECT id, room, red, black, code, result, reason, plies, ended_at FROM games
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ended_at DESC LIMIT ?`;
  const { results } = await db
    .prepare(sql)
    .bind(...params, limit)
    .all();
  const rows = z.array(GameRow).parse(results);
  const last = rows.at(-1);
  return {
    games: rows.map((r) => ({
      id: r.id,
      room: r.room,
      red: r.red,
      black: r.black,
      code: r.code,
      result: r.result,
      reason: r.reason,
      plies: r.plies,
      endedAt: r.ended_at,
    })),
    nextBefore: rows.length === limit && last ? last.ended_at : null,
  };
}

export interface RoomFlush {
  readonly code: string;
  readonly gameId: string;
  readonly gameCode: string;
  readonly red: string | null;
  readonly black: string | null;
  readonly status: RoomStatus;
  readonly plies: number;
  readonly online: number;
  readonly updatedAt: number;
}

export const upsertRoomStatement = (db: D1Database, r: RoomFlush): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO rooms (code, game_id, game_code, red, black, status, plies, online, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
       ON CONFLICT(code) DO UPDATE SET game_id = excluded.game_id, game_code = excluded.game_code,
         red = excluded.red, black = excluded.black, status = excluded.status, plies = excluded.plies,
         online = excluded.online, updated_at = excluded.updated_at`,
    )
    .bind(r.code, r.gameId, r.gameCode, r.red, r.black, r.status, r.plies, r.online, r.updatedAt);

export const upsertGameStatement = (db: D1Database, g: ArchiveItem): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO games (id, room, red, black, code, result, reason, plies, started_at, ended_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
       ON CONFLICT(id) DO UPDATE SET red = excluded.red, black = excluded.black, code = excluded.code,
         result = excluded.result, reason = excluded.reason, plies = excluded.plies, ended_at = excluded.ended_at`,
    )
    .bind(g.id, g.room, g.red, g.black, g.code, g.result, g.reason, g.plies, g.startedAt, g.endedAt);
