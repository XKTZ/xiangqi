# 中国象棋

朋友之间联机下中国象棋：口令登录、四位房间号、抢座 / 观战、需对方同意的悔棋、chess.com 式回放、历史对局筛选复盘、汉字 / 图标多主题、中英文界面。运行在 Cloudflare 免费额度内（Workers + Durable Objects + D1）。

设计文档：[docs/architecture.md](docs/architecture.md)

## 本地开发

```bash
bun install
cp .env.example .env.local   # 只需填 ACCESS_PASSWORD（至少 8 位）
bun run dev                  # 打开 http://localhost:5173
```

## 部署到 Cloudflare

```bash
bun run login                     # 登录 Cloudflare（即 wrangler login），只需一次
cp .env.example .env.production   # 至少填 ACCESS_PASSWORD
bun run deploy                    # 首次部署
bun run update                    # 之后更新代码（数据不变）
bun run undeploy                  # 下线并删除全部数据
```

部署全部在本地运行，不需要 CI。

## 检查

```bash
bun run check   # Biome + 严格 TypeScript（每个包）+ 测试
bun run fix     # 自动格式化
```
