# 中国象棋（联机版）架构设计

> 目标：朋友间私用、Cloudflare 免费额度内运行、TypeScript 全栈严格类型安全、bun monorepo、`bun run deploy` 一条命令上线。

---

## 1. 总体架构

```
┌──────────────────────── Browser (React SPA) ─────────────────────────┐
│  Login → Lobby → Room / Review（本地复盘，完全不需要服务器）            │
│  @xq/engine：走法、规则、记谱、棋局码编解码（与服务端同一份代码）        │
│  @xq/protocol：zod schema（所有类型由 z.infer 推出）                    │
└───────────────┬──────────────────────────────┬───────────────────────┘
                │ HTTPS /api/*（Hono + zod）     │ WebSocket /api/rooms/:code/ws
                ▼                              ▼
┌──────────────────── Cloudflare Worker（apps/server）──────────────────┐
│  静态资源（SPA）+ Hono 路由；入口统一校验签名 cookie                      │
│  /api/auth/*   /api/rooms（大厅）   /api/games（历史对局筛选，只读 D1）   │
│  WS 升级 → ROOM.idFromName(code) → RoomDO                             │
└───────┬──────────────────────────────────────────┬────────────────────┘
        │ 只读查询                                   │
        ▼                                          ▼
┌──────────── D1 ─────────────┐   alarm 刷写   ┌──── RoomDO × N（每个房间号一个）────┐
│ games  历史对局（只追加）     │ ◀──────────── │ 权威对局状态 + WebSocket Hub        │
│ rooms  房间状态快照（覆盖写） │               │ 存储：ctx.storage（SQLite 后端）     │
│ users  玩家名单              │               │ alarm：唯一的 D1 写入通道            │
└─────────────────────────────┘               └─────────────────────────────────────┘
```

### 关键决策

| 决策               | 选择                                                                 | 理由                                                                                                            |
| ------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 引擎语言           | **TypeScript，全部自研**                                             | 前后端跑同一份规则代码；零依赖纯函数包，不用任何第三方象棋库                                                    |
| 后端框架 | **Hono** + `@hono/zod-validator` | Hono 官方的 zod 校验中间件，路由入参类型由 schema 推出；前端用同一份 zod schema 校验响应（`apps/web/src/lib/api.ts`），前后端类型同源 |
| 校验 / 类型来源    | **zod 4**（唯一校验库）                                              | schema 是唯一事实来源，见 §4                                                                                    |
| 实时通道           | Durable Object + WebSocket Hibernation                               | 每房间一个 DO 天然串行，抢座无竞态；空闲连接不计时长                                                            |
| 房间存储           | DO 内置存储（SQLite 后端）                                           | 与计算同址、事务、先落盘后广播；免费版 DO 唯一支持的后端                                                        |
| 全局数据           | **D1**                                                               | 历史对局筛选、大厅列表需要跨房间 SQL 查询                                                                       |
| 对局序列化         | **棋局码**（自研二进制 + base64url）                                 | 一局 200 手约 270 字符；同一格式用于 DO 存储、D1 归档、WS 载入、分享                                            |
| 主题 / 记谱 / 语言 | 纯客户端偏好                                                         | 后端只认 ICCS 坐标与棋局码，从不渲染                                                                            |
| 部署形态           | 代码前后端分离、部署为一个 Worker                                    | 同源免 CORS，cookie 可 `SameSite=Strict`                                                                        |
| 工具链             | bun · TypeScript 7 · Biome · wrangler（被脚本封装，开发者不直接用） |                                                                                                                 |

---

## 2. 领域模型

### 2.1 对局 = 一条 sequence + 游标

```ts
interface GameRecord {
  startFen: string; // 起始局面
  moves: Move[]; // 全部着法（含可 redo 的部分）
  head: number; // moves[0..head) 生效，moves[head..] 是 redo 栈
  ended: Ended | null; // 认输 / 和棋；将死、困毙由局面推出，不存
}
```

- **走子**：先截断 `moves.length = head` 再 push —— 经典 undo/redo，不形成树。
- **悔棋 / 重做**：移动 `head`，改真实对局，联机需对手同意（服务端权威）。
- **回放**：客户端本地 `viewPly ∈ [0, head]`，像 chess.com 一样随便翻，不影响对局，观战者也能各自翻。

### 2.2 规则（`@xq/engine`）

- 各兵种伪合法着法（蹩马腿、塞象眼、九宫、过河兵）。
- **禁止必输移动**：过滤掉走后己方被将、将帅照面的着法；UI 只亮合法落点，服务端再校验。
- **自动胜负**：轮到的一方无合法着法即负（将死 / 困毙）；另有认输、同意和棋。
- 可选扩展：长将判负、重复局面提示（Zobrist hash）。

### 2.3 房间

