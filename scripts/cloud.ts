/**
 * bun run login     登录 Cloudflare（就是 wrangler login，只需一次；deploy 不会替你登录）
 * bun run deploy    首次部署：建 D1 库与表、部署 Worker 与 secret
 * bun run update    更新代码与口令；已有数据（房间、历史对局）不变
 * bun run undeploy  下线：删除 Worker（含全部房间数据）和 D1 库，不可恢复
 *
 * 配置只读自 .env.production，脚本从不写它。SESSION_SECRET 不在文件里：
 * 第一次部署时生成并直接存成 Worker secret，之后保持不变。
 */
import { rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { match } from 'ts-pattern';
import { z } from 'zod';
import {
  blankToUndefined,
  confirm,
  fail,
  parseEnv,
  ROOT,
  readEnvFile,
  run,
  SERVER,
  step,
  WEB,
  WRANGLER,
  writeWranglerJson,
} from './lib.ts';

const ENV_FILE = join(ROOT, '.env.production');

const ProductionEnv = z.object({
  ACCESS_PASSWORD: z.string().min(8, '至少 8 位'),
  APP_NAME: z.preprocess(
    blankToUndefined,
    z
      .string()
      .regex(/^[a-z0-9-]{1,54}$/, '只能用小写字母、数字和 -')
      .default('chinese-chess'),
  ),
  CUSTOM_DOMAIN: z.preprocess(blankToUndefined, z.string().optional()),
  IDLE_DAYS: z.preprocess(blankToUndefined, z.coerce.number().int().min(0).default(30)),
});
type ProductionEnv = z.infer<typeof ProductionEnv>;

const Command = z.enum(['deploy', 'update', 'undeploy']);
const NameList = z.array(z.object({ name: z.string() }));
const D1List = z.array(z.object({ uuid: z.string(), name: z.string() }));

const command = Command.safeParse(process.argv[2]).data ?? fail('用法：bun scripts/cloud.ts deploy | update | undeploy');
const skipCheck = process.argv.includes('--skip-check');

const raw = readEnvFile(ENV_FILE);
if (Object.keys(raw).length === 0) fail(`找不到 ${ENV_FILE}。复制 .env.example 为 .env.production 并填好。`);

const wrangler = (args: string[], capture = false) => run([WRANGLER, ...args], { cwd: SERVER, capture });

/** 不退出的 wrangler 调用：返回 stdout 里的 JSON 数组，失败为 null。 */
function wranglerList<T>(schema: z.ZodType<T[]>, args: string[]): T[] | null {
  const proc = Bun.spawnSync([WRANGLER, ...args], { cwd: SERVER, stderr: 'ignore' });
  if (proc.exitCode !== 0) return null;
  const out = proc.stdout.toString();
  try {
    return schema.safeParse(JSON.parse(out.slice(out.indexOf('[')))).data ?? null;
  } catch {
    return null;
  }
}

// 登录与部署分开：没登录就停下，不让 wrangler 在部署途中弹浏览器
const whoami = Bun.spawnSync([WRANGLER, 'whoami', '--json'], { cwd: SERVER, stderr: 'ignore' }).stdout.toString();
if (!/"loggedIn"\s*:\s*true/.test(whoami)) fail('还没登录 Cloudflare，先运行 bun run login');

function findDatabase(name: string): string | null {
  const list = wranglerList(D1List, ['d1', 'list', '--json']) ?? fail('无法读取 D1 数据库列表');
  return list.find((db) => db.name === name)?.uuid ?? null;
}

/** 已有的 Worker secret 名；Worker 还不存在时为 null。 */
const existingSecrets = (name: string): string[] | null =>
  wranglerList(NameList, ['secret', 'list', '--name', name, '--format', 'json'])?.map((s) => s.name) ?? null;

async function buildAndDeploy(env: ProductionEnv, databaseId: string, isNew: boolean): Promise<void> {
  if (!skipCheck) {
    step('检查代码（biome + 类型 + 测试）');
    await run(['bun', 'run', 'check']);
  }
  step('构建前端');
  await run(['bun', 'run', 'build'], { cwd: WEB });

  // 口令每次都推；签名密钥只在第一次生成，以后不动（换掉会让所有人重新登录）
  const existing = existingSecrets(env.APP_NAME) ?? (isNew ? [] : fail(`读取 Worker ${env.APP_NAME} 的 secret 失败`));
  const secrets: Record<string, string> = { ACCESS_PASSWORD: env.ACCESS_PASSWORD };
  if (!existing.includes('SESSION_SECRET')) {
    secrets['SESSION_SECRET'] = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex');
    console.log('  首次部署：生成 SESSION_SECRET，直接存为 Worker secret');
  }

  writeWranglerJson({ name: env.APP_NAME, d1DatabaseId: databaseId, idleDays: env.IDLE_DAYS, customDomain: env.CUSTOM_DOMAIN });
  step('部署 Worker 与 secret');
  const secretsFile = join(tmpdir(), `xq-secrets-${process.pid}.json`);
  writeFileSync(secretsFile, JSON.stringify(secrets), { mode: 0o600 });
  let out: string;
  try {
    out = await wrangler(['deploy', '--secrets-file', secretsFile], true);
  } finally {
    rmSync(secretsFile, { force: true });
  }

  const url = env.CUSTOM_DOMAIN ? `https://${env.CUSTOM_DOMAIN}` : /https:\/\/\S+\.workers\.dev/.exec(out)?.[0];
  console.log(`\n✓ 完成${url ? `：${url}` : ''}\n`);
}

async function deploy(): Promise<void> {
  const env = parseEnv(ProductionEnv, raw, ENV_FILE);
  step(`准备 D1 数据库 ${env.APP_NAME}`);
  let id = findDatabase(env.APP_NAME);
  if (!id) {
    await wrangler(['d1', 'create', env.APP_NAME]);
    id = findDatabase(env.APP_NAME) ?? fail('D1 数据库创建失败');
  }
  writeWranglerJson({ name: env.APP_NAME, d1DatabaseId: id, idleDays: env.IDLE_DAYS, customDomain: env.CUSTOM_DOMAIN });
  step('建表（已存在的表不会改动）');
  await wrangler(['d1', 'execute', env.APP_NAME, '--remote', '--yes', '--file', 'schema.sql']);
  await buildAndDeploy(env, id, true);
}

async function update(): Promise<void> {
  const env = parseEnv(ProductionEnv, raw, ENV_FILE);
  const id = findDatabase(env.APP_NAME) ?? fail(`找不到 D1 数据库 ${env.APP_NAME}，请先运行 bun run deploy`);
  await buildAndDeploy(env, id, false);
}

async function undeploy(): Promise<void> {
  const { APP_NAME: name } = parseEnv(ProductionEnv.pick({ APP_NAME: true }), raw, ENV_FILE);
  const yes =
    process.argv.includes('--yes') ||
    (await confirm(
      `\n将永久删除 Worker「${name}」及其全部房间数据，以及 D1 数据库「${name}」（全部历史对局）。\n输入 ${name} 确认：`,
      name,
    ));
  if (!yes) fail('已取消');
  step('删除 Worker（房间数据与 secret 随之删除）');
  await wrangler(['delete', name]);
  if (findDatabase(name)) {
    step('删除 D1 数据库');
    await wrangler(['d1', 'delete', name, '--skip-confirmation']);
  }
  rmSync(join(SERVER, 'wrangler.json'), { force: true });
  console.log('\n✓ 已全部删除\n');
}

await match(command).with('deploy', deploy).with('update', update).with('undeploy', undeploy).exhaustive();
