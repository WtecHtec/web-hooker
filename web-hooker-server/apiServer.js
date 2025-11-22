import express from 'express';
import { clients, pendingRequests } from './wsServer.js';
import { genRequestId, sendToClient } from './utils.js';
import { ProofTokenSolver } from './handler/gpt/proofTokenSolver.js'
export function createApiServer(app, port = 3000) {
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/proxy', async (req, res) => {
    try {
      if (clients.size === 0) {
        return res.status(503).json({ error: 'no ws clients connected' });
      }
      // mode: 模式：custom（请求模式）intercept(拦截模式【需要配置intercept】) openpage (主动打开tab标签， sourceid 可以为空)
      // method: 请求类型
      // url: 发起请求
      // optionurl: 获取指定的接口的 body\header\method
      // headers: 请求表头
       // options : { mode: cors\no-cors\same-origin, credentials:  omit\same-origin\include } fetch请求 options 参数设置
       // payload : { string: any } 其他业务处理
       // sourceid ： tab id
       // intercept: {
       //  urls: [{}], // 拦截urls  [{ value: '', url: "", regexp: ""}]
       //  workflow: [{}] // 操作流 
       // }  
       // targeturl: 目标url
      const { mode = 'custom', method = 'GET', url, headers = {}, body = null, optionurl = '', sourceid, options, payload = {}, intercept = {}, targeturl = '' } = req.body;
      if (['custom', 'intercept'].includes(mode)  && !sourceid) return res.status(400).json({ error: 'missing  sourceid' });
      if (mode === 'custom' && !url) return res.status(400).json({ error: 'missing url ' });
      if (mode === 'intercept' && (!intercept || !Array.isArray(intercept.workflow) || !Array.isArray(intercept.urls))) {
        return res.status(400).json({ error: 'error param: intercept ' });
      }
      if (mode === 'openpage' && !targeturl) { 
        return res.status(400).json({ error: 'error param: targeturl ' });
      }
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
      // 特殊额外的处理
      if (apisource === 'ebk') {
        const { _fxpcqlniredt } =  payload || {}
        newUrl =   `${url}?_fxpcqlniredt=${_fxpcqlniredt}&x-traceID=${_fxpcqlniredt}-${new Date().getTime()}-${Math.floor(1e7 * Math.random())}`;
      }
      sendToClient(targetWs, {
        type: 'request',
        requestId,
        payload: { method, url: newUrl, headers, body, optionurl, sourceid, options, ...req.body }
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