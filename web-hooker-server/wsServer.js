import { WebSocketServer } from 'ws';
import { sendToClient } from './utils.js';

// 管理客户端和 pending 请求
export const clients = new Set();
export const pendingRequests = new Map();

export function createWebSocketServer(server) {
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    console.log('WS client connected');
    clients.add(ws);
    ws.isAlive = true;

    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('message', (message) => {
      let msg;
      try { msg = JSON.parse(message.toString()); } catch { return; }

      // 插件返回的结果
      if (msg.type === 'response' && msg.requestId) {
        const entry = pendingRequests.get(msg.requestId);
        if (entry) {
          clearTimeout(entry.timer);
          pendingRequests.delete(msg.requestId);
          entry.resolve(msg);
        }
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      console.log('WS client disconnected');
    });

    ws.on('error', (err) => {
      clients.delete(ws);
      console.error('WS client error', err);
    });
  });

  // 心跳检测
  setInterval(() => {
    for (const ws of clients) {
      if (!ws.isAlive) {
        ws.terminate();
        clients.delete(ws);
        continue;
      }
      ws.isAlive = false;
      ws.ping(() => {});
    }
  }, 30_000);
}