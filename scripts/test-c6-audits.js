#!/usr/bin/env node
"use strict";
/**
 * test-c6-audits.js — C6 稽核規則的正例(該抓)與負例(不該抓)。全部用合成記錄,沒有病人資料,不連網。
 * 用法:node scripts/test-c6-audits.js        (不需要 data/generated)
 */
const fs = require("fs");
const path = require("path");
const L = require("./audit-c6-lib.js");
const I = require("./audit-c6-integrity.js");
const S = require("./audit-c6-safety.js");
const P = require("./audit-c6-pathways.js");

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(`${c ? "ok  " : "FAIL"} ${m}`); };
const col = (records) => ({ records });
const rules = (list, r) => list.filter((x) => x.rule === r);
const none = new Set();

/* 1. 斷掉的引用 */
{ const cols = { formulas: col([{ id: "formula.a", related_formulas: ["formula.ghost"] }, { id: "formula.b", related_formulas: ["formula.a"] }]) };
  const r = I.auditReferences(cols, none).issues;
  ok(rules(r, "REF_BROKEN").length === 1 && r[0].discriminator === "formula.ghost", "引用+:指向不存在的 id 會抓");
  ok(!r.some((x) => x.record_id === "formula.b"), "引用-:指向存在的 id 不報");
  ok(I.auditReferences({ symptoms: col([{ id: "sym.x", taxonomy_ids: ["sym.pain"] }]) }, new Set(["sym.pain"])).issues.length === 0, "引用-:分類詞彙 id 不是懸空卡片"); }
/* 2. 退役引用 */
{ const cols = { herbs: col([{ id: "herb.old", review_status: "deprecated", related_formulas: ["formula.f"] }, { id: "herb.new" }]), formulas: col([{ id: "formula.f", herb_ids: ["herb.old"] }, { id: "formula.g", composition: [{ herb_id: "herb.old" }], herb_ids: ["herb.new"] }]) };
  const r = rules(I.auditReferences(cols, none).issues, "REF_RETIRED");
  ok(r.length === 1 && r[0].record_id === "formula.f", "退役+:現行卡指向退役卡會抓");
  ok(!r.some((x) => x.record_id === "formula.g"), "退役-:古方組成保留退役藥材不報(D21/青木香規則)"); }
/* 3. 必填 / 選填 / 刻意留空 / 不判定 */
{ const c = (coll, r, f) => L.classifyField(coll, r, f);
  ok(c("symptoms", { id: "sym.a" }, "definition_zh") === "required_missing", "必填+:症狀定義空 = required_missing");
  ok(c("symptoms", { id: "sym.a", definition_zh: "痛" }, "definition_zh") === "present", "必填-:有值 = present");
  ok(c("herbs", { id: "herb.a" }, "aliases_zh") === "optional_missing", "選填-:別名空 = optional_missing,不是缺陷");
  ok(c("conditions", { id: "cond.a", name_en: "Whiplash (context)", name_zh: "x" }, "related_patterns") === "intentionally_withheld", "留空-:文件情境卡沒有證型 = 刻意留空");
  ok(c("conditions", { id: "cond.a", name_en: "Constipation", name_zh: "便秘" }, "related_patterns") === "required_missing", "留空+:沒有理由的空白不准當成刻意留空");
  ok(c("comparisons", { id: "cmp.a", type: "formula_comparison" }, "cells") === "intentionally_withheld", "留空-:方劑鑑別格子是 owner-only");
  ok(c("herbs", { id: "herb.a", review_status: "deprecated" }, "dosage") === "deprecated", "退役卡缺欄 = deprecated");
  ok(c("medications", { id: "med.a" }, "dose") === "unknown", "沒有模板的集合 = unknown,不猜");
  const m = I.fieldMatrix({ symptoms: col([{ id: "sym.a" }]), herbs: col([{ id: "herb.b", review_status: "deprecated" }]) });
  ok(m.issues.some((x) => x.rule === "SHELL_CARD" && x.record_id === "sym.a"), "空殼+:必填缺一半以上會抓");
  ok(!m.issues.some((x) => x.collection === "herbs"), "空殼-:退役卡不報"); }
