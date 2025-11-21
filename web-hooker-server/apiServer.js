import express from 'express';
import { clients, pendingRequests } from './wsServer.js';
import { genRequestId, sendToClient } from './utils.js';

export function createApiServer(app, port = 3000) {
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/proxy', async (req, res) => {
    try {
      if (clients.size === 0) {
        return res.status(503).json({ error: 'no ws clients connected' });
      }

       // credentials:  omit\same-origin\include
      const { method = 'GET', url, headers = {}, body = null, optionurl = '', sourceid, options, payload = {} } = req.body;
      if (!url || !sourceid) return res.status(400).json({ error: 'missing url or sourceid' });

      const requestId = genRequestId();

       console.log("代理:::", requestId)
      const promise = new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pendingRequests.delete(requestId);
          reject(new Error('timeout'));
        }, 30_000);
        pendingRequests.set(requestId, { resolve, reject, timer });
      });

      // 简单策略：选择第一个客户端
      const targetWs = clients.values().next().value;
      let newUrl = url;
      const { apisource } = payload || {}
      if (apisource === 'ebk') {
        const { _fxpcqlniredt } =  payload || {}
        newUrl =   `${url}?_fxpcqlniredt=${_fxpcqlniredt}&x-traceID=${_fxpcqlniredt}-${new Date().getTime()}-${Math.floor(1e7 * Math.random())}`;
      }
      sendToClient(targetWs, {
        type: 'request',
        requestId,
        payload: { method, url: newUrl, headers, body, optionurl, sourceid, options }
      });

      const result = await promise;
      res.json({ ok: true, data: result });

    } catch (err) {
      console.error('/api/proxy error', err);
      res.status(500).json({ error: err.message || 'internal error' });
    }
  });

  app.get('/status', (req, res) => {
    console.log("测试")
    res.json({ clients: clients.size });
  });


}