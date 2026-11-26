import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { z } from 'zod';
import { wranglerConfig } from '../apps/server/wrangler.config.ts';

export const ROOT = resolve(import.meta.dir, '..');
export const SERVER = join(ROOT, 'apps/server');
export const WEB = join(ROOT, 'apps/web');
export const WRANGLER = join(ROOT, 'apps/server/node_modules/.bin/wrangler');

export const fail = (message: string): never => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};

export const step = (message: string): void => console.log(`\n▶ ${message}`);

/** 读取 KEY=VALUE 格式的 .env 文件（忽略空行与注释）。 */
export function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  const out: Record<string, string> = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m?.[1] || line.trimStart().startsWith('#')) continue;
    out[m[1]] = (m[2] ?? '').replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

export function parseEnv<S extends z.ZodType>(schema: S, values: Record<string, string>, file: string): z.infer<S> {
  const parsed = schema.safeParse(values);
  if (parsed.success) return parsed.data;
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  return fail(`${file} 有问题：\n${lines}\n  参考 .env.example`);
}

export const blankToUndefined = (v: unknown) => (v === '' ? undefined : v);

export function writeWranglerJson(options: Parameters<typeof wranglerConfig>[0]): void {
  writeFileSync(join(SERVER, 'wrangler.json'), `${JSON.stringify(wranglerConfig(options), null, 2)}\n`);
}

interface RunOptions {
  readonly cwd?: string;
  readonly env?: Record<string, string>;
  /** 捕获输出（同时照常打印）。 */
  readonly capture?: boolean;
}

/** 运行命令；失败直接退出。 */
export async function run(cmd: readonly string[], options: RunOptions = {}): Promise<string> {
  const proc = Bun.spawn([...cmd], {
    cwd: options.cwd ?? ROOT,
    env: { ...process.env, ...options.env },
    stdin: 'inherit',
    stdout: options.capture ? 'pipe' : 'inherit',
    stderr: 'inherit',
  });
  let output = '';
  if (options.capture && proc.stdout) {
    // 边读边打印，长命令（部署）也能看到进度
    const decoder = new TextDecoder();
    for await (const chunk of proc.stdout) {
      const text = decoder.decode(chunk, { stream: true });
      output += text;
      process.stdout.write(text);
    }
  }
  const code = await proc.exited;
  if (code !== 0) fail(`命令失败（退出码 ${code}）：${cmd.join(' ')}`);
  return output;
}

export async function confirm(question: string, expected: string): Promise<boolean> {
  process.stdout.write(question);
  for await (const line of console) return line.trim() === expected;
  return false;
}
