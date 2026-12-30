#!/usr/bin/env node
/**
 * validate-interaction-check.js — D38 交互檢查的真值表:引擎(js/interaction-check.js)+ 索引 + 對照表 + 渲染 + 診前單。
 *
 * 為什麼要這支:資料驗證器全綠、畫面在說謊,是這個庫抓過七次的病。這支用真的知識庫、真的 app.js 函式
 * (從 app.js 抽出來在 sandbox 跑,不複製邏輯)跑虛構病例,斷言畫面上會出現什麼、不會出現什麼。
 *
 *   索引   :藥卡上每一列 `with` 指得到卡片的標籤交互列,都進了 buildIndex(A 不會被吃掉);索引沒有懸空的 id。
 *   對照表 :對照表裡每個旗標都真的存在於卡片上(不然 B 層永遠不會命中而沒人發現);藥卡用到的每個旗標都有中文名。
 *   引擎   :華法林 × 血府逐瘀湯 → B 層命中數 = 獨立算出的「方中帶出血類旗標的味數」;A 層要有來源;停用的藥不算;
 *           沒卡的藥明說沒查;沒組成的方明說沒比對;同一組已有 A 時 B 不重列。
 *   措辭   :任何輸出都不准出現「無交互作用」;沒命中一定說「這不代表安全」;B 層一定說「不是交互作用的證據」。
 *   渲染   :病例頁交互檢查卡三層都畫得出來;模組沒載入要明說;來源被拿掉時要說「這一列沒有來源」(突變測試)。
 *   診前單 :結構化用藥的出血風險跟「文字提到」分開列;A/B/C 進「可能遇到的問題」;沒給引擎時不假裝比對過。
 *   沒得比 :卡片在、但那一層要讀的欄位是空的 → 畫面點名哪一項、缺哪一塊(2026-12-24)。全庫每一張藥卡、
 *           每一首方的每一味都掃:不是「比過」就是「點名沒比」,沒有第三種。測資用突變的知識庫,不靠哪張卡現在剛好沒標。
 *
 * 所有病例都是虛構的(沒有 patientCode、caseTitle)。抽 0 筆 = FAIL,不准空跑通過。
 * 用法:node scripts/validate-interaction-check.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) pass++;
  else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 400) : ""}`); }
}

// ── 真的知識庫(index.html 載入的 knowledge 片) ──
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const shards = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1].split("?")[0]).filter((s) => s.startsWith("data/generated/knowledge"));
const kctx = { window: {} }; kctx.globalThis = kctx.window; vm.createContext(kctx);
for (const s of shards) vm.runInContext(fs.readFileSync(path.join(ROOT, s), "utf8"), kctx);
const K = kctx.window.ACUTING_KNOWLEDGE;
const recs = (k) => (K && K[k] && K[k].records) || [];
check("知識庫載入:pharmDrugs / herbs / formulas / supplementRecords 都有資料", recs("pharmDrugs").length > 0 && recs("herbs").length > 0 && recs("formulas").length > 0 && recs("supplementRecords").length > 0,
  { shards, drugs: recs("pharmDrugs").length });
check("知識庫載入:integrativeFlagCrosswalk 在 bundle 裡", !!(K && K.integrativeFlagCrosswalk && Array.isArray(K.integrativeFlagCrosswalk.risk_classes) && K.integrativeFlagCrosswalk.risk_classes.length));

const IC = require("../js/interaction-check.js");
const P = require("../js/preshift.js");
const ids = (k) => new Set(recs(k).map((r) => r.id));
const herbIds = ids("herbs"), suppIds = ids("supplementRecords"), formulaIds = ids("formulas");

// ── 索引 ──
const index = IC.buildIndex(K);
let expected = 0;
for (const d of recs("pharmDrugs")) for (const row of d.herb_drug_interactions_graded || []) {
  const w = String(row.with || "");
  if ((w.startsWith("herb.") && herbIds.has(w)) || (w.startsWith("supp.") && suppIds.has(w))) expected++;
}
check("索引:每一列指得到卡片的標籤交互列都進了索引", index.length === expected && expected > 0, { index: index.length, expected });
const dangling = index.filter((x) => !(herbIds.has(x.otherId) || suppIds.has(x.otherId) || formulaIds.has(x.otherId)));
check("索引:沒有指到不存在卡片的列", dangling.length === 0, dangling.map((x) => x.otherId));
check("索引:每一列都有來源", index.every((x) => x.sources.length > 0), index.filter((x) => !x.sources.length).map((x) => x.id));
check("索引:evidence 不印生 enum(每一列都有顯示字)", index.every((x) => x.evidenceLabel && !/_/.test(x.evidenceLabel)));

// ── 對照表 ──
const cw = K.integrativeFlagCrosswalk;
const drugFlagsInData = new Set(recs("pharmDrugs").flatMap((d) => d.integrative_clinical_flags || []));
const herbFlagsInData = new Set(recs("herbs").flatMap((h) => h.safety_flags || []));
const suppFlagsInData = new Set(recs("supplementRecords").flatMap((s) => (s.key_safety_notes || []).flatMap((n) => n.interaction_flags || [])));
for (const rc of cw.risk_classes) {
  for (const f of rc.drug_flags || []) check(`對照表 ${rc.id}:藥卡旗標 ${f} 真的出現在藥卡上`, drugFlagsInData.has(f));
  for (const f of rc.herb_flags || []) check(`對照表 ${rc.id}:中藥卡旗標 ${f} 真的出現在中藥卡上`, herbFlagsInData.has(f));
  for (const f of rc.supplement_flags || []) check(`對照表 ${rc.id}:補充劑旗標 ${f} 真的出現在補充劑卡上`, suppFlagsInData.has(f));
  check(`對照表 ${rc.id}:有中文名`, !!String(rc.name_zh || "").trim());
}
for (const f of drugFlagsInData) check(`藥卡旗標 ${f} 在對照表有中文名(不然畫面會不顯示它)`, !!IC.drugFlagLabel(K, f));
check("補充劑卡上真的有旗標可以查", suppFlagsInData.size > 0);
for (const f of suppFlagsInData) {
  const l = IC.suppFlagLabel(K, f);
  check(`補充劑旗標 ${f} 在對照表有中英文名(不然病例頁會不顯示它)`, !!(l && l.zh && l.en && !/_/.test(l.zh + l.en)), l);
}

// ── 引擎 ──
const FXZ = "formula.xue_fu_zhu_yu_tang";
const fxz = recs("formulas").find((r) => r.id === FXZ);
check("固定測資:血府逐瘀湯存在且有組成", !!(fxz && (fxz.composition || []).length));
const bleedClass = cw.risk_classes.find((r) => r.id === "bleeding");
const bleedHerbs = new Set((fxz.composition || []).map((c) => c.herb_id).filter((h) => {
  const r = recs("herbs").find((x) => x.id === h);
  return r && (r.safety_flags || []).some((f) => bleedClass.herb_flags.includes(f));
}));
const ex = (agentId, status, extra) => Object.assign({ id: "e_" + agentId, agentId, status: status || "current" }, extra || {});

const r1 = IC.check(K, { exposures: [ex("drug.warfarin")], formulaLinks: [FXZ] });
const r1Bherbs = new Set(r1.tierB.filter((b) => b.riskClassId === "bleeding" && b.otherKind === "herb").map((b) => b.otherId));
check("華法林 × 血府逐瘀湯:B 層出血類命中數 = 獨立算出的味數", r1Bherbs.size === bleedHerbs.size && bleedHerbs.size > 0, { got: [...r1Bherbs], expected: [...bleedHerbs] });
check("華法林 × 血府逐瘀湯:B 層每一條都寫了在哪首方裡", r1.tierB.every((b) => /血府逐瘀湯/.test(b.via)));
check("華法林 × 血府逐瘀湯:A 層 0 條(標籤沒點名這些藥材)", r1.tierA.length === 0, r1.tierA);
check("華法林:C 層帶出藥卡的針刺注意(逐字)", r1.tierC.length === 1 && r1.tierC[0].noteZh === recs("pharmDrugs").find((d) => d.id === "drug.warfarin").acupuncture_note_zh);
check("華法林:comparedA = 索引裡華法林的列數", r1.comparedA === index.filter((x) => x.drugId === "drug.warfarin").length && r1.comparedA > 0);

const r2 = IC.check(K, { exposures: [ex("drug.warfarin")], herbLinks: ["herb.ren_shen"] });
check("華法林 × 人參(單味):A 層 1 條,帶 DailyMed 來源", r2.tierA.length === 1 && /^dailymed:/.test(r2.tierA[0].sources[0] || ""), r2.tierA);
check("華法林 × 人參:同一組已有 A,B 不重列", !r2.tierB.some((b) => b.otherId === "herb.ren_shen"));

const r3 = IC.check(K, { exposures: [ex("drug.warfarin"), ex("supp.garlic")] });
check("華法林 + 大蒜補充劑:A 層命中(標籤列已連到 supp.garlic)", r3.tierA.some((a) => a.otherId === "supp.garlic"), r3.tierA);
check("華法林 + 大蒜補充劑:B 不重列同一組", !r3.tierB.some((b) => b.otherId === "supp.garlic"));
// 兩張卡都標了高血鉀,就不准回「沒有命中」(2026-12-24 鉀卡入庫時量到的缺口)
const r3k = IC.check(K, { exposures: [ex("drug.lisinopril"), ex("supp.potassium")] });
check("lisinopril + 鉀補充劑:B 層高血鉀類命中,逐字引用鉀卡備註", r3k.tierB.some((b) => b.riskClassId === "high_potassium" && b.otherId === "supp.potassium" && b.otherQuotes.length > 0), r3k.tierB);
// 纈草卡備註點名苯二氮平類、鴉片類;藥卡有鎮靜旗標,就不准回「沒有命中」(2026-12-28 入庫時量到)
const r3v = IC.check(K, { exposures: [ex("drug.lorazepam"), ex("supp.valerian")] });
check("lorazepam + 纈草補充劑:B 層鎮靜類命中,逐字引用纈草卡備註", r3v.tierB.some((b) => b.riskClassId === "sedation" && b.otherId === "supp.valerian" && b.otherQuotes.length > 0), r3v.tierB);
const r3b = IC.check(K, { exposures: [ex("drug.sertraline"), ex("supp.st_johns_wort")] });
check("sertraline + 聖約翰草補充劑:A 層命中", r3b.tierA.some((a) => a.otherId === "supp.st_johns_wort"), r3b.tierA);
const r3c = IC.check(K, { exposures: [ex("drug.apixaban"), ex("supp.omega_3")] });
check("apixaban + 魚油:B 層出血類命中,並逐字引用補充劑卡的備註", r3c.tierB.some((b) => b.otherId === "supp.omega_3" && b.otherQuotes.length > 0), r3c.tierB);

const r4 = IC.check(K, { exposures: [ex("drug.warfarin", "stopped")], formulaLinks: [FXZ] });
check("停用的藥不算目前用藥", r4.drugs.length === 0 && r4.tierB.length === 0 && r4.tierC.length === 0);
const r4b = IC.check(K, { exposures: [ex("drug.warfarin", "prn")], formulaLinks: [FXZ] });
check("需要時(prn)算目前用藥", r4b.tierB.length > 0);

const r5 = IC.check(K, { exposures: [ex("drug.fixture_not_in_kb", "current", { nameText: "虛構藥" }), ex("", "current", { id: "e_blank", nameText: "只有名字" })] });
check("沒有卡的藥:明說沒做安全檢查", r5.drugs.find((d) => d.agentId === "drug.fixture_not_in_kb").reason === IC.TEXT.noCard);
check("沒有連到卡片的用藥:明說沒做安全檢查", r5.drugs.find((d) => d.exposureId === "e_blank").reason === IC.TEXT.noAgentId);

const noComp = recs("formulas").find((f) => !(f.composition || []).some((c) => String(c && c.herb_id || "").startsWith("herb.")));
check("固定測資:有一首沒有結構化組成的方", !!noComp);
const r6 = IC.check(K, { exposures: [ex("drug.warfarin")], formulaLinks: [noComp.id, "formula.fixture_missing"] });
check("沒有組成的方:明說沒比對", r6.unresolved.some((u) => u.id === noComp.id && u.text === IC.TEXT.noComposition));
check("知識庫找不到的方:明說沒比對", r6.unresolved.some((u) => u.id === "formula.fixture_missing" && u.text === IC.TEXT.notInKnowledge));

const r7 = IC.check(K, { exposures: [ex("herb.dan_shen"), ex("drug.warfarin")] });
check("病人自己在吃的中藥(agentId herb.*)併進中藥那一側", r7.tierB.some((b) => b.otherId === "herb.dan_shen" && /病人自己在用/.test(b.via)));

// ── 措辭 ──
const allOut = JSON.stringify([r1, r2, r3, r3b, r3c, r4, r5, r6, r7, IC.TEXT, IC.noHitText(0), IC.noHitText(12)]);
check("任何輸出都沒有「無交互作用」", !/無交互作用|沒有交互作用|no interaction/i.test(allOut));
check("沒命中的句子說「這不代表安全」,而且帶 N", /這不代表安全/.test(IC.noHitText(0)) && /12/.test(IC.noHitText(12)));
check("B 層說明說「不是交互作用的證據」", /不是交互作用的證據/.test(IC.TEXT.tierBNote));

// ── 渲染(真的 app.js 函式) ──
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
function grab(name) {
  const start = app.indexOf("function " + name + "(");
  if (start < 0) throw new Error(`app.js 裡找不到 function ${name} —— 測試必須跟著更新,不能默默跳過`);
  let depth = 0;
  // 參數可以有預設值 `opts = {}`:函式本體從 ") {" 開始算,不是第一個 {
  for (let j = app.indexOf(") {", start) + 2; j < app.length; j++) {
    if (app[j] === "{") depth++;
    else if (app[j] === "}") { depth--; if (depth === 0) return app.slice(start, j + 1); }
  }
  throw new Error(`function ${name} 括號沒有收斂`);
}
function renderer(withModule, knowledge) {
  const sb = { window: { AcuTingClinicalSafetySummary: require("../js/clinical-safety-summary.js") }, console, contentMode: "bilingual" };
  sb.globalThis = sb;
  sb.ACUTING_KNOWLEDGE = knowledge || K;
  if (withModule) sb.window.AcuTingInteractionCheck = IC;
  sb.window.AcuTingPreshift = P;
  vm.createContext(sb);
  vm.runInContext([grab("escapeHtml"), grab("escapeAttribute"), grab("modeText"), grab("modeSpan"), grab("renderInteractionCheckCard"), grab("renderAgentExposureAcuNote")].join("\n"), sb);
  return sb;
}
const fixtureCase = (exposures, notes) => ({ id: "case_fixture", agentExposures: exposures, soapNotes: notes || [] });
const note = (visitDate, formulaLinks, herbLinks) => ({ id: "n_" + visitDate, visitDate, formulaLinks: formulaLinks || [], herbLinks: herbLinks || [] });

const R = renderer(true);
const h1 = R.renderInteractionCheckCard(fixtureCase([ex("drug.warfarin")], [note("2026-01-02", ["formula.gui_zhi_tang"]), note("2026-01-09", [FXZ])]));
check("病例頁:交互檢查卡畫出 A/B/C 三層", /A · /.test(h1) && /B · /.test(h1) && /C · /.test(h1), h1.slice(0, 300));
check("病例頁:用的是最近一次 SOAP 的處方(日期寫在卡上)", /2026-01-09 的處方/.test(h1));
check("病例頁:B 層列出方裡的藥材名", [...bleedHerbs].every((hid) => h1.includes(recs("herbs").find((x) => x.id === hid).name_zh)));
check("病例頁:B 層說「不是交互作用的證據」", h1.includes(IC.TEXT.tierBNote));
check("病例頁:A 層沒命中時說「已比對 N 條…這不代表安全」", h1.includes(IC.noHitText(r1.comparedA)));
check("病例頁:沒有「無交互作用」", !/無交互作用/.test(h1));
const h2 = R.renderInteractionCheckCard(fixtureCase([ex("drug.warfarin")], [note("2026-01-09", [], ["herb.ren_shen"])]));
check("病例頁:A 層命中帶 DailyMed 連結", /dailymed\.nlm\.nih\.gov\/dailymed\/drugInfo\.cfm\?setid=/.test(h2) && /人參/.test(h2));
check("病例頁:只有停用的藥 → 明說沒有檢查、請確認最後一次使用時間(SOL S9)", /data-interaction-state="not_checked"/.test(R.renderInteractionCheckCard(fixtureCase([ex("drug.warfarin", "stopped")], [note("2026-01-09", [FXZ])]))) && /請確認目前用藥狀態及最後一次使用時間/.test(R.renderInteractionCheckCard(fixtureCase([ex("drug.warfarin", "stopped")], [note("2026-01-09", [FXZ])]))));
const h3 = renderer(false).renderInteractionCheckCard(fixtureCase([ex("drug.warfarin")], []));
check("病例頁:模組沒載入要明說", /模組未載入/.test(h3));
const h4 = R.renderInteractionCheckCard(fixtureCase([ex("drug.fixture_not_in_kb", "current", { nameText: "虛構藥" })], []));
check("病例頁:沒有卡的藥明說沒查", h4.includes(IC.TEXT.noCard) && h4.includes("虛構藥"));
// 突變:把人參那一列的來源拿掉 → 畫面要說「這一列沒有來源」,不能照樣看起來有根據
const Kmut = JSON.parse(JSON.stringify({ pharmDrugs: K.pharmDrugs, herbs: K.herbs, formulas: K.formulas, supplementRecords: K.supplementRecords, integrativeFlagCrosswalk: K.integrativeFlagCrosswalk, safetyFlagVocabulary: K.safetyFlagVocabulary }));
Kmut.pharmDrugs.records.find((d) => d.id === "drug.warfarin").herb_drug_interactions_graded.find((g) => g.with === "herb.ren_shen").sources = [];
const h5 = renderer(true, Kmut).renderInteractionCheckCard(fixtureCase([ex("drug.warfarin")], [note("2026-01-09", [], ["herb.ren_shen"])]));
check("突變:來源被拿掉 → 畫面說「這一列沒有來源」", /這一列沒有來源/.test(h5) && !/DailyMed 標籤/.test(h5));
const acu = R.renderAgentExposureAcuNote(ex("drug.warfarin"));
check("用藥列:帶出藥卡的針刺注意與旗標中文名", acu.includes("針刺注意") && acu.includes("出血風險") && !/bleeding_risk/.test(acu));
// 藥卡的針刺注意帶 markdown 粗體(apixaban 的 **神經軸麻醉與脊椎穿刺**):畫面上不准印出星號
const apixCard = recs("pharmDrugs").find((d) => d.id === "drug.apixaban");
check("固定測資:apixaban 的針刺注意帶 ** 粗體", /\*\*/.test(apixCard.acupuncture_note_zh || ""));
const hApix = R.renderInteractionCheckCard(fixtureCase([ex("drug.apixaban")], [note("2026-01-09", [FXZ])])) + R.renderAgentExposureAcuNote(ex("drug.apixaban"));
check("病例頁:針刺注意不印出 ** 星號(轉成粗體)", !/\*\*/.test(hApix) && /<strong>神經軸麻醉與脊椎穿刺<\/strong>/.test(hApix));
const sApix = P.summarizeCase({ id: "fx_apix", agentExposures: [ex("drug.apixaban")], soapNotes: [note("2026-01-09", [FXZ])] }, { today: "2026-01-16", interactionCheck: (item, last) => IC.check(K, { exposures: item.agentExposures, formulaLinks: last.formulaLinks, herbLinks: last.herbLinks }) });
check("診前單:針刺注意不印出 ** 星號", sApix.drafts.problems.some((p) => /神經軸麻醉與脊椎穿刺/.test(p.text)) && !sApix.drafts.problems.some((p) => /\*\*/.test(p.text)));
check("病例頁:B 層依「藥 × 風險類別」分組,一組一行", (h1.match(/出血類:華法林/g) || []).length === 1);
check("用藥列:沒有卡的藥不畫針刺注意(沒卡已由安全列明說)", R.renderAgentExposureAcuNote(ex("drug.fixture_not_in_kb")) === "");

