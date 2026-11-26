import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // 本地开发：API 与 WebSocket 转发给 wrangler dev
    proxy: { '/api': { target: 'http://localhost:8787', ws: true } },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
