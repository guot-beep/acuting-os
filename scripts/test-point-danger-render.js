#!/usr/bin/env node
/* 穴位的逐穴危險句(danger)兩種語言模式都要印;針法被攔的穴,英文禁忌行不准再印同一個深度。
 * 起因(2026-12-23):danger 只併進中文 cautions,28 穴的英文模式看不到氣胸、孕期警告(GB22、CV3)。
 * 跑 app.js 的真函式 + 正式 bundle(data/generated/points_361.js),不是複製品。負控在最後。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { extractFunctions } = require("./lib/extract-app-functions.js");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
const FNS = ["needling361Text", "readableEnglish", "readableIdentityEn", "adapt361Record", "needlingDepthConflict", "withholdDepth", "needlingArticle", "moxaProhibited", "moxaDisputeLines", "heroCautionEn", "moxaHeroFact", "inferMoxaText", "moxaTextEn", "heroFact"];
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
ok(leaks(load(function broken(s) { return s.replace("withholdDepth(point, exceptDisputes(asText(point.pointCautionsEn)))", "asText(point.pointCautionsEn)"); })).length > 0, "負控:拿掉守門,深度就從禁忌行漏出來");
// ---- 中文模式的【安全提醒】走同一道守門(ST12、SP21、CV22):上面剛說「不顯示數字」,下面不准照印同一個深度 ----
const DEPTH_ZH = /(?:刺|進針|控制在?)[^。；;\n]*?\d+(?:\.\d+)?\s*(?:[–\-~～至]\s*\d+(?:\.\d+)?)?\s*(?:cun|寸|吋)/;
const held = (r) => !!r.conflict && !r.conflict.endsWith("-soft"), heldPts = pts.filter((p) => held(show(p, "bilingual")));
const zhLeaks = (view) => heldPts.filter((p) => DEPTH_ZH.test(view(p, "bilingual").text)).map((p) => p.code);
ok(heldPts.length > 0 && zhLeaks(show).length === 0, `針法被攔的 ${heldPts.length} 穴,中文整段漏出深度 ${zhLeaks(show).length} ${zhLeaks(show).join(" ")}`);
// 灸法說法不一的 36 穴,講灸法的那幾行改印在艾灸段;其餘的行原樣、原順序留在安全提醒。
const BOOK31 = "LU3 LU8 LU10 LU11 LI1 ST7 ST32 SP1 SP7 SP9 SP16 SP20 SI9 SI18 BL11 BL30 BL36 BL37 BL40 BL43 BL62 TE16 TE18 GB15 GB22 GB29 GB33 GB42 CV15 GV6 GV7".split(" "), HAND4 = ["BL3", "BL8", "BL10", "GB9"], DISPUTED = new Set([...BOOK31, "LU5", ...HAND4]);
const aboutMoxa = (line) => /^(?:課本 AP Point Book（PDF 第 \d+ 頁）寫|[A-Z]{2} 經絡講義（PDF 第 \d+ 頁）寫|課件註記：(?:有稱)?不宜灸$)/.test(line.trim());
const touched = pts.filter((p) => { const r = show(p, "bilingual"); const own = String(r.point.cautions || "").split("\n").filter((l) => !(DISPUTED.has(p.code) && aboutMoxa(l))).join("\n"); return !held(r) && own && !r.text.includes(own); }).map((p) => p.code);
ok(touched.length === 0, `沒被攔的 ${pts.length - heldPts.length} 穴,安全提醒一字不動;被改到 ${touched.length} ${touched.slice(0, 5).join(" ")}`);
const W = { code: "X4", needling: "直刺0.3～0.5寸", acumethod_zh: "直刺0.3～0.5寸", acumethod_en: "Perpendicular insertion 0.3–0.5 cun", contraindications: ["⚠️ 深刺可能刺穿肺 —— 嚴格控制在 0.3–0.5 吋", "動脈在旁開 4 寸處"], cautions: "嚴禁直刺過深，宜直刺 0.3-0.5 寸，深刺易傷及肺尖引起氣胸。" };
const kept = show(W, "bilingual").text;
ok(!/0\.[35]/.test(kept) && ["深刺可能刺穿肺", "嚴格控制在", "旁開 4 寸處", "嚴禁直刺過深", "深刺易傷及肺尖引起氣胸"].every((x) => kept.includes(x)), "只換掉深度:警告的其他字與定位數字都留著");
ok(/0\.3/.test(load(function broken(s) { return s.replace("【安全提醒】\\n${withholdDepth(point, cautions)}", "【安全提醒】\\n${point.cautions}"); })(W, "bilingual").text), "負控:中文安全提醒不過守門就漏");
// 診前單「可能遇到的問題」引用同一張卡的注意事項:卡片不顯示的深度,那裡也不准引。跑真的 clinicalBriefView 接線 + js/preshift.js
const lookup = (mutate = (s) => s) => {
  const body = extractFunctions(src, ["needling361Text", "readableEnglish", "readableIdentityEn", "adapt361Record", "needlingDepthConflict", "withholdDepth", "clinicalLearningForNote", "clinicalBriefView"]), out = mutate(body);
  if (mutate.name === "broken" && out === body) throw new Error("負控沒有改到程式,測試無效");
  const c = vm.createContext({ contentMode: "bilingual", channelPrefixMeta: {}, channelCodeFromPointCode: (x) => String(x).replace(/\d+$/, ""), localDateISO: () => "2026-01-09", window: { AcuTingClinicalBriefUI: { build: (item, o) => o } } });
  vm.runInContext(out, c); c.points = pts.map((r) => c.adapt361Record(r));
  return c.clinicalBriefView({}).summaryOptions.pointCautions;
};
const w = {}; vm.createContext(Object.assign(w, { window: w, globalThis: w })); for (const f of ["js/point-code.js", "js/preshift.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), w);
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
// BL5 五處是人讀出來的:標題後第二句才寫「五處穴不可艾灸…請勿嘗試在五處穴上使用」,第一輪只看開頭就漏了它。
const noMoxa = pts.filter((p) => /^(不宜|不可|禁)/.test(String(p.moxa_zh || "").trim()) || p.code === "BL5"), YES = /可施灸|適用|溫灸|溫針|As indicated|Warm|依體質|Based on presentation/;
const strong = (html) => (html.match(/<strong>([^<]*)<\/strong>/) || [])[1], WANT = { bilingual: "不宜灸", english: "Not recommended" };
const saysYes = (view) => noMoxa.flatMap((p) => ["bilingual", "english"].filter((m) => { const h = view(p, m).moxa; return strong(h) !== WANT[m] || YES.test(h); }).map((m) => p.code + "/" + m));
ok(noMoxa.length > 0 && saysYes(show).length === 0, `艾灸欄寫不宜的 ${noMoxa.length} 穴,頂端兩種模式都寫不宜灸;不符 ${saysYes(show).length} ${saysYes(show).join(" ")}`);
ok(noMoxa.every((p) => ["bilingual", "english"].every((m) => show(p, m).text.includes(String(p.moxa_zh).trim()))), "同一批穴:內文兩種模式都印出艾灸欄原句(小字叫人看下面,下面要真的有)");
const steps = pts.filter((p) => !noMoxa.includes(p) && !DISPUTED.has(p.code) && String(p.moxa_zh || "").trim().length > 5);
ok(steps.length > 0 && steps.every((p) => strong(show(p, "bilingual").moxa) === "可施灸 (詳見內文步驟)" && strong(show(p, "english").moxa) === "As indicated"), `有施灸步驟的 ${steps.length} 穴,頂端照舊(含「孕婦禁灸」寫在步驟後面的 ST22、ST26)`);
ok(/孕婦/.test(pts.find((p) => p.code === "ST26").moxa_zh) && steps.some((p) => p.code === "ST26"), "孕婦禁灸不等於禁灸穴:ST26 不算在內");
ok(saysYes(load(function broken(s) { return s.replace("moxaProhibited(point) || /明列禁灸/", "/明列禁灸/"); })).length >= noMoxa.length, "負控:拿掉頂端的禁灸判斷,每一穴都抓得到");
ok(saysYes(load(function broken(s) { return s.replace("不建議|不宜|禁", "不建議|禁"); })).length === noMoxa.length, "負控:英文對照漏掉「不宜」,就會翻成 As indicated");
ok(saysYes(load(function broken(s) { return s.replace(" || /穴不可艾灸。[\\s\\S]*請勿嘗試在[^。]{1,6}穴上使用/.test(moxa)", ""); })).join() === "BL5/bilingual,BL5/english", "負控:只看艾灸欄開頭,五處就漏掉");
// ---- 課本說不宜灸、艾灸欄卻寫著步驟:頂端、內文都要說「來源說法不一」,而且印得出是哪一句(Ting 2026-12-23「標上，直接上線」) ----
const bothSay = { bilingual: "來源說法不一", english: "Sources disagree" }, BOOKLINE = { bilingual: /^課本 AP Point Book（PDF 第 (\d+) 頁）寫.+?原文「(.+?)」；(.+?)講義（PDF 第 (\d+) 頁）寫.+?原文「(.+?)」。$/, english: /^AP Point Book \(course text, PDF p\. (\d+)\): "(.+?)"; (.+?) channel handout \(PDF p\. (\d+)\): "(.+?)"\.$/ };
// 課本有條目但沒提灸法、只有講義寫不灸的 4 穴(Ting 2026-12-23「Ok」):只引講義,並寫明跟本卡的步驟不一致,不寫成課本說的。
const HANDLINE = { bilingual: /^([A-Z]{2}) 經絡講義（PDF 第 (\d+) 頁）寫(不灸|有人說不灸)，原文「(.+?)」；本卡艾灸欄寫有施灸步驟，兩者不一致。$/, english: /^([A-Z]{2}) channel handout \(PDF p\. (\d+)\): "(.+?)"; this card's moxibustion section gives steps, so the two disagree\.$/ };
const cited = (p, m) => [].concat((m === "english" ? p.cautions_en : p.cautions_zh) || []).filter((l) => (HAND4.includes(p.code) ? HANDLINE : BOOKLINE)[m].test(l));
const small = (html) => (html.match(/<small>([\s\S]*?)<\/small>/) || [])[1] || "";
const unsaid = (view) => pts.filter((p) => DISPUTED.has(p.code)).flatMap((p) => ["bilingual", "english"].filter((m) => {
  const r = view(p, m), line = p.code === "LU5" ? "課件註記：有稱不宜灸" : cited(p, m)[0], stepsAt = r.text.indexOf(String(p.moxa_zh).trim());
  return !line || strong(r.moxa) !== bothSay[m] || !small(r.moxa).includes(line) || r.text.split(line).length !== 2 || stepsAt < 0 || r.text.indexOf(line) > stepsAt || YES.test(r.moxa);
}).map((m) => p.code + "/" + m));
ok(unsaid(show).length === 0, `${DISPUTED.size} 穴兩種模式:頂端寫說法不一、小字印出原句,內文在步驟前面印一次,步驟照留;不符 ${unsaid(show).length} ${unsaid(show).slice(0, 6).join(" ")}`);
const flagged = (view) => pts.filter((p) => strong(view(p, "bilingual").moxa) === bothSay.bilingual || strong(view(p, "english").moxa) === bothSay.english).map((p) => p.code);
ok(flagged(show).length === DISPUTED.size && flagged(show).every((c) => DISPUTED.has(c)), `別的穴不准冒出「說法不一」;多出 ${flagged(show).filter((c) => !DISPUTED.has(c)).join(" ") || 0}`);
ok(["LI4", "LR1", "CV5", "SP6"].every((c) => /孕/.test(JSON.stringify(pts.find((p) => p.code === c).cautions)) && !DISPUTED.has(c)), "孕婦禁灸／慎灸的 LI4、LR1、CV5、SP6 不算這一穴的爭議");
ok(unsaid(load(function broken(s) { return s.replace('moxaDisputeLines(point).length ? "來源說法不一" : ', ""); })).length === DISPUTED.size * 2, "負控:拿掉判斷,每一穴兩種模式都抓得到");
ok(unsaid(load(function broken(s) { return s.replace("filter((line) => !moxaDisputes.includes(line.trim()))", "filter(() => true)"); })).length > DISPUTED.size, "負控:同一句在艾灸段和安全提醒各印一次就抓得到");
ok(flagged(load(function broken(s) { return s.replace("/孕|妊娠|經期|月經|既有|不把禁灸/", "/(?!)/"); })).includes("LI4"), "負控:不排除孕婦,合谷就被誤標");
// 引文逐句對回 repo 裡的課本:頁碼、所在的穴、原句都要一樣;反過來,課本寫不宜灸的每一穴,頂端都不准再印可施灸。
const course = (f) => fs.readFileSync(path.join(ROOT, "curriculum/acupoints", f + ".md"), "utf8").split(/\r?\n/);
const HEAD = /^\W*(L\.?I\.?|Lung|Lu|St|Sp|Ht|S\.?I\.?|U\.?B\.?|Kidney|Kid|Ki|K|P\.?C\.?|P|S\.?J\.?|G\.?B\.?|Liv|Lv|Du|Ren)\s*-?\s*(\d{1,2})\s*["“”']/i, ABBR = { UB: "BL", SJ: "TE", DU: "GV", REN: "CV", LIV: "LR", LV: "LR", K: "KI", KID: "KI", KIDNEY: "KI", P: "PC", LUNG: "LU" };
const book = []; { let page = 0, at = "", start = 0; for (const line of course("AP Point Book (1)")) { const pg = line.match(/^## p\.(\d+)/), h = line.match(HEAD), q = line.match(/(?:classically|traditionally) not recommended to moxa.*|mox\w* is forbidden|do not needle or moxa/i); if (pg) page = Number(pg[1]); if (h) { const k = h[1].replace(/\./g, "").toUpperCase(); at = (ABBR[k] || k) + h[2]; start = page; } if (q) book.push({ page, start, code: at, text: q[0] }); } }
const bare0 = (t) => t.replace(/[\s.]+$/, ""), HAND = { LU: ["LU", "1 LUNG CHANNEL OF HAND TAI YIN"], LI: ["LI", "2 LARGE INTESTINE CHANNEL OF HAND YANG MING"], ST: ["ST", "3 STOMACH CHANNEL OF FOOT YANG MING"], SP: ["SP", "4 SPLEEN CHANNEL OF FOOT TAI YIN"], SI: ["SI", "6 SMALL INTESTINE CHANNEL OF HAND TAI YANG"], BL: ["UB", "7 URINARY BLADDER CHANNEL OF FOOT TAI YANG"], TE: ["SJ|TE|TB|TW", "10 SAN JIAO CHANNEL OF HAND SHAO YANG"], GB: ["GB", "11 GALLBLADDER CHANNEL OF FOOT SHAO YANG"], CV: ["REN|CV", "13 CONCEPTION VESSEL (REN CHANNEL)"], GV: ["DU|GV", "14 DU CHANNEL (GOVERNING VESSEL)"] };
const NOLABEL = new Set(["ST32"]); // 抽取文字裡第 4 頁掉了「ST-32」這個標籤,原稿 PDF 用 pdftotext -table 與 -raw 兩種方式重抽都有(2026-12-23)
const pageOf = (f, n) => { const l = course(f), i = l.indexOf("## p." + n), j = l.findIndex((x, k) => k > i && /^## p\./.test(x)); return i < 0 ? "" : l.slice(i, j < 0 ? undefined : j).join(" ").replace(/\s+/g, " "); };
const wrong = (list, shift = 0) => list.filter((code) => { const p = pts.find((x) => x.code === code), [, pre, n] = code.match(/^([A-Z]+)(\d+)$/), z = (cited(p, "bilingual")[0] || "").match(BOOKLINE.bilingual), e = (cited(p, "english")[0] || "").match(BOOKLINE.english), b = book.filter((x) => x.code === code);
  if (!z || !e || b.length !== 1 || cited(p, "bilingual").length !== 1 || cited(p, "english").length !== 1 || z[1] !== e[1] || z[2] !== e[2] || z[4] !== e[4] || z[5] !== e[5]) return true;
  const hand = pageOf(HAND[pre][1], Number(z[4])), src2 = ["AP Point Book (1).pdf#p" + b[0].start, HAND[pre][1] + ".pdf#p" + z[4]].map((x) => "curriculum/acupoints/" + x);
  return b[0].page + shift !== Number(z[1]) || bare0(b[0].text) !== bare0(z[2]) || !(NOLABEL.has(code) || new RegExp("\\b(?:" + HAND[pre][0] + ")\\s*-?\\s*" + n + "\\b", "i").test(hand)) || !hand.includes(z[5]) || !["cautions_zh", "cautions_en"].every((k) => src2.every((x) => (p.field_sources[k] || []).includes(x))); });
// 卡片上的頁碼是那一句所在的頁;來源欄的 #p 照這個庫的慣例指向該穴條目的起始頁(只有 BL40 跨頁:條目 180、那一句 181)。
ok(wrong(BOOK31).length === 0, `${BOOK31.length} 句引文的頁碼、穴名、原句、來源欄都跟 repo 裡的課本一致;不符 ${wrong(BOOK31).length} ${wrong(BOOK31).join(" ")}`);
// 這一行會被別的程式掃(進針攔截的器官字眼、深度檔案的胸部分類、卡片的解剖詞):只准講灸法,不准帶進臟腑或部位的字(原本寫「肺經講義」,天府就被歸成胸部穴)。
const ORGAN = /[肺心肝脾腎胃膽腸胸腹背頭眼耳]|膀胱|動脈|血管|神經|lung|heart|liver|spleen|kidney|stomach|bladder|intestin|chest|arter|spin/i, loud = [...BOOK31, ...HAND4].filter((c) => ["bilingual", "english"].some((m) => { const p = pts.find((x) => x.code === c), l = cited(p, m)[0]; const off = { ...p, cautions: p.cautions.split("\n").filter((x) => x !== l).join("\n"), cautions_zh: p.cautions_zh.filter((x) => x !== l), contraindications: p.contraindications.filter((x) => x !== l), cautions_en: p.cautions_en.filter((x) => x !== l) }; return ORGAN.test(l) || show(p, m).conflict !== show(off, m).conflict; }));
ok(loud.length === 0, `新加的灸法句不帶臟腑字,也不改變進針攔截的判定;有 ${loud.length} ${loud.join(" ")}`);
ok(wrong(BOOK31, 1).length === BOOK31.length, "負控:頁碼差一頁,每一句都抓得到");
const stillYes = [...new Set(book.map((x) => x.code))].filter((c) => !noMoxa.some((p) => p.code === c) && !DISPUTED.has(c));
ok(new Set(book.map((x) => x.code)).size === 44 && stillYes.length === 0, `課本寫不宜灸或禁灸的 ${new Set(book.map((x) => x.code)).size} 穴,頂端不是不宜灸就是說法不一;漏 ${stillYes.join(" ") || 0}`);
// 只有講義寫不灸的 4 穴:原句要在講義裡「那一穴自己的段落」,不能只是同一頁有這幾個字(同頁別的穴也寫 No Moxibustion)。
const rows = {}; for (const [pre, [label, file]] of Object.entries({ ...HAND, HT: ["HT|HE", "5 HEART CHANNEL OF HAND SHAO YIN"] })) { let page = 0, at = ""; let l; try { l = course(file); } catch { continue; } for (const line of l) { const pg = line.match(/^## p\.(\d+)/), h = line.match(new RegExp("^\\W*(?:" + label + ")\\s*-?\\s*(\\d{1,2})\\*{0,2}(?=\\s|$)", "i")); if (pg) { page = Number(pg[1]); continue; } if (h) { at = pre + Number(h[1]); if (!rows[at]) rows[at] = { page, text: "" }; } if (at) rows[at].text += " " + line.split("•")[0].trim(); } }
// 文字檔第 1 頁把 UB-3、UB-4 兩個標籤排在一起、兩句灸法接在後面;原稿用 pdftotext -table 與 -raw 重抽都是 UB-3 No Moxibustion、UB-4 Moxibustion Applicable(2026-12-23)。
if (/^(?:(?!moxib).)*No Moxibustion(?:(?!moxib).)*Moxibustion Applicable/i.test(rows.BL4.text)) { rows.BL3.text += " No Moxibustion"; rows.BL4.text = rows.BL4.text.replace("No Moxibustion", ""); }
const wrong4 = (table) => HAND4.filter((code) => { const p = pts.find((x) => x.code === code), z = (cited(p, "bilingual")[0] || "").match(HANDLINE.bilingual), e = (cited(p, "english")[0] || "").match(HANDLINE.english), row = table[code], pre = code.replace(/\d+/, "");
  return !z || !e || !row || cited(p, "bilingual").length !== 1 || cited(p, "english").length !== 1 || z[1] !== pre || e[1] !== pre || z[2] !== e[2] || z[4] !== e[3] || (z[3] === "有人說不灸") !== /some say/i.test(z[4]) || row.page !== Number(z[2]) || !row.text.replace(/\s+/g, " ").includes(z[4]) || book.some((x) => x.code === code) || !["cautions_zh", "cautions_en"].every((k) => (p.field_sources[k] || []).includes("curriculum/acupoints/" + HAND[pre][1] + ".pdf#p" + z[2])); });
ok(wrong4(rows).length === 0, `只有講義寫不灸的 ${HAND4.length} 穴:頁碼、原句、來源欄都對得回講義裡那一穴的段落;不符 ${wrong4(rows).join(" ") || 0}`);
ok(wrong4({ ...rows, BL3: rows.BL4, BL8: rows.BL7, BL10: rows.BL9, GB9: rows.GB10 }).length === HAND4.length, "負控:拿隔壁穴的段落來對,每一句都抓得到");
// 反過來:14 份講義裡寫不灸(或有人說不灸)的每一穴,頂端都不准印可施灸。名單是原稿 PDF 用 pdftotext -table 逐列抽的(repo 的文字檔有幾頁標籤錯位,只拿來旁證)。
// GV22、GV23 不在內:講義寫的是嬰幼兒不針不灸,是對象限制,同一格另寫 Applicable。
const HANDNO = "LU3 LU5 LU11 LI1 LI19 LI20 ST1 ST2 ST8 ST9 SI18 BL1 BL2 BL3 BL6 BL8 BL10 TE23 GB1 GB9 GV6 GV15 GV16 GV26 GV27 GV28".split(" "), handYes = (view) => pts.filter((p) => HANDNO.includes(p.code) && YES.test(view(p, "bilingual").moxa)).map((p) => p.code);
const inText = Object.keys(rows).filter((c) => /no mox|say no/i.test(rows[c].text) && !["GV22", "GV23"].includes(c)), unlisted = inText.filter((c) => !HANDNO.includes(c));
ok(inText.length >= 18 && unlisted.length === 0, `文字檔裡讀得到的 ${inText.length} 穴都在名單內;多出 ${unlisted.join(" ") || 0}`);
ok(handYes(show).length === 0 && HANDNO.every((c) => pts.some((p) => p.code === c)), `講義寫不灸的 ${HANDNO.length} 穴,頂端都不印可施灸;漏 ${handYes(show).join(" ") || 0}`);
ok(handYes(load(function broken(s) { return s.replace("|寫(?:有人說)?不灸/", "/"); })).join() === HAND4.join(), "負控:判斷式不認「寫不灸」,正好漏這 4 穴");
// 內外寫反(BL60 崑崙的英文針法曾寫 behind medial malleolus,那是 KI3 的位置;Ting 2026-12-23「改崑崙」):定位只提一側的穴,針法不准寫另一側。
const SIDES = [[/內踝|medial\s+malleol/i, /外踝|lateral\s+malleol/i], [/內上髁|medial\s+(?:humeral\s+)?epicondyl/i, /外上髁|lateral\s+(?:humeral\s+)?epicondyl/i]], flatText = (...v) => v.flat(9).filter((x) => typeof x === "string").join(" ");
const sided = (list) => list.flatMap((p) => { const loc = flatText(p.location_zh, p.location, p.location_en), tech = flatText(p.acumethod_zh, p.acumethod_en, p.needling, p.exam_pearl, p.exam_pearl_en); return SIDES.filter(([inner, outer]) => inner.test(loc) !== outer.test(loc)).map(([inner, outer]) => ({ code: p.code, bad: (inner.test(loc) ? outer : inner).test(tech) && !(inner.test(loc) ? inner : outer).test(tech) })); });
const flipped = (list) => sided(list).filter((x) => x.bad).map((x) => x.code);
ok(sided(pts).length >= 15 && flipped(pts).length === 0, `定位只寫一側踝或上髁的 ${sided(pts).length} 穴,針法沒有寫到另一側;寫反 ${flipped(pts).join(" ") || 0}`);
ok(flipped(pts.map((p) => (p.code === "BL60" ? { ...p, acumethod_en: p.acumethod_en.replace("the lateral", "medial") } : p))).join() === "BL60", "負控:把崑崙改回 medial 就抓得到");
const tileLeaks = (view) => heldPts.filter((p) => ["bilingual", "english"].some((m) => DEPTH_ZH.test(view(p, m).moxa) || DEPTH.test(view(p, m).moxa))).map((p) => p.code);
ok(tileLeaks(show).length === 0, `針法被攔的 ${heldPts.length} 穴,頂端艾灸格的小字漏出深度 ${tileLeaks(show).length} ${tileLeaks(show).join(" ")}`);
ok(tileLeaks(load(function broken(s) { return s.replace("withholdDepth(point, point.cautions) || zh", "point.cautions || zh"); })).length > 0, "負控:頂端格的小字不過守門就漏");
// ---- 頂端「艾灸」格只准照來源寫(2026-12-23:300 張沒有灸法來源的卡印「依證溫灸或溫針」;15 個奇穴的艾灸欄寫來源沒說或禁灸,頂端卻印可施灸) ----
// 下面四份名單是人逐條讀原文分的,不是程式算的。新的卡提到灸法卻不在名單上 → 紅,先讀再分,不要只改正規表達式。
const set = (s) => new Set(s.split(" "));
const OWN = set("EX-UE13 EX-UE14 EX-UE15 EX-UE16 EX-UE17 EX-LE1 EX-LE3 EX-LE6 EX-LE7 EX-LE8 EX-LE9 EX-LE11 EX-LE13 EX-LE14 EX-LE15 EX-LE16 T33.07 T88.09"); // 原文說這一穴可灸
const OTHER = set("T11.01 T11.24 T33.13 T77.19 T1010.15"); // 提到灸,但灸的是別的穴
const RULED = set("EX-UE12 EX-LE2 EX-LE5 EX-LE4"); // 原文寫 Moxa applicable / Direct moxa contraindicated,走既有規則
const SILENT = set("EX-HN4 EX-HN5 EX-HN7 EX-HN11 EX-HN12 EX-HN13 EX-HN17 EX-HN18 EX-HN19 EX-HN21 EX-HN22 EX-CA2 EX-UE7 EX-UE10 EX-UE18"); // 艾灸欄寫的是「來源沒說」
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
ok(strong(cards(function broken(s) { return s.replace("|既有|不把禁灸", ""); }).find((x) => x.code === "EX-HN6").zh) === bothSay.bilingual, "負控:耳尖「既有『禁灸』」找不到來源,不排除就會被說成有來源不宜灸");
ok(invents(cards(function broken(s) { return s.replace(/return "來源未載明";\n\}/, 'return "依證溫灸或溫針";\n}'); })).length === rest.length, "負控:把預設值改回「依證溫灸或溫針」,每一張都抓得到");
ok(invents(cards(function broken(s) { return s.replace('if (silent) return "來源未載明";', ""); })).length === SILENT.size, "負控:拿掉「來源沒說」的判斷,那 14 張又變回可施灸");
ok(invents(cards(function broken(s) { return s.replace(/  if \(\/來源未載明\/[^\n]*\n/, ""); })).length === rest.length + SILENT.size, "負控:英文對照漏掉,就會翻成 As indicated");
// ---- 英文欄只剩標點的殘骸(2026-12-31):當作沒有英文,改印中文原文並標明;SP6「⚠️ 孕婦禁針」不准只剩 ⚠️ ----
{ const F = ["needling361Text", "readableEnglish", "readableIdentityEn", "adapt361Record", "examPearlSection", "boldMarkers", "withholdDepth", "needlingDepthConflict"], body = extractFunctions(src, F);
  const make = (m = (x) => x) => { const out = m(body); if (m.length && m.name === "broken" && out === body) throw new Error("負控沒有改到程式,測試無效");
    const ctx = vm.createContext({ contentMode: "english", channelPrefixMeta: {}, escapeHtml: String, channelCodeFromPointCode: (x) => String(x).replace(/\d+$/, "") }); vm.runInContext(out, ctx); return ctx; };
  const EN = ["examPearlEn", "anatomyEn", "combinePointsEn", "modernResearchEn", "massageEn"];
  // 判準跟程式分開寫:兩個標點之間沒有字,或介系詞後面直接接標點
  const hollow = (t) => (t.match(/[、，。]\s*[、，。]|\b(?:at|with)\s*[.,;，。]/g) || []).length > 0;
  const bad = (ctx) => pts.flatMap((p) => { const a = ctx.adapt361Record(p); return [...EN.filter((k) => hollow(a[k])).map((k) => p.code + "." + k), ...a.pointIdentityEn.filter((t) => !/[A-Za-z]/.test(t)).map(() => p.code + ".identity")]; });
  const ctx = make(), left = bad(ctx), raw = bad(make(function broken(x) { return x.replace(/holes >= 2 && holes \* 6 > words/, "false").replace(/holes >= 1 && words < 4/, "false").replace(/cut && holes/, "false && holes").replace("(source text, Chinese) ${zh[i]}", "⚠️"); }));
  ok(left.length === 0, "英文欄殘骸不進畫面,漏 " + left.length + " " + left.slice(0, 5).join(" "));
  ok(raw.length > 900, "負控:拿掉判斷就抓得到(" + raw.length + " 格)");
  const of = (code) => ctx.adapt361Record(pts.find((p) => p.code === code));
  ok(of("SP6").pointIdentityEn.some((t) => /孕婦禁針/.test(t)) && of("ST12").pointIdentityEn.some((t) => /不可深刺/.test(t)), "SP6 孕期、ST12 深刺警告在英文標籤看得到原文");
  ok(["PC6", "ST36"].every((x) => { const p = pts.find((q) => q.code === x), a = of(x); return a.combinePointsEn === p.combine_points_en && a.anatomyEn === p.anatomy_en && a.massageEn === p.massage_en; }) && of("BL45").combinePointsEn, "真的英文照印(PC6、ST36、BL45)");
  ok(ctx.readableEnglish("On the head, 0.5 cun within the anterior hairline (GV24), at the midline.") && ctx.readableEnglish("Moxibustion: 3–5 cm.") && !ctx.readableEnglish("Located at , . nerve ."), "一般英文句不誤擋");
  ok(/\(source text, Chinese\)/.test(ctx.examPearlSection(of("LI2"))) , "考點退回中文時有標明"); }
console.log(fail ? `FAIL test-point-danger-render: ${fail}` : "PASS test-point-danger-render"); process.exit(fail ? 1 : 0);
