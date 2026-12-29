"use strict";
/** 病人衛教契約測試。全部虛構資料。node scripts/test-patient-education-contract.js */
const fs = require("fs");
const path = require("path");
const C = require("./patient-education-contract.js");
let pass = 0;
const fails = [];
const eq = (name, got, want) => { JSON.stringify(got) === JSON.stringify(want) ? pass++ : fails.push(`${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };

// --- 紅旗(DEC_05)
const rf = (flags, status = "done") => { const r = C.assessRedFlags({ status, flags }); return [r.tier, r.lifestyleAllowed, r.manualConfirmationRequired]; };
eq("問過、沒有", rf([]), ["none", true, false]);
eq("沒問過 ≠ 沒有", rf([], "not_done"), ["none", false, true]);
eq("screen 缺", C.assessRedFlags(undefined).lifestyleAllowed, false);
eq("急症缺 id 仍是急症", rf([{ escalation_level: "emergency" }]), ["emergency", false, true]);
eq("大小寫", rf([{ red_flag_id: "rf.x", escalation_level: "Emergency" }]), ["emergency", false, false]);
eq("有 id 沒等級", rf([{ red_flag_id: "rf.x" }]), ["unclassified", false, true]);
eq("純字串", rf(["rf.x"]), ["unclassified", false, true]);
eq("非陣列急症", rf({ red_flag_id: "rf.x", escalation_level: "emergency" }), ["emergency", false, true]);
eq("null", rf(null), ["none", false, true]);
eq("等級衝突取高", rf([{ red_flag_id: "a", escalation_level: "emergency" }, { red_flag_id: "a", escalation_level: "same_day" }]), ["emergency", false, true]);
eq("未分級蓋過常規", rf([{ red_flag_id: "a", escalation_level: "routine_follow_up" }, { red_flag_id: "b" }]), ["unclassified", false, true]);
eq("當日", rf([{ red_flag_id: "a", escalation_level: "same_day" }]), ["same_day", false, false]);
eq("常規不擋", rf([{ red_flag_id: "a", escalation_level: "routine_follow_up" }]), ["routine_follow_up", true, false]);

// --- 狀態
const K = "safety.anticoagulant", P = "safety.pregnancy";
const e = (key, state, asOf, x = {}) => ({ key, state, asOf, source: "recorded", visitId: "v1", ...x });
const st = (list, key = K, visitId = "v2") => { const r = C.resolveClinicalState(list, key, { visitId, evaluationDate: "2026-12-22" }); return [r.state, r.blocks, r.reason]; };
const rel = { confirmedBy: "clinician", reason: "stopped" };
eq("沒紀錄", st([]), ["unknown", true, "never_recorded"]);
eq("最新為準,不看陣列順序", st([e(K, "known_present", "2026-11-01"), e(K, "known_absent", "2026-01-01")]), ["known_present", true, "latest_recorded"]);
eq("解除要確認", st([e(K, "known_present", "2026-01-01"), e(K, "known_absent", "2026-02-01")]), ["known_present", true, "release_without_confirmation"]);
eq("解除有確認", st([e(K, "known_present", "2026-01-01"), e(K, "known_absent", "2026-02-01", rel)]), ["known_absent", false, "released"]);
eq("改成未知也算解除", st([e(K, "known_present", "2026-01-01"), e(K, "unknown", "2026-02-01")]), ["known_present", true, "release_without_confirmation"]);
eq("解除後又有", st([e(K, "known_present", "2026-01-01"), e(K, "known_absent", "2026-02-01", rel), e(K, "known_present", "2026-03-01")])[0], "known_present");
eq("同日衝突取有", st([e(K, "known_present", "2026-02-01"), e(K, "known_absent", "2026-02-01", rel)]), ["known_present", true, "same_day_conflict"]);
eq("同日衝突沒有「有」", st([e(K, "known_absent", "2026-02-01"), e(K, "history", "2026-02-01")])[0], "unknown");
eq("懷孕:上次說沒有,這次沒問", st([e(P, "known_absent", "2026-12-01")], P), ["unknown", true, "absent_not_reconfirmed_this_visit"]);
eq("懷孕:這次問過", st([e(P, "known_absent", "2026-12-22", { visitId: "v2" })], P)[1], false);
eq("懷孕:不適用一直有效", st([e(P, "not_applicable", "2026-01-01")], P)[1], false);
eq("懷孕:上次有,這次沒問,仍是有", st([e(P, "known_present", "2026-01-01")], P)[0], "known_present");
eq("缺就診 id 不當成確認過", st([{ ...e(P, "known_absent", "2026-12-22"), visitId: undefined }], P, undefined)[0], "unknown");
eq("AI 學習層不算", st([e(K, "known_absent", "2026-12-01", { source: "ai_learning" })])[0], "unknown");
eq("AI 學習層不能解除", st([e(K, "known_present", "2026-01-01"), e(K, "known_absent", "2026-02-01", { ...rel, source: "ai_learning" })])[0], "known_present");
eq("壞日期", st([e(K, "known_absent", "2026-02-30")]), ["unknown", true, "malformed_entry"]);
eq("未來日期不採用", st([e(K, "known_absent", "2027-01-01")])[0], "unknown");
eq("病史照樣提示", st([e("cond.eating_disorder", "history", "2020-01-01")], "cond.eating_disorder").slice(0, 2), ["history", true]);
eq("評估日缺", C.resolveClinicalState([e(K, "known_absent", "2026-01-01")], K, {}).blocks, true);

const prof = { thermalSensation: [{ site: "shoulder", state: "intact" }, { site: "foot", state: "impaired" }] };
eq("溫覺看部位", ["shoulder", "foot", "abdomen"].map((s) => C.resolveThermalSensation(prof, s)), ["intact", "impaired", "unknown"]);

// --- requires 逐條判定(畫面只呼叫這一支)
const req = (key, x = {}) => { const r = C.resolveRequirement(key, { evaluationDate: "2026-12-22", visitId: "v2", ...x }); return [r.state, r.blocks]; };
eq("requires:沒問過就擋", req(K), ["unknown", true]);
eq("requires:問過沒有才放行", req(K, { clinicalStates: [e(K, "known_absent", "2026-12-01")] }), ["known_absent", false]);
eq("requires:溫覺只看那個部位", [req("functional.thermalSensation", { functionalStatus: prof, targetSite: "shoulder" }), req("functional.thermalSensation", { functionalStatus: prof, targetSite: "abdomen" })], [["intact", false], ["unknown", true]]);
eq("requires:跌倒風險", ["", "unknown", "present", "absent"].map((v) => req("functional.fallRisk", { functionalStatus: { fallRisk: v } })), [["unknown", true], ["unknown", true], ["present", true], ["absent", false]]);
eq("requires:行動要人扶也擋", req("functional.mobilitySupport", { functionalStatus: { mobilitySupport: "assisted" } }), ["assisted", true]);
eq("requires:不認得的 key 擋", [req("functional.constructor")[1], req("lifestyle")[1]], [true, true]);

// --- D39
eq("只讀結構化連結", C.collectTriggers({ westernConditionLinks: ["cond.migraine", "偏頭痛"], tcmPatternSelections: [{ patternId: "pattern.a" }, { patternId: "pattern.b", source: "ai_learning" }],
  assessment: "cond.insomnia", learning: [{ id: "cond.gerd" }] }), { candidateIds: ["pattern.a", "cond.migraine"], requiresClinicianConfirmation: true });
const src = fs.readFileSync(path.join(__dirname, "patient-education-contract.js"), "utf8") + fs.readFileSync(path.join(__dirname, "..", "js", "patient-education-contract.js"), "utf8") + fs.readFileSync(path.join(__dirname, "..", "js", "avs.js"), "utf8");
eq("契約與 AVS 都沒有讀學習層", /acuting-case-learning|AcuTingCaseLearning|case-learning\.js/.test(src), false);

// --- 模組
const good = () => ({ id: "edu.demo", title_en: "Demo", title_zh: "示範", review_status: "draft", auto_selectable: false, external_image: "allowed", trigger_refs: ["sym.neck_pain"],
  actions: [{ action_id: "edu.demo.warmth", domain: "thermal_therapy_hot_cold", evidence_layer: "evidence_informed", target_site: "shoulder", evidence_status: "source_verified", source_ids: ["1"], requires: ["functional.thermalSensation"], instruction_en: "Warm pack.", instruction_zh: "溫敷。" }],
  defined_red_flags: [{ tier: "emergency", text_en: "Call.", text_zh: "就醫。" }], contraindications: [{ text_en: "No.", text_zh: "不可。" }], stop_conditions: [{ text_en: "Stop.", text_zh: "停止。" }],
  teach_back_en: "When?", teach_back_zh: "何時?", sources: [{ type: "pubmed", id: "1", locator: "x" }] });
const known = new Set(["sym.neck_pain"]);
const tr = (m) => ({ status: "ai_draft_requires_qualified_clinical_language_review", source_hash: C.sourceHash(m),
  strings: { title: "T", teach_back: "T", "action:edu.demo.warmth": "T", "defined_red_flags:0": "T", "contraindications:0": "T", "stop_conditions:0": "T" } });
{ const m = good(); m.translations = { ko: tr(m) }; eq("AI 草稿翻譯可交件", C.checkModule(m, { known }), []); }
eq("合格模組", C.checkModule(good(), { known }), []);
const breaks = {
  "核准自填": (m) => { m.review_status = "approved"; }, "自動選取": (m) => { m.auto_selectable = true; }, "佔位 id": (m) => { m.trigger_refs = ["SOURCE_PENDING"]; },
  "查無 id": (m) => { m.trigger_refs = ["cond.doms"]; }, "冷熱敷沒部位": (m) => { delete m.actions[0].target_site; }, "冷熱敷沒查溫覺": (m) => { m.actions[0].requires = []; },
  "退回的 token": (m) => { m.actions[0].requires.push("safety.fall_risk"); }, "按壓沒查懷孕": (m) => { m.actions[0].domain = "self_acupressure"; },
  "紅旗只有英文": (m) => { delete m.defined_red_flags[0].text_zh; }, "沒有急症紅旗": (m) => { m.defined_red_flags[0].tier = "same_day"; },
  "病人文字有代碼": (m) => { m.actions[0].instruction_en = "See cond.migraine"; }, "動作 id 不屬於模組": (m) => { m.actions[0].action_id = "edu.other.a"; },
  "AI 當來源": (m) => { m.sources[0].type = "gemini"; }, "沒寫外送": (m) => { delete m.external_image; },
  "沒寫來源狀態": (m) => { delete m.actions[0].evidence_status; }, "自己開 Mode B": (m) => { m.mode_b_enabled = true; }, "來源指不到": (m) => { m.actions[0].source_ids = ["9"]; },
  "翻譯自填已審": (m) => { m.translations = { ko: { ...tr(m), status: "clinically_reviewed", reviewed_by: "x", reviewed_at: "2026-12-01" } }; },
  "翻譯缺句": (m) => { m.translations = { ko: tr(m) }; delete m.translations.ko.strings.teach_back; },
};
for (const [n, f] of Object.entries(breaks)) { const m = good(); f(m); eq(`模組:${n}`, C.checkModule(m, { known }).length > 0, true); }

// --- 正式集合:approved 一定要有對得上內容的核准紀錄
{
  const L = C.readLanded(), clone = (x) => JSON.parse(JSON.stringify(x));
  const check = (m, approvals = L.approvals) => C.checkLanded(m, { known: L.known, approvals });
  eq("正式集合不是空的", L.modules.length > 0 && L.modules.some((m) => m.review_status === "approved"), true);
  for (const m of L.modules) eq(`正式集合 ${m.id}`, check(m), []);
  const m = L.modules.find((x) => x.review_status === "approved");
  const doc = L.approvals.find((a) => (a.content_sha256 || {})[m.id] === C.contentHash(m));
  const bad = { "改一個字": (x) => { x.actions[0].instruction_zh += "。"; }, "紅旗改等級": (x) => { x.defined_red_flags[0].tier = "same_day"; }, "少一條不要": (x) => { x.contraindications.pop(); },
    "拿掉條件": (x) => { x.actions.forEach((a) => { a.requires = []; }); }, "沒有複審日": (x) => { delete x.review_due_at; }, "狀態亂填": (x) => { x.review_status = "clinically_reviewed"; } };
  for (const [n, f] of Object.entries(bad)) { const x = clone(m); f(x); eq(`核准後${n} → 擋`, check(x).length > 0, true); }
  eq("沒有核准紀錄 → 擋", check(m, []), ["沒有核准紀錄"]);
  eq("草稿可以放,多出來的欄位不行", [check({ ...m, review_status: "draft" }, []), check({ ...m, review_status: "draft", approved_by: "x" }, [])], [[], ["不認得的欄位 approved_by"]]);
  const record = (f) => { const a = clone(doc); f(a); return check(m, [a]).length; };
  eq("核准紀錄原樣 → 過", record(() => {}), 0);
  eq("沒審又沒寫 Ting 決定不送審 → 擋", record((a) => { a.owner_waived_review = []; a.approvals[m.id] = { ting: "approved", sol: "not_reviewed", clinical_safety: "not_reviewed" }; }), 1);
  eq("只有 SOL、沒有臨床安全 → 擋", record((a) => { a.owner_waived_review = []; a.approvals[m.id] = { ting: "approved", sol: "approved" }; }), 1);
  eq("兩邊都審過 → 過", record((a) => { a.owner_waived_review = []; a.approvals[m.id] = { ting: "approved", sol: "approved", clinical_safety: "approved" }; }), 0);
  eq("沒有 Ting 的核准 → 擋", record((a) => { a.approvals[m.id] = { sol: "approved", clinical_safety: "approved" }; }), 1);
  const moved = Object.fromEntries(Object.entries(clone(m)).reverse());
  eq("只換欄位順序不算改內容", C.contentHash(moved), C.contentHash(m));
}

// --- 外部插圖
const open = { lifestyleAllowed: true };
const mod = () => ({ external_image: "allowed", review_status: "approved", review_due_at: "2027-12-01", illustration_scene_en: "A seated person resting one arm on a table.", food_objects_en: ["bowl of rice porridge"] });
const inp = (x = {}, m = {}) => ({ module: { ...mod(), ...m }, preset: "a4_print", evaluationDate: "2026-12-22", redFlags: open, ...x });
eq("可匯出", C.buildIllustrationPrompt(inp({ foodObjects: ["bowl of rice porridge"] })).ok, true);
const no = { "帶病例": inp({ case: {} }), "帶備註": inp({ note: "x" }), "自由食物": inp({ foodObjects: ["my patient's soup"] }), "急症": inp({ redFlags: C.assessRedFlags({ status: "done", flags: [{ escalation_level: "emergency" }] }) }),
  "沒傳紅旗": inp({ redFlags: undefined }), "未核准": inp({}, { review_status: "draft" }), "過期": inp({}, { review_due_at: "2026-01-01" }), "沒到期日": inp({}, { review_due_at: undefined }),
  "敏感主題": inp({}, { external_image: "never" }), "場景有代碼": inp({}, { illustration_scene_en: "Show cond.migraine" }), "場景有數字": inp({}, { illustration_scene_en: "Person aged 67" }),
  "場景有中文": inp({}, { illustration_scene_en: "肩痛" }), "版型": inp({ preset: "toString" }) };
for (const [n, i] of Object.entries(no)) eq(`不可匯出:${n}`, C.buildIllustrationPrompt(i).ok, false);

// --- 語言
const okm = () => ({ ...good(), review_status: "approved", review_due_at: "2027-12-01" });
const signed = (m) => ({ ...tr(m), status: "clinically_reviewed", reviewed_by: "reviewer", reviewed_at: "2026-12-01" });
eq("中英可交付", ["en", "zh-Hant"].map((l) => C.localeDeliverable(okm(), l).ok), [true, true]);
eq("沒翻譯就擋,不改印英文", C.localeDeliverable(okm(), "vi"), { ok: false, reason: "TRANSLATION_MISSING" });
{ const m = okm(); m.translations = { ko: tr(m) }; eq("AI 草稿不可交付", C.localeDeliverable(m, "ko").reason, "TRANSLATION_NOT_REVIEWED");
  m.translations.ko = signed(m); eq("審過可交付", C.localeDeliverable(m, "ko").ok, true);
  m.actions[0].instruction_en = "Changed."; eq("英文改過,翻譯失效", C.localeDeliverable(m, "ko").reason, "TRANSLATION_OUTDATED"); }

// --- Mode B
const pin = (x = {}, m = {}) => ({ module: { ...okm(), ...m }, preset: "a4_print", actionIds: ["edu.demo.warmth"], locales: ["en", "zh-Hant"], evaluationDate: "2026-12-22", redFlags: open, clinicianConfirmed: true, ...x });
{ const r = C.buildPosterDraftPrompt(pin()); eq("Mode B 只出草稿,安全句齊全", [r.ok, r.draftOnly, r.requiresHumanReview, ["Warm pack.", "溫敷。", "! Call.", "! 就醫。", "! Stop.", "! No."].every((t) => r.prompt.includes(t)), /edu\./.test(r.prompt)], [true, true, true, true, false]); }
const nob = { "沒確認": pin({ clinicianConfirmed: undefined }), "帶病例": pin({ case: {} }), "自由文字": pin({ actionIds: ["take rest"] }), "4 條": pin({ actionIds: ["a", "b", "c", "d"] }), "三語": pin({ locales: ["en", "zh-Hant", "ko"] }),
  "未審語言": pin({ locales: ["en", "vi"] }), "急症": pin({ redFlags: { lifestyleAllowed: false } }), "敏感主題": pin({}, { external_image: "never" }), "未核准": pin({}, { review_status: "draft" }), "過期": pin({}, { review_due_at: "2026-01-01" }),
  "來源待查": pin({}, { actions: [{ ...good().actions[0], evidence_status: "source_pending" }] }) };
for (const [n, i] of Object.entries(nob)) eq(`Mode B 擋:${n}`, C.buildPosterDraftPrompt(i).ok, false);

if (fails.length) { console.error(`FAIL — ${fails.length} 條\n${fails.join("\n")}`); process.exit(1); }
console.log(`PASS — ${pass} 條`);
