import { fireInputEvents, retryWrapper, setElementValue, sleep, waitForElement } from "./utils";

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