

const handleSendBackgroudByInject = () => {
    window.addEventListener("message", (event) => {
        if (event.source !== window) return;
        if (!event.data || event.data.source !== "web-hooker-extension") return;
        if (event.data.from === "inject" && event.data.type === 'xhr-intercept-response')  {
            // 转发到扩展后台
            chrome.runtime.sendMessage(event.data);
        }  
    });
}

export default handleSendBackgroudByInject
