import { type Hook, zValidator } from '@hono/zod-validator';
import type { ApiError, ErrorCode } from '@xq/protocol';
import type { Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import type { ValidationTargets } from 'hono/types';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { z } from 'zod';
import { SESSION_COOKIE, verifySession } from './auth/session.ts';
import { configOf, type Env } from './env.ts';

export interface AppEnv {
  Bindings: Env;
  Variables: { user: string };
}

export const apiError = (c: Context, code: ErrorCode, status: ContentfulStatusCode) => c.json({ code } satisfies ApiError, status);

// biome-ignore lint/complexity/noBannedTypes: zValidator 的 Hook 类型参数要求 {}
type NoOutput = {};

/** zod 校验中间件；失败统一返回 { code: 'BAD_REQUEST' }。 */
export const validate = <Target extends keyof ValidationTargets, Schema extends z.ZodType>(target: Target, schema: Schema) =>
  zValidator<Schema, Target, AppEnv, string, Hook<z.infer<Schema>, AppEnv, string, Target, NoOutput, Schema>>(
    target,
    schema,
    (result, c) => {
      if (!result.success) return apiError(c, 'BAD_REQUEST', 400);
      return undefined;
    },
  );

/** 所有需要登录的路由都先过这里：未登录的请求到不了 DO 和 D1。 */
export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const name = token ? await verifySession(token, configOf(c.env).SESSION_SECRET, Date.now()) : null;
  if (!name) return apiError(c, 'UNAUTHORIZED', 401);
  c.set('user', name);
  await next();
  return undefined;
});
