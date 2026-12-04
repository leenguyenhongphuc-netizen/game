// Máy chủ: phục vụ file tĩnh và WebSocket cho nhiều người chơi.

import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { RoomManager, RoomError } from './rooms.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const SHARED_DIR = path.join(ROOT, 'shared');
const THREE_DIR = path.join(ROOT, 'node_modules', 'three', 'build');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// Ánh xạ URL -> thư mục gốc. Mọi đường dẫn đều được kiểm tra không thoát khỏi thư mục đó.
const MOUNTS = [
  ['/shared/', SHARED_DIR],
  ['/vendor/three/', THREE_DIR],
  ['/', PUBLIC_DIR],
];

export async function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const target = urlPath === '/' ? '/index.html' : urlPath;
  for (const [prefix, dir] of MOUNTS) {
    if (!target.startsWith(prefix)) continue;
    const rel = target.slice(prefix.length);
    const file = path.resolve(dir, rel);
    if (!file.startsWith(dir + path.sep)) break;
    try {
      const data = await fs.readFile(file);
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(data);
      return;
    } catch {
      break;
    }
  }
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Không tìm thấy');
}

export function createServer() {
  const sockets = new Map(); // playerId -> ws
  const alive = new WeakMap();

  const send = (playerId, msg) => {
    const ws = sockets.get(playerId);
    if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
  };

  const broadcast = (room) => {
    const snap = manager.snapshot(room);
    for (const id of room.players.keys()) send(id, { t: 'room', room: snap });
  };

  const manager = new RoomManager({ onChange: broadcast });

  const httpServer = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }
    serveStatic(req, res).catch((err) => {
      console.error(err);
      if (!res.headersSent) res.writeHead(500).end();
    });
  });

  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const id = randomUUID();
    sockets.set(id, ws);
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
    send(id, { t: 'hello', id });

    const fail = (err) => {
      const message = err instanceof RoomError ? err.message : 'Có lỗi xảy ra, thử lại nhé';
      if (!(err instanceof RoomError)) console.error(err);
      send(id, { t: 'error', message });
    };

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return fail(new RoomError('Tin nhắn không hợp lệ'));
      }
      try {
        switch (msg?.t) {
          case 'create': {
            const room = manager.create(id, msg.name);
            send(id, { t: 'joined', code: room.code });
            break;
          }
          case 'join': {
            const room = manager.join(msg.code, id, msg.name);
            send(id, { t: 'joined', code: room.code });
            break;
          }
          case 'leave':
            manager.leave(id);
            send(id, { t: 'left' });
            break;
          case 'start':
            manager.start(id);
            break;
          case 'ready':
            manager.ready(id);
            break;
          case 'state':
            manager.updateState(id, msg.d, msg.u);
            break;
          case 'next':
            manager.next(id);
            break;
          case 'lobby':
            manager.backToLobby(id);
            break;
          default:
            fail(new RoomError('Lệnh không được hỗ trợ'));
        }
      } catch (err) {
        fail(err);
      }
    });

    ws.on('close', () => {
      sockets.delete(id);
      manager.leave(id);
    });
  });

  // Phát hiện kết nối chết (mạng rớt mà không đóng socket).
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.get(ws)) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, 30000);
  heartbeat.unref();

  httpServer.on('close', () => clearInterval(heartbeat));
  return { httpServer, wss, manager };
}

// Chạy trực tiếp: node server/index.js
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  const { httpServer } = createServer();
  httpServer.listen(port, () => {
    console.log(`Lốc Xoáy Bọt Biển đang chạy tại http://localhost:${port}`);
  });
}