/* 4. 刻意留白的安全資訊:查過沒有紅旗 ≠ 沒寫 */
{ const r = S.auditRedFlagAbsence([{ id: "cond.empty", name_zh: "甲" }, { id: "cond.ref", name_zh: "乙", red_flag_refs: ["rf.x"] }]);
  ok(r.length === 1 && r[0].record_id === "cond.empty", "紅旗+:完全空白會抓;-:有 red_flag_refs 不報");
  ok(L.classifyField("symptoms", { id: "sym.a", safety_review_status: "no_specific_red_flags_identified" }, "red_flags_zh") === "intentionally_withheld", "紅旗-:審查過、沒有特有紅旗 = 刻意留空"); }
/* 5. 雙語 */
{ const r = I.auditBilingual({ herbs: col([{ id: "herb.a", cautions_zh: ["甲", "乙"], cautions_en: ["A"] }, { id: "herb.b", cautions_zh: ["甲"], cautions_en: ["A"] }, { id: "herb.c", cautions_zh: ["甲"] }]) });
  ok(rules(r, "BI_LENGTH").length === 1 && rules(r, "BI_LENGTH")[0].record_id === "herb.a", "雙語+:陣列長度不同會抓;-:等長不報");
  ok(rules(r, "BI_ONE_SIDED").some((x) => x.field === "cautions_zh" && x.severity === "high"), "雙語+:安全欄只有中文 = high");
  const h = rules(I.auditBilingual({ acupoints: col([{ id: "X1", combine_points_en: "，，，、。 paired with ，。 、 paired with : + + : ，，，，。、、。" }, { id: "X2", combine_points_en: "LI4, LR3: Four Gates; ST36 for tonification." }]) }), "HOLLOW_EN");
  ok(h.length === 1 && h[0].extra.affected_ids.join() === "X1", "殘骸+:只剩標點的英文會抓;-:正常短句不報");
  ok(!L.isHollowEnglish("LU7, LI4, ST36.") && !L.isHollowEnglish(""), "殘骸-:穴位清單與空字串不算"); }
{ const bad = "Located at ; , 12 artery vein branch ; distributed with 12 nerve ( ) . Muscle layer here , ."; const r = I.auditEnglishDamage({ acupoints: col([{ code: "X1", anatomy_en: bad }, { code: "X3", anatomy_en: bad }, { code: "X4", anatomy_en: bad }, { code: "X2", anatomy_en: "Located at the wrist; branches of the median nerve, radial artery." }]) });
  ok(r.length === 1 && r[0].rule === "BROKEN_EN" && r[0].extra.affected_ids.join() === "X1,X3,X4", "缺字+:標點前沒有字會抓;-:正常句子不報");
  const tag = (en) => I.auditEnglishDamage({ acupoints: col(Array.from({ length: 12 }, (_, i) => ({ code: `T${i}`, action_tags_zh: ["消腫", "活絡", "下血"], action_tags_en: en }))) }).length;
  ok(tag(["TCM Action", "TCM Action", "TCM Action"]) === 1, "標籤+:三個不同中文都翻成同一個英文會抓"); ok(tag(["Reduce swelling", "Open collaterals", "Move blood"]) === 0, "標籤-:各有英文不報"); }
/* 6. 樣板 */
{ const t = "Traverse through fascial seams along the anatomical course of this channel.";
  const many = Array.from({ length: 12 }, (_, i) => ({ id: `herb.h${i}`, name_en: `Herb${i}`, clinical_story_en: `${t.replace("this channel", `Herb${i}`)}` }));
  ok(I.auditTemplates({ herbs: col(many) }, 10).length === 1, "樣板+:換了自己名字的同一句,12 張會抓");
  ok(I.auditTemplates({ herbs: col(many.slice(0, 5)) }, 10).length === 0, "樣板-:5 張以下不報");
  ok(I.auditTemplates({ herbs: col(many.map((r, i) => ({ ...r, clinical_story_en: `Unique sentence number ${i} describing one specific clinical observation about item ${i * 7}.` }))) }, 10).length === 0, "樣板-:各自不同的句子不報"); }