```ts
interface RoomState {
  code: string; // 4 位数字
  gameId: string; // 每载入一局换一个，归档主键
  game: GameRecord;
  seats: { red: string | null; black: string | null };
  pending: PendingRequest | null; // 悔棋 / 重做 / 换座 / 和棋 / 载入
  clock: Clock | null; // 计时，null = 不限时，见 §12
  version: number; // 每次变更 +1
  lastActivity: number;
}
```

- 进房即观战；点空座位即坐下（DO 串行，先到先得）；换座需对方同意，对方座位空则直接换。
- 双方都有人且不是同一人时，悔棋 / 重做 / 换座 / 和棋 / 载入都要对方同意；否则直接执行。

### 2.4 棋局码（对局的唯一序列化格式）

```
XQ1- + base64url(
  flags(1B)          bit0 自定义起始局面   bit1 存在 redo 尾巴
  result(1B)         0 无 / 1 红胜(认输) / 2 黑胜(认输) / 3 和棋 / 4 红胜(超时) / 5 黑胜(超时)
  [自定义局面]        行棋方(1B) 子数(1B) 每子 2B：(side<<3 | kind, square)
  varint 着法总数
  [varint head]      仅当有 redo 尾巴
  每手 1 字节         = 该手在"按 (from, to) 升序排列的合法着法表"中的下标
)
```

- 用合法着法下标编码：每手只要 1 字节（实测合法着法最多 76 个 < 256），且**解码过程本身就是逐手合法性校验**，非法码不可能被构造出来。
- 实测：标准开局 `XQ1-AAAA`（8 字符）；9 手开局 20 字符；195 手长局 270 字符。
- 版本前缀 `XQ1`：合法着法表只由规则决定，规则不变则码永久有效；万一修了规则 bug 导致合法性变化，升 `XQ2` 并保留 `XQ1` 解码器。
- 演示页面（`docs/mockup`）里已有可运行实现：`encodeGame` / `decodeGame`，30 局随机长局往返全部一致，损坏的码都会被拒绝。

### 2.5 载入对局：前端选，后端只解码

**用户看到的是"选"，不是"码"。** 载入菜单里：

| 入口                | 交互                                                        | 数据从哪来                                                                            |
| ------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 标准开局 / 内置残局 | 点一下                                                      | 前端常量（棋局码）                                                                    |
| **历史对局**        | 选「玩家」「对手」「结果」筛选 → 列表里点「载入」或「复盘」 | `GET /api/games?player=&opponent=&result=&cursor=`，D1 只读查询，返回列表（含棋局码） |
| 从第 N 手接着下     | 在复盘里翻到第 N 手 →「从这里接着下」                       | 前端把 `head` 设为 N 后重新编码                                                       |
| 摆局 / 粘贴         | 收在「其他」里：粘贴棋局码或 FEN                            | 前端用引擎编码                                                                        |

**流程**：前端无论从哪个入口来，最终都得到一个棋局码，然后发 `{ t:'request', kind:'load', code }`。RoomDO 只做一件事：`decodeGame(code)`（与前端同一个函数）→ 合法则进入同意流程 → 替换对局。

- **后端不知道"历史对局 / 残局 / FEN"这些概念**，没有任何载入来源的逻辑，也不会去 D1 查东西。
- 为什么不能完全绕过后端：房间里的对局是所有人共享的权威状态，必须由 DO 校验后才能生效，否则可以伪造局面。但这个校验就是一行 `decodeGame`。
- **本地复盘完全不经过服务器**：`/review` 页拿到棋局码（来自历史对局列表或链接 `#XQ1-…`）后纯前端回放。
- 棋局码对用户是**次要功能**：房间面板里有「复制棋局码」，可以发给朋友，等同于分享链接。

---

## 3. 模块与文件夹设计