// ── 診前單 ──
const icFn = (item, last) => IC.check(K, { exposures: item.agentExposures || [], formulaLinks: (last && last.formulaLinks) || [], herbLinks: (last && last.herbLinks) || [] });
const pcase = { id: "case_fixture_ps", agentExposures: [ex("drug.warfarin")], currentMeds: "", soapNotes: [Object.assign(note("2026-01-09", [FXZ]), { pointsUsed: "LI4" })] };
const s1 = P.summarizeCase(pcase, { today: "2026-01-16", interactionCheck: icFn });
check("診前單:結構化用藥的出血風險列在注意事項(標明來源是結構化用藥)", s1.attention.some((a) => a.structured && /華法林/.test(a.label) && /結構化用藥/.test(a.source)), s1.attention);
check("診前單:2 病況有「結構化用藥」一列", s1.conditions.some((c) => c.label === "結構化用藥" && /華法林/.test(c.text)));
check("診前單:4 可能遇到的問題帶 B 層(措辭:不是交互作用的證據)", s1.drafts.problems.some((p) => /兩張卡都標了出血類/.test(p.text) && /不是交互作用的證據/.test(p.text)));
check("診前單:4 可能遇到的問題帶 C 層(藥卡針刺注意)", s1.drafts.problems.some((p) => /針刺注意/.test(p.text) && /華法林/.test(p.source)));
const pcase2 = Object.assign({}, pcase, { currentMeds: "長期服用 warfarin" });
const s2 = P.summarizeCase(pcase2, { today: "2026-01-16", interactionCheck: icFn });
check("診前單:結構化 與 文字提到 分開列,不合併", s2.attention.some((a) => a.structured) && s2.attention.some((a) => a.code === "anticoagulant" && a.level === "mention"));
const s3 = P.summarizeCase(pcase, { today: "2026-01-16" });
check("診前單:沒給引擎時不假裝比對過(沒有結構化項目、interaction 是 null)", s3.interaction === null && !s3.attention.some((a) => a.structured));
check("診前單:輸出沒有「無交互作用」", !/無交互作用/.test(JSON.stringify([s1, s2, s3])));

