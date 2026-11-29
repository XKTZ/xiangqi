import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * 人机对弈引擎（Fairy-Stockfish WASM，GPL-3.0）原样放到 /engine/ 下：开发时直接从 node_modules 读，构建时拷进 dist。
 * 它是 emscripten 产物，自己按 URL 加载 .wasm 与 worker，不能交给 Vite 打包。
 */
const ENGINE_DIR = dirname(createRequire(import.meta.url).resolve('fairy-stockfish-nnue.wasm/package.json'));
const ENGINE_FILES: Readonly<Record<string, string>> = {
  'stockfish.js': 'text/javascript',
  'stockfish.worker.js': 'text/javascript',
  'stockfish.wasm': 'application/wasm',
  'Copying.txt': 'text/plain; charset=utf-8',
};

/** 引擎是多线程版本，需要 SharedArrayBuffer，也就是页面必须跨源隔离。线上由 public/_headers 设置同样的头。 */
const CROSS_ORIGIN_ISOLATION = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

function engineAssets(): Plugin {
  return {
    name: 'xq-engine-assets',
    configureServer(server) {
      server.middlewares.use('/engine', (req, res, next) => {
        const file = (req.url ?? '').replace(/^\//, '').split('?')[0] ?? '';
        const type = ENGINE_FILES[file];
        if (!type) return next();
        res.setHeader('Content-Type', type);
        // 这里直接返回，不经过 Vite 加 server.headers 的那一步，得自己带上：
        // 跨源隔离的页面里，worker 脚本本身也必须带 COEP，否则引擎的线程起不来
        for (const [name, value] of Object.entries(CROSS_ORIGIN_ISOLATION)) res.setHeader(name, value);
        res.end(readFileSync(join(ENGINE_DIR, file)));
      });
    },
    generateBundle() {
      for (const file of Object.keys(ENGINE_FILES)) {
        this.emitFile({ type: 'asset', fileName: `engine/${file}`, source: readFileSync(join(ENGINE_DIR, file)) });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), engineAssets()],
  server: {
    port: 5173,
    headers: CROSS_ORIGIN_ISOLATION,
    // 本地开发：API 与 WebSocket 转发给 wrangler dev
    proxy: { '/api': { target: 'http://localhost:8787', ws: true } },
  },
  preview: { headers: CROSS_ORIGIN_ISOLATION },
  build: { outDir: 'dist', emptyOutDir: true },
});