```
chinese-chess/
├─ package.json              # bun workspaces；dev / check / fix / test / deploy / update / undeploy
├─ tsconfig.base.json        # 最严格配置，见 §7
├─ biome.json
├─ .env.example              # 复制为 .env.local（开发）/ .env.production（部署），两者不入库
├─ scripts/
│  ├─ lib.ts                 # 读 .env、zod 校验、生成 wrangler.json、运行命令
│  ├─ dev.ts                 # bun run dev
│  └─ cloud.ts               # bun run deploy | update | undeploy
├─ docs/                     # 本文档与早期效果演示
│
├─ packages/
│  ├─ engine/                # @xq/engine —— 零依赖、零 IO 的规则引擎
│  │  ├─ src/                # types · board · fen · movegen · rules · game · codec（棋局码）· notation
│  │  └─ test/               # rules.test.ts（perft / 将死 / 困毙 / 送将 / 记谱）· codec.test.ts
│  └─ protocol/              # @xq/protocol —— 全部是 zod schema，类型由 z.infer 导出
│     └─ src/                # primitives · room（RoomView / PendingRequest）· messages（WS）· http · storage
│
├─ apps/
│  ├─ server/                # @xq/server —— Cloudflare Worker
│  │  ├─ wrangler.config.ts  # 有类型的 wrangler 配置；脚本据此生成 wrangler.json（不入库）
│  │  ├─ schema.sql          # D1 表结构（CREATE ... IF NOT EXISTS），只在首次 deploy 时执行
│  │  ├─ src/
│  │  │  ├─ index.ts         # 入口：/api/* 交给 Hono，其余交给静态资源
│  │  │  ├─ env.ts · http.ts # 配置校验；validate / requireUser 中间件
│  │  │  ├─ auth/session.ts  # WebCrypto HMAC 签名 cookie、常量时间口令比较
│  │  │  ├─ routes/          # auth · rooms（含 WS 转发）· games / players（只读 D1）
│  │  │  ├─ room/            # RoomDO（IO 外壳）· reducer（纯函数）· state（快照 / 视图 / 归档）
│  │  │  └─ db/queries.ts    # 手写 SQL，读回的行全部过 zod
│  │  └─ test/reducer.test.ts
│  │
│  └─ web/                   # @xq/web —— React 19 + Vite
│     └─ src/
│        ├─ App.tsx · main.tsx · styles.css
│        ├─ lib/             # store（~30 行，替代状态库）· router · api · socket
│        ├─ stores/          # auth · prefs（主题 / 记谱 / 语言，zod 校验 localStorage）· toast
│        ├─ i18n/            # zh.ts（基准）· en.ts（漏翻即编译错误）· index.ts
│        ├─ themes/          # themes.ts（配色与棋子画法）· PieceToken.tsx（一颗棋子）· StauntonPieces.tsx（开源国际象棋棋子图）
│        └─ features/
│           ├─ board/        # Board.tsx：纯渲染，标记层 BoardMarks 留给以后的辅助功能
│           ├─ game/         # GameArea（选子走子）· MoveList（着法 + 回放）· PlayerBar · usePlayback
│           ├─ auth/ · lobby/ · room/ · local/ · ai/（人机对弈）· review/ · archive/（历史对局筛选）· settings/
```

依赖方向：`engine ← protocol ← web / server`，无环。`room/reducer.ts` 只依赖 engine 与 protocol，可以直接 `bun test`。

---

## 4. 通信协议与 zod

### 4.0 什么时候用 WebSocket，什么时候用 HTTP

| 场景                                                             | 方式                   | 说明                                 |
| ---------------------------------------------------------------- | ---------------------- | ------------------------------------ |
| 登录、大厅房间列表、历史对局筛选                                 | **HTTP（REST，Hono）** | 一问一答，无需实时；Worker 直接查 D1 |
| 进入房间之后的一切：走子、抢座、悔棋请求与同意、观战、聊天、载入 | **WebSocket**          | 需要服务器主动推送给房间里所有人     |

- **一个浏览器标签页进入一个房间 = 一条 WebSocket**，直连该房间的 RoomDO。对局双方和观战者都一样，区别只在座位。
- 连接**跟房间走，不跟对局走**：房间里载入新局时连接不断，服务器推一个新的 `snapshot` 即可。
- 离开房间页面即断开；断线后客户端自动重连并拿 `snapshot`。
- 大厅页不开 WebSocket（房间列表用 HTTP 拉取，进入页面或手动刷新时更新）。

所有形状以 zod schema 定义在 `@xq/protocol`，TS 类型只通过 `z.infer` 得到，不手写重复的 interface。具体定义见 `packages/protocol/src/`。

**客户端 → 服务器**（`ClientMsg`，判别联合，嵌套的 `request` 再按 `kind` 区分）：
`sit` · `stand` · `move { move: "h2e2", atPly }` · `request { kind: undo | redo | swap | draw | load(code, timeControl) }` · `respond` · `cancel` · `resign` · `flag`（报告行棋方超时）。

**服务器 → 客户端**（`ServerMsg`）：
- `snapshot`：房间完整状态（对局以棋局码传输，几百字节）。**每次变更都广播完整快照**，客户端直接替换，不存在增量同步出错的问题。
- `notice`：同意 / 拒绝 / 撤回 / 认输的提示。
- `error`：只给错误码，文案由客户端 i18n。
- 心跳 `{"t":"ping"}` 由 DO 的 auto-response 直接回 `pong`，不唤醒 DO。

客户端走子时先本地乐观更新，收到快照或错误后以服务器为准。

| 边界         | 用法                                                                              | 失败时                        |
| ------------ | --------------------------------------------------------------------------------- | ----------------------------- |
| HTTP 入参    | `zValidator('json' \| 'query' \| 'param', Schema)`，handler 里 `c.req.valid(...)` | 400 + `{ code }`              |
| HTTP 出参    | 服务端 `satisfies` 约束；前端用同一份 schema `parse` 响应                         | 抛错                          |
| WS 入站      | RoomDO 里 `ClientMsg.safeParse(JSON.parse(raw))`                                  | `BAD_MESSAGE`，房间不受影响   |
| WS 出站      | 客户端 `ServerMsg.safeParse`                                                      | 丢弃该消息                    |
| 环境变量     | `Env.parse(env)`（口令 ≥ 8 位、密钥 ≥ 32 字节）                                   | 500，部署后第一下就暴露       |
| Cookie       | 验签后 `SessionPayload.parse`                                                     | 视为未登录                    |
| 存储读回     | DO 快照、D1 行都过 schema                                                         | 抛错（属于 bug）              |
| localStorage | `Prefs` 各字段 `.catch(默认值)`                                                   | 静默回落默认                  |
| 部署脚本     | `.env.production` 过 schema                                                       | 列出缺失 / 不合法的变量后退出 |

