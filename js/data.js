// 单一真源：汇总九大类食物数据，并提供页面与导出共用的筛选/统计函数（A13）
import { FRUIT_DATA } from "./fruit.js?v=1.2";
import { GRAIN_DATA } from "./grain.js?v=1.2";
import { VEG_DATA } from "./veg.js?v=1.2";
import { SNACK_DATA } from "./snack.js?v=1.2";
import { CHEESE_DATA } from "./cheese.js?v=1.2";
import { DRINK_DATA } from "./drink.js?v=1.2";
import { AQUA_DATA } from "./aqua.js?v=1.2";
import { HERB_DATA } from "./herb.js?v=1.2";
import { FUNGI_DATA } from "./fungi.js?v=1.2";
import { MEAT_DATA } from "./meat.js?v=1.2";

export const VERSION = "1.2";
export const CATEGORIES = ["全部", "水果", "五谷", "蔬菜瓜果", "零食", "饮料酒水", "水产", "中药", "菌", "肉"];
export const SEASONS = ["全部", "春", "夏", "秋", "冬"];
export const CATEGORY_CLASS = {
  "水果": "p-fruit", "五谷": "p-grain", "蔬菜瓜果": "p-veg", "零食": "p-snack",
  "饮料酒水": "p-drink", "水产": "p-aqua", "中药": "p-herb", "菌": "p-fungi", "肉": "p-meat"
};
export const COLUMNS = [
  { key: "cat", label: "分类" },
  { key: "season", label: "季节 / 产季" },
  { key: "name", label: "食物" },
  { key: "nutri", label: "核心营养" },
  { key: "good", label: "好处优点" },
  { key: "pair", label: "搭配吃法与安全量" },
  { key: "avoid", label: "不适合多吃的人群" },
  { key: "myth", label: "常见误区" },
  { key: "bad", label: "缺点" }
];
export const SOURCES = [
  "中国营养学会《中国居民膳食指南（2022）》：成人每日蔬菜 300–500g（深色占 1/2 以上）、水果 200–350g、谷类 200–300g（全谷物与杂豆 50–150g）、薯类 50–100g、奶及奶制品 300–500g、大豆及坚果 25–35g、坚果每周 50–70g、蛋类 1 个左右、畜禽肉 40–75g（每周 300–500g，加工肉制品尽量少吃）、每周至少吃鱼 2 次（水产品 300–500g）、饮水 1500–1700ml；添加糖每日不超过 50g（最好控制在 25g 以下）；成人如饮酒一天酒精摄入量不超过 15g，咖啡因每日不超过 400mg（孕妇不超过 200mg）。",
  "《中国食物成分表（第 6 版）》及常见食物营养学通识；药物相互作用、特殊人群禁忌参考公开临床用药安全提示。中药类以国家药食同源目录及常见药食两用材料为主，安全量统一标注「遵医嘱，不作自行处方」，不提供治疗剂量与疗效承诺，剧毒与管制药材不收录为食用条目。",
  "「安全量」为健康成人一般参考值，非个体化处方；孕期、儿童、老年人及慢性病（糖尿病、肾病、高血压、甲状腺疾病、高尿酸等）或正在服药者，请以医生/临床药师意见为准。野生菌、生食水产、长时间泡发木耳银耳、淡水鱼生与河豚等风险条目已单列提示。不确定或缺乏可靠依据的字段显式标注「未收录」，不作编造。"
];
export const FOODS = [
  ...FRUIT_DATA, ...GRAIN_DATA, ...VEG_DATA, ...SNACK_DATA, ...CHEESE_DATA,
  ...DRINK_DATA, ...AQUA_DATA, ...HERB_DATA, ...FUNGI_DATA, ...MEAT_DATA
];

export function termsOf(kw) {
  return String(kw || "").trim().split(/\s+/).filter(Boolean);
}

// 页面展示与 CSV 导出共用同一筛选结果（A13）
export function getFilteredRows({ cat = "全部", season = "全部", kw = "" } = {}) {
  const terms = termsOf(kw).map(t => t.toLowerCase());
  return FOODS.filter(row => {
    if (cat !== "全部" && row.cat !== cat) return false;
    if (season !== "全部" && !(row.tags.includes(season) || row.tags.includes("四季"))) return false;
    if (!terms.length) return true;
    const blob = COLUMNS.map(c => row[c.key] || "").join(" ").toLowerCase();
    return terms.every(t => blob.includes(t));
  });
}

// 缺失显式标「未收录」，不编造（A13）
export function toCsv(rows) {
  const cell = v => '"' + String(v == null || v === "" ? "未收录" : v).replace(/"/g, '""') + '"';
  const lines = [COLUMNS.map(c => cell(c.label)).join(",")];
  for (const r of rows) lines.push(COLUMNS.map(c => cell(r[c.key])).join(","));
  return "\ufeff" + lines.join("\r\n");
}
