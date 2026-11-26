import { Hono } from 'hono';
import type { Env } from './env.ts';
import { type AppEnv, apiError } from './http.ts';
import { authRoutes } from './routes/auth.ts';
import { gameRoutes, playerRoutes } from './routes/games.ts';
import { roomRoutes } from './routes/rooms.ts';

const api = new Hono<AppEnv>()
  .basePath('/api')
  .route('/auth', authRoutes)
  .route('/rooms', roomRoutes)
  .route('/games', gameRoutes)
  .route('/players', playerRoutes)
  .notFound((c) => apiError(c, 'BAD_REQUEST', 404))
  .onError((err, c) => {
    console.error(err);
    return apiError(c, 'SERVER_ERROR', 500);
  });

export default {
  fetch(request, env, ctx) {
    // run_worker_first 只把 /api/* 交给 Worker，其余由静态资源（SPA）处理；这里兜底
    if (new URL(request.url).pathname.startsWith('/api/')) return api.fetch(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

export { RoomDO } from './room/RoomDO.ts';
