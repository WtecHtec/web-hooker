const handleTimeout = (delay = 1000 * 60 * 2 ) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve('time_out');
    }, delay);
  });
};
const handleSendBackgroudByFetchProxyBridge = () => {
  const pendingRequests = new Map<string, (response: any) => void>();
  const cachePayload = new Map<string, any>();
  window.addEventListener('message', event => {
    if (event.source !== window) return;
    if (!event.data || event.data.source !== 'web-hooker-extension') return;
    if (event.data.from === 'inject' && event.data.type === 'fetch-request-replay') {
      // 通过  Promise
      console.log("[inject]主动发起请求 fetch-request", pendingRequests)
      if (event.data.requestId && pendingRequests.has(event.data.requestId)) {
        pendingRequests.get(event.data.requestId)?.(event.data);
        pendingRequests.delete(event.data.requestId);
      }
    } else if (event.data.from === 'inject' && event.data.type === 'xhr-intercept-response') {
       
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log(' message bridge from background', message);
    // 转发到前端
    if (!message || message.source !== 'web-hooker-extension') return;
    // 根据类型处理或转发
    if (message.from === 'background' &&  ['fetch-request', 'workflow-request'].includes(message.type)  && message.origin) {
      const requestId = message.requestId || `${Date.now()}-${Math.random()}`;
      if (['workflow-request'].includes(message.type) ) {
        window.sessionStorage.setItem('_webhooker_request_id_', requestId)
      }
      // 使用 Promise 来处理异步的 postMessage 流程
      (async () => {
        const response = await Promise.race([
          handleTimeout(message.type === 'fetch-request' ? 1 : 1000 * 60 * 2),
          new Promise(resolve => {
            pendingRequests.set(requestId, resolve);
            cachePayload.set(requestId, { message: {...message}, result: []} );
            window.postMessage({ ...message, requestId }, message.origin);
          })
        ]);
  
        console.log("response-----", response);
  
        window.sessionStorage.setItem('_webhooker_request_id_', "")
        if (response === 'time_out') {
          sendResponse(null);
        } else {
          sendResponse(response);
        }
      })();
      //   requestPromise.then(response => {
      //     sendResponse(response);
      //   });
      return true
    }

    return false

  
 
  });
};

export default handleSendBackgroudByFetchProxyBridge;
