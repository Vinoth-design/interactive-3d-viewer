import http from 'node:http';
import { readFileSync, createReadStream, statSync, existsSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { estimate } from './src/showroom/studio/estimate.js';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const db = JSON.parse(readFileSync('src/showroom/studio/data.json'));
const build = resolve(existsSync('dist/index.html') ? 'dist' : 'preview-build');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.webm': 'video/webm',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};
http
  .createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path === '/api/showroom/estimate' && req.method === 'POST') {
        let input = '';
        for await (const chunk of req) {
          input += chunk;
          if (input.length > 4096) throw Error();
        }
        const quote = estimate(JSON.parse(input), db);
        res
          .writeHead(200, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          })
          .end(JSON.stringify(quote));
        return;
      }
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405).end();
        return;
      }
      const root =
        path.startsWith('/assets/showroom/') ||
        path.startsWith('/models/studio38/')
          ? resolve('public')
          : build;
      const file = resolve(
        root,
        '.' +
          (path === '/' || path.startsWith('/showroom')
            ? '/index.html'
            : decodeURIComponent(path)),
      );
      if (!file.startsWith(root + sep) || !statSync(file).isFile())
        throw Error();
      res.writeHead(200, {
        'Content-Type': types[extname(file)] || 'application/octet-stream',
        'Cache-Control': file.endsWith('.html')
          ? 'no-cache'
          : 'private, max-age=3600',
      });
      createReadStream(file).pipe(res);
    } catch {
      res.writeHead(req.method === 'POST' ? 400 : 404).end('Unavailable');
    }
  })
  .listen(Number(process.env.PORT || 4173), '127.0.0.1', () =>
    console.log('http://127.0.0.1:'+(process.env.PORT || 4173)+'/showroom'),
  );
