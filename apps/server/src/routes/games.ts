import { GamesQuery } from '@xq/protocol';
import { Hono } from 'hono';
import { listGames, listPlayers } from '../db/queries.ts';
import { type AppEnv, requireUser, validate } from '../http.ts';

export const gameRoutes = new Hono<AppEnv>()
  .use(requireUser)
  .get('/', validate('query', GamesQuery), async (c) => c.json(await listGames(c.env.DB, c.req.valid('query'))));

export const playerRoutes = new Hono<AppEnv>().use(requireUser).get('/', async (c) => c.json({ players: await listPlayers(c.env.DB) }));
