import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// Serves /api/lattes during `npm run dev`, with lattes kept in memory, so the latte wall
// works locally. In production Vercel runs api/lattes.js instead.
const lattesApi = () => ({
  name: 'lattes-api',
  configureServer(server) {
    server.middlewares.use('/api/lattes', async (req, res) => {
      const { handle } = await server.ssrLoadModule('/api/_lattes-core.js');
      let raw = '';
      for await (const chunk of req) raw += chunk;
      let body;
      try {
        body = raw ? JSON.parse(raw) : undefined;
      } catch {
        body = undefined;
      }
      const url = new URL(req.url, 'http://localhost');
      const { status, json } = await handle({
        method: req.method,
        query: Object.fromEntries(url.searchParams),
        body,
        ip: req.socket.remoteAddress,
        auth: req.headers.authorization,
      });
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(json));
    });
  },
});

export default defineConfig({
  plugins: [react(), lattesApi()],
  // The research page lazy-loads its 3D scene, so Vite only discovers these on first visit and
  // re-optimizes mid-session (504 "Outdated Optimize Dep" -> blank page). Pre-bundle them up front.
  optimizeDeps: {
    include: [
      'three',
      '@react-three/fiber',
      '@react-three/drei/core/ContactShadows.js',
      '@react-three/drei/core/OrbitControls.js',
    ],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
