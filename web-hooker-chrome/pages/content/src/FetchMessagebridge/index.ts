const handleTimeout = () => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve('time_out');
    }, 1000 * 60);
  });
};
const handleSendBackgroudByFetchProxyBridge = () => {
  const pendingRequests = new Map<string, (response: any) => void>();
  window.addEventListener('message', event => {
    console.log('handleSendBackgroudByFetchProxyBridge message bridge from inject', event);
    if (event.source !== window) return;
    if (!event.data || event.data.source !== 'web-hooker-extension') return;
    if (event.data.from === 'inject' && event.data.type === 'fetch-request-replay') {
      // 通过  Promise
      console.log("激活 promise 触发", pendingRequests)
      if (event.data.requestId && pendingRequests.has(event.data.requestId)) {
        pendingRequests.get(event.data.requestId)?.(event.data);
        pendingRequests.delete(event.data.requestId);
      }
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log(' message bridge from background', message);
    // 转发到前端
    if (!message || message.source !== 'web-hooker-extension') return;
    // 根据类型处理或转发
    if (message.from === 'background' && message.type === 'fetch-request' && message.origin) {
      const requestId = `${Date.now()}-${Math.random()}`;

      // 使用 Promise 来处理异步的 postMessage 流程
      (async () => {
        const response = await Promise.race([
          handleTimeout(),
          new Promise(resolve => {
            pendingRequests.set(requestId, resolve);
            window.postMessage({ ...message, requestId }, message.origin);
          })
        ]);
  
        console.log("response-----", response);
  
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