/* 7. 新舊欄位、打包檔 */
{ const r = I.auditTwins({ acupoints: col([{ code: "A1", exam_pearl: "新", examPearl: "舊" }, { code: "A2", exam_pearl: "同", examPearl: "同" }]) });
  ok(r.length === 1 && r[0].record_id === "A1", "新舊欄位+:兩份不同會抓;-:相同不報");
  const recs = [{ id: "herb.a", name_zh: "甲" }, { id: "herb.b", name_zh: "乙" }, { id: "herb.c", name_zh: "丙" }];
  const g = I.auditGenerated({ herbs: col(recs) }, { herbs: [recs[0], { ...recs[1], name_zh: "改" }, { id: "herb.zz", name_zh: "無" }] }).issues;
  ok(rules(g, "GEN_MISSING").length === 1 && rules(g, "GEN_NO_SOURCE").length === 1 && rules(g, "GEN_VALUE_DIFF").length === 1, "打包+:漏卡、沒來源、值不同各抓一筆");
  ok(I.auditGenerated({ herbs: col(recs) }, { herbs: recs }).issues.length === 0, "打包-:一致就不報"); }
/* 8. 安全矛盾與誤報 */
{ const base = { code: "KI99", id: "KI99", name_zh: "甲", location_zh: "第 5 肋間隙旁開 2 寸", needling: "斜刺0.3～0.5寸", acumethod_zh: "斜刺0.3～0.5寸\n【對照】斜刺 0.5-0.8 寸。", acumethod_en: "Oblique insertion 0.5–0.8 cun." };
  const d = (p) => rules(S.auditPointSafety([p]), "DEPTH_GUARD_BYPASS").length;
  ok(d(base) === 1, "刺深+:胸部穴位中文並列兩個上限、英文只寫深的會抓");
  ok(d({ ...base, acumethod_zh: "斜刺0.3～0.5寸", acumethod_en: "Oblique 0.3–0.5 cun." }) === 0, "刺深-:兩邊一致不報");
  ok(d({ ...base, location_zh: "小腿外側", needling: "直刺0.5～0.8寸", acumethod_zh: "直刺0.5～0.8寸\n【對照】直刺 0.8-1.2 寸。", acumethod_en: "Perpendicular 0.8–1.2 cun." }) === 0, "刺深-:沒有器官風險的四肢穴不報");
  ok(d({ ...base, acumethod_zh: "直刺0.3～0.5寸\n【對照】斜刺 0.5-0.8 寸。", contraindications: ["嚴禁直刺,防氣胸"] }) === 0, "刺深-:守門已經藏起數字的不重報");
  const preg = (en, zh = "⚠️ 孕婦禁用") => rules(S.auditPointSafety([{ code: "ST99", contraindications: [zh], acumethod_en: "Perpendicular 0.8–1.2 cun.", cautions_en: [en] }]), "SAFETY_MISSING_EN").length;
  ok(preg("2 cun lateral.") === 1, "孕期+:中文禁、英文沒寫會抓");
  ok(preg("Contraindicated in pregnancy.") === 0, "孕期-:英文有寫不報");
  ok(preg("2 cun lateral.", "孕期需專業評估") === 0, "孕期-:只是提到孕期、不是禁止,不報"); }
{ const pts = [{ code: "ST36", name_zh: "足三里", channel_zh: "胃經", point_categories: ["five_shu.he_sea", "lower_he"] }, { code: "ST42", name_zh: "衝陽", channel_zh: "胃經", point_categories: ["yuan"] }];
  const w = (t) => S.auditRoleClaims([...pts, { code: "XX1", name_zh: "丙", channel_zh: "胃經", clinical_pearls: [t] }]).length;
  ok(w("足三里為胃經原穴,補氣") === 1, "特定穴+:足三里寫成原穴會抓");
  ok(w("衝陽為胃經原穴") === 0 && w("足三里為胃經合穴") === 0, "特定穴-:寫對不報");
  ok(w("足三里為面部經絡穴") === 0, "特定穴-:「經絡穴」不是絡穴"); }
{ ok(S.polarity("血壓升高", "decreased blood pressure").length === 1, "極性+:升高 ↔ decreased 會列候選");
  ok(S.polarity("血壓升高", "elevated blood pressure").length === 0, "極性-:同方向不列");
  ok(S.polarity("升高或降低", "decreased").length === 0, "極性-:一側兩個方向都講不列");
  ok(S.polarity("免疫功能低下者出現皮疹", "Rash in an immunocompromised patient with increasing pain").length === 0, "極性-(誤報):「免疫低下」不是方向");
  ok(S.polarity("右下腹疼痛加劇", "Lower right abdominal pain, increasing").length === 0, "極性-(誤報):lower abdomen 不是降低"); }
{ const t = (zh, en) => S.auditBilingualMeaning({ tcm_diseases: col([{ id: "tdis.a", red_flags_zh: [zh], red_flags_en: [en] }]) });
  ok(rules(t("立即撥打119", "Call 911"), "EMERGENCY_NUMBER").length === 1, "急救號碼+:中文 119、英文 911 會抓");
  ok(t("立即撥打911", "Call 911").length === 0, "急救號碼-:兩邊 911 不報");
  ok(rules(t("血壓 119 mmHg 以上 1190", "x"), "EMERGENCY_NUMBER").length === 1 && rules(t("1190 mg", "1190 mg"), "EMERGENCY_NUMBER").length === 0, "急救號碼:1190 這種數字不算(單獨的 119 一律列候選,由人看)"); }
{ const r = S.auditIndicationVsContra({ herbs: col([{ id: "herb.a", indications_zh: ["氣虛自汗"], contraindications_zh: ["氣虛自汗者禁用"] }, { id: "herb.b", indications_zh: ["太陰虛寒證"], contraindications_zh: ["陰虛者禁用"] }, { id: "herb.c", indications_zh: ["氣虛證"], contraindications_zh: ["濕熱者禁用"] }]), formulas: col([]) });
  ok(r.length === 1 && r[0].record_id === "herb.a", "主治禁忌+:同一證型兩邊都有會抓;-:「太陰虛寒」不是陰虛、不同證型不報"); }
{ const d = (row) => S.auditUnreadSafetyKeys({ drugs: col([{ id: "drug.a", drug_interactions_graded: [row] }]) }, "g.effect_en || g.with_label_en");
  ok(d({ with_label_en: "SSRIs", interaction_en: "Potentially fatal" })[0].severity === "high", "未顯示+:後果寫在畫面不讀的鍵會抓,而且是 high");
  ok(d({ with_label_en: "SSRIs", effect_en: "Potentially fatal" }).length === 0, "未顯示-:寫在會讀的鍵不報");
  ok(d({ effect_en: "x", label_recommendation_en: "Monitor" })[0].severity === "medium", "未顯示:同列另有會印的文字 = medium"); }
{ const p = (text) => S.auditStagedPadding({ byRecord: new Map([["CV3", [{ package_id: "p", op: "deepen", field: "cautions_en", text }]]]) }).items;
  ok(p("4 cun below navel.\nClinical safety alignment (2): Maintain individualized CNT depth.") === 1, "湊數+:待審稿用通用句補長度會抓"); ok(p("Contraindicated in pregnancy.\nEmpty the bladder first.") === 0, "湊數-:真的翻譯不報"); }
{ const src = (body) => `const renderTdis = (list) => list.map((t) => \`${body}\`); const renderPatterns = 1;`; const rec = [{ id: "tdis.a", red_flags_zh: ["胸痛 → 送醫"] }];
  ok(S.auditTdisHidden(rec, S.tdisFieldsOnCard(src("${t.definition_zh}"))).length === 1, "未上卡+:紅旗有資料、卡片沒讀會抓"); ok(S.auditTdisHidden(rec, S.tdisFieldsOnCard(src("${redFlagRows(t)}"))).length === 0, "未上卡-:接線之後自動不報"); }
