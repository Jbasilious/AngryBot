import { defineConfig } from 'vite';

// `npm run build` writes the page to activity/dist; the Dockerfile copies it into the jar.
// `npm run dev` serves it with hot reload and forwards api/ws calls to the bot's activity server.
export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
      '/ws': { target: 'ws://localhost:3001', ws: true },
    },
  },
});
