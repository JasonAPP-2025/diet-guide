import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  VERSION, FOODS, CATEGORIES, SEASONS, COLUMNS, SOURCES,
  termsOf, getFilteredRows, toCsv
} from "../js/data.js";
import { buildSpeechText, normalizeForSpeech, voiceLabel } from "../js/speech.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("PASS", name);
}

const ALL_CATS = ["水果", "五谷", "蔬菜瓜果", "零食", "饮料酒水", "水产", "中药", "菌", "肉"];
const REQUIRED_FRUITS = [
  "苹果","香蕉","橙子","西瓜","葡萄","草莓","猕猴桃","梨","桃","芒果",
  "荔枝","蓝莓","柚子","哈密瓜","菠萝","火龙果","释迦果","牛油果","耙耙柑"
];

check("数据总量与九大类覆盖", () => {
  assert.ok(FOODS.length >= 350, `总数 ${FOODS.length} < 350`);
  assert.deepEqual(CATEGORIES, ["全部", ...ALL_CATS]);
  const counts = {};
  for (const r of FOODS) counts[r.cat] = (counts[r.cat] || 0) + 1;
  for (const c of ALL_CATS) {
    assert.ok(counts[c] >= 20, `分类 ${c} 数量不足：${counts[c]}`);
  }
  console.log("  分类统计:", JSON.stringify(counts), "总计:", FOODS.length);
});

check("v1.2 新增条目与迁移口径", () => {
  const byName = name => FOODS.filter(r => r.name === name);
  assert.equal(byName("马友鱼").length, 1, "马友鱼应唯一存在");
  assert.equal(byName("马友鱼")[0].cat, "水产");
  assert.ok(byName("马友鱼")[0].season.includes("海水"));
  const aqua = FOODS.filter(r => r.cat === "水产");
  assert.ok(aqua.filter(r => r.season.includes("淡水")).length >= 20, "淡水水产不足");
  assert.ok(aqua.filter(r => r.season.includes("海水")).length >= 35, "海水水产不足");
  for (const n of ["香菇（鲜/干）", "黑木耳（干）"]) {
    assert.equal(byName(n).length, 1, `${n} 应唯一存在`);
    assert.equal(byName(n)[0].cat, "菌", `${n} 应归入菌大类`);
  }
  for (const n of ["马苏里拉奶酪", "切达奶酪", "再制奶酪 / 芝士片 / 奶酪棒"]) {
    assert.equal(byName(n)[0].cat, "零食", `${n} 应归零食`);
  }
  const herb = FOODS.filter(r => r.cat === "中药");
  assert.ok(herb.length >= 50, "中药条目不足");
  assert.ok(herb.every(r => r.pair.includes("遵医嘱")), "中药安全量未统一标注遵医嘱");
  for (const c of ALL_CATS) {
    assert.ok(getFilteredRows({ cat: c }).length >= 20, `分类筛选 ${c} 异常`);
  }
});

check("用户列举的 19 种水果全部存在且归类正确", () => {
  for (const name of REQUIRED_FRUITS) {
    const found = FOODS.filter(r => r.name.startsWith(name) && r.cat === "水果");
    assert.ok(found.length >= 1, `缺少水果：${name}`);
  }
});

check("全量逐条字段完整性（9 列 + tags）+ 无重名", () => {
  const names = new Set();
  for (const [i, r] of FOODS.entries()) {
    assert.ok(ALL_CATS.includes(r.cat), `第 ${i + 1} 条分类非法：${r.cat}`);
    for (const c of COLUMNS) {
      assert.equal(typeof r[c.key], "string", `第 ${i + 1} 条 ${c.key} 非字符串`);
      assert.ok(r[c.key].trim().length > 0, `第 ${i + 1} 条 ${c.key} 为空`);
    }
    assert.ok(Array.isArray(r.tags) && r.tags.length > 0, `第 ${i + 1} 条 tags 为空`);
    assert.ok(!names.has(r.name), `重名食物：${r.name}`);
    names.add(r.name);
  }
});

check("季节覆盖与四季标记", () => {
  const fruitSeasons = new Set();
  for (const r of FOODS.filter(x => x.cat === "水果")) {
    for (const t of r.tags) if (SEASONS.includes(t)) fruitSeasons.add(t);
  }
  for (const s of ["春", "夏", "秋", "冬"]) assert.ok(fruitSeasons.has(s), `水果缺少季节 ${s}`);
  for (const s of SEASONS.slice(1)) {
    const rows = getFilteredRows({ cat: "水果", season: s });
    assert.ok(rows.length >= 5, `季节 ${s} 水果过少：${rows.length}`);
    assert.ok(rows.every(r => r.tags.includes(s) || r.tags.includes("四季")), `季节 ${s} 混入不匹配行`);
  }
});

check("全字段关键字筛选逐列命中（9 列全部可筛）", () => {
  for (const col of COLUMNS) {
    const sample = FOODS.find(r => r[col.key].length >= 4);
    const kw = sample[col.key].slice(0, 4);
    const rows = getFilteredRows({ kw });
    assert.ok(rows.some(r => r.name === sample.name), `列 ${col.key} 关键字「${kw}」未命中 ${sample.name}`);
  }
});

check("多关键词 AND、分类/季节组合与边界", () => {
  assert.equal(getFilteredRows({ kw: "不存在的关键词xyz" }).length, 0);
  assert.equal(getFilteredRows({ cat: "水果", season: "冬", kw: "维生素C" }).length > 0, true);
  assert.equal(getFilteredRows({ cat: "全部", season: "全部", kw: "" }).length, FOODS.length);
  assert.deepEqual(termsOf("  糖尿病   维生素C "), ["糖尿病", "维生素C"]);
  const both = getFilteredRows({ kw: "糖尿病 维生素C" });
  assert.ok(both.length > 0 && both.every(r => {
    const blob = COLUMNS.map(c => r[c.key]).join(" ");
    return blob.includes("糖尿病") && blob.includes("维生素C");
  }));
});