分层原则：**zod 管形状，engine 管棋理**。引擎不引入 zod。

---

## 5. 主题、记谱、界面语言

三者都是纯客户端偏好（localStorage），互相独立，后端完全不知道。同一房间里每人各看各的。

```ts
interface Theme {
  id: 'classic' | 'ink' | 'pictogram';
  board: { bg: string; line: string; river: string };
  piece: { renderer: 'glyph' | 'icon'; red: PieceColors; black: PieceColors };
  notation: Notation; // 主题的默认记谱，可被用户覆盖
  highlight: { lastMove: string; legal: string; check: string };
}
```

| 记谱     | 例                | 说明                                                                                                                     |
| -------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 中文纵线 | 炮二平五 / 马8进7 | 国内通行                                                                                                                 |
| WXF      | `C2.5` / `H8+7`   | 世界象棋联合会的英文记谱，**不是国际象棋代数记谱**。K 帅 · A 仕 · E 相 · H 马 · R 车 · C 炮 · P 兵；`+` 进 `-` 退 `.` 平 |
| ICCS     | `h2e2`            | 坐标式，同国际象棋引擎的 UCI（`e2e4`）；也是协议格式                                                                     |

界面语言：`zh.ts` 为基准字典，`en.ts` 类型为 `Record<keyof typeof zh, string>`，漏翻即编译失败；`useT()` 取文案。不引入 i18n 库。

---

## 6. 持久化与归档

### 6.1 总表

| 存什么                     | 在哪                                                  | 写入时机                           |
| -------------------------- | ----------------------------------------------------- | ---------------------------------- |
| 访问口令、签名密钥         | Worker secrets（由部署脚本从 `.env.production` 推送） | 每次部署                           |
| 登录状态                   | HMAC 签名 HttpOnly cookie，服务端无状态               | 登录                               |
| WS 连接身份                | `ws.serializeAttachment`                              | 连接时                             |
| **房间实时状态**           | DO 存储：一个 `RoomSnapshot` 对象 + 一个归档队列      | 每次变更，先写盘后广播             |
| **房间状态快照**（归档 ①） | D1 `rooms`，每房间一行，覆盖写                        | alarm 刷写（变更后 30 秒合并一次） |
| **历史对局**（归档 ②）     | D1 `games`，只追加                                    | alarm 从归档队列刷写               |
| 玩家名单                   | D1 `users`                                            | 登录时 upsert（给筛选下拉框用）    |
| 主题 / 记谱 / 语言         | localStorage                                          | 本机                               |

### 6.2 DO 内部存储

```ts
// protocol/storage.ts
export const RoomSnapshot = z.object({
  gameId: z.string(),
  game: GameCode, // 整局就是一个棋局码，每步覆盖写（~300 字节）
  seats: z.object({ red: Username.nullable(), black: Username.nullable() }),
  pending: PendingRequest.nullable(),
  version: z.int(),
  lastActivity: z.int(),
});
export const ArchiveItem = z.object({
  gameId: z.string(),
  red: Username.nullable(),
  black: Username.nullable(),
  code: GameCode,
  result: GameResult,
  plies: z.int(),
  startedAt: z.int(),
  endedAt: z.int(),
});
```

- `ctx.storage.put('room', snapshot)`、`ctx.storage.put('archiveQueue', items)`。不需要建表，构造时 `RoomSnapshot.parse(await get('room'))` 恢复，再 `decodeGame` 得到内存中的局面。
- DO 的 output gate 保证存储确认前消息不会发出。

### 6.3 alarm：唯一的 D1 写入通道

DO 自带一个 alarm（不是独立系统，就是这个对象自己的定时回调），所有 D1 写入都在这里发生：

```
状态变更 → 写 DO 存储 → 广播 → scheduleFlush()
                                   └─ 若当前没有 alarm：setAlarm(now + 30s)

alarm():
  1. D1 batch：
     - UPSERT rooms（快照：棋局码、红黑、状态、手数、在线人数、updated_at）
     - INSERT OR IGNORE games（归档队列里的每一项，主键 gameId，幂等）
  2. 成功后清空归档队列
  3. 计算下一次唤醒：
     - 若期间又有变更 → now + 30s
     - 否则若对局未结束且有着法 → lastActivity + IDLE_DAYS（闲置归档）
     - 否则不再设
  4. 若本次是闲置唤醒且确已闲置满 IDLE_DAYS：
     把未下完的局加入归档队列（result = unfinished），房间重置为空白开局，立即再刷一次
```

