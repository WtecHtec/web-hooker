

const sendResponseData = (url, method, body, response, headersObj) => {
  window.postMessage(
    {
      source: 'web-hooker-extension',
      type: 'xhr-intercept-response',
      from: 'inject',
      to: 'background',
      requestId: window.sessionStorage.getItem('_webhooker_request_id_') || null,
      payload: {
        url,
        method,
        body,
        response: response,
        headers: headersObj,
      },
    },
    window.location.origin,
  );
};

const XHRInterceptor = () => {
  // 先判断是否已经注入过
  //   if (!(window as any)._webhooker_xhr_interceptor_js_added) {
  //     console.log('[CEB] XHRInterceptor loaded');
  //     (window as any)._webhooker_xhr_interceptor_js_added = true;

  //     // ---------- 拦截 fetch ----------
  //     const originalFetch = window.fetch;
  //     window.fetch = async function (input: RequestInfo, init?: RequestInit) {
  //       const url = typeof input === 'string' ? input : input.url;
  //       const method = init?.method || 'GET';
  //       const body = init?.body;
  //       // 等待原始请求
  //       const response = await originalFetch.apply(this, arguments);
  //       try {
  //         // 必须 clone，否则 body 会被消费掉
  //         const responseClone = response.clone();
  //         const text = await responseClone.text();
  //         const headersObj = {};
  //         responseClone.headers.forEach((v, k) => {
  //           headersObj[k] = v;
  //         });

  //         // 发消息给 background
  //         window.postMessage(
  //           {
  //             source: 'web-hooker-extension',
  //             type: 'xhr-intercept-response',
  //             from: 'inject',
  //             to: 'background',
  //             payload: {
  //               url,
  //               method,
  //               body,
  //               status: response.status,
  //               headers: headersObj,
  //               responseText: text,
  //             },
  //           },
  //           window.location.origin,
  //         );
  //       } catch (err) {
  //         console.error('读取 response 失败', err);
  //       }

  //       return response;
  //     };

  //     // ---------- 拦截 XMLHttpRequest ----------
  //     const OriginalXHR = window.XMLHttpRequest;
  //     class XHRInterceptor extends OriginalXHR {
  //       private _method: string | null = null;
  //       private _url: string | null = null;
  //       private _requestBody: any = null;

  //       open(method: string, url: string | URL) {
  //         this._method = method;
  //         this._url = typeof url === 'string' ? url : url.toString();
  //         return super.open(method, url);
  //       }

  //       send(body?: Document | XMLHttpRequestBodyInit | null) {
  //         this._requestBody = body;
  //         const rawHeaders = this.getAllResponseHeaders();
  //         const headersObj = parseXHRHeaders(rawHeaders); // ✅ 转 JSON

  //         this.addEventListener('load', () => {
  //           window.postMessage(
  //             {
  //               source: 'web-hooker-extension',
  //               type: 'xhr-intercept-response',
  //               from: 'inject',
  //               to: 'background',
  //               payload: {
  //                 method: this._method,
  //                 url: this._url,
  //                 body: this._requestBody,
  //                 response: this.response,
  //                 status: this.status,
  //                 headers: headersObj,
  //               },
  //             },
  //             window.location.origin,
  //           );
  //         });

  //         return super.send(body);
  //       }
  //     }
  //     window.XMLHttpRequest = XHRInterceptor as any;
  //   }

  if (!(window as any)._webhooker_xhr_interceptor_js_added) {
    console.log('未检测到宿主XHR拦截器，使用直接拦截模式');

    // 拦截XHR - 原有逻辑
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;
    const originalXHRSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;

    XMLHttpRequest.prototype.open = function (method, ...args) {
      const url = args[0];
      this._url = url;
      this._method = method;
      this._requestHeaders = this._requestHeaders || {};
      return originalXHROpen.apply(this, [method, ...args] as any);
    };

    XMLHttpRequest.prototype.setRequestHeader = function (header, value) {
      this._requestHeaders = this._requestHeaders || {};
      this._requestHeaders[header] = value;
      return originalXHRSetRequestHeader.apply(this, [header, value]);
    };

    XMLHttpRequest.prototype.send = function (body) {
      this._body = body;
      this._method = this._method || 'POST';

      this.addEventListener('load', function () {
        try {
          if (this.status >= 200 && this.status < 300) {
            let responseData;

            try {
              if (this.responseType === 'json') {
                responseData = this.response;
              } else if (this.responseText) {
                responseData = JSON.parse(this.responseText);
              }
            } catch (e) {
              sendResponseData(this._url, this._method, this._body, { code: this.status }, this._requestHeaders);
              return;
            }

            sendResponseData(this._url, this._method, this._body, responseData, this._requestHeaders);
          } else {
            sendResponseData(this._url, this._method, this._body, { code: this.status }, this._requestHeaders);
          }
        } catch (error) {
          sendResponseData(this._url, this._method, this._body, { code: this.status || 0 }, this._requestHeaders);
        }
      });

      return originalXHRSend.apply(this, [body]);
    };

    // 拦截Fetch - 保持原有逻辑
    const originalFetch = window.fetch;
    window.fetch = async function (input, init) {
      const url = typeof input === 'string' ? input : (input as Request).url || (input as URL).href;
      const method = init?.method || (input instanceof Request ? input.method : 'GET');
      // 将 Headers 对象转换为普通对象以便序列化
      const headers = {};
      if (init?.headers) {
        if (init.headers instanceof Headers) {
          init.headers.forEach((value, key) => {
            headers[key] = value;
          });
        } else {
          Object.assign(headers, init.headers);
        }
      }

      let body = '';
      try {
        const requestBody =
          init?.body ||
          (input instanceof Request
            ? await input
                .clone()
                .text()
                .catch(() => '')
            : '');
        body = typeof requestBody === 'string' ? requestBody : JSON.stringify(requestBody) || '';
      } catch (e) {
        console.error('error', '获取fetch请求体失败:', e);
      }

      // 调用原始fetch
      const response = await originalFetch(input, init);
      const clonedResponse = response.clone();

      if (!response.body || !response.body.getReader) {
        // 处理响应
        clonedResponse
          .text()
          .then(text => {
            try {
              const responseData = JSON.parse(text);
              sendResponseData(url, method, body, responseData, headers);
            } catch (e) {
              sendResponseData(url, method, body, { code: response?.status || 0 }, headers);
            }
          })
          .catch(err => {
            sendResponseData(
              url,
              method,
              body,
              {
                code: 0,
                error: err?.message || '网络连接失败，请检查网络后重试',
              },
              headers,
            );
          });

        return response;
      }

      const reader = clonedResponse.body.getReader();

      const stream = new ReadableStream({
        start(controller) {
          let fullValue = ''; // 🔥拼接 SSE 最终 value

          function read() {
            reader.read().then(({ done, value }) => {
              if (done) {
                // 🔥🔥 SSE 完整结束 —— 发送最终结果
                sendResponseData(
                  url,
                  method,
                  body,
                  {
                    type: 'web_hooker_fetch_sse_response',
                    data: fullValue,
                  },
                  headers,
                );
                controller.close();
                return;
              }

              // 解码 chunk 为文本
              const chunkText = new TextDecoder().decode(value);

              fullValue += chunkText; // 拼接最终结果

              controller.enqueue(value);
              read();
            });
          }

          read();
        },
      });

      // 返回包装后的流，不影响宿主
      return new Response(stream, {
        status: clonedResponse.status,
        statusText: clonedResponse.statusText,
        headers: clonedResponse.headers,
      });
    };

    (window as any)._webhooker_xhr_interceptor_js_added = true;
  }
};

export default XHRInterceptor;
