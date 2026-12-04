import { defineConfig } from 'vite';

// `npm run build` writes the page to activity/dist; the Dockerfile copies it into the jar.
// `npm run dev` (dev.mjs) serves it with hot reload and forwards api/ws calls to the game server it runs.
const gameServer = {
  '/api': 'http://localhost:3001',
  '/ws': { target: 'ws://localhost:3001', ws: true },
};

export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, rollupOptions: { input: ['index.html', 'horse-games.html'] } },
  server: {
    port: 5173,
    fs: { allow: ['..'] }, // the chip art is imported from src/main/resources/bananas
    proxy: gameServer,
  },
  // `npm run play` serves the last build, so the game stays playable while the source is being worked on.
  preview: { port: 4173, strictPort: true, proxy: gameServer },
});