**什么时候进归档队列**：对局结束（将死 / 困毙 / 认输 / 和棋）、载入新局替换掉有着法的旧局、闲置满 `IDLE_DAYS`（默认 30 天，`0` 关闭）。

好处：

- 下棋路径上不碰 D1，D1 抖动不影响对局。
- alarm 失败会被 Cloudflare 自动重试；队列在 DO 存储里，不会丢。
- 30 秒合并：连续走 20 步只写一次 `rooms`，D1 写入量极低。

### 6.4 D1 表

```sql
CREATE TABLE games (                        -- 历史对局：只追加，像对象存储一样"一行一个码"
  id         TEXT PRIMARY KEY,              -- = gameId
  room       TEXT NOT NULL,
  red        TEXT, black TEXT,
  code       TEXT NOT NULL,                 -- 棋局码
  result     TEXT NOT NULL,                 -- red | black | draw | unfinished
  reason     TEXT,                          -- mate | stalemate | resign | timeout | draw | idle | replaced
  plies      INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at   INTEGER NOT NULL
);
CREATE INDEX games_red   ON games(red,   ended_at DESC);
CREATE INDEX games_black ON games(black, ended_at DESC);
CREATE INDEX games_time  ON games(ended_at DESC);

CREATE TABLE rooms (                        -- 房间状态快照：每房间一行，覆盖写
  code TEXT PRIMARY KEY, game_id TEXT, game_code TEXT,
  red TEXT, black TEXT, status TEXT NOT NULL, plies INTEGER, online INTEGER, updated_at INTEGER NOT NULL
);

CREATE TABLE users (name TEXT PRIMARY KEY, last_seen INTEGER NOT NULL);
```

历史对局筛选（`routes/games.ts`）：

```sql
SELECT id, room, red, black, code, result, reason, plies, ended_at FROM games
WHERE (?1 IS NULL OR red = ?1 OR black = ?1)
  AND (?2 IS NULL OR (red = ?2 AND black = ?1) OR (black = ?2 AND red = ?1) OR (?1 IS NULL AND (red = ?2 OR black = ?2)))
  AND (?3 IS NULL OR (?3 = 'finished' AND result <> 'unfinished') OR (?3 = 'unfinished' AND result = 'unfinished'))
  AND (?4 IS NULL OR ended_at < ?4)
ORDER BY ended_at DESC LIMIT ?5;
```

每局约 300 字节，5 GB 免费额度够存上千万局。

### 6.5 免费额度

| 资源        | 免费额度                                      | 本项目           |
| ----------- | --------------------------------------------- | ---------------- |
| Worker 请求 | 100k / 天                                     | 静态资源不计     |
| DO 请求     | 100k / 天（WS 入站 20:1 折算，alarm 计 1 次） | 一局 ≈ 十几次    |
| DO 存储     | 5 GB                                          | 每房间 < 1 KB    |
| D1          | 5M 读 / 100k 写 / 天                          | alarm 合并后极少 |

---

## 7. 类型安全与代码检查

**`tsconfig.base.json`**：

```jsonc
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true, // board[sq] 的类型是 Piece | null | undefined
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noPropertyAccessFromIndexSignature": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "noEmit": true,
    "skipLibCheck": true
  }
}
```

**`biome.json`**（`biome check` = 格式化 + lint + import 排序）：

```jsonc
{
  "linter": {
    "rules": {
      "recommended": true,
      "suspicious": { "noExplicitAny": "error" },
      "style": { "noNonNullAssertion": "error", "useImportType": "error" },
      "correctness": { "noUnusedImports": "error", "noUnusedVariables": "error" }
    }
  },
  "formatter": { "indentStyle": "space", "lineWidth": 100 },
  "assist": { "actions": { "source": { "organizeImports": "on" } } }
}
```

约定：

- 不用 `any`、不用 `!`；外部数据一律先是 `unknown`，过 zod 才有类型。
- 所有消息 / 事件 / 请求都是判别联合，`switch` 末尾 `assertNever(x)` 保证穷尽。
- 除 `as const` 外不写类型断言。

命令：

```bash
bun run check   # biome check . && tsc（每个包）&& bun test
bun run fix     # biome check --write .
```

测试只写最有价值的几个：规则 perft 与终局判定、棋局码往返、房间 reducer 的同意流程，各一个文件。

---

## 8. 依赖清单

| 包                                                      | 用途                                    |
| ------------------------------------------------------- | --------------------------------------- |
| `react` `react-dom`                                     | UI                                      |
| `hono` · `@hono/zod-validator`                          | Worker 路由与 zod 校验中间件            |
| `zod`                                                   | 唯一校验库                              |
| `vite` `@vitejs/plugin-react`                           | 前端打包（开发依赖）                    |
| `typescript@7`· `@biomejs/biome` · `wrangler` | 类型检查、lint/format、部署（开发依赖） |
| `fairy-stockfish-nnue.wasm` | 人机对弈引擎（GPL-3.0），只在浏览器里运行，见 §11 |

