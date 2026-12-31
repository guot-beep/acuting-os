#!/usr/bin/env node
/* 每一族穴位的定位都要以文字印出來:頭皮針 22 筆的 location 是 { zh, en },曾經印成 [object Object](2026-07-31 起)。
 * 跑的是 app.js 的真函式 + 正式 bundle。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
const fn = (name) => { const m = src.match(new RegExp(`\\nfunction ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n`)); if (!m) throw new Error(`app.js 找不到 ${name}`); return m[0]; };
const g = {}; Object.assign(g, { globalThis: g, window: g });
for (const f of ["app_data.js", "points_361.js"]) vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/generated", f), "utf8"), g);
const D = g.ACUTING_APP_DATA;
const FAMILIES = { 頭皮針: D.scalpPoints, 奇穴: D.extraPoints, 耳穴: D.auricularPoints, 十四經: g.ACUTING_POINTS_361 };

const load = (mutate = (s) => s) => {
  const body = ["pointLocationParts", "enrichPoint", "reconcileSavedPoints", "pointLocationEnglish", "pointLocationArticle"].map(fn).join("\n");
  const out = mutate(body);
  if (mutate.length && mutate.name === "broken" && out === body) throw new Error("負控沒有改到程式,測試無效");
  const c = vm.createContext({ contentMode: "bilingual", console, locationEnglishByCode: {}, patternEnglishMap: {}, sourceByCode: {}, auricularSupplementSources: [], standard361Codes: new Set(),
    normalizeAnatomy: () => [], anatomyFromText: () => [], translateFunctionText: () => "", normalizeVisualLinks: () => [], defaultVisualLinks: () => [],
    isAuricularPoint: () => false, chinesePointReference: () => "", cloudtcmPageUrl: () => "", formatStandardMeta: () => "", formatAnatomy: () => "", shortMeridian: () => "" });
  vm.runInContext(out, c);
  return c;
};
// 走載入 → 單穴頁定位段,中英各一次;另查列表小卡直接印的兩個值
const BAD = /\[object |undefined/;
const scan = (c, list) => list.flatMap((raw) => {
  const p = c.enrichPoint(raw), bad = [];
  if (p.location !== undefined && typeof p.location !== "string") bad.push(`${raw.code}/location 不是文字`);
  for (const mode of ["bilingual", "english"]) { c.contentMode = mode; if (BAD.test(c.pointLocationArticle(p))) bad.push(`${raw.code}/${mode}`); }
  return bad;
});
let fail = 0; const ok = (cond, msg) => { if (!cond) fail++; console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); };
const ctx = load();
for (const [name, list] of Object.entries(FAMILIES)) {
  ok(Array.isArray(list) && list.length > 0, `${name}:讀到 ${list?.length || 0} 筆`);
  const bad = scan(ctx, list || []);
  ok(bad.length === 0, `${name}:定位印不出文字 ${bad.length} 處 ${bad.slice(0, 5).join(" ")}`);
}
const scalp = FAMILIES.頭皮針.filter((p) => p.location && typeof p.location === "object");
ctx.contentMode = "bilingual";
ok(scalp.every((p) => p.location.zh && ctx.pointLocationArticle(ctx.enrichPoint(p)).includes(p.location.zh)), `兩格式定位 ${scalp.length} 筆:中文原句一字不少印在單穴頁`);
ctx.contentMode = "english";
ok(ctx.pointLocationArticle(ctx.enrichPoint({ code: "X", location: { zh: "甲", en: "Vertex line" } })).includes("Vertex line"), "只有 location.en 時英文畫面印得出來");
ok(ctx.enrichPoint({ code: "X", location: "甲" }).location === "甲", "原本就是文字的不動");
const saved = ctx.reconcileSavedPoints([{ code: "MS1", location: "[object Object]", notes: "我的筆記" }, { code: "MS2", location: "乙" }]);
ok(!("location" in saved[0]) && saved[0].notes === "我的筆記" && saved[1].location === "乙", "舊快照存壞的定位丟掉、改用正本,其他內容留著");
// 負控
const X = [{ code: "X", location: { zh: "甲", en: "A" } }];
ok(scan(load(function broken(s) { return s.replace("location: loc.zh, ", ""); }), X).length > 0, "負控:拿掉轉換就抓得到");
ok(load(function broken(s) { return s.replace('if (point.location !== "[object Object]") return point;', "return point;"); }).reconcileSavedPoints([{ code: "X", location: "[object Object]" }])[0].location, "負控:拿掉快照清理就抓得到");
// 英文警告:兩種欄名(cautions_en / cautionsEn)都要接到英文畫面讀的那兩欄
const enLost = (c) => FAMILIES.頭皮針.filter((raw) => { const p = c.enrichPoint(raw), want = raw.cautions_en || raw.cautionsEn; return !want || ![p.pointCautionsEn, p.cautionsEn].includes(want); });
ok(enLost(ctx).length === 0, `頭皮針英文警告接不到畫面 ${enLost(ctx).length} 筆`);
ok(enLost(load(function broken(s) { return s.replace("point.pointCautionsEn || point.cautions_en", "point.pointCautionsEn"); })).length === 18, "負控:不讀 cautions_en 就抓到 18 筆");
console.log(fail ? `FAIL ${fail}` : "PASS"); process.exit(fail ? 1 : 0);