check("CSV 导出与页面共用同一筛选结果", () => {
  const rows = getFilteredRows({ cat: "水果", kw: "维生素C" });
  const csv = toCsv(rows);
  const lines = csv.replace(/^\ufeff/, "").split("\r\n");
  assert.equal(lines.length, rows.length + 1);
  assert.equal(lines[0], '"' + COLUMNS.map(c => c.label).join('","') + '"');
  for (const r of rows) assert.ok(csv.includes(r.name), `CSV 缺少 ${r.name}`);
});

check("版本四件套一致且无旧版本残留", () => {
  const html = read("index.html");
  const sw = read("sw.js");
  const app = read("js/app.js");
  const data = read("js/data.js");
  assert.equal(VERSION, "1.4", "版本号应为 1.4");
  assert.ok(html.includes(`?v=${VERSION}`), "index.html 版本参数缺失");
  assert.ok(html.includes(`>v${VERSION}<`), "页面版本标签缺失");
  assert.ok(sw.includes(`diet-guide-v${VERSION}`), "sw.js 缓存版本缺失");
  assert.ok(app.includes(`./data.js?v=${VERSION}`), "app.js 数据模块版本缺失");
  assert.ok(app.includes(`./speech.js?v=${VERSION}`), "app.js 朗读模块版本缺失");
  assert.equal((html.match(/\?v=/g) || []).length, 3, "index.html 应有 3 处 ?v=");
  assert.equal((data.match(/\?v=1\.[23]/g) || []).length, 0, "data.js 残留旧版本参数");
});

check("v1.4 花菇独立条目与菌大类口径", () => {
  const rows = FOODS.filter(r => r.name === "花菇");
  assert.equal(rows.length, 1, "花菇应唯一存在");
  assert.equal(rows[0].cat, "菌", "花菇应归入菌大类");
  for (const c of COLUMNS) assert.ok(rows[0][c.key].trim().length > 0, `花菇 ${c.key} 为空`);
  assert.equal(FOODS.filter(r => r.cat === "菌").length, 34, "菌大类应为 34 条");
  assert.equal(FOODS.length, 368, "全库应为 368 条");
  assert.equal(getFilteredRows({ cat: "菌", kw: "花菇" }).length, 1, "应按花菇筛选命中");
  assert.ok(buildSpeechText(rows[0]).includes("食物：花菇"), "花菇朗读文本缺失");
});

check("朗读文本规范化与全 9 列派生（零音频文件）", () => {
  assert.ok(normalizeForSpeech("成人每次 100–150g").includes("100 至 150 克"));
  assert.ok(normalizeForSpeech("11–次年1月").includes("11 月至次年 1 月"));
  assert.ok(normalizeForSpeech("深色占 1/2 以上").includes("二分之一"));
  assert.ok(normalizeForSpeech("添加糖 4%–8%").includes("百分之 4 至百分之 8"));
  assert.ok(normalizeForSpeech("β-胡萝卜素、ω-3").includes("贝塔胡萝卜素、欧米伽3"));
  assert.equal(voiceLabel({ name: "Microsoft Kangkang - Chinese (Simplified, PRC)" }), "康康（男声）");
  for (const r of FOODS) {
    const text = buildSpeechText(r);
    for (const c of COLUMNS) assert.ok(text.includes(c.label.replace(/\s*\/\s*/g, "或") + "："), `${r.name} 缺少列 ${c.label}`);
    assert.equal(/[–—~～]|\d\s*[-]\s*\d|\d\s*(?:g|kg|mg|ml|kcal)\b|\d\s*[%％]/i.test(text), false,
      `${r.name} 朗读文本仍有未规范化符号：${text}`);
  }
  assert.ok(!read("sw.js").includes(".mp3") && !read("sw.js").includes(".opus"), "不应引入音频文件");
  assert.ok(read("sw.js").includes("./js/speech.js"), "SW 清单缺少朗读模块");
});

check("SW 缓存清单覆盖所有运行文件且 manifest 图标存在", () => {
  const sw = read("sw.js");
  const assets = [...sw.matchAll(/'(\.\/[^']+)'/g)].map(m => m[1]).filter(s => s !== "./");
  for (const a of assets) {
    const p = path.join(ROOT, a.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(p), `ASSETS 中文件不存在：${a}`);
  }
  const manifest = JSON.parse(read("manifest.json"));
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src.replace(/^\.\//, ""))), `图标缺失：${icon.src}`);
  }
  assert.ok(sw.includes("SKIP_WAITING"), "等待型 SW 缺少 SKIP_WAITING");
  assert.ok(!sw.includes("skipWaiting()\n"), "install 不应直接 skipWaiting");
  assert.ok(read("js/app.js").includes("visibilitychange"), "缺少回前台自动更新检查");
  assert.ok(SOURCES.length >= 3, "数据口径说明不足");
});

check("数据文本无中英混排残留", () => {
  const bad = [];
  for (const r of FOODS) {
    for (const c of COLUMNS) {
      if (/[a-zA-Z]{3,}/.test(r[c.key])) bad.push(`${r.name}.${c.key}: ${r[c.key]}`);
    }
  }
  assert.equal(bad.length, 0, "发现英文残留：\n" + bad.join("\n"));
});

console.log(`\nALL PASS: ${passed} checks, ${FOODS.length} food records.`);
