import { RoomCode } from '@xq/protocol';
import { Hono } from 'hono';
import { z } from 'zod';
import { listRooms } from '../db/queries.ts';
import { type AppEnv, apiError, requireUser, validate } from '../http.ts';

export const USER_HEADER = 'x-xq-user';
export const ROOM_HEADER = 'x-xq-room';

export const roomRoutes = new Hono<AppEnv>()
  .use(requireUser)
  .get('/', async (c) => c.json({ rooms: await listRooms(c.env.DB) }))
  .get('/:code/ws', validate('param', z.object({ code: RoomCode })), async (c) => {
    if (c.req.header('Upgrade')?.toLowerCase() !== 'websocket') return apiError(c, 'BAD_REQUEST', 426);
    const { code } = c.req.valid('param');
    const headers = new Headers(c.req.raw.headers);
    // 身份由 Worker 注入（覆盖客户端可能伪造的同名头），DO 只信任这里
    headers.set(USER_HEADER, c.get('user'));
    headers.set(ROOM_HEADER, code);
    const stub = c.env.ROOM.get(c.env.ROOM.idFromName(code));
    return await stub.fetch(new Request(c.req.raw, { headers }));
  });
