

const handleSendBackgroudByInject = () => {
    window.addEventListener("message", (event) => {
        if (event.source !== window) return;
        if (!event.data || event.data.source !== "web-hooker-extension") return;
        if (event.data.from === "inject")  {
            // 转发到扩展后台
            chrome.runtime.sendMessage(event.data);
        }  
        
    });

    chrome.runtime.onMessage.addListener(message => {
        console.log(" message bridge from background", message)
        // 转发到前端
        if (!message || message.source !== "web-hooker-extension") return;
        // 根据类型处理或转发
        if (message.from === "background") {
            // 转发到前端
            window.postMessage(message, "*");
        }
    });
}

export default handleSendBackgroudByInject
