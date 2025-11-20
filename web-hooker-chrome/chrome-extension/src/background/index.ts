import 'webextension-polyfill';
import { exampleThemeStorage } from '@extension/storage';

// exampleThemeStorage.get().then(theme => {
//   console.log('theme', theme);
// });

console.log('Background loaded');
console.log("Edit 'chrome-extension/src/background/index.ts' and save to reload.");



chrome.action.onClicked.addListener(async (tab) => {
  await chrome.sidePanel.open({ tabId: tab.id });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // 页面刚开始加载
  if (changeInfo.status === 'loading') {
    chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",             // 注入到页面主世界（必须）
      files: ["/content/xhrinterceptor.iife.js", "/content/fetchproxy.iife.js"],
      injectImmediately: true    // 在 document_start 执行
    });
  }
});


let fetchstatus = false
chrome.runtime.onMessage.addListener((msg, sender) => {
  console.log("background 收到消息:", msg);

  if (msg?.type === 'xhr-intercept-response') {
    const { url, method, body, status, headers, responseText } = msg.payload;
    if (!fetchstatus && url.includes('https://api.juejin.cn/user_api/v1/quality_user/rank')) {
      console.log("尝试主动请求接口",)
      if (sender?.tab?.id) {
        fetchstatus = true
        console.log("尝试主动请求接口", sender.tab.id)

        chrome.tabs.sendMessage(sender.tab.id, {
          source: 'web-hooker-extension',
          from: 'background',
          type: 'fetch-request',
          payload: {
            method,
            url,
            headers,
            body
          }
        })


      }

    }
  }

});