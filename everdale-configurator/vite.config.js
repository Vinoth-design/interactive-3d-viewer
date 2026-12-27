import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { estimate } from './src/showroom/studio/estimate.js';
import db from './src/showroom/studio/data.json';
function install(server) {
  server.middlewares.use('/api/showroom/estimate', async (req, res) => {
    try {
      if (req.method !== 'POST') throw Error();
      let data = '';
      for await (const part of req) {
        data += part;
        if (data.length > 4096) throw Error();
      }
      const result = estimate(JSON.parse(data), db);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(result));
    } catch {
      res.statusCode = 400;
      res.end('Invalid configuration');
    }
  });
}
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'showroom-estimate',
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
  server: {
    port: 5173,
    open: false,
    proxy: { '/api': { target: 'http://127.0.0.1:3001', changeOrigin: true } },
  },
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three'], n8ao: ['n8ao'] } },
    },
  },
});