**不用**：象棋规则库（规则全部自研；人机对弈的引擎只负责"想棋"）、UI 组件库、CSS 框架、状态库、socket.io、i18n 库、auth 库、ORM。

---

## 9. 部署：`.env.production` 驱动，三条命令

不需要学 wrangler，脚本（`scripts/cloud.ts`）全部代劳。

| 命令 | 做什么 | 数据 |
|---|---|---|
| `bun run deploy` | 首次部署：创建 D1 库并建表 → 检查代码 → 构建前端 → 部署 Worker → 推送口令 | 新建 |
| `bun run update` | 改完代码后更新：检查 → 构建 → 部署 → 推送口令（改口令也用它） | **不动**：房间、历史对局全部保留 |
| `bun run undeploy` | 下线：删除 Worker（房间数据随 Durable Object 一起删）和 D1 库。需要输入应用名确认 | **全部永久删除** |

`deploy` / `update` 加 `--skip-check` 可跳过代码检查。

### 9.1 一次性准备

1. `bun run login`（即 `wrangler login`）：浏览器里授权一次，凭证存在本机用户目录，不在项目里。`deploy` 发现没登录会直接停下，不会替你登录。
2. `cp .env.example .env.production` 并填写 `ACCESS_PASSWORD`。脚本只读这个文件，从不写它。`SESSION_SECRET` 不在文件里：第一次部署时生成并直接存成 Worker secret，之后的 `update` 发现已存在就不动（换掉会让所有人重新登录）。
3. `bun run deploy`。部署全部在本地运行，不用 CI。

### 9.2 不做数据迁移

表结构只有一份 `apps/server/schema.sql`，用 `CREATE ... IF NOT EXISTS`，只在 `deploy` 时执行。DO 里存的是棋局码与座位，没有版本字段。以后真要改表结构，到时再单独设计。

（`wrangler.json` 里的 `migrations: [{ tag: 'v1', new_sqlite_classes: ['RoomDO'] }]` 是 Cloudflare 声明"这个 DO 类用 SQLite 存储"的固定写法，不是数据迁移。）

### 9.3 本地开发

`cp .env.example .env.local`，只需填 `ACCESS_PASSWORD`，然后 `bun run dev`：脚本生成 `.dev.vars` 和本地配置、本地建表、同时启动 wrangler dev（:8787）与 vite（:5173），打开 http://localhost:5173 即可。本地的 Worker / DO / D1 全部是模拟的，数据存在 `apps/server/.wrangler/`。

---

## 10. 辅助功能

都只在前端棋盘的标记层（`BoardMarks`）上叠加，后端完全不知道，每个人各看各的。

| 功能 | 操作 | 说明 |
|---|---|---|
| 查看任意棋子走法 | 右键点棋子（手机长按） | 不论轮到谁，虚线标出该子在当前局面下的合法落点；回放时看的是回放局面 |
| 画箭头 | 右键拖动；再画一次同一条即删除 | 颜色复用主题的"选中色"，三套主题无需单独维护 |
| 双方控制范围 | 显示设置里勾选（默认关） | 每个交叉点左下角红色数字 = 红方几个子能走到或保护这里，右下角为黑方；由 `@xq/engine` 的 `controlCounts` 计算 |

左键点一下清除查看与箭头；局面一变（任何一方走子、悔棋、回放）也会自动清除。

---

## 11. 人机对弈

完全在浏览器里进行，后端不知道它的存在（与同屏对弈一样，对局只存 localStorage，不归档）。

- **引擎**：Fairy-Stockfish 的 WASM 版本（npm `fairy-stockfish-nnue.wasm`，GPL-3.0），原生支持 `UCI_Variant xiangqi`。Workers 免费版每请求只有约 10ms CPU，引擎不可能放在后端。
- **文件**：`vite.config.ts` 的 `engineAssets` 插件把 `stockfish.js / .wasm / .worker.js` 原样放到 `/engine/`（开发时直接读 node_modules，构建时拷进 dist）。进入 `/ai` 时才下载（wasm 约 1.6 MB，gzip 后约 0.5 MB）。
- **跨源隔离**：引擎是多线程版本，需要 `SharedArrayBuffer`，所以全站带 `COOP: same-origin` + `COEP: require-corp`（线上 `apps/web/public/_headers`，本地 `vite.config.ts`）。Google Fonts 自带 `Cross-Origin-Resource-Policy: cross-origin`，不受影响。
- **坐标**：引擎的 UCI 行号是 1..10（炮二平五 = `h3e3`），ICCS 是 0..9；转换在 `@xq/engine` 的 `uciOf / parseUci`。
- **局面**：每次发 `position fen <起始局面> moves <全部着法>`，引擎才能判断重复与长将。
- **难度**：`features/ai/levels.ts`，八挡 = `Skill Level`（-20..20）+ 深度 / 时间限制，按引擎自对弈粗测拉开梯度（相邻两挡高一挡约赢七成）。没有加载 NNUE 网络（象棋网络 11 MB），传统评估已足够强；以后可给"大师"挡按需下载。
- **提示**：`features/ai/useHint.ts`，满棋力想 0.8 秒，在棋盘上画一条虚线箭头；人机对弈与同屏对弈都有，联机房间没有。局面一变箭头就消失。

