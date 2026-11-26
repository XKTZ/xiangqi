import { z } from 'zod';
import type { RoomDO } from './room/RoomDO.ts';

export interface Env {
  readonly DB: D1Database;
  readonly ROOM: DurableObjectNamespace<RoomDO>;
  readonly ASSETS: Fetcher;
  readonly ACCESS_PASSWORD?: string;
  readonly SESSION_SECRET?: string;
  readonly IDLE_DAYS?: string;
}

const Config = z.object({
  ACCESS_PASSWORD: z.string().min(8, 'ACCESS_PASSWORD 至少 8 位'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET 至少 32 个字符'),
  IDLE_DAYS: z.coerce.number().int().min(0).max(3650).default(30),
});
export type Config = z.infer<typeof Config>;

let cache: { readonly env: Env; readonly config: Config } | null = null;

/** 校验并缓存配置；配置不对时抛出带说明的错误（部署后第一次请求就会暴露）。 */
export function configOf(env: Env): Config {
  if (cache?.env === env) return cache.config;
  const parsed = Config.safeParse({
    ACCESS_PASSWORD: env.ACCESS_PASSWORD,
    SESSION_SECRET: env.SESSION_SECRET,
    IDLE_DAYS: env.IDLE_DAYS,
  });
  if (!parsed.success) throw new Error(`配置错误：${parsed.error.issues.map((i) => i.message).join('；')}`);
  cache = { env, config: parsed.data };
  return parsed.data;
}
