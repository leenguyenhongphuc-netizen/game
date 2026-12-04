// Máy chủ tĩnh để chạy thử trên máy: node scripts/serve.mjs (mặc định cổng 3000).
import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

const port = Number(process.env.PORT) || 3000;
http
  .createServer(async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const rel = url === '/' ? 'index.html' : url.slice(1);
      const file = path.resolve(ROOT, rel);
      if (!file.startsWith(ROOT + path.sep)) throw new Error('forbidden');
      const data = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Không tìm thấy');
    }
  })
  .listen(port, () => console.log(`Lốc Xoáy Bọt Biển: http://localhost:${port}`));
