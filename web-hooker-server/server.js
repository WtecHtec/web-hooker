import http from 'http';
import express from 'express';
import { createWebSocketServer } from './wsServer.js';
import { createApiServer } from './apiServer.js';

const HTTP_PORT = 3000;
const app = express(); // 创建 express app
const server = http.createServer(app); // 挂载 express app

createWebSocketServer(server);
createApiServer(app, HTTP_PORT);
server.listen(HTTP_PORT, () => console.log(`HTTP + WS running on port ${HTTP_PORT}`));