

/* ------------------ 通用 Sleep ------------------ */
export const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ------------------ 等待元素 ------------------ */
export function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const interval = 100;
    let elapsed = 0;
    const timer = setInterval(() => {
      const el = document.querySelector(selector);
      if (el) {
        clearInterval(timer);
        resolve(el);
      }
      elapsed += interval;
      if (elapsed >= timeout) {
        clearInterval(timer);
        reject(`元素 ${selector} 超时`);
      }
    }, interval);
  });
}

/* ------------------ Input Setter（兼容 React/Vue） ------------------ */
export function setElementValue(el, value) {
  const prototype = Object.getPrototypeOf(el);
  const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
  const setter = descriptor?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
}

export function fireInputEvents(el) {
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
  el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
}

/* ------------------ 重试封装 ------------------ */
export async function retryWrapper(fn, limit) {
  let attempt = 0;
  while (attempt < limit) {
    try {
      return await fn();
    } catch (e) {
      attempt++;
      if (attempt >= limit) throw e;
      await sleep(200);
    }
  }
}


export async function doFocus(step) {
    const { selector, retry = 3, timeout = 5000 } = step;
    await retryWrapper(async () => {
      const el = await waitForElement(selector, timeout) as any;
      el.scrollIntoView({ behavior: "smooth", block: "center" });

      el.dispatchEvent(new Event("mousedown", { bubbles: true }));
      el.dispatchEvent(new Event("focus", { bubbles: true }));
      el.focus();
      el.click();
    }, retry);
  }

export  async function doInput(step) {
    const { selector, value, retry = 3, timeout = 5000, mode = "type", speed = 40 } = step;

    await retryWrapper(async () => {
      const el = await waitForElement(selector, timeout) as any;

      el.focus();
      el.click();

      if (mode === "set") {
        setElementValue(el, value);
        fireInputEvents(el);
      } else if (mode === 'inner_text') {
        el.innerText = value
        fireInputEvents(el);
      } else {
        el.value = "";
        for (const ch of value) {
          setElementValue(el, el.value + ch);
          fireInputEvents(el);
          await sleep(speed);
        }
      }
    }, retry);
  }

  export async function doClick(step) {
    const { selector, retry = 3, timeout = 5000 } = step;

    await retryWrapper(async () => {
      const el = await waitForElement(selector, timeout) as any;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.click();
      el.dispatchEvent(new Event("click", { bubbles: true }));
    }, retry);
  }


 export async function doPaste(step) {
    const { selector, value, timeout = 5000, retry = 3 } = step ;

    await retryWrapper(async () => {
      const el = await waitForElement(selector, timeout) as any;
      el.focus();

      // 粘贴事件
      const evt = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      });
      evt.clipboardData.setData("text/plain", value);
      el.dispatchEvent(evt);

      setElementValue(el, value);
      fireInputEvents(el);
    }, retry);
  }

async function runWorkflow(steps) {
    for (const step of steps) {
      if (step.delay) await sleep(step.delay);
  
      switch (step.type) {
        case 'focus':
          await doFocus(step);
          break;
        case 'input':
          await doInput(step);
          break;
        case 'click':
          await doClick(step);
          break;
        case 'paste':
          await doPaste(step);
          break;
      }
    }
  }
  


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
            console.log("[content] fetch-request event.data.payload ----", event.data.payload)
            reRequestFetch(event.data.payload, event.data.requestId);
        } else if (event.data?.from === "background" && event.data?.type === "workflow-request") {
            const  { workflow } = event.data?.payload?.intercept;
            console.log("[content] workflow-request ----",event.data )
            runWorkflow(workflow);
        }
    });
}

export default handleSendBackgroudByFecthproxy