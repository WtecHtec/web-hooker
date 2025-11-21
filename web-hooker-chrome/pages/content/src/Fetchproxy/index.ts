

async function reRequestFetch({ method, url, headers, body, options }, requestId) {
    try {
        console.log(" method, url, headers, body",  method, url, headers, body)
        const fetchOptions: RequestInit = {
            method,
            headers: headers ? { ...headers } : undefined,
            body: body || undefined,
            ...options,
        };

        const response = await fetch(url, fetchOptions);
        
        console.log("response:", response)
        // clone 响应体，防止消费掉
        const text = await response.clone().text();

        console.log('主动请求 fetch 结果:', {
            status: response.status,
            body: text
        });

        // 发送到 content 转发
        window.postMessage({
            source: "web-hooker-extension",
            type: "fetch-request-replay",
            from: "inject",
            to: "background",
            requestId,
            payload: {
                method,
                url,
                body: body,
                status: response.status,
                response: text
            }
        });

        return response;
    } catch (err) {
        console.error('fetch 请求失败:', err);
        window.postMessage({
            source: "web-hooker-extension",
            type: "fetch-request-replay",
            from: "inject",
            to: "background",
            error: err,
            requestId,
            payload: null
        });
        return null;
    }
}

/**
 *  触发 fetch 请求
 */
const handleSendBackgroudByFecthproxy = () => {
    if ((window as any)._web_hooker_fetchproxy_js_added) return;
    (window as any)._web_hooker_fetchproxy_js_added = true
    console.log("注入 fetch-request iife")
    window.addEventListener("message", (event) => {
        if (event.source !== window) return;
        if (!event.data || event.data.source !== "web-hooker-extension") return;

        if (event.data?.from === "background" && event.data?.type === "fetch-request") {
            console.log("event.data.payload:::", event.data.payload)
            reRequestFetch(event.data.payload, event.data.requestId);
        }
    });
}

export default handleSendBackgroudByFecthproxy