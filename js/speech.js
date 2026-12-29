// 语音朗读模块：朗读文本由 FOODS 同一行对象派生，默认系统语音、零音频文件（A13）
import { COLUMNS } from "./data.js?v=1.4";

// 常见系统中文音色的中文显示名；未列出的保留系统原名
const VOICE_ALIAS = [
  [/huihui/i, "慧慧（女声）"], [/kangkang/i, "康康（男声）"], [/yaoyao/i, "瑶瑶（女声）"],
  [/tingting/i, "婷婷（女声）"], [/meijia/i, "美佳（女声）"], [/sinji/i, "新怡（女声）"],
  [/xiaoxiao/i, "晓晓（女声）"], [/yunxi/i, "云希（男声）"], [/yunyang/i, "云扬（男声）"]
];
const UNIT_ZH = {
  g: "克", kg: "千克", mg: "毫克", μg: "微克", ml: "毫升", l: "升",
  kcal: "千卡", kj: "千焦", iu: "国际单位"
};
const FRACTION_ZH = {
  "1/2": "二分之一", "1/3": "三分之一", "2/3": "三分之二",
  "1/4": "四分之一", "3/4": "四分之三", "1/5": "五分之一"
};

function fractionZh(s) {
  const [a, b] = s.split("/").map(x => x.trim());
  return FRACTION_ZH[a + "/" + b] || (a + " 分之 " + b);
}

// 朗读前文本规范化：只影响语音，表格展示与 CSV 导出保留原文
export function normalizeForSpeech(s) {
  return String(s == null || s === "" ? "未收录" : s)
    .replace(/(\d+)\s*[-–—~～]\s*次年\s*(\d+)\s*月/g, "$1 月至次年 $2 月")
    .replace(/(\d+\s*\/\s*\d+)\s*[-–—~～]\s*(\d+\s*\/\s*\d+)/g, (m, a, b) => fractionZh(a) + " 至 " + fractionZh(b))
    .replace(/(\d+(?:\.\d+)?)\s*[%％]\s*[-–—~～]\s*(\d+(?:\.\d+)?)\s*[%％]/g, "百分之 $1 至百分之 $2")
    .replace(/(\d+(?:\.\d+)?)\s*[-–—~～]\s*(\d+(?:\.\d+)?)\s*[%％]/g, "百分之 $1 至百分之 $2")
    .replace(/(\d+(?:\.\d+)?)\s*[-–—~～]\s*(\d+(?:\.\d+)?)/g, "$1 至 $2")
    .replace(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g, (m, a, b) => FRACTION_ZH[a + "/" + b] || (a + " 分之 " + b))
    .replace(/(\d+(?:\.\d+)?)\s*([a-zA-Z]+)/g, (m, n, u) => n + " " + (UNIT_ZH[u.toLowerCase()] || u))
    .replace(/(\d+(?:\.\d+)?)\s*[%％]/g, "百分之 $1")
    .replace(/β-/g, "贝塔").replace(/α-/g, "阿尔法")
    .replace(/γ-/g, "伽马").replace(/ω-/g, "欧米伽")
    .replace(/vs/g, "与").replace(/PM2\.5/g, "细颗粒物")
    .replace(/\s+/g, " ").trim();
}

// 按 9 列顺序拼装朗读文本，缺失显式读「未收录」
export function buildSpeechText(row) {
  const parts = COLUMNS.map(c => {
    const v = row[c.key];
    return c.label.replace(/\s*\/\s*/g, "或") + "：" + (v == null || v === "" ? "未收录" : v);
  });
  return normalizeForSpeech(parts.join("。") + "。");
}

export function voiceLabel(v) {
  for (const [re, label] of VOICE_ALIAS) if (re.test(v.name)) return label;
  return v.name;
}

export function getChineseVoices() {
  if (!("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices().filter(v => /^zh/i.test(v.lang));
}

export function createSpeechController({ onChange = () => {} } = {}) {
  const supported = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
  let voices = [];
  let current = null;
  let paused = false;
  let finished = false;
  let rate = 1;
  let voiceName = "";
  try { voiceName = localStorage.getItem("diet-guide-voice") || ""; } catch (e) { /* 隐私模式忽略 */ }

  function loadVoices() {
    voices = getChineseVoices();
    if (voiceName && !voices.some(v => v.name === voiceName)) voiceName = "";
    onChange(snapshot());
  }
  function snapshot() {
    return { supported, isIos, voices, voiceName, rate, current, paused, finished };
  }
  function cancel() {
    try { if (supported) window.speechSynthesis.cancel(); } catch (e) { /* 忽略 */ }
  }
  function speak(row) {
    if (current && current.name === row.name && !finished) { stop(); return; }
    if (!supported) {
      current = row; paused = false; finished = false;
      onChange(snapshot());
      return;
    }
    cancel();
    current = row; paused = false; finished = false;
    const text = buildSpeechText(row);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "zh-CN";
    u.rate = rate;
    const v = voices.find(x => x.name === voiceName);
    if (v) u.voice = v;
    u.onend = () => { if (current && current.name === row.name) { finished = true; paused = false; onChange(snapshot()); } };
    try { window.speechSynthesis.speak(u); } catch (e) { /* 引擎异常时仅显示提示 */ }
    onChange(snapshot());
  }
  function stop() {
    current = null; paused = false; finished = false;
    cancel();
    onChange(snapshot());
  }
  function togglePause() {
    if (!current) return;
    if (isIos) {
      const row = current;
      stop();
      // 停止后从头播放：iOS 的 pause()/resume() 不可靠，故降级
      speak(row);
      return;
    }
    paused = !paused;
    try {
      if (supported) paused ? window.speechSynthesis.pause() : window.speechSynthesis.resume();
    } catch (e) { /* 忽略 */ }
    onChange(snapshot());
  }
  function setRate(v) {
    rate = Number(v) || 1;
    const row = current;
    if (row) { stop(); speak(row); }
    else onChange(snapshot());
  }
  function setVoice(name) {
    voiceName = voices.some(v => v.name === name) ? name : "";
    try { localStorage.setItem("diet-guide-voice", voiceName); } catch (e) { /* 忽略 */ }
    const row = current;
    if (row) { stop(); speak(row); }
    else onChange(snapshot());
  }

  if (supported) {
    loadVoices();
    if ("addEventListener" in window.speechSynthesis) {
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }
  }
  return { supported, isIos, loadVoices, snapshot, speak, stop, togglePause, setRate, setVoice };
}
