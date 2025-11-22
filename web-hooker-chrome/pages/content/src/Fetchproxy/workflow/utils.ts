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