// 2026-12-08:用藥清單空的 × 最近 180 天處方碰到風險類別 → 「本次要問」提醒去問用藥
{
  const cw = recs("herbs").find((h) => h.id === "herb.chuan_wu");
  check("固定測資:制川烏卡有心律類旗標", !!cw && (cw.safety_flags || []).includes("arrhythmia_risk"));
  const askOf = (s) => s.drafts.ask.filter((a) => a.kind === "ask_meds");
  const base = { id: "case_fixture_askmeds", agentExposures: [] };
  // 川烏開在 60 天前,上次只扎針 —— 交互檢查(只看上次)看不到,這條要看得到
  const sA = P.summarizeCase(Object.assign({}, base, { soapNotes: [note("2025-11-17", [], ["herb.chuan_wu"]), Object.assign(note("2026-01-09"), { pointsUsed: "LI4" })] }), { today: "2026-01-16", interactionCheck: icFn });
  const aA = askOf(sA);
  check("用藥空白 + 60 天前開過制川烏(上次沒開)→ 本次要問提醒問用藥,點名心律類與制川烏", aA.length === 1 && /心律類\(制川烏/.test(aA[0].text) && /180 天/.test(aA[0].source) && /2025-11-17/.test(aA[0].source), aA);
  check("herbRisk:交互檢查結果帶出處方碰到的風險類別", IC.check(K, { exposures: [], herbLinks: ["herb.chuan_wu"] }).herbRisk.some((r) => r.id === "heart_rhythm" && r.herbs[0].herbId === "herb.chuan_wu"));
  const sB = P.summarizeCase(Object.assign({}, base, { agentExposures: [ex("drug.warfarin")], soapNotes: [note("2026-01-09", [], ["herb.chuan_wu"])] }), { today: "2026-01-16", interactionCheck: icFn });
  check("負控:有記西藥 → 不提醒(交互檢查自己會比)", askOf(sB).length === 0);
  const sC = P.summarizeCase(Object.assign({}, base, { soapNotes: [note("2025-06-01", [], ["herb.chuan_wu"])] }), { today: "2026-01-16", interactionCheck: icFn });
  check("負控:處方超過 180 天 → 不提醒", askOf(sC).length === 0);
  const sD = P.summarizeCase(Object.assign({}, base, { soapNotes: [note("2026-01-09", [], ["herb.chuan_wu"])] }), { today: "2026-01-16" });
  check("負控:沒給交互檢查引擎 → 不提醒、不假裝比對過", askOf(sD).length === 0 && sD.interaction === null);
  const sE = P.summarizeCase(Object.assign({}, base, { agentExposures: [ex("drug.warfarin", "stopped")], soapNotes: [note("2026-01-09", [], ["herb.chuan_wu"])] }), { today: "2026-01-16", interactionCheck: icFn });
  check("停用的西藥不算「有記用藥」→ 照樣提醒", askOf(sE).length === 1);
  const sF = P.summarizeCase(Object.assign({}, base, { soapNotes: [note("2026-01-20", [], ["herb.chuan_wu"]), Object.assign(note("2026-01-09"), { pointsUsed: "LI4" })] }), { today: "2026-01-16", interactionCheck: icFn });
  check("負控:日期在今天之後的處方不算", askOf(sF).length === 0);
  check("措辭:不說「無交互作用」、不判斷輕重", !/無交互作用|嚴重|危險/.test(JSON.stringify(aA)));
}

// ── 沒得比也要說(2026-12-24)──
{
  const W = IC.WHY;
  const mut = (fn) => { const k = JSON.parse(JSON.stringify({ pharmDrugs: K.pharmDrugs, herbs: K.herbs, formulas: K.formulas, supplementRecords: K.supplementRecords, medications: K.medications, integrativeFlagCrosswalk: K.integrativeFlagCrosswalk, safetyFlagVocabulary: K.safetyFlagVocabulary })); fn(k, (sec, id) => k[sec].records.find((r) => r.id === id)); return k; };
  const has = (list, id, why) => list.some((g) => g.id === id && g.why === why);
  const page = (k, exposures, n, extra) => renderer(true, k).renderInteractionCheckCard(fixtureCase(exposures, [n]), extra);
  const GAN = "herb.gan_cao", SHAO = "herb.chi_shao";
  check("固定測資:甘草、赤芍、華法林、二甲雙胍都有旗標(突變前)", [GAN, SHAO].every((id) => recs("herbs").find((h) => h.id === id).safety_flags.length) && ["drug.warfarin", "drug.metformin"].every((id) => recs("pharmDrugs").find((d) => d.id === id).integrative_clinical_flags.length));

  // 1. 藥卡沒有旗標(欄位不存在 / 空陣列都算)
  for (const [label, v] of [["欄位不存在", undefined], ["空陣列", []]]) {
    const k = mut((_, f) => { const d = f("pharmDrugs", "drug.warfarin"); if (v) d.integrative_clinical_flags = v; else delete d.integrative_clinical_flags; });
    const g = IC.check(k, { exposures: [ex("drug.warfarin")], formulaLinks: [FXZ] });
    check(`藥卡沒有旗標(${label}):B 層 0 條,而且點名這張藥卡沒標`, g.tierB.length === 0 && has(g.gaps.B, "drug.warfarin", W.drugNoFlags) && g.scopeB.length === 0, g.gaps.B);
    const h = page(k, [ex("drug.warfarin")], note("2026-01-09", [FXZ]));
    check(`病例頁(${label}):說「沒有比對:華法林(藥卡沒有標風險類別)」,不說「沒有兩張卡都標了」`, h.includes(`⊘ 沒有比對:華法林(${W.drugNoFlags})。${IC.TEXT.notAssurance}`) && !/沒有兩張卡都標了/.test(h), h.slice(-900));
    check(`沒有旗標時不點名中藥(${label}):一個藥都比不到,列中藥沒有意義`, !g.gaps.B.some((x) => x.why === W.herbNoFlags));
  }
  // 2. 有旗標、但對側沒有對應類別
  const kOdd = mut((_, f) => { f("pharmDrugs", "drug.warfarin").integrative_clinical_flags = ["bone_health"]; });
  check("藥卡旗標跟中藥卡沒有共同類別 → 點名,原因寫對側沒有", has(IC.check(kOdd, { exposures: [ex("drug.warfarin")], formulaLinks: [FXZ] }).gaps.B, "drug.warfarin", W.noHerbClass));
  check("……只有補充劑時寫補充劑卡、兩種都有時寫兩側", has(IC.check(kOdd, { exposures: [ex("drug.warfarin"), ex("supp.omega_3")] }).gaps.B, "drug.warfarin", W.noSuppClass) && has(IC.check(kOdd, { exposures: [ex("drug.warfarin"), ex("supp.omega_3")], herbLinks: [GAN] }).gaps.B, "drug.warfarin", W.noBothClass));
  check("……這次沒有中藥也沒有補充劑 → 不點名(本來就沒東西要比)", IC.check(kOdd, { exposures: [ex("drug.warfarin")] }).gaps.B.length === 0);
  check("對照表沒載入 → 明說,不推給卡片", has(IC.check(mut((k) => { k.integrativeFlagCrosswalk = null; }), { exposures: [ex("drug.warfarin")], herbLinks: [GAN] }).gaps.B, "drug.warfarin", W.noCrosswalk));
  // 3. 中藥卡沒有旗標
  const kHerb = mut((_, f) => { delete f("herbs", SHAO).safety_flags; });
  const gHerb = IC.check(kHerb, { exposures: [ex("drug.warfarin")], formulaLinks: [FXZ] });
  check("中藥卡沒有旗標:那一味不在 B 層命中裡,但點名沒比", !gHerb.tierB.some((b) => b.otherId === SHAO) && has(gHerb.gaps.B, SHAO, W.herbNoFlags) && gHerb.tierB.length > 0);
  const hHerb = page(kHerb, [ex("drug.warfarin")], note("2026-01-09", [FXZ]));
  check("病例頁:別的藥材有命中時,沒標的那一味照樣點名", /出血類:華法林/.test(hHerb) && /⊘ 沒有比對:[^<]*赤芍[^<]*中藥卡沒有標風險類別/.test(hHerb));
  // 4. 補充劑:空陣列 = 標過沒有(SUPP_CARD_TEMPLATE 規則 3);整張卡沒有欄位才算沒得比
  const noField = mut((_, f) => { for (const n of f("supplementRecords", "supp.omega_3").key_safety_notes) delete n.interaction_flags; });
  const emptied = mut((_, f) => { for (const n of f("supplementRecords", "supp.omega_3").key_safety_notes) n.interaction_flags = []; });
  const suppGap = (k) => has(IC.check(k, { exposures: [ex("drug.warfarin"), ex("supp.omega_3")] }).gaps.B, "supp.omega_3", W.suppNoFlags);
  check("補充劑卡:沒有旗標欄位 → 點名;每條都標成空陣列 → 算比過,不點名", suppGap(noField) && !suppGap(emptied) && !suppGap(K));
  // 5. A 層:一個藥有配對、一個沒有
  const two = IC.check(K, { exposures: [ex("drug.warfarin"), ex("drug.metformin")], herbLinks: [GAN] });
  check("固定測資:二甲雙胍的藥卡沒有配對列、華法林有", two.drugs.find((d) => d.agentId === "drug.metformin").comparedRows === 0 && two.comparedA > 0);
  const hTwo = page(K, [ex("drug.warfarin"), ex("drug.metformin")], note("2026-01-09", [], [GAN]));
  check("病例頁 A 層:說比了 N 條,另外點名沒有配對可比的藥", hTwo.includes(IC.noHitText(two.comparedA)) && new RegExp(`沒有比對:[^<]*二甲雙胍[^<]*${W.drugNoRows}`).test(hTwo) && !new RegExp(`華法林[^<]*${W.drugNoRows}`).test(hTwo));
  const hZero = page(K, [ex("drug.metformin")], note("2026-01-09", [], [GAN]));
  check("病例頁 A 層:一條都沒有 → 說沒有比對,不說「已比對 0 條」", hZero.includes(IC.noHitText(0)) && !/已比對 0 條/.test(hZero) && /沒有比對/.test(IC.noHitText(0)));
  // 6. 範圍句:比了哪幾類
  check("病例頁 B 層:寫明比了哪幾類、哪一側", /比對了:中藥 × 華法林\(出血類\)、二甲雙胍[^<]*\(血糖類\)/.test(hTwo), hTwo.slice(-900));
  const kNoSuppGlu = mut((k) => { k.integrativeFlagCrosswalk.risk_classes.filter((r) => r.id !== "bleeding").forEach((r) => { r.supplement_flags = []; }); });
  const both = IC.scopeText(IC.check(kNoSuppGlu, { exposures: [ex("drug.warfarin"), ex("drug.metformin"), ex("supp.omega_3")], herbLinks: [GAN] }).scopeB);
  check("範圍句:中藥、補充劑兩側分開寫(把血糖類的補充劑旗標拿掉 → 補充劑那側不寫二甲雙胍)", /^中藥 × /.test(both) && /;補充劑 × 華法林\(出血類\)$/.test(both), both);
  // 7. C 層
  const kNote = mut((_, f) => { const d = f("pharmDrugs", "drug.warfarin"); d.acupuncture_note_zh = ""; d.acupuncture_note_en = ""; });
  check("病例頁 C 層:藥卡沒寫針刺注意 → 說沒有寫", /C · [\s\S]*⊘ 藥卡沒有寫針刺注意:華法林。/.test(page(kNote, [ex("drug.warfarin")], note("2026-01-09", [FXZ]))) && !/藥卡沒有寫針刺注意/.test(h1));
  // 8. 舊版 med.*、狀態不明、組成裡沒連卡的一味、只有文字的處方
  const med = recs("medications")[0];
  const gMed = IC.check(K, { exposures: [ex(med.id)], herbLinks: [GAN] });
  check("舊版 med.* 用藥:不算比過", gMed.drugs[0].checked === false && gMed.drugs[0].reason === IC.TEXT.legacyCard && has(gMed.notCompared, med.id, W.legacyCard));
  check("沒有任何一張藥卡 → A 層說沒有西藥可比,B 層不畫", (() => { const h = page(K, [ex(med.id)], note("2026-01-09", [], [GAN])); return h.includes(IC.TEXT.noDrugCard) && !/B · /.test(h) && h.includes(IC.TEXT.legacyCard); })());
  for (const st of ["unknown", ""]) {
    const hU = page(K, [Object.assign(ex("drug.warfarin"), { status: st })], note("2026-01-09", [FXZ]));
    check(`用藥狀態「${st || "空白"}」:不當成在用去比,但說沒比`, hU.includes("華法林:" + IC.TEXT.statusUnknown) && !/出血類:/.test(hU));
  }
  const kComp = mut((_, f) => { const c = f("formulas", FXZ).composition.find((x) => x.herb_id === "herb.hong_hua"); delete c.herb_id; });
  const gComp = IC.check(kComp, { exposures: [ex("drug.warfarin")], formulaLinks: [FXZ] });
  check("組成裡有一味沒連到中藥卡 → 點名那一味,其他味照比", gComp.unresolved.some((u) => /紅花/.test(u.name) && u.text === IC.TEXT.herbNoCard) && gComp.tierB.length > 0, gComp.unresolved);
  const hText = page(K, [ex("drug.warfarin")], Object.assign(note("2026-01-09"), { formulaHerbs: "逍遙散 加 香附(虛構)" }));
  check("處方欄只有文字 → 說沒有連到卡片、未比對", hText.includes(IC.TEXT.rxTextOnly));
  const noRx = (t) => IC.check(K, { exposures: [ex("drug.warfarin")], rxText: t }).unresolved.length;
  check("處方欄整欄只寫「無 / none」不算有處方;方名以「無」開頭的照算", ["無", "none", "No herbs.", "未開藥", "—", ""].every((t) => noRx(t) === 0) && noRx("無比山藥丸(虛構)") === 1);
  check("有連到卡片時不因為處方欄有文字就說沒比", IC.check(K, { exposures: [ex("drug.warfarin")], herbLinks: [GAN], rxText: "甘草 3g(虛構)" }).unresolved.length === 0);

  // 9. 全庫掃:每一張藥卡、每一首方的每一味,不是「比過」就是「點名沒比」
  const silentDrugs = recs("pharmDrugs").filter((d) => { const g = IC.check(K, { exposures: [ex(d.id)], formulaLinks: [FXZ] }); return !g.scopeB.some((x) => x.drugId === d.id) && !g.gaps.B.some((x) => x.id === d.id); });
  check(`全庫 ${recs("pharmDrugs").length} 張藥卡:B 層沒有一張默默不出聲`, recs("pharmDrugs").length > 0 && silentDrugs.length === 0, silentDrugs.map((d) => d.id));
  let rows = 0; const silentHerbs = [];
  for (const f of recs("formulas")) {
    const g = IC.check(K, { exposures: [ex("drug.warfarin")], formulaLinks: [f.id] });
    if (g.unresolved.some((u) => u.text === IC.TEXT.noComposition)) continue;
    for (const c of f.composition || []) {
      rows++;
      const id = String(c.herb_id || ""), card = recs("herbs").find((x) => x.id === id);
      const said = !card ? g.unresolved.some((u) => u.name && u.name.includes(c.herb_zh || c.name_zh)) : (card.safety_flags || []).length ? g.herbs.some((x) => x.herbId === id) : g.gaps.B.some((x) => x.id === id);
      if (!said) silentHerbs.push(`${f.name_zh}:${c.herb_zh || id}`);
    }
  }
  check(`全庫方劑組成 ${rows} 列 × 華法林:沒有一味默默不出聲`, rows > 1000 && silentHerbs.length === 0, silentHerbs.slice(0, 8));

  // 10. 診前單:一行、低等級、不進「今天先看」;初診也有
  const kPs = mut((_, f) => { delete f("pharmDrugs", "drug.metformin").integrative_clinical_flags; });
  const fnOf = (k) => (item, last) => IC.check(k, { exposures: item.agentExposures || [], formulaLinks: (last && last.formulaLinks) || [], herbLinks: (last && last.herbLinks) || [], rxText: (last && last.formulaHerbs) || "" });
  const gapRows = (s) => s.drafts.problems.filter((p) => p.kind === "ic_gap");
  const sum = (k, exposures, notes) => P.summarizeCase({ id: "case_fixture_gap", agentExposures: exposures, soapNotes: notes }, { today: "2026-01-16", interactionCheck: fnOf(k) });
  const sG = sum(kPs, [ex("drug.metformin"), ex("drug.fixture_not_in_kb", "current", { nameText: "虛構藥" })], [note("2026-01-09", [], [GAN])]);
  check("診前單:沒比對到的併成一行,點名沒標的藥和沒有卡的藥", gapRows(sG).length === 1 && /二甲雙胍/.test(gapRows(sG)[0].text) && /虛構藥\(知識庫沒有這張卡\)/.test(gapRows(sG)[0].text) && gapRows(sG)[0].text.includes(W.drugNoFlags), gapRows(sG));
  check("診前單:那一行是低等級,不進「今天先看」", gapRows(sG)[0].level === "low" && !sG.quick.watch.some((w) => /交互檢查沒有比對到/.test(w.text)));
  check("診前單負控:全部都比得到 → 沒有這一行", gapRows(sum(K, [ex("drug.warfarin")], [note("2026-01-09", [], [GAN])])).length === 0);
  check("診前單負控:沒有目前用藥 → 沒有這一行(另有「問用藥」提醒)", gapRows(sum(K, [], [note("2026-01-09", [FXZ])])).length === 0);
  const sFirst = sum(kPs, [ex("drug.warfarin"), ex("drug.metformin")], []);
  check("初診(還沒有就診紀錄)也列藥卡的針刺注意與沒比對到的", sFirst.drafts.problems.some((p) => p.level === "high" && /^華法林:針刺注意/.test(p.text)) && gapRows(sFirst).length === 1, sFirst.drafts.problems);

  // 11. 措辭、跳脫、英文對照
  const evil = page(kPs, [ex("drug.metformin", "current", { nameText: "<img src=x onerror=1>" })], note("2026-01-09", [], [GAN]));
  check("名字照樣跳脫(不把她打的字當成 HTML)", evil.includes("&lt;img src=x") && !/<img/.test(evil));
  check("沒得比的句子也不說「無交互作用」、不說安全、不判斷輕重", !/無交互作用|沒有交互作用|安全無虞|嚴重|危險/.test(JSON.stringify([W, IC.TEXT, gapRows(sG), hTwo, hZero, hText]).split("不判斷嚴重度").join("")));
  const Brief = require("../js/clinical-brief-ui.js");
  const enOf = (why) => Brief.cueEn(`交互檢查沒有比對到:Fixture A、Fixture B(${why})。沒有提醒不代表沒有風險`);
  check("每一個原因都有英文(引擎改字而英文沒跟上 → 這裡紅)", Object.values(W).every((w) => /^Interaction check did not cover: Fixture A, Fixture B \(/.test(enOf(w)) && !/[\u4e00-\u9fff]/.test(enOf(w))), Object.entries(W).filter(([, w]) => /[\u4e00-\u9fff]/.test(enOf(w))).map((x) => x[0]));
  check("英文:兩組原因都換、名字裡的括號不會切錯", Brief.cueEn(`交互檢查沒有比對到:二甲雙胍(美福明)(${W.drugNoFlags});Fixture C(${W.herbNoFlags})。沒有提醒不代表沒有風險`) === "Interaction check did not cover: 二甲雙胍(美福明) (drug card has no risk flags); Fixture C (herb card has no risk flags). No alert does not mean no risk");
  check("英文:診前單那一行的來源也有", Brief.cueEn(gapRows(sG)[0].source) === "Interaction check coverage");
}
check("app.js:病例頁與診前單都把處方欄原文交給引擎判斷(只有文字的處方才說得出來)", /rxText: rx\?\.formulaHerbs/.test(app) && /unconfirmedRx\?\.\(text\) \? "" : text/.test(app));

// ── 接線 ──
const iIC = html.indexOf('src="js/interaction-check.js"'), iPs = html.indexOf('src="js/preshift.js"'), iApp = html.indexOf('src="app.js"');
check("index.html:interaction-check.js 排在 preshift.js 與 app.js 之前", iIC > 0 && iIC < iPs && iIC < iApp, { iIC, iPs, iApp });
check("app.js:病例總覽使用共用摘要處方與既有交互檢查", /const brief = clinicalBriefView\(item\)/.test(app) && /const rx = brief\.rx;\s*return renderInteractionCheckCard\(item,/.test(app));
check("app.js:用藥列真的呼叫 renderAgentExposureAcuNote", /\$\{renderAgentExposureAcuNote\(exposure\)\}/.test(app));
const psui = fs.readFileSync(path.join(ROOT, "js/preshift-ui.js"), "utf8");
const briefUi = fs.readFileSync(path.join(ROOT, "js/clinical-brief-ui.js"), "utf8");
check("診前摘要透過共用 renderer 傳入既有 interactionCheck", /clinicalBriefView\(c, date, true\)/.test(psui) && /interactionCheck:\s*\(item, last\)/.test(app) && /P\.summarizeCase\(scoped, \{\.\.\.o\.summaryOptions/.test(briefUi));

// ── SOAP 表單處方欄下方即時檢查(真的 app.js 函式) ──
const S = { window: { AcuTingInteractionCheck: IC, AcuTingPreshift: P }, console };
S.globalThis = S; S.ACUTING_KNOWLEDGE = K; vm.createContext(S);
S.contentMode = "bilingual"; S.window.AcuTingClinicalSafetySummary = require("../js/clinical-safety-summary.js");
vm.runInContext([grab("escapeHtml"), grab("escapeAttribute"), grab("modeText"), grab("modeSpan"), grab("splitList"), grab("renderInteractionCheckCard"), grab("soapInteractionHitsHtml"), grab("revealFilledFormExtras")].join("\n"), S);
const fakeForm = (f, h, m) => ({ elements: { formulaLinks: { value: f || "" }, herbLinks: { value: h || "" }, medicationLinks: { value: m || "" } } });
const live0 = S.soapInteractionHitsHtml(fixtureCase([ex("drug.apixaban")]), fakeForm());
check("SOAP 即時:還沒選方劑/中藥 → 一行說明,不畫空卡、不說「已比對」", /選了方劑或中藥後/.test(live0) && !/已比對/.test(live0));
const live1 = S.soapInteractionHitsHtml(fixtureCase([ex("drug.apixaban")]), fakeForm(FXZ));
check("SOAP 即時:表單上選的方 × 病例用藥 → B 層出血類命中,標「即時」", /即時/.test(live1) && /出血類:/.test(live1) && /這張表單正在選的處方/.test(live1));
check("SOAP 即時:B 層一組一行(藥材名頓號串)", (live1.match(/出血類:/g) || []).length === 1 && !/interaction-other-flags/.test(live1));
check("SOAP 即時:沒有「無交互作用」", !/無交互作用/.test(live1));
const live2 = S.soapInteractionHitsHtml(fixtureCase([]), fakeForm("", "herb.suan_zao_ren", "drug.sertraline"));
check("SOAP 即時:表單西藥欄選的藥(病例清單沒有)也一起比", /鎮靜類:/.test(live2) && /酸棗仁/.test(live2), live2.slice(0, 300));
const live3 = S.soapInteractionHitsHtml(fixtureCase([ex("drug.warfarin", "stopped")]), fakeForm(FXZ));
check("SOAP 即時:沒有可比的用藥 → 明說沒有檢查(不靜默)", /data-interaction-state="not_checked"/.test(live3) && /沒有檢查：/.test(live3) && !/出血類/.test(live3));
const live4 = S.soapInteractionHitsHtml(fixtureCase([ex("drug.warfarin")]), fakeForm("", "herb.ren_shen"));
check("SOAP 即時:A 層命中帶來源連結", /dailymed\.nlm\.nih\.gov/.test(live4) && /人參/.test(live4));
check("病例頁:沒有用藥 → 明說沒有檢查與原因,不再整張不畫(SOL S9-3)", /沒有檢查：用藥資料未填寫，請確認。/.test(R.renderInteractionCheckCard(fixtureCase([]))));

// ── 表單瘦身:已有內容的欄位絕不藏(D4)── 行為真值表(假 DOM,跑真的 revealFilledFormExtras)
const el = (value, type) => ({ value, type: type || "textarea", checked: !!value && type === "checkbox" });
const det = (inputs) => ({ open: null, querySelectorAll: () => inputs });
const leg = (inputs) => ({ hidden: null, querySelectorAll: () => inputs });
const dEmpty = det([el(""), el("  ")]), dFilled = det([el(""), el("虛構病機")]), dChk = det([el("", "checkbox"), Object.assign(el("x", "checkbox"), { checked: true })]);
const lEmpty = leg([el("")]), lFilled = leg([el("艾灸", "text")]);
S.revealFilledFormExtras({ querySelectorAll: (sel) => (/details/.test(sel) ? [dEmpty, dFilled, dChk] : [lEmpty, lFilled]) });
check("表單瘦身:全空的收合區保持收合", dEmpty.open === false);
check("表單瘦身:收合區裡有任何值 → 自動展開", dFilled.open === true && dChk.open === true);
check("表單瘦身:舊自由文字欄空的才藏,有內容一定顯示", lEmpty.hidden === true && lFilled.hidden === false);

// ── 接線(表單) ──
const iHerb = html.indexOf('name="herbLinks"'), iMed = html.indexOf('name="medicationLinks"'), iHits = html.indexOf('id="soapInteractionHits"');
check("index.html:即時檢查框在中藥卡、藥卡欄位之後", iHerb > 0 && iMed > 0 && iHits > iHerb && iHits > iMed, { iHerb, iMed, iHits });
check("app.js:選單選/刪時發出 linkpicker:change", /dispatchEvent\(new CustomEvent\("linkpicker:change"/.test(app));
check("app.js:SOAP 表單聽 linkpicker:change 重算", /soapForm\.addEventListener\("linkpicker:change"[\s\S]{0,200}updateSoapInteractionHits\(\)/.test(app));
const openSoap = grab("openSoapEditor");
check("app.js:開 SOAP 表單與還原草稿時都重算即時檢查 + 展開有內容的收合區", (openSoap.match(/updateSoapInteractionHits\(\)/g) || []).length >= 2 && (openSoap.match(/revealFilledSoapExtras\(\)/g) || []).length >= 2);
check("app.js:開病例表單與還原草稿時都展開有內容的收合區", (app.match(/revealFilledFormExtras\(caseForm\)/g) || []).length >= 2);
check("styles.css:被藏的舊欄位真的不佔位(hidden 不被 label 的 display 蓋掉)", /\[data-legacy-if-empty\]\[hidden\]\s*\{\s*display:\s*none\s*!important/.test(fs.readFileSync(path.join(ROOT, "styles.css"), "utf8")));

// ── 藥卡旗標補齊(SOL 2026-12-25 裁定)──
{
  const d = (id) => recs("pharmDrugs").find((x) => x.id === id);
  const g = IC.check(K, { exposures: [ex("drug.digoxin"), ex("drug.furosemide")], herbLinks: ["herb.gan_cao"] });
  const low = g.tierB.filter((b) => /低血鉀/.test(b.className || b.class_zh || JSON.stringify(b)));
  check("甘草 × 呋塞米、甘草 × 地高辛:低血鉀類都會提醒", ["drug.digoxin", "drug.furosemide"].every((id) => low.some((b) => JSON.stringify(b).includes(id))), g.tierB);
  check("地高辛:標的是「低血鉀會增加毒性」,不標成會造成低血鉀", d("drug.digoxin").integrative_clinical_flags.includes("hypokalemia_increases_toxicity") && !d("drug.digoxin").integrative_clinical_flags.includes("electrolyte_hypokalemia"));
  check("卡馬西平:標低血鈉,不標低血鉀", d("drug.carbamazepine").integrative_clinical_flags.includes("electrolyte_hyponatremia") && !d("drug.carbamazepine").integrative_clinical_flags.includes("electrolyte_hypokalemia"));
  check("眼用阿托品:心跳過快,不是過慢", d("drug.atropine").integrative_clinical_flags.includes("tachycardia") && !d("drug.atropine").integrative_clinical_flags.includes("bradycardia"));
}

// ── 血清素 / MAOI / 左旋多巴 × 補充劑(2026-12-29)──
// 藥卡警語早就寫了血清素症候群,但沒有旗標 → 病人同時吃 5-HTP 時一聲不響。
{
  const SER = ["sertraline", "escitalopram", "fluoxetine", "trazodone", "phenelzine", "cyclobenzaprine", "ondansetron", "oxycodone"].map((x) => "drug." + x);
  const hit = (k, drug, supp, cls) => { const r = IC.check(k, { exposures: [ex(drug), ex(supp)] }); return r.tierB.some((b) => b.riskClassId === cls && b.drugId === drug && b.otherId === supp && b.otherQuotes.length > 0) || r.tierA.some((a) => a.drugId === drug && a.otherId === supp); };
  for (const s of ["supp.five_htp", "supp.same", "supp.st_johns_wort"]) { const miss = SER.filter((d) => !hit(K, d, s, "serotonin")); check(`血清素類 8 種藥 × ${s}:每一種都提醒`, miss.length === 0, miss); }
  check("苯乙肼 × 育亨賓、瓜拿納:MAOI 類提醒", ["supp.yohimbine", "supp.guarana"].every((s) => hit(K, "drug.phenelzine", s, "mao_inhibitor")));
  check("卡比多巴/左旋多巴 × 5-HTP、SAMe:提醒", ["supp.five_htp", "supp.same"].every((s) => hit(K, "drug.carbidopa_levodopa", s, "carbidopa_levodopa")));
  check("負控:二甲雙胍 × 5-HTP 不掛血清素類;舍曲林 × 育亨賓不掛 MAOI 類", !hit(K, "drug.metformin", "supp.five_htp", "serotonin") && !hit(K, "drug.sertraline", "supp.yohimbine", "mao_inhibitor"));
  const LT = "drug.levothyroxine", both = (d, s) => IC.check(K, { exposures: [ex(d), ex(s)] });
  check("左旋甲狀腺素 × 鈣、鐵:A 層一條,寫出間隔至少 4 小時,帶標籤來源", ["supp.calcium", "supp.iron"].every((s) => { const a = both(LT, s).tierA; return a.length === 1 && /至少 4 小時/.test(a[0].effectZh) && /^dailymed:/.test(a[0].sources[0] || ""); }));
  check("左旋甲狀腺素 × 綜合維他命、碘、南非醉茄:甲狀腺用藥類提醒", ["supp.multivitamin", "supp.iodine", "supp.ashwagandha"].every((s) => hit(K, LT, s, "thyroid_therapy")));
  check("負控:備註只寫「資料不足」的 NAD+、NR、NMN、穀胱甘肽不掛甲狀腺用藥類", ["supp.nad_plus", "supp.nr", "supp.nmn", "supp.glutathione"].every((s) => !hit(K, LT, s, "thyroid_therapy")));
  check("鎮靜類:唑吡坦、勞拉西泮 × 褪黑激素、南非醉茄提醒", ["drug.zolpidem", "drug.lorazepam"].every((d) => ["supp.melatonin", "supp.ashwagandha"].every((s) => hit(K, d, s, "sedation"))));
  check("血糖類:二甲雙胍、甘精胰島素 × 人參、南非醉茄、輔酶 Q10、DHEA 提醒", ["drug.metformin", "drug.insulin_glargine"].every((d) => ["supp.asian_ginseng", "supp.ashwagandha", "supp.coq10", "supp.dhea"].every((s) => hit(K, d, s, "glucose"))));
  const BP = ["furosemide", "hydrochlorothiazide", "spironolactone", "losartan", "lisinopril", "metoprolol", "amlodipine", "prazosin", "propranolol", "clonidine", "diltiazem", "atenolol", "carvedilol", "valsartan"].map((x) => "drug." + x);
  for (const s of ["supp.yohimbine", "supp.ashwagandha"]) { const miss = BP.filter((x) => !hit(K, x, s, "blood_pressure_therapy")); check(`降血壓藥 14 種 × ${s}:每一種都提醒`, miss.length === 0, miss); }
  // 藥卡適應症寫高血壓,就一定要有旗標 —— 以後新增藥卡漏標會在這裡紅。
  const htn = recs("pharmDrugs").filter((x) => /hypertension/i.test(JSON.stringify(x.indications_en || "")) && !(x.integrative_clinical_flags || []).includes("blood_pressure_medication")).map((x) => x.id);
  check("藥卡適應症寫了高血壓就一定有降血壓藥旗標", htn.length === 0, htn);
  check("氫氯噻嗪 × 維生素 D:高血鈣類提醒", hit(K, "drug.hydrochlorothiazide", "supp.vitamin_d3", "high_calcium"));
  check("二甲雙胍、奧美拉唑、泮托拉唑 × B12:維生素 B12 類提醒", ["metformin", "omeprazole", "pantoprazole"].every((x) => hit(K, "drug." + x, "supp.b12", "vitamin_b12")));
  check("阿托伐他汀 × 綠茶萃取、萊翠唑 × DHEA:A 層一條,帶具名來源,不冒充標籤記載", [["drug.atorvastatin", "supp.green_tea_extract", /^nccih:/], ["drug.letrozole", "supp.dhea", /^official-database:https:\/\/medlineplus/]].every(([x, s, src]) => { const a = both(x, s).tierA; return a.length === 1 && src.test(a[0].sources[0] || "") && !/標籤/.test(a[0].evidenceLabel); }));
  check("負控:瑞舒伐他汀 × 綠茶萃取、呋塞米 × 維生素 D、阿托伐他汀 × B12 不提醒", [["rosuvastatin", "green_tea_extract"], ["furosemide", "vitamin_d3"], ["atorvastatin", "b12"]].every(([x, s]) => { const r = both("drug." + x, "supp." + s); return !r.tierA.length && !r.tierB.length; }));
  check("四種消炎止痛藥 × 鉀:高血鉀類提醒", ["ibuprofen", "naproxen", "diclofenac", "celecoxib"].every((x) => hit(K, "drug." + x, "supp.potassium", "high_potassium")));
  check("苯妥英 × 葉酸:A 層一條,帶標籤來源", (() => { const a = both("drug.phenytoin", "supp.folate").tierA; return a.length === 1 && /葉酸/.test(a[0].effectZh) && /^dailymed:/.test(a[0].sources[0] || ""); })());
  check("華法林 × 維生素 C:華法林藥效類提醒,放 B 層(只有個案報告)", hit(K, "drug.warfarin", "supp.vitamin_c", "warfarin_response") && !both("drug.warfarin", "supp.vitamin_c").tierA.length);
  check("負控:對乙醯氨基酚 × 鉀、卡馬西平 × 葉酸、阿哌沙班 × 維生素 C 不提醒", [["acetaminophen", "potassium"], ["carbamazepine", "folate"], ["apixaban", "vitamin_c"]].every(([x, s]) => { const r = both("drug." + x, "supp." + s); return !r.tierA.length && !r.tierB.length; }));
  // 中藥 × MAOI:麻黃卡寫「正在使用 MAOI 者禁用」、人參卡寫「併用可能誘發躁狂」(2026-12-29 Ting「補麻黃」)
  const herbHit = (drug, r) => r.tierB.filter((b) => b.riskClassId === "mao_inhibitor" && b.drugId === drug).map((b) => b.otherId);
  check("苯乙肼 × 麻黃、人參:MAOI 類提醒", ["herb.ma_huang", "herb.ren_shen"].every((h) => herbHit("drug.phenelzine", IC.check(K, { exposures: [ex("drug.phenelzine"), ex(h)] })).includes(h)));
  const mhFormula = recs("formulas").find((f) => f.id === "formula.ma_huang_tang");
  check("苯乙肼 × 麻黃湯:從方劑組成帶出麻黃", !!mhFormula && herbHit("drug.phenelzine", IC.check(K, { exposures: [ex("drug.phenelzine")], formulaLinks: [mhFormula.id] })).includes("herb.ma_huang"));
  check("負控:舍曲林 × 麻黃不掛 MAOI 類", !herbHit("drug.sertraline", IC.check(K, { exposures: [ex("drug.sertraline"), ex("herb.ma_huang")] })).length);
  // 中藥卡的注意或禁忌寫到 MAOI,就一定要有旗標 —— 以後新增藥卡漏標會在這裡紅。
  const maoHerbs = recs("herbs").filter((h) => /MAOI|MAO inhibitor|單胺氧化酶抑制劑/i.test(JSON.stringify([h.cautions_zh, h.cautions_en, h.contraindications_zh, h.contraindications_en])));
  const maoNoFlag = maoHerbs.filter((h) => !(h.safety_flags || []).includes("maoi_review")).map((h) => h.id);
  check("中藥卡寫了 MAOI 就一定有旗標", maoHerbs.length >= 2 && maoNoFlag.length === 0, maoNoFlag);
  // 中藥卡點名了西藥類別、卻沒有提醒(2026-12-29):只收原文寫明的,「可能與某些藥物」不收。
  const herbCls = (drug, herb, cls) => IC.check(K, { exposures: [ex("drug." + drug)], herbLinks: ["herb." + herb] }).tierB.some((b) => b.riskClassId === cls && b.otherId === "herb." + herb);
  const HD = [["digoxin", "ma_huang", "heart_rhythm"], ["metoprolol", "ma_huang", "heart_rhythm"], ["lorazepam", "ma_huang", "sedation"], ["zolpidem", "shi_chang_pu", "sedation"], ["zolpidem", "xin_yi", "sedation"],
    ...["ma_huang", "gui_zhi", "bai_zhu", "bai_ji_li", "han_fang_ji"].map((h) => ["furosemide", h, "diuretic_therapy"]),
    ...["gui_zhi", "fang_ji", "dan_shen", "bai_qian", "sang_zhi", "lian_zi_xin", "huai_mi", "tai_zi_shen"].map((h) => ["amlodipine", h, "blood_pressure_therapy"]),
    ...["gui_zhi", "ge_gen", "tai_zi_shen"].map((h) => ["metformin", h, "glucose"]), ...["ge_gen", "jin_qian_cao", "chen_pi", "qing_pi"].map((h) => ["warfarin", h, "bleeding"])];
  const hdMiss = HD.filter((x) => !herbCls(...x)); check(`中藥卡點名的西藥類別 ${HD.length} 組:每一組都提醒`, hdMiss.length === 0, hdMiss);
  check("負控:強的松、甘精胰島素 × 白朮不掛利尿劑類;氨氯地平 × 茯苓不掛降血壓類", !herbCls("prednisone", "bai_zhu", "diuretic_therapy") && !herbCls("insulin_glargine", "bai_zhu", "diuretic_therapy") && !herbCls("amlodipine", "fu_ling", "blood_pressure_therapy"));
  const HD3 = [["warfarin", "gou_qi_zi", "bleeding"], ["warfarin", "sheng_jiang", "bleeding"], ["warfarin", "huang_qi", "bleeding"], ["prednisone", "huang_qi", "immune"]];
  check("枸杞、生薑、黃耆 × 抗凝血藥,黃耆 × 免疫抑制藥:有具名來源的都提醒", HD3.every((x) => herbCls(...x)), HD3.filter((x) => !herbCls(...x)));
  check("負控:強的松 × 枸杞、生薑不掛免疫類", !herbCls("prednisone", "gou_qi_zi", "immune") && !herbCls("prednisone", "sheng_jiang", "immune"));
  // SOL 2026-12-30 H1–H43 裁定「要提醒」的(H34 蒲公英待確認物種,不在內)。
  const HD4 = [["warfarin", "gan_jiang", "bleeding"], ["warfarin", "ding_xiang", "bleeding"], ["metformin", "sheng_jiang", "glucose"], ["metformin", "huang_qi", "glucose"]];
  check("SOL H6、H8、H18、H24:四組都提醒", HD4.every((x) => herbCls(...x)), HD4.filter((x) => !herbCls(...x)));
  {
    // 中藥提醒要帶出卡片上的警語原句(2026-12-30):只引用、不改寫
    const q = (drug, herb, cls) => { const r = IC.check(K, { exposures: [ex("drug." + drug)], herbLinks: ["herb." + herb] }).tierB.find((b) => b.riskClassId === cls); return r ? r.otherQuotes : null; };
    const hq = q("metformin", "sheng_jiang", "glucose");
    check("中藥提醒引用卡片原句:二甲雙胍 × 生薑帶出「不是煎劑用量」的限制", !!hq && hq.length === 1 && /不是煎劑用量/.test(hq[0]), hq);
    check("負控:生薑那句「不沿用舊資料」講的是來源,不引用", !!hq && !(q("warfarin", "sheng_jiang", "bleeding") || ["不沿用"]).some((x) => /不沿用/.test(x)));
    check("負控:酸棗仁「有鎮靜安神作用」講證型,不當成交互引用", !!q("lorazepam", "suan_zao_ren", "sedation") && q("lorazepam", "suan_zao_ren", "sedation").length === 0);
    check("負控:卡上沒寫到這類藥(桃仁 × 華法林)→ 提醒照樣在,引用是空的", !!q("warfarin", "tao_ren", "bleeding") && q("warfarin", "tao_ren", "bleeding").length === 0);
    const herbClasses = K.integrativeFlagCrosswalk.risk_classes.filter((c) => (c.herb_flags || []).length).map((c) => c.id);
    check("對照表每一個中藥側類別都有引用用詞(新增類別要一起補)", herbClasses.every((c) => IC.HERB_QUOTE_TERMS[c]), herbClasses.filter((c) => !IC.HERB_QUOTE_TERMS[c]));
    let n = 0; const bad = [];
    for (const h of K.herbs.records) for (const c of herbClasses) for (const s of IC.herbQuotes(h, c)) {
      n += 1;
      if (![...(h.contraindications_zh || []), ...(h.cautions_zh || [])].some((x) => typeof x === "string" && x.trim() === s)) bad.push(h.id + ":不是原句");
      if (/\b(?:herb|drug|formula|supp)\.[a-z_]+/.test(s)) bad.push(h.id + ":帶內部代號");
    }
    check("引用句全部逐字來自同一張卡,且不帶內部代號(掃到 " + n + " 句)", n > 40 && !bad.length, bad.slice(0, 5));
  }
  check("負控:氨氯地平 × 生薑、黃耆不掛降血壓類(畫面顯示不出僅限萃取物,暫緩)", !herbCls("amlodipine", "sheng_jiang", "blood_pressure_therapy") && !herbCls("amlodipine", "huang_qi", "blood_pressure_therapy"));
  check("SOL H40 地高辛 × 丹參:A 層一條,寫明檢驗干擾且帶來源", (() => { const r = IC.check(K, { exposures: [ex("drug.digoxin")], herbLinks: ["herb.dan_shen"] }).tierA; return r.length === 1 && /檢驗干擾/.test(r[0].effectZh) && r[0].sources.length === 2; })());
  check("負控:SOL 裁定不要提醒或資料不足的不提醒(佛手、枸杞降壓、花椒、連翹、杜仲)", !herbCls("warfarin", "fo_shou", "bleeding") && !herbCls("amlodipine", "gou_qi_zi", "blood_pressure_therapy") && !herbCls("amlodipine", "hua_jiao", "blood_pressure_therapy") && !herbCls("warfarin", "lian_qiao", "bleeding") && !herbCls("metformin", "du_zhong", "glucose"));
  // 藥卡警語或嚴重不良反應、交互作用寫到血清素症候群的,一定要有旗標 —— 以後新增藥卡漏標會在這裡紅。
  const says = recs("pharmDrugs").filter((d) => /serotonin syndrome/i.test(JSON.stringify([d.warnings_en, d.serious_adverse_effects_en, d.drug_interactions_en, d.contraindications_en, d.boxed_warning_en])));
  const noFlag = says.filter((d) => !(d.integrative_clinical_flags || []).includes("serotonin_syndrome_risk")).map((d) => d.id);
  check("藥卡寫了血清素症候群就一定有旗標", says.length >= 8 && noFlag.length === 0, noFlag);
}

// 組合用符號 U+20E0 會疊在下一個字上,把「沒有比對」的「沒」遮住,讀起來意思相反(2026-12-25 手機截圖抓到)。一律用 U+2298。
const uiFiles = ["app.js", "index.html", ...fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => "js/" + f)];
const overlapping = uiFiles.filter((f) => /\u20e0|\\u20e0/i.test(fs.readFileSync(path.join(ROOT, f), "utf8")));
check(`畫面程式 ${uiFiles.length} 檔:沒有會疊字的 U+20E0`, uiFiles.length > 10 && overlapping.length === 0, overlapping);

console.log(`validate-interaction-check: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