---

## 12. 计时（不限时 / 10 分钟 / 20 分钟）

朋友间对弈，按"大家都守规矩"设计：不用 alarm 掐表，超时由看到的客户端报告、服务器核对。

- **时钟属于一局棋**：开新局（`load` 请求）时一并选定 `timeControl`，对方同意后随新局生效；房间里不单独存"房间挡位"，选择框默认沿用当前这局的。
- **模型**（`@xq/engine` 的 `clock.ts`，纯函数）：`{ control, remaining: { red, black }, runningSince }`。只存上次结算时的剩余时间和行棋方开始想的服务器时间戳，当前剩余 = `remaining[行棋方] - (now - runningSince)`。用绝对时间戳，所以 DO 休眠、重启不影响计时。
- **结算**：reducer 在每次房间状态变化后统一调用 `syncClock`，各消息的处理逻辑不用关心计时。走子给走完的一方加秒（目前挡位都不加秒，模型已支持）；悔棋 / 重做不退还时间。
- **何时在走**：已经开局（红方第一步不计时）、未分胜负、双方都坐着。有人离座就暂停；掉线不暂停。
- **超时**：客户端看到行棋方时间归零就发 `{ t: 'flag' }`（观战者也会发，重复发无害）；服务器用自己的时间核对，到点了才判负。超时后才到的走子直接按超时处理。没人在线时没人报，等有人进房立刻会报。
- **显示**：快照里的 `clock.remaining` 是服务器发出那一刻的剩余时间，客户端从收到时起自己倒数，不需要对表。

### 对持久层的影响

| 位置 | 变化 | 兼容性 |
|---|---|---|
| DO 存储 `room`（`RoomSnapshot`） | 新增 `clock`；待处理的 `load` 请求新增 `timeControl` | 两者都带 `.default(null)`：旧快照照常读回。**这点很重要**：读回失败会让房间被当成空房间重建 |
| 棋局码 result 字节 | 新增 4 / 5 = 红 / 黑超时胜 | 只往后加取值，旧码全部照常解码，不用升 `XQ2` |
| D1 `games.reason` | 多一个取值 `timeout` | 本来就是 TEXT 列、没有约束，**不用改表** |
| D1 `rooms` | 不变 | — |
| 计时挡位本身 | 不进 D1，历史对局里看不到"这是 10 分钟局" | 以后要在大厅显示或按挡位筛选，再给 `rooms` / `games` 加列（需要对线上库执行一次 `ALTER TABLE`） |
| 每步用时 | 不记录 | 棋局码只存着法；要做"每步用时"回放得另加字段 |

---

## 13. 复盘分析（逐手评级 + 引擎首选）

纯前端，与人机对弈共用同一个浏览器引擎；服务器和 D1 都不知道。只在对局结束后提供（复盘页，以及联机房间 / 人机 / 同屏结果卡片上的「分析这局」），进行中的联机对局不提供。

- **流程**（`features/analysis/useAnalysis.ts`）：用户点「分析这局」后，逐个局面 `go depth 12 movetime 1500`，满棋力。走完一步后的分数就是下一个局面分数的相反数，所以 N 手只分析 N+1 个局面。边算边出结果，可以停止、继续。实测一局 72 手约 15 秒（每个局面约 0.2 秒，3 线程）。
- **终局局面**（将死 / 困毙）不问引擎，直接记为 `mate 0`（行棋方已负）。
- **评级**（`features/analysis/grade.ts`，纯函数，`apps/web/test/grade.test.ts`）：分数 → 行棋方胜率 `100 / (1 + e^(-K·cp))`；这一步让自己胜率下降 ≥ 30 / 20 / 10 个百分点为败着 / 错着 / 缓着，走了引擎首选为最佳，其余为好棋。单步准确度与 lichess 同一公式，玩家准确率取平均。
- **K 的校准**：国际象棋用 0.00368。2026-11 用 36 局 4–6 挡引擎对局（3180 个局面，深度 10 打分）按最大似然拟合，最优约 0.00495，取 0.005。样本不大，只是粗略校准。
- **已知特点**：和 lichess 一样，一方因一步败着落到几乎必输之后，后面的坏棋胜率几乎不再下降，所以输的一方准确率也可能挺高。以后觉得不准，可以改成 lichess 的"按局面波动加权 + 调和平均"。
- **显示**：
  - 着法列表标记号（★ 最佳、?! 缓着、? 错着、?? 败着）并着色。
  - 棋盘两个箭头：刚走的这一步引擎原本会怎么走（主题的 `suggest` 色实线，只在不是最佳时画）；这个局面下一步引擎会怎么走（主题选中色虚线）。面板里这两行前面的小图例就是对应箭头的样子。
  - 胜率曲线（`WinChart`）：中线以上红方占优、以下黑方占优，坏棋打点，竖线是当前这一手，悬停看数值、点击跳转。
  - 当前这一手的评价区高度固定，翻着法时面板不跳；双方准确率与各等级手数（位置见 §14）。
  - 等级颜色（`--g-*`）用 dataviz 校验脚本验过浅色 / 深色两套：缓着、错着、败着三色色盲可分。