/* 9. 推理鏈 */
{ const mk = (link) => ({ symptoms: col([{ id: "sym.t", definition_zh: "x", inquiry_zh: [1], red_flags_zh: ["x"], differentiation_zh: [{ points_to: ["pattern.p"] }], supporting_measurements: ["metric.pain_score"] }]), conditions: col([{ id: "cond.t", sign_symptom_ids: link ? ["sym.t"] : [], red_flags_zh: ["x"], related_patterns: ["pattern.p"] }]), tcm_diseases: col([{ id: "tdis.t" }]), exams: col([{ id: "exam.t", supports_condition_ids: ["cond.t"] }]), patterns: col([{ id: "pattern.p", treatment_principle_zh: "補", typical_points: ["ST36"], typical_formulas: ["formula.f"] }]), pattern_registry: col([{ id: "pattern.p" }]), acupoints: col([{ code: "ST36" }]), extra_points: col([]), formulas: col([{ id: "formula.f", name_zh: "方", composition: [{ herb_id: "herb.h" }] }]), herbs: col([{ id: "herb.h" }]) });
  const topics = [{ id: "t", zh: "測", symptoms: ["sym.t"], conditions: ["cond.t"], tdis: ["tdis.t"] }];
  const g = (l) => P.run({ collections: mk(l), topics }).coverage[0].stages;
  ok(g(true).physical_exam.status === "existing_reachable" && g(true).biomedical_differential.status === "existing_reachable", "推理鏈-:連通時全段可達");
  ok(g(false).physical_exam.status === "existing_disconnected", "推理鏈+:病症沒連症狀,檢查變成有卡但走不到");
  ok(g(true).diagnostic_tests.status === "missing_knowledge", "推理鏈:沒有檢驗資料 = 缺,不是通過");
  let threw = false; try { P.run({ collections: mk(true), topics: [{ ...topics[0], conditions: ["cond.gone"] }] }); } catch (_) { threw = true; } ok(threw, "推理鏈:主題表指到不存在的卡要丟錯"); }
{ const m = (link, text) => P.examMentions({ conditions: col([{ id: "cond.meningitis", western_context_en: text }]), exams: col([{ id: "exam.kernig_sign", supports_condition_ids: link }]) }).length;
  ok(m([], "Kernig sign may be positive.") === 1, "檢查點名+:正文點名但沒有連結會抓"); ok(m(["cond.meningitis"], "Kernig sign may be positive.") === 0 && m([], "Neck stiffness.") === 0, "檢查點名-:已連結、沒點名都不報"); }
