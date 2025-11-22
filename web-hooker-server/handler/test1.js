import fetch from "node-fetch"; // npm i node-fetch@3
import { v4 as uuidv4 } from "uuid";
import { getPowToken } from "./test.js"; // 你实现的 POW 模块

// ----------------- 全局变量 -----------------
let currentParameters = null;

// ----------------- 生成唯一 ID -----------------
function generateId() {
  return uuidv4();
}

// ----------------- 构建 payload -----------------
function generatePayload(data, flow) {
  data.id = generateId();
  data.flow = flow;
  return JSON.stringify(data);
}

// ----------------- 请求 requirements -----------------
async function fetchRequirements(flow, powToken) {
  const maxRetries = 3;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch("https://chatgpt.com/backend-api/sentinel/req", {
        method: "POST",
        body: generatePayload({ p: powToken }, flow),
        headers: {
          "Content-Type": "application/json",
        },
      });

      const result = await response.json();
      return [result, true];
    } catch (err) {
      if (attempt >= maxRetries - 1) {
        return [generatePayload({ e: err.message }, flow), false];
      }
    }
  }
}

// ----------------- 刷新 token -----------------
export async function refreshToken(flow) {
  const powToken = await getPowToken(); // Node 版 POW
  const [response, success] = await fetchRequirements(flow, powToken);

  if (!success) return response;

  try {
    const payload = generatePayload(
      {
        p: powToken,
        t: response?.turnstile?.dx || "",
        c: response?.token,
      },
      flow
    );
    return payload;
  } catch (err) {
    return generatePayload({ e: err.message, p: powToken }, flow);
  }
}

// ----------------- 获取 Sentinel Token -----------------
export async function getSentinelToken() {
  const flow = "sora_create_task";
  const token = await refreshToken(flow);
  return token; // 可直接用于 'OpenAI-Sentinel-Token' header
}

// ----------------- 测试 -----------------
if (import.meta.url === process.argv[1] || import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    const token = await getSentinelToken();
    console.log(token);
  })();
}