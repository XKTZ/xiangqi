import { LoginBody, type Me } from '@xq/protocol';
import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { passwordMatches, SESSION_COOKIE, SESSION_TTL_MS, signSession } from '../auth/session.ts';
import { upsertUser } from '../db/queries.ts';
import { configOf } from '../env.ts';
import { type AppEnv, apiError, requireUser, validate } from '../http.ts';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const authRoutes = new Hono<AppEnv>()
  .post('/login', validate('json', LoginBody), async (c) => {
    const { name, password } = c.req.valid('json');
    const config = configOf(c.env);
    if (!(await passwordMatches(password, config.ACCESS_PASSWORD))) {
      await sleep(500); // 放慢暴力尝试
      return apiError(c, 'WRONG_PASSWORD', 401);
    }
    const now = Date.now();
    setCookie(c, SESSION_COOKIE, await signSession(name, config.SESSION_SECRET, now), {
      httpOnly: true,
      secure: new URL(c.req.url).protocol === 'https:',
      sameSite: 'Strict',
      path: '/',
      maxAge: SESSION_TTL_MS / 1000,
    });
    await upsertUser(c.env.DB, name, now);
    return c.json({ name } satisfies Me);
  })
  .post('/logout', (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.body(null, 204);
  })
  .get('/me', requireUser, (c) => c.json({ name: c.get('user') } satisfies Me));
