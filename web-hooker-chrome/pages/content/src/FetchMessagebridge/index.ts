const handleTimeout = () => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve('time_out');
    }, 1000 * 60 * 2);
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
        if (event.data.requestId && pendingRequests.has(event.data.requestId) && cachePayload.has(event.data.requestId)) {
            const  { message, result } = cachePayload.get(event.data.requestId);
            const { url } = event.data.payload
            console.log("[inject]主动发起请求 workflow", event.data,  message, result)

            message.payload.intercept.urls.forEach(item => {
                const { url: itemUrl, value, regexp } = item
                if (regexp) {
                    try {
                        if (new RegExp(regexp).test(url))  {
                            result.push({
                                value,
                                reponse: event.data.payload
                            })
                        }
                    } catch(err) {
                        result.push({
                            value,
                            error: err,
                        })
                    }
                } else if (itemUrl === url) {
                    result.push({
                        value,
                        reponse: event.data.payload
                    })
                }
            })
            cachePayload.set(event.data.requestId, { message, result});

            if (result.length >= message.payload.intercept.urls.length) {
                pendingRequests.get(event.data.requestId)?.(result);
                pendingRequests.delete(event.data.requestId);
                cachePayload.delete(event.data.requestId);
            } 
            
        }
    }
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log(' message bridge from background', message);
    // 转发到前端
    if (!message || message.source !== 'web-hooker-extension') return;
    // 根据类型处理或转发
    if (message.from === 'background' &&  ['fetch-request', 'workflow-request'].includes(message.type)  && message.origin) {
      const requestId = `${Date.now()}-${Math.random()}`;
      if (['workflow-request'].includes(message.type) ) {
        window.sessionStorage.setItem('_webhooker_request_id_', requestId)
      }
      // 使用 Promise 来处理异步的 postMessage 流程
      (async () => {
        const response = await Promise.race([
          handleTimeout(),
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
