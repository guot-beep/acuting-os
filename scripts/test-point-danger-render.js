#!/usr/bin/env node
/* 穴位的逐穴危險句(danger)兩種語言模式都要印;針法被攔的穴,英文禁忌行不准再印同一個深度。
 * 起因(2026-12-23):danger 只併進中文 cautions,28 穴的英文模式看不到氣胸、孕期警告(GB22、CV3)。
 * 跑 app.js 的真函式 + 正式 bundle(data/generated/points_361.js),不是複製品。負控在最後。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { extractFunctions } = require("./lib/extract-app-functions.js");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
const FNS = ["needling361Text", "adapt361Record", "needlingDepthConflict", "withholdDepth", "needlingArticle"];
const code = extractFunctions(src, FNS);
const load = (mutate = (s) => s) => {
  const out = mutate(code); if (mutate.length && mutate.name === "broken" && out === code) throw new Error("負控沒有改到程式,測試無效");
  const ctx = vm.createContext({ contentMode: "bilingual", channelPrefixMeta: {}, channelCodeFromPointCode: (c) => String(c).replace(/\d+$/, "") });
  vm.runInContext(out, ctx);
  return (record, mode) => { ctx.contentMode = mode; const p = ctx.adapt361Record(record); return { text: ctx.needlingArticle(p), conflict: ctx.needlingDepthConflict(p) }; };
};
const g = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/generated/points_361.js"), "utf8"), Object.assign(g, { globalThis: g, window: g }));
const pts = g.ACUTING_POINTS_361 || [];
const lines = (p) => [].concat(p.danger || []).join("\n").split("\n").map((s) => s.trim()).filter(Boolean);
const withDanger = pts.filter((p) => lines(p).length);
const missing = (show) => withDanger.flatMap((p) => ["bilingual", "english"].filter((m) => { const t = show(p, m).text; return lines(p).some((l) => !t.includes(l)); }).map((m) => `${p.code}/${m}`));
const DEPTH = /(?:insert|needl|perpendicular|oblique|transverse)[^\n.;]*?\d+(?:\.\d+)?\s*(?:[–\-~]\s*\d+(?:\.\d+)?)?\s*cun/i;
const leaks = (show) => pts.filter((p) => { const r = show(p, "english"); return r.conflict && !r.conflict.endsWith("-soft") && DEPTH.test(r.text.split("CONTRAINDICATIONS")[1] || ""); }).map((p) => p.code);
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log(`${c ? "ok  " : "FAIL"} ${m}`); };
const show = load();
ok(pts.length === 361, `讀到 361 穴(實得 ${pts.length})`);
ok(withDanger.length > 0, `danger 有字 ${withDanger.length} 穴(0 = 欄位改名或 bundle 沒帶,測試會變空跑)`);
ok(missing(show).length === 0, `兩種模式都印出危險句,漏 ${missing(show).length} ${missing(show).join(" ")}`);
ok(leaks(show).length === 0, `針法被攔的穴,英文禁忌行漏出深度 ${leaks(show).length} ${leaks(show).join(" ")}`);
const X = { code: "X1", danger: "", cautions_en: ["Plain caution."], acumethod_zh: "直刺0.5寸", acumethod_en: "Perpendicular insertion 0.5 cun" };
ok(!/⚠️|source text/.test(show(X, "english").text) && /Perpendicular insertion 0\.5 cun/.test(show(X, "english").text), "沒有 danger、沒有衝突:不多印警告,針法照印");
ok(show({ ...X, danger: "第一句。\n第二句。" }, "english").text.split("(source text, Chinese)").length === 3, "字串形狀、多行、中文原文:逐行印並標明是中文來源");
ok(/3 cun lateral/.test(show({ ...pts.find((p) => p.code === "SI14") }, "english").text), "定位數字(3 cun lateral)不受影響");
ok(missing(load(function broken(s) { return s.replace(/for \(const line of point\.dangerLines[^\n]*/, ""); })).length >= withDanger.length, "負控:拿掉英文那一行,每一穴都抓得到");
ok(leaks(load(function broken(s) { return s.replace("withholdDepth(point, asText(point.pointCautionsEn))", "asText(point.pointCautionsEn)"); })).length > 0, "負控:拿掉守門,深度就從禁忌行漏出來");
// ---- 危險句明寫禁直刺、針法卻寫直刺(GV1):兩種模式都不准再印針法 ----
const P = (danger, zh, en) => show({ code: "X2", danger, needling: zh, acumethod_zh: zh, acumethod_en: en }, "english").conflict;
const NEVER = "Rectum lies anterior — needle parallel to the sacrum, never perpendicular.";
ok(P(NEVER, "直刺0.5～1寸", "Perpendicular insertion 0.5–1.0 cun") === "self" && P(NEVER, "直刺0.5～1寸", "Oblique insertion 0.5–1.0 cun") === "self" && P("嚴禁直刺。", "斜刺0.5～1寸", "Perpendicular insertion 0.5–1.0 cun") !== null, "危險句禁直刺:中文或英文任一邊寫直刺就攔");
ok(P(NEVER, "斜刺0.5～1寸", "Oblique insertion 0.5–1.0 cun. CAUTION: perpendicular insertion injures the rectum") === null, "兩邊都沒有指示直刺 → 不攔");
ok(["Nerve beneath — no perpendicular deep insertion.", "Avoid deep perpendicular insertion."].every((d) => P(d, "直刺0.3～0.5寸", "Perpendicular insertion 0.3–0.5 cun") === null), "只禁「深刺」的危險句不算禁直刺 → 不攔");
// CV14:危險句只准斜刺/橫刺,等於不准直刺
const ONLY = "Left lobe of the liver and the heart region lie deep — shallow oblique insertion directed inferiorly only.";
ok(P(ONLY, "直刺0.3～0.8寸", "Perpendicular or oblique downward insertion 0.5–0.8 cun") === "self" && P(ONLY, "直刺或斜刺0.3寸", "Oblique insertion 0.3 cun") === "self" && P("只可斜刺,深處有心臟。", "直刺0.3寸", "Perpendicular insertion 0.3 cun") === "self", "危險句只准斜刺:針法寫直刺就攔");
ok(P(ONLY, "斜刺0.3～0.5寸", "Oblique insertion 0.3–0.5 cun") === null, "危險句只准斜刺、針法也是斜刺 → 不攔");
ok(["Vessel beneath — shallow insertion only.", "Oblique preferred; perpendicular insertion only when shallow.", "Only experienced hands."].every((d) => P(d, "直刺0.3～0.5寸", "Perpendicular insertion 0.3–0.5 cun") === null), "只限深淺、或有條件准直刺 → 不攔");
ok(load(function broken(s) { return s.replace("(dangerForbidsPerp || dangerObliqueOnly)", "(dangerForbidsPerp)"); })({ code: "X3", danger: ONLY, needling: "直刺0.3～0.8寸", acumethod_zh: "直刺0.3～0.8寸", acumethod_en: "Perpendicular insertion 0.3–0.8 cun" }, "english").conflict === null, "負控:拿掉「只准斜刺」就漏掉 CV14");
const forbid = withDanger.filter((p) => /\b(?:never|not) perpendicular\b(?! deep)|(?:oblique|transverse)[^.;]*\bonly\b|(?:嚴禁|不可|不宜)直刺(?!過?深)/i.test(lines(p).join(" ")) && (/直刺\s*\d/.test(String(p.needling) + p.acumethod_zh) || /perpendicular/i.test(String(p.acumethod_en).split(/CAUTION|⚠/)[0])));
const shown = forbid.flatMap((p) => ["bilingual", "english"].filter((m) => { const t = show(p, m).text; return !/SOURCE CONFLICT|來源衝突/.test(t) || /直刺\s*\d|Perpendicular[^\n]*\d[^\n]*cun/i.test(t); }).map((m) => p.code + "/" + m));
ok(shown.length === 0, `正式資料危險句不准直刺而針法寫直刺 ${forbid.length} 穴(${forbid.map((p) => p.code).join(" ")}),仍印針法 ${shown.length} ${shown.join(" ")}`);
ok(load(function broken(s) { return s.replace("if ((dangerForbidsPerp || dangerObliqueOnly) &&", "if (false &&"); })({ code: "X2", danger: NEVER, needling: "直刺0.5～1寸", acumethod_zh: "直刺0.5～1寸", acumethod_en: "Perpendicular insertion 0.5–1.0 cun" }, "english").conflict === null, "負控:拿掉這條判定就漏");
console.log(fail ? `FAIL test-point-danger-render: ${fail}` : "PASS test-point-danger-render"); process.exit(fail ? 1 : 0);
