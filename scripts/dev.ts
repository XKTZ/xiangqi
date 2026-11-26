/**
 * bun run dev：本地开发。只读 .env.local，模拟 Worker / Durable Object / D1，
 * 同时启动 wrangler dev（:8787）和 vite（:5173，转发 /api）。打开 http://localhost:5173
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { blankToUndefined, parseEnv, ROOT, readEnvFile, run, SERVER, step, WEB, WRANGLER, writeWranglerJson } from './lib.ts';

const ENV_FILE = join(ROOT, '.env.local');
/** 本地签名密钥固定即可：本地 cookie 不值得保护，固定值让重启 dev 后不用重新登录。 */
const DEV_SESSION_SECRET = 'local-dev-session-secret-not-for-production';
const env = parseEnv(
  z.object({
    ACCESS_PASSWORD: z.string().min(8, `至少 8 位（在 ${ENV_FILE} 里设置）`),
    IDLE_DAYS: z.preprocess(blankToUndefined, z.coerce.number().int().min(0).default(30)),
  }),
  readEnvFile(ENV_FILE),
  ENV_FILE,
);

writeWranglerJson({ name: 'chinese-chess-dev', d1DatabaseId: 'local', idleDays: env.IDLE_DAYS });
writeFileSync(join(SERVER, '.dev.vars'), `ACCESS_PASSWORD=${env.ACCESS_PASSWORD}\nSESSION_SECRET=${DEV_SESSION_SECRET}\n`);
mkdirSync(join(WEB, 'dist'), { recursive: true });

step('本地建表');
await run([WRANGLER, 'd1', 'execute', 'DB', '--local', '--file', 'schema.sql'], { cwd: SERVER });

step('启动 wrangler dev 与 vite → http://localhost:5173');
const procs = [
  Bun.spawn([WRANGLER, 'dev', '--port', '8787'], { cwd: SERVER, stdio: ['inherit', 'inherit', 'inherit'] }),
  Bun.spawn(['bun', 'run', 'dev'], { cwd: WEB, stdio: ['ignore', 'inherit', 'inherit'] }),
];
const stop = () => {
  for (const p of procs) p.kill();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
await Promise.race(procs.map((p) => p.exited));
stop();