/* 10. 編號穩定、可重現、唯讀 */
{ ok(L.issueId("A", "herbs", "herb.a", "x") === L.issueId("A", "herbs", "herb.a", "x") && L.issueId("A", "herbs", "herb.a", "x") !== L.issueId("A", "herbs", "herb.b", "x"), "編號:同輸入同號,不同記錄不同號");
  const c1 = L.loadCollections(); const strip = (r) => JSON.stringify(r);
  const a = strip(I.run({ collections: c1, bundle: null })), b = strip(I.run({ collections: L.loadCollections(), bundle: null }));
  ok(a === b, "可重現:正式資料連跑兩次逐字相同");
  const s1 = S.run({ collections: c1 }); ok(new Set(s1.issues.map((i) => i.issue_id)).size === s1.issues.length, `編號:安全候選 ${s1.issues.length} 條沒有撞號`);
  const i1 = JSON.parse(a); ok(new Set(i1.issues.map((i) => i.issue_id)).size === i1.issues.length, `編號:完整性 ${i1.issues.length} 條沒有撞號`);
  ok(s1.issues.every((i) => i.exact_field_path && i.verdict === "candidate_unresolved" && i.suggested_reviewer && i.evidence_status), "安全候選每條都有欄位路徑、證據狀態、審查者,而且都標未裁定");
  const src = ["audit-c6-lib.js", "audit-c6-integrity.js", "audit-c6-safety.js", "audit-c6-pathways.js", "audit-c6-learning.js"].map((f) => fs.readFileSync(path.join(__dirname, f), "utf8")).join("\n");
  ok(!/\bfetch\(|https?\.(?:get|request)|require\("(?:http|https|net)"\)/.test(src), "不連網:原始碼沒有網路呼叫");
  ok((src.match(/writeFileSync/g) || []).length === 1 && !/readJson\("data\/clinical_cases/.test(src), "唯讀:只有 --out 一個寫檔點,不讀病例");
  let blocked = false; try { L.emit({}, () => "", ["--out", path.join(L.ROOT, "data/herbs/x.json")]); } catch (_) { blocked = true; } ok(blocked && !fs.existsSync(path.join(L.ROOT, "data/herbs/x.json")), "唯讀:--out 指到正式資料夾會被擋"); }

console.log(`${fail ? "FAIL" : "PASS"} test-c6-audits: ${pass} 通過 / ${fail} 失敗`);
process.exit(fail ? 1 : 0);
