import {
  VERSION, CATEGORIES, SEASONS, CATEGORY_CLASS, COLUMNS, SOURCES,
  FOODS, termsOf, getFilteredRows, toCsv
} from "./data.js?v=1.2";

const state = { cat: "全部", season: "全部", kw: "" };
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
function tableCells(row, terms) {
  return `<td><span class="pill ${CATEGORY_CLASS[row.cat] || ""}">${hl(row.cat, terms)}</span></td>
    <td><span class="season">${hl(row.season, terms)}</span></td>
    <td class="food">${hl(row.name, terms)}</td>
    <td>${hl(row.nutri, terms)}</td>
    <td>${hl(row.good, terms)}</td>
    <td class="safe-col">${hl(row.pair, terms)}</td>
    <td>${hl(row.avoid, terms)}</td>
    <td>${hl(row.myth, terms)}</td>
    <td>${hl(row.bad, terms)}</td>`;
}
function cardHtml(row, terms) {
  return `<article class="food-card">
    <div class="fc-head"><b>${hl(row.name, terms)}</b>
      <span><span class="pill ${CATEGORY_CLASS[row.cat] || ""}">${hl(row.cat, terms)}</span>
      <span class="season">${hl(row.season, terms)}</span></span></div>
    <div class="fc-row"><b>核心营养：</b>${hl(row.nutri, terms)}</div>
    <div class="fc-row"><b>好处优点：</b>${hl(row.good, terms)}</div>
    <div class="fc-row safe-col"><b>搭配吃法与安全量：</b>${hl(row.pair, terms)}</div>
    <div class="fc-row"><b>不适合多吃的人群：</b>${hl(row.avoid, terms)}</div>
    <div class="fc-row"><b>常见误区：</b>${hl(row.myth, terms)}</div>
    <div class="fc-row"><b>缺点：</b>${hl(row.bad, terms)}</div>
  </article>`;
}
function render() {
  const terms = termsOf(state.kw);
  const rows = getFilteredRows(state);
  const kwText = terms.length ? ` · 关键词：${terms.join(" + ")}` : "";
  $("stat").textContent = `显示 ${rows.length} / ${FOODS.length} 条${kwText}`;
  $("kw").value = state.kw;
  renderChips();
  if (rows.length) {
    $("tbody").innerHTML = rows.map(r => `<tr>${tableCells(r, terms)}</tr>`).join("");
    $("cards").innerHTML = rows.map(r => cardHtml(r, terms)).join("");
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
function initEvents() {
  $("kw").addEventListener("input", e => { state.kw = e.target.value; render(); });
  $("kw").addEventListener("keydown", e => {
    if (e.key === "Escape") { state.kw = ""; render(); }
  });
  $("clearBtn").addEventListener("click", () => {
    state.cat = "全部"; state.season = "全部"; state.kw = ""; render();
  });
  $("exportBtn").addEventListener("click", exportCsv);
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
  getVersion: () => VERSION
};

$("sources").innerHTML = SOURCES.map(s => `<li>${esc(s)}</li>`).join("");
initEvents();
initPwa();
render();
