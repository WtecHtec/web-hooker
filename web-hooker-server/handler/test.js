import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
// import base64 from "base64-js"; // npm install base64-js
// import os from "os";

// ----------------- 配置数据示例 -----------------
const cachedScripts = ["script1", "script2"];
const cachedDPL = "dpl_value";
const navigatorKey = ["navigator_key_1", "navigator_key_2"];
const documentKey = ["document_key_1", "document_key_2"];
const windowKey = ["window_key_1", "window_key_2"];
const cores = [4, 8, 16];

// ----------------- 常量 -----------------
const MAX_ITERATION = 500000;

// ----------------- 获取时间字符串 -----------------
function getParseTime() {
  const now = new Date();
  const offset = -5 * 60; // GMT-5
  const est = new Date(now.getTime() + offset * 60 * 1000);
  return est.toDateString() + " " + est.toTimeString().split(" ")[0] + " GMT-0500 (Eastern Standard Time)";
}

// ----------------- 构建 config -----------------
function getConfig(userAgent) {
  const config = [
    [1920 + 1080, 2560 + 1440, 1920 + 1200, 2560 + 1600][Math.floor(Math.random() * 4)],
    getParseTime(),
    4294705152,
    0,
    userAgent,
    cachedScripts.length ? cachedScripts[Math.floor(Math.random() * cachedScripts.length)] : "",
    cachedDPL,
    "en-US",
    "en-US,es-US,en,es",
    0,
    navigatorKey[Math.floor(Math.random() * navigatorKey.length)],
    documentKey[Math.floor(Math.random() * documentKey.length)],
    windowKey[Math.floor(Math.random() * windowKey.length)],
    performance.now(),
    uuidv4(),
    "",
    cores[Math.floor(Math.random() * cores.length)],
    Date.now() - performance.now(),
  ];
  return config;
}

// ----------------- SHA3-512 哈希 -----------------
function sha3_512_hash(input) {
  return crypto.createHash("sha3-512").update(input).digest();
}

// ----------------- generate_answer -----------------
function generateAnswer(seed, diff, config) {
  const diffLen = diff.length / 2; // 每个字节两个 hex
  const seedBuffer = Buffer.from(seed);

  const staticPart1 = Buffer.from(JSON.stringify(config.slice(0, 3)).slice(0, -1) + ",");
  const staticPart2 = Buffer.from("," + JSON.stringify(config.slice(4, 9)).slice(1, -1) + ",");
  const staticPart3 = Buffer.from("," + JSON.stringify(config.slice(10)).slice(1));

  const targetDiff = Buffer.from(diff, "hex");

  for (let i = 0; i < MAX_ITERATION; i++) {
    const dynamicJsonI = Buffer.from(String(i));
    const dynamicJsonJ = Buffer.from(String(i >> 1));

    const finalBytes = Buffer.concat([staticPart1, dynamicJsonI, staticPart2, dynamicJsonJ, staticPart3]);
    const baseEncode = Buffer.from(finalBytes).toString("base64");

    const hashValue = sha3_512_hash(Buffer.concat([seedBuffer, Buffer.from(baseEncode)]));
    if (hashValue.slice(0, diffLen).compare(targetDiff) <= 0) {
      return [baseEncode, true];
    }
  }

  // 超过 MAX_ITERATION 返回默认值
  return ["wQ8Lk5FbGpA2NcR9dShT6gYjU7VxZ4D" + Buffer.from(`"${seed}"`).toString("base64"), false];
}

// ----------------- get_requirements_token -----------------
function getRequirementsToken(config) {
  const seed = Math.random().toString();
  const diff = "0fffff"; // 难度
  const [solution, found] = generateAnswer(seed, diff, config);
  return "gAAAAAC" + solution;
}

// ----------------- get_pow_token -----------------
export function getPowToken() {
  const config = getConfig("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36");
  return getRequirementsToken(config);
}

// ----------------- 测试 -----------------
console.log(getPowToken());