import { v4 as uuidv4 } from 'uuid';

// 生成 requestId
export function genRequestId() {
  return uuidv4();
}

// 安全发送 JSON 对象到 ws 客户端
export function sendToClient(ws, obj) {
  try {
    ws.send(JSON.stringify(obj));
  } catch (e) {
    console.error('sendToClient error', e);
  }
}