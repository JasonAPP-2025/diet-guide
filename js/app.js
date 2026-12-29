import {
  VERSION, CATEGORIES, SEASONS, CATEGORY_CLASS, COLUMNS, SOURCES,
  FOODS, termsOf, getFilteredRows, toCsv
} from "./data.js?v=1.4";
import {
  createSpeechController, voiceLabel, buildSpeechText
} from "./speech.js?v=1.4";

const state = { cat: "全部", season: "全部", kw: "" };
const FOOD_BY_NAME = new Map(FOODS.map(r => [r.name, r]));
const $ = id => document.getElementById(id);
let deferredPrompt = null;
let waitingWorker = null;
let reloading = false;

function esc(s) {
  return String(s == null ? "未收录" : s).replace(/[&<>"]/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function hl(text, terms) {
  let out = esc(text);
  for (const t of terms) {
    const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    out = out.replace(re, m => "<mark>" + m + "</mark>");
  }
  return out;
}
function renderChips() {
  $("catChips").innerHTML = CATEGORIES.map(c =>
    `<span class="chip${state.cat === c ? " on" : ""}" data-cat="${c}">${c}</span>`).join("");
  $("seasonChips").innerHTML = SEASONS.map(s =>
    `<span class="chip${state.season === s ? " on" : ""}" data-season="${s}">${s === "全部" ? "全部季节" : s}</span>`).join("");
  $("catChips").querySelectorAll(".chip").forEach(el => el.addEventListener("click", () => {
    state.cat = el.dataset.cat; render();
  }));
  $("seasonChips").querySelectorAll(".chip").forEach(el => el.addEventListener("click", () => {
    state.season = el.dataset.season; render();
  }));
}
function isSpeaking(row) {
  const s = speech.snapshot();
  return !!s.current && s.current.name === row.name;
}
function speakBtn(row) {
  const on = isSpeaking(row);
  return `<button class="speak-btn${on ? " playing" : ""}" data-speak="${esc(row.name)}"
    title="朗读 ${esc(row.name)}" aria-label="朗读 ${esc(row.name)}">${on ? "■" : "▶"}</button>`;
}
function tableCells(row, terms) {
  return `<td><span class="pill ${CATEGORY_CLASS[row.cat] || ""}">${hl(row.cat, terms)}</span></td>
    <td><span class="season">${hl(row.season, terms)}</span></td>
    <td class="food">${speakBtn(row)}${hl(row.name, terms)}</td>
    <td>${hl(row.nutri, terms)}</td>
    <td>${hl(row.good, terms)}</td>
    <td class="safe-col">${hl(row.pair, terms)}</td>
    <td>${hl(row.avoid, terms)}</td>
    <td>${hl(row.myth, terms)}</td>
    <td>${hl(row.bad, terms)}</td>`;
}
function cardHtml(row, terms) {
  return `<div class="fc-head"><span class="fc-title">${speakBtn(row)}<b>${hl(row.name, terms)}</b></span>
    <span><span class="pill ${CATEGORY_CLASS[row.cat] || ""}">${hl(row.cat, terms)}</span>
    <span class="season">${hl(row.season, terms)}</span></span></div>
    <div class="fc-row"><b>核心营养：</b>${hl(row.nutri, terms)}</div>
    <div class="fc-row"><b>好处优点：</b>${hl(row.good, terms)}</div>
    <div class="fc-row safe-col"><b>搭配吃法与安全量：</b>${hl(row.pair, terms)}</div>
    <div class="fc-row"><b>不适合多吃的人群：</b>${hl(row.avoid, terms)}</div>
    <div class="fc-row"><b>常见误区：</b>${hl(row.myth, terms)}</div>
    <div class="fc-row"><b>缺点：</b>${hl(row.bad, terms)}</div>`;
}
function render() {
  const terms = termsOf(state.kw);
  const rows = getFilteredRows(state);
  const kwText = terms.length ? ` · 关键词：${terms.join(" + ")}` : "";
  $("stat").textContent = `显示 ${rows.length} / ${FOODS.length} 条${kwText}`;
  $("kw").value = state.kw;
  renderChips();
  if (rows.length) {
    $("tbody").innerHTML = rows.map(r =>
      `<tr class="${isSpeaking(r) ? "speaking" : ""}">${tableCells(r, terms)}</tr>`).join("");
    $("cards").innerHTML = rows.map(r =>
      `<article class="food-card${isSpeaking(r) ? " speaking" : ""}">${cardHtml(r, terms)}</article>`).join("");
  } else {
    const empty = `<tr><td colspan="${COLUMNS.length}" class="empty">无匹配结果，请调整分类、季节或关键字</td></tr>`;
    $("tbody").innerHTML = empty;
    $("cards").innerHTML = '<div class="empty">无匹配结果，请调整分类、季节或关键字</div>';
  }
}
function exportCsv() {
  const rows = getFilteredRows(state);
  const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `膳食指南食物营养表-v${VERSION}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function onSpeechChange(s) {
  $("player").hidden = !s.current;
  document.body.classList.toggle("speaking-active", !!s.current);
  if (s.current) {
    $("pTitle").textContent = (s.finished ? "已朗读：" : "正在朗读：") + s.current.name;
    $("pSnippet").textContent = buildSpeechText(s.current);
    $("pToggle").textContent = s.isIos ? "停止 / 重播" : (s.paused ? "继续" : "暂停");
    $("pRate").value = String(s.rate);
    const sel = $("pVoice");
    const prev = sel.value || s.voiceName;
    sel.innerHTML = '<option value="">系统默认音色</option>' + s.voices
      .map(v => `<option value="${esc(v.name)}">${esc(voiceLabel(v))}</option>`).join("");
    sel.value = s.voices.some(v => v.name === prev) ? prev : "";
    const tip = !s.supported
      ? "当前浏览器不支持语音合成，无法朗读。"
      : (s.isIos ? "iPad / iOS 说明：系统语音引擎的暂停不可靠，暂停按钮已降级为「停止 / 从头播放」。" : "");
    $("pTip").textContent = tip;
    $("pTip").hidden = !tip;
  }
  if (speechReady) render();
}
let speechReady = false;
const speech = createSpeechController({ onChange: onSpeechChange });
speechReady = true;

function initEvents() {
  $("kw").addEventListener("input", e => { state.kw = e.target.value; render(); });
  $("kw").addEventListener("keydown", e => {
    if (e.key === "Escape") { state.kw = ""; render(); }
  });
  $("clearBtn").addEventListener("click", () => {
    state.cat = "全部"; state.season = "全部"; state.kw = ""; render();
  });
  $("exportBtn").addEventListener("click", exportCsv);
  for (const box of [$("tbody"), $("cards")]) {
    box.addEventListener("click", e => {
      const btn = e.target.closest("[data-speak]");
      if (!btn) return;
      const row = FOOD_BY_NAME.get(btn.dataset.speak);
      if (row) speech.speak(row);
    });
  }
  $("pToggle").addEventListener("click", () => speech.togglePause());
  $("pStop").addEventListener("click", () => speech.stop());
  $("pClose").addEventListener("click", () => speech.stop());
  $("pRate").addEventListener("change", e => speech.setRate(e.target.value));
  $("pVoice").addEventListener("change", e => speech.setVoice(e.target.value));
  $("installBtn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("installBtn").hidden = true;
  });
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredPrompt = e;
    $("installBtn").hidden = false;
  });
  window.addEventListener("appinstalled", () => { $("installBtn").hidden = true; });
}

function showUpdateBanner() {
  $("updateBanner").hidden = false;
}
function sendSkipWaiting() {
  if (!waitingWorker) return;
  if (waitingWorker.state === "installed") waitingWorker.postMessage({ type: "SKIP_WAITING" });
  else waitingWorker.addEventListener("statechange", () => {
    if (waitingWorker.state === "installed") waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }, { once: true });
}
function initPwa() {
  $("versionTag").textContent = `v${VERSION}`;
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isIos && !window.matchMedia("(display-mode: standalone)").matches) {
    $("iosTip").hidden = false;
  }
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" })
    .then(reg => {
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller) {
            waitingWorker = w;
            showUpdateBanner();
          }
        });
      });
    })
    .catch(() => { /* 离线检查失败时静默 */ });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && navigator.onLine) {
      navigator.serviceWorker.getRegistration().then(reg => reg && reg.update()).catch(() => {});
    }
  });
  $("updateNow").addEventListener("click", () => {
    if (reloading) return;
    reloading = true;
    sendSkipWaiting();
  });
  $("updateClose").addEventListener("click", () => { $("updateBanner").hidden = true; });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) location.reload();
  }, { once: true });
}

// 供无头自检精确驱动状态
window.__dietApp = {
  getState: () => ({ ...state }),
  setState: patch => { Object.assign(state, patch); render(); },
  getRows: () => getFilteredRows(state),
  getTotal: () => FOODS.length,
  getVersion: () => VERSION,
  getSpeech: () => speech.snapshot(),
  speakByName: name => { const r = FOOD_BY_NAME.get(name); if (r) speech.speak(r); }
};

$("sources").innerHTML = SOURCES.map(s => `<li>${esc(s)}</li>`).join("");
initEvents();
initPwa();
render();
