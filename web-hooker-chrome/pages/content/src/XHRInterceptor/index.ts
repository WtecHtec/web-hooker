

const XHRInterceptor = () => {
    // 先判断是否已经注入过
    if (!(window as any)._webhooker_xhr_interceptor_js_added) {
        console.log('[CEB] XHRInterceptor loaded');
        (window as any)._webhooker_xhr_interceptor_js_added = true;

        // ---------- 拦截 fetch ----------
        const originalFetch = window.fetch;
        window.fetch = async function (input: RequestInfo, init?: RequestInit) {
            const url = typeof input === 'string' ? input : input.url;
            const method = init?.method || 'GET';
            const body = init?.body;
            // 等待原始请求
            const response = await originalFetch.apply(this, arguments);
            try {
                // 必须 clone，否则 body 会被消费掉
                const responseClone = response.clone();
                const text = await responseClone.text();

                // 发消息给 background
                window.postMessage({
                    source: "web-hooker-extension",
                    type: "xhr-intercept-response",
                    from: "inject",
                    to: "background",
                    payload: {
                        url,
                        method,
                        body,
                        status: response.status,
                        headers: Object.fromEntries(response.headers.entries()),
                        responseText: text,
                    }
                });
            } catch (err) {
                console.error("读取 response 失败", err);
            }

            return response;
        };

        // ---------- 拦截 XMLHttpRequest ----------
        const OriginalXHR = window.XMLHttpRequest;
        class XHRInterceptor extends OriginalXHR {
            private _method: string | null = null;
            private _url: string | null = null;
            private _requestBody: any = null;
    
            open(method: string, url: string | URL) {
                this._method = method;
                this._url = typeof url === "string" ? url : url.toString();
                return super.open(method, url);
            }
    
            send(body?: Document | XMLHttpRequestBodyInit | null) {
                this._requestBody = body; 
    
                this.addEventListener("load", () => {
                    window.postMessage({
                        source: "web-hooker-extension",
                        type: "xhr-intercept-response",
                        from: "inject",
                        to: "background",
                        payload: {
                            method: this._method,
                            url: this._url,
                            requestBody: this._requestBody,
                            response: this.response,
                            status: this.status,
                            headers: this.getAllResponseHeaders()
                        }
                    });
                });
    
                return super.send(body);
            }
        }
        window.XMLHttpRequest = XHRInterceptor as any;
    }
}


export default XHRInterceptor