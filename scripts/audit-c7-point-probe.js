#!/usr/bin/env node
"use strict";
/**
 * audit-c7-point-probe.js — 用 app.js 的真函式回答:穴位的某個安全欄位,中文模式、英文模式各印不印得出來?(唯讀)
 *
 * 起因(2026-12-23):`danger` 有被讀,但 adapt361Record 把它併進**中文**安全提醒;英文模式的 needlingArticle
 * 只要有 cautions_en / contraindications_en 就不印它。只看「程式裡有沒有這個欄名」會答錯。
 *
 *   node scripts/audit-c7-point-probe.js     列出正式庫 danger 有字、英文模式卻看不到的穴(讀工作目錄的檔)
 */
const fs = require("fs"), path = require("path"), vm = require("vm");
const { extractFunctions } = require("./lib/extract-app-functions.js");
const FNS = ["needling361Text", "adapt361Record", "needlingDepthConflict", "withholdDepth", "needlingArticle"];

/** 回傳 (record, mode) → 安全段印出來的文字。app.js 改名就丟錯,不靜默。 */
function makeProbe(appSrc) {
  const ctx = vm.createContext({ contentMode: "bilingual", channelPrefixMeta: {}, channelCodeFromPointCode: (c) => String(c).replace(/\d+$/, "") });
  vm.runInContext(extractFunctions(appSrc.replace(/\r\n/g, "\n"), FNS), ctx);
  return (record, mode) => { ctx.contentMode = mode; return ctx.needlingArticle(ctx.adapt361Record(record)); };
}
/** 在一筆普通穴位記錄的某欄放標記,看兩種模式各印不印。base 帶著 cautions_en,跟正式庫的樣子一致。 */
function fieldSlots(probe, base, field) {
  const mark = "C7PROBEMARK", rec = { ...base, [field]: Array.isArray(base[field]) || field === "danger" ? [mark] : mark };
  return { zh: probe(rec, "bilingual").includes(mark), en: probe(rec, "english").includes(mark) };
}
/** danger 有字、英文模式卻沒印的穴。 */
function hiddenDanger(probe, points) {
  return points.filter((p) => [].concat(p.danger || []).some((s) => String(s).trim())).filter((p) => { const t = probe(p, "english"); return [].concat(p.danger).some((s) => String(s).trim() && !t.includes(String(s).trim())); })
    .map((p) => ({ code: p.code, danger: [].concat(p.danger).join(" / ") }));
}
module.exports = { makeProbe, fieldSlots, hiddenDanger };
if (require.main === module) {
  const R = path.resolve(__dirname, ".."), pts = JSON.parse(fs.readFileSync(path.join(R, "data/acupoints/361.json"), "utf8"));
  if (pts.length !== 361) throw new Error(`讀到 ${pts.length} 穴`);
  const probe = makeProbe(fs.readFileSync(path.join(R, "app.js"), "utf8")), h = hiddenDanger(probe, pts), all = pts.filter((p) => [].concat(p.danger || []).join("").trim());
  for (const f of ["danger", "cautions", "cautions_zh", "cautions_en", "contraindications", "contraindications_en", "acumethod_zh", "acumethod_en", "needling"]) { const s = fieldSlots(probe, { code: "SP6", cautions_en: ["x"], acumethod_zh: "", acumethod_en: "" }, f); console.log(`${f.padEnd(22)} 中文模式 ${s.zh ? "印" : "不印"}  英文模式 ${s.en ? "印" : "不印"}`); }
  console.log(`\ndanger 有字 ${all.length} 穴,英文模式沒印 ${h.length} 穴`); for (const x of h) console.log(`  ${x.code}  ${x.danger}`);
}