- **缓存**：结果按棋局码存 localStorage（`xq.analysis.v1`，最近 30 局，每局几 KB）。改了分析参数或评分方式就换键名，旧缓存自然作废。

---

## 14. 桌面端"一屏"布局

宽 ≥ 881px 且高 ≥ 540px 时，所有带棋盘的页面（房间 / 同屏 / 人机 / 复盘）整页不滚动，纯 CSS 实现（`styles.css` 末尾的媒体查询）：

- `#root` 占满窗口高度，`.room` 是尺寸容器（`container-type: size`），`100cqh` = 顶栏以下的可用高度。
- 棋盘按高度缩放，不设上限：`.stage` 的宽度 = `min(100cqw - 面板 - 间距, (100cqh - --chrome) × 560/620)`；棋盘和面板作为一组在页面里居中。`--chrome` 是棋盘以外占的固定高度：两条玩家栏 + 状态条 + 间距。
- 棋盘下方的状态条（`GameArea` 里的 `.statusbar`）常驻：进行中显示轮到谁和手数，结束后显示结果和操作，回放时右侧显示回放位置和「回到最新」。它一直存在，所以棋盘大小只取决于窗口，不随页面或对局状态变化；也没有任何东西盖在棋盘上。
- 面板与可用高度等高；着法列表吃掉剩余高度并自己滚动。次要内容（显示设置、复盘的"接着下"、人机的"关于电脑棋手"）用 `Fold` 默认折叠，展开后面板内部滚动，页面本身仍不滚动。
- 宽 ≥ 1180px 时面板分成两列（共 640px）：左列是信息与操作（分析 / 对局 / 折叠栏），右列整列是着法列表。不改 DOM：面板是 12 行网格，着法那一栏放第 2 列并跨所有行，最后一行 `1fr` 把它撑到底。
- 两列模式下左列放不下时（展开了折叠栏），只有展开的折叠栏在自己那一格里滚动：它是滚动容器，所在行的最小高度是 0，会被压到剩余高度；其余栏和着法列都不动。面板里所有滚动条统一用细样式。
- 复盘的双方准确率：两列模式和手机上是面板里的两张卡片；单列的一屏模式（881–1179px 宽）面板放不下，改成玩家栏右侧的 `AccuracyChip`。两者都渲染，由 CSS 切换。
- 窗口太矮或窄屏（手机）退回普通的滚动布局。

---

## 15. 教练模式（人机对弈里边下边分析）

人机页标题行的开关，默认关，记在 `xq.ai.settings`。只在人机对弈里有：对手是电脑，不存在"偷看引擎"的问题。纯前端。

- **分析**（`features/analysis/useLiveAnalysis.ts`）：对局每出现一个新局面，就在后台用和复盘页相同的参数分析一遍。结果按"局面身份"（起始局面 + 走到这里的全部着法，`liveKeys.ts`）存在内存里，所以悔棋、重做、悔棋后改走都不需要任何取消或失效逻辑。先算最近三个局面（评价刚走的一步要用它前后两个），再从头补齐。
- **和电脑想棋共用一个引擎**：引擎的搜索分两种（`SearchKind`：`move` / `analyze`），`stop(kind)` 只打断指定的那种——悔棋时"让电脑别想了"不会把正在做的分析也打断成一个很浅的结果。分析一次只往引擎队列放一个请求，电脑的搜索最多等这一个；`useLiveAnalysis` 声明在"电脑想棋"的 effect 之后，两者同时触发时电脑先排队。
- **显示**（`features/ai/CoachPanel.tsx`）：整局胜率曲线 + 对"玩家最近一步"的评价（回放时是正在看的那一步）；着法列表带评级记号；走成缓着 / 错着 / 败着时在棋盘上画"应走"箭头；错着 / 败着时给「悔棋重走」。**从不显示"下一步首选"**，那是「提示」按钮的事。
- **交给复盘页**：从人机页点「复盘」/「分析这局」时，如果当前这局已经全部算完，就把结果写进复盘页的缓存，复盘页打开直接有结果。
- 纯函数部分（局面 key、分析顺序）有测试：`apps/web/test/grade.test.ts`。
