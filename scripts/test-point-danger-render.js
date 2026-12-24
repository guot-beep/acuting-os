#!/usr/bin/env node
/* 穴位的逐穴危險句(danger)兩種語言模式都要印;針法被攔的穴,英文禁忌行不准再印同一個深度。
 * 起因(2026-12-23):danger 只併進中文 cautions,28 穴的英文模式看不到氣胸、孕期警告(GB22、CV3)。
 * 跑 app.js 的真函式 + 正式 bundle(data/generated/points_361.js),不是複製品。負控在最後。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { extractFunctions } = require("./lib/extract-app-functions.js");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
const FNS = ["needling361Text", "adapt361Record", "needlingDepthConflict", "withholdDepth", "needlingArticle", "moxaProhibited", "moxaHeroFact", "inferMoxaText", "moxaTextEn", "heroFact"];
const code = extractFunctions(src, FNS);
const load = (mutate = (s) => s) => {
  const out = mutate(code); if (mutate.length && mutate.name === "broken" && out === code) throw new Error("負控沒有改到程式,測試無效");
  const ctx = vm.createContext({ contentMode: "bilingual", channelPrefixMeta: {}, escapeHtml: String, channelCodeFromPointCode: (c) => String(c).replace(/\d+$/, "") });
  vm.runInContext(out, ctx);
  return (record, mode) => { ctx.contentMode = mode; const p = ctx.adapt361Record(record); return { point: p, text: ctx.needlingArticle(p), conflict: ctx.needlingDepthConflict(p), moxa: ctx.moxaHeroFact(p) }; };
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
// ---- 中文模式的【安全提醒】走同一道守門(ST12、SP21、CV22):上面剛說「不顯示數字」,下面不准照印同一個深度 ----
const DEPTH_ZH = /(?:刺|進針|控制在?)[^。；;\n]*?\d+(?:\.\d+)?\s*(?:[–\-~～至]\s*\d+(?:\.\d+)?)?\s*(?:cun|寸|吋)/;
const held = (r) => !!r.conflict && !r.conflict.endsWith("-soft"), heldPts = pts.filter((p) => held(show(p, "bilingual")));
const zhLeaks = (view) => heldPts.filter((p) => DEPTH_ZH.test(view(p, "bilingual").text)).map((p) => p.code);
ok(heldPts.length > 0 && zhLeaks(show).length === 0, `針法被攔的 ${heldPts.length} 穴,中文整段漏出深度 ${zhLeaks(show).length} ${zhLeaks(show).join(" ")}`);
const touched = pts.filter((p) => { const r = show(p, "bilingual"); return !held(r) && r.point.cautions && !r.text.includes(r.point.cautions); }).map((p) => p.code);
ok(touched.length === 0, `沒被攔的 ${pts.length - heldPts.length} 穴,安全提醒一字不動;被改到 ${touched.length} ${touched.slice(0, 5).join(" ")}`);
const W = { code: "X4", needling: "直刺0.3～0.5寸", acumethod_zh: "直刺0.3～0.5寸", acumethod_en: "Perpendicular insertion 0.3–0.5 cun", contraindications: ["⚠️ 深刺可能刺穿肺 —— 嚴格控制在 0.3–0.5 吋", "動脈在旁開 4 寸處"], cautions: "嚴禁直刺過深，宜直刺 0.3-0.5 寸，深刺易傷及肺尖引起氣胸。" };
const kept = show(W, "bilingual").text;
ok(!/0\.[35]/.test(kept) && ["深刺可能刺穿肺", "嚴格控制在", "旁開 4 寸處", "嚴禁直刺過深", "深刺易傷及肺尖引起氣胸"].every((x) => kept.includes(x)), "只換掉深度:警告的其他字與定位數字都留著");
ok(/0\.3/.test(load(function broken(s) { return s.replace("【安全提醒】\\n${withholdDepth(point, point.cautions)}", "【安全提醒】\\n${point.cautions}"); })(W, "bilingual").text), "負控:中文安全提醒不過守門就漏");
// 診前單「可能遇到的問題」引用同一張卡的注意事項:卡片不顯示的深度,那裡也不准引。跑真的 clinicalBriefView 接線 + js/preshift.js
const lookup = (mutate = (s) => s) => {
  const body = extractFunctions(src, ["needling361Text", "adapt361Record", "needlingDepthConflict", "withholdDepth", "clinicalLearningForNote", "clinicalBriefView"]), out = mutate(body);
  if (mutate.name === "broken" && out === body) throw new Error("負控沒有改到程式,測試無效");
  const c = vm.createContext({ contentMode: "bilingual", channelPrefixMeta: {}, channelCodeFromPointCode: (x) => String(x).replace(/\d+$/, ""), localDateISO: () => "2026-01-09", window: { AcuTingClinicalBriefUI: { build: (item, o) => o } } });
  vm.runInContext(out, c); c.points = pts.map((r) => c.adapt361Record(r));
  return c.clinicalBriefView({}).summaryOptions.pointCautions;
};
const w = {}; vm.runInContext(fs.readFileSync(path.join(ROOT, "js/preshift.js"), "utf8"), vm.createContext(Object.assign(w, { window: w, globalThis: w })));
const quoted = (pointCautions) => heldPts.filter((p) => [[], ["氣胸史(虛構)", "懷孕 12 週(虛構)"]].some((safetyFlags) => w.AcuTingPreshift.summarizeCase({ id: "c.x", safetyFlags, soapNotes: [{ visitDate: "2026-01-02", pointsUsed: p.code }] }, { today: "2026-01-09", pointCautions }).drafts.problems.some((x) => DEPTH_ZH.test(x.text)))).map((p) => p.code);
ok(quoted(lookup()).length === 0, `診前單引出被攔的深度 ${quoted(lookup()).length} ${quoted(lookup()).join(" ")}`);
ok(quoted(lookup(function broken(s) { return s.replace('return withholdDepth(p, [p.cautions, en].filter(Boolean).join("\\n"));', 'return [p.cautions, en].filter(Boolean).join("\\n");'); })).length > 0, "負控:診前單不過守門就引得出來");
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
// ---- 頂端「艾灸」格不准跟同一張卡的艾灸欄相反(2026-12-23:22 個禁灸穴頂端印「可施灸」/「As indicated」) ----
// 名單直接從資料算(開頭寫不宜／禁止),不呼叫 app.js 的判斷 —— 判斷寫壞時,名單不會跟著一起壞。
const noMoxa = pts.filter((p) => /^(不宜|不可|禁)/.test(String(p.moxa_zh || "").trim())), YES = /可施灸|適用|溫灸|溫針|As indicated|Warm|依體質|Based on presentation/;
const strong = (html) => (html.match(/<strong>([^<]*)<\/strong>/) || [])[1], WANT = { bilingual: "不宜灸", english: "Not recommended" };
const saysYes = (view) => noMoxa.flatMap((p) => ["bilingual", "english"].filter((m) => { const h = view(p, m).moxa; return strong(h) !== WANT[m] || YES.test(h); }).map((m) => p.code + "/" + m));
ok(noMoxa.length > 0 && saysYes(show).length === 0, `艾灸欄寫不宜的 ${noMoxa.length} 穴,頂端兩種模式都寫不宜灸;不符 ${saysYes(show).length} ${saysYes(show).join(" ")}`);
ok(noMoxa.every((p) => ["bilingual", "english"].every((m) => show(p, m).text.includes(String(p.moxa_zh).trim()))), "同一批穴:內文兩種模式都印出艾灸欄原句(小字叫人看下面,下面要真的有)");
const steps = pts.filter((p) => !noMoxa.includes(p) && String(p.moxa_zh || "").trim().length > 5);
ok(steps.length > 0 && steps.every((p) => strong(show(p, "bilingual").moxa) === "可施灸 (詳見內文步驟)" && strong(show(p, "english").moxa) === "As indicated"), `有施灸步驟的 ${steps.length} 穴,頂端照舊(含「孕婦禁灸」寫在步驟後面的 ST22、ST26)`);
ok(/孕婦/.test(pts.find((p) => p.code === "ST26").moxa_zh) && steps.some((p) => p.code === "ST26"), "孕婦禁灸不等於禁灸穴:ST26 不算在內");
ok(saysYes(load(function broken(s) { return s.replace("moxaProhibited(point) || /明列禁灸/", "/明列禁灸/"); })).length >= noMoxa.length, "負控:拿掉頂端的禁灸判斷,每一穴都抓得到");
ok(saysYes(load(function broken(s) { return s.replace("不建議|不宜|禁", "不建議|禁"); })).length === noMoxa.length, "負控:英文對照漏掉「不宜」,就會翻成 As indicated");
const tileLeaks = (view) => heldPts.filter((p) => ["bilingual", "english"].some((m) => DEPTH_ZH.test(view(p, m).moxa) || DEPTH.test(view(p, m).moxa))).map((p) => p.code);
ok(tileLeaks(show).length === 0, `針法被攔的 ${heldPts.length} 穴,頂端艾灸格的小字漏出深度 ${tileLeaks(show).length} ${tileLeaks(show).join(" ")}`);
ok(tileLeaks(load(function broken(s) { return s.replace("withholdDepth(point, point.cautions) || zh", "point.cautions || zh"); })).length > 0, "負控:頂端格的小字不過守門就漏");
// ---- 頂端「艾灸」格只准照來源寫(2026-12-23:300 張沒有灸法來源的卡印「依證溫灸或溫針」;15 個奇穴的艾灸欄寫來源沒說或禁灸,頂端卻印可施灸) ----
// 下面四份名單是人逐條讀原文分的,不是程式算的。新的卡提到灸法卻不在名單上 → 紅,先讀再分,不要只改正規表達式。
const set = (s) => new Set(s.split(" "));
const OWN = set("EX-UE13 EX-UE14 EX-UE15 EX-UE16 EX-UE17 EX-LE1 EX-LE3 EX-LE6 EX-LE7 EX-LE8 EX-LE9 EX-LE11 EX-LE13 EX-LE14 EX-LE15 EX-LE16 T33.07 T88.09"); // 原文說這一穴可灸
const OTHER = set("T11.01 T11.24 T33.13 T77.19 T1010.15"); // 提到灸,但灸的是別的穴
const RULED = set("EX-UE12 EX-LE2 EX-LE5 EX-LE4"); // 原文寫 Moxa applicable / Direct moxa contraindicated,走既有規則
const SILENT = set("EX-HN4 EX-HN5 EX-HN7 EX-HN11 EX-HN12 EX-HN13 EX-HN17 EX-HN18 EX-HN19 EX-HN21 EX-HN22 EX-CA2 EX-UE7 EX-UE10"); // 艾灸欄寫的是「來源沒說」
const D = {}; for (const f of ["data/tung/point_index.js", "data/generated/app_data.js"]) vm.runInNewContext(fs.readFileSync(path.join(ROOT, f), "utf8"), Object.assign(D, { globalThis: D, window: D }));
const cards = (mutate = (s) => s) => {
  const body = extractFunctions(src, [...FNS, "tungIndexPoint"]), out = mutate(body); if (mutate.name === "broken" && out === body) throw new Error("負控沒有改到程式,測試無效");
  const c = vm.createContext({ contentMode: "bilingual", channelPrefixMeta: {}, escapeHtml: String, tungPointVisualLinks: () => [], channelCodeFromPointCode: (x) => String(x).replace(/\d+$/, "") }); vm.runInContext(out, c);
  const list = [...pts.filter((p) => !p.moxa_zh).map((r) => [r, c.adapt361Record(r)]), ...[...D.ACUTING_APP_DATA.extraPoints, ...D.ACUTING_APP_DATA.scalpPoints].map((r) => [r, r]), ...D.ACUTING_TUNG_INDEX.points.map((r) => [r, c.tungIndexPoint(r)])];
  return list.map(([raw, p]) => { const at = (m) => { c.contentMode = m; return c.moxaHeroFact(p); }; return { code: p.code, raw, filled: String(p.moxaZh || "").trim().length > 5, zh: at("bilingual"), en: at("english") }; });
};
const words = (v, k = "") => typeof v === "string" ? (/^moxa/i.test(k) ? [] : [v.replace(/針灸/g, "")]) : v && typeof v === "object" ? Object.entries(v).flatMap(([a, b]) => words(b, Array.isArray(v) ? k : a)) : [];
const all = cards(), bare = all.filter((x) => !x.filled), rest = bare.filter((x) => !OWN.has(x.code) && !RULED.has(x.code));
const unread = bare.filter((x) => words(x.raw).some((t) => /灸|moxa|moxib/i.test(t))).map((x) => x.code).filter((k) => !OWN.has(k) && !OTHER.has(k) && !RULED.has(k));
ok(unread.length === 0, `提到灸法的卡都有人讀過分類;沒讀過 ${unread.length} ${unread.slice(0, 8).join(" ")}`);
const SOFT = /依體質與病勢判斷|Based on presentation/; // 小字是卡片自己的注意事項,可能有「依體質」三字(T11.06 孕期慎針);只擋程式補的那兩句
const unstated = (x) => strong(x.zh) === "來源未載明" && strong(x.en) === "Not stated in source" && !SOFT.test(x.zh) && !SOFT.test(x.en);
const invents = (list) => list.filter((x) => (SILENT.has(x.code) || rest.some((r) => r.code === x.code)) && !unstated(x)).map((x) => x.code);
ok(rest.length > 0 && invents(all).length === 0, `沒有來源的 ${rest.length} 張與艾灸欄寫「來源沒說」的 ${SILENT.size} 張,兩種模式都印來源未載明;自己補的 ${invents(all).length} ${invents(all).slice(0, 8).join(" ")}`);
ok([...OWN].every((k) => all.some((x) => x.code === k && /溫灸/.test(strong(x.zh)) && /Warm|As indicated/.test(strong(x.en)))), `原文說這一穴可灸的 ${OWN.size} 張照舊`);
const neiying = all.find((x) => x.code === "EX-HN9"), filled = all.filter((x) => x.filled && x.code !== "EX-HN9" && !SILENT.has(x.code));
ok(strong(neiying.zh) === "不宜灸" && strong(neiying.en) === "Not recommended", "內迎香:來源明列禁灸,頂端寫不宜灸");
ok(filled.length > 0 && filled.every((x) => strong(x.zh) === "可施灸 (詳見內文步驟)"), `有來源明寫可灸的 ${filled.length} 個奇穴照舊(含「一個來源可灸、另一個沒說」的 EX-HN8、EX-B9)`);
ok(invents(cards(function broken(s) { return s.replace(/return "來源未載明";\n\}/, 'return "依證溫灸或溫針";\n}'); })).length === rest.length, "負控:把預設值改回「依證溫灸或溫針」,每一張都抓得到");
ok(invents(cards(function broken(s) { return s.replace('if (silent) return "來源未載明";', ""); })).length === SILENT.size, "負控:拿掉「來源沒說」的判斷,那 14 張又變回可施灸");
ok(invents(cards(function broken(s) { return s.replace(/  if \(\/來源未載明\/[^\n]*\n/, ""); })).length === rest.length + SILENT.size, "負控:英文對照漏掉,就會翻成 As indicated");
console.log(fail ? `FAIL test-point-danger-render: ${fail}` : "PASS test-point-danger-render"); process.exit(fail ? 1 : 0);
