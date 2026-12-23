#!/usr/bin/env node
"use strict";
/**
 * audit-c6-learning.js — 學習準備度(唯讀)。
 *
 * 三個來源軸分開,不互相宣稱:
 *   curriculum  Bastyr 課件(curriculum/**,附檔名與頁)
 *   national    NCBAHM 官方考綱(data/exams/board_tags.json)
 *   supplement  臨床補充(正式庫自己的卡)
 * 學校 Clinic Entry Exam 官方範圍檔不在 repo → 一律標 SCHOOL_SCOPE_NOT_VERIFIED,不給配分。
 *
 * 跟 P11(分支 8da37837)的分工:P11 數「卡在不在、欄位有沒有字」;這支量「那些字能不能拿來學」
 *   —— 樣板、標點殘骸、特定穴講錯、英文側是假句子。P11 已有的缺口標 duplicate_of,不重列成新發現。
 *
 * 用法:node scripts/audit-c6-learning.js [--json] [--out <檔>]
 */
const L = require("./audit-c6-lib.js");
const { auditRoleClaims } = require("./audit-c6-safety.js");

/** 課件名單(照抄檔案與頁;代碼改成本庫寫法:UB→BL、DU→GV、Ren→CV、SJ/TH→TE、KD→KI、LV→LR)。 */
const COURSE_SETS = {
  four_seas: { zh: "四海穴", source: "curriculum/acupoints/Wk 8 entry exit 4 seas.pdf#p6", members: ["CV17", "ST9", "GV14", "GV15", "BL11", "ST37", "ST39", "ST30", "ST36", "GV16", "GV20"], identity: /四海|氣海（四海|髓海|血海（|水穀之海|Sea of (?:Qi|Blood|Marrow|Water|Grain|Food)/i },
  entry_exit: { zh: "出入穴(Entry/Exit)", source: "curriculum/acupoints/Wk 8 entry exit 4 seas.pdf#p5", members: ["LU1", "LU7", "LI4", "LI20", "ST1", "ST42", "SP1", "SP21", "HT1", "HT9", "SI1", "SI19", "BL1", "BL67", "KI1", "KI22", "PC1", "PC8", "TE1", "TE22", "GB1", "GB41", "LR1", "LR14"], identity: /入經?穴|出經?穴|\bEntry\b|\bExit\b/i },
};
const P11 = "P11 CEE_CAND_01(antigravity/p11 @ 8da37837)、schoolExamScope.gap_zh(claude/queue-debt-20261222)";

function run({ collections, channels, comparisons, boardTags, vocabulary, pathwaysReport } = {}) {
  const cols = collections || L.loadCollections(); const points = cols.acupoints.records.filter((r) => !L.isDeprecated(r)); const byCode = new Map(points.map((p) => [L.idOf(p), p]));
  const vocab = vocabulary || L.readJson("data/config/point_category_vocabulary.json").categories; const ch = channels || L.rowsOf(L.readJson("data/channels/channels_and_charts.json")); const board = boardTags || L.readJson("data/exams/board_tags.json");
  const wrongRole = new Map(); for (const i of auditRoleClaims(points)) { const code = i.discriminator.split("|")[0]; if (!wrongRole.has(code)) wrongRole.set(code, new Set()); wrongRole.get(code).add(i.record_id); }
  const TEMPLATE_PEARL = /考點：(?:五輸穴五行相生|解剖定位、針刺深度|原穴補瀉本經)|High-?[Yy]ield Board (?:Exam )?Pearl|Core NCCAOM exam focus/;
  const usable = (p) => ({ location_zh: !L.isEmpty(p.location_zh), location_en: !L.isEmpty(p.location_en), pearl_zh: !L.isEmpty(p.exam_pearl) && !TEMPLATE_PEARL.test(L.textOf(p.exam_pearl)), pearl_en: !L.isEmpty(p.exam_pearl_en) && !TEMPLATE_PEARL.test(L.textOf(p.exam_pearl_en)) && !L.isHollowEnglish(L.textOf(p.exam_pearl_en)), combine_en: !L.isEmpty(p.combine_points_en) && !L.isHollowEnglish(L.textOf(p.combine_points_en)), compare_with: !L.isEmpty(p.compare_with) });
  const tally = (codes) => { const t = { points: codes.length, card_missing: codes.filter((c) => !byCode.has(c)) }; for (const k of ["location_zh", "location_en", "pearl_zh", "pearl_en", "combine_en", "compare_with"]) t[`${k}_usable`] = codes.filter((c) => byCode.has(c) && usable(byCode.get(c))[k]).length; t.misdescribed_elsewhere = codes.filter((c) => wrongRole.has(c)); return t; };

  const acupuncture = [];
  const groups = {}; for (const c of vocab) (groups[c.group] = groups[c.group] || []).push(c);
  for (const [g, cats] of Object.entries(groups)) {
    const codes = [...new Set(points.filter((p) => (p.point_categories || []).some((x) => cats.some((c) => c.id === x))).map(L.idOf))].sort();
    const expected = cats.reduce((a, c) => a + (c.expected_count || 0), 0), actual = cats.reduce((a, c) => a + points.filter((p) => (p.point_categories || []).includes(c.id)).length, 0);
    acupuncture.push({ domain: g, label_zh: cats.map((c) => c.label_zh).join("、"), structured: true, expected, actual, school_scope: "SCHOOL_SCOPE_NOT_VERIFIED", source_axis: { curriculum: "curriculum/acupoints/Competency+checklist+-+Acupuncture.pdf#p1", national: "ACPL III.B.4", supplement: "data/config/point_category_members.json" }, quality: tally(codes) });
  }
  for (const [k, s] of Object.entries(COURSE_SETS)) {
    const has = s.members.filter((c) => byCode.has(c) && s.identity.test(L.textOf([byCode.get(c).point_identity_zh, byCode.get(c).point_identity_en])));
    acupuncture.push({ domain: k, label_zh: s.zh, structured: false, expected: s.members.length, identity_on_card: has.length, identity_missing: s.members.filter((c) => !has.includes(c)), course_members: s.members, school_scope: "SCHOOL_SCOPE_NOT_VERIFIED", source_axis: { curriculum: s.source, national: k === "four_seas" ? "ACPL III.B.4.e" : null, supplement: null }, quality: tally(s.members), duplicate_of: k === "four_seas" ? P11 : null });
  }
  acupuncture.push({ domain: "command_points", label_zh: "四總穴", structured: false, school_scope: "SCHOOL_SCOPE_NOT_VERIFIED", source_axis: { curriculum: "Competency+checklist#p1 只列名稱,沒有名單", national: "ACPL III.B.1", supplement: "point_identity_zh 散文" }, identity_on_card: points.filter((p) => /四總/.test(L.textOf(p.point_identity_zh))).map(L.idOf), duplicate_of: P11 });
  acupuncture.push({ domain: "cnt_safety", label_zh: "CNT 潔針技術", structured: false, school_scope: "SCHOOL_SCOPE_NOT_VERIFIED", source_axis: { curriculum: "Competency+checklist 只有操作項目;CNT 手冊原書不在 repo", national: "ACPL II(15%)", supplement: null }, status: "missing_knowledge", duplicate_of: "P11 CEE_CAND_03" });
  const need = { zh: points.filter((p) => !L.isEmpty(p.contraindications) || !L.isEmpty(p.cautions_zh) || !L.isEmpty(p.cautions)).length, en: points.filter((p) => !L.isEmpty(p.cautions_en)).length };
  acupuncture.push({ domain: "needling_safety", label_zh: "針刺安全", structured: true, expected: points.length, point_specific_warning_zh: need.zh, point_specific_warning_en: need.en, school_scope: "SCHOOL_SCOPE_NOT_VERIFIED", source_axis: { curriculum: "各經課件", national: "ACPL IV.A", supplement: "見 audit-c6-safety.js" } });

  // 經絡:英文側是不是所有經共用同一句
  const chFields = [...new Set(ch.flatMap((c) => Object.keys(c)).filter((k) => /_en$/.test(k) && typeof (ch[0][k] || "") === "string"))].sort(); const channelRows = [];
  const mask = (c, s) => String(s).split(c.nameEn).join("◯").split(c.nameZh).join("◯").trim(); const shared = {};
  for (const k of chFields) for (const c of ch) if (!L.isEmpty(c[k]) && typeof c[k] === "string") { const key = `${k}|${mask(c, c[k])}`; (shared[key] = shared[key] || []).push(c.code); }
  const fake = new Map(); for (const [key, codes] of Object.entries(shared)) if (codes.length >= 3) for (const code of codes) { if (!fake.has(code)) fake.set(code, []); fake.get(code).push(key.split("|")[0]); }
  for (const c of ch) { const extra = !/^(LU|LI|ST|SP|HT|SI|BL|KI|PC|TE|GB|LR)$/.test(c.code); const f = (fake.get(c.code) || []).sort(); channelRows.push({ code: c.code, name_zh: c.nameZh, kind: extra ? "extraordinary_vessel" : "primary_channel", pathway_zh: !L.isEmpty(c.pathway_zh), pathway_en: !L.isEmpty(c.pathway_en), english_placeholder_fields: f, hidden_chinese_in_english_mode: f.filter((k) => !L.isEmpty(c[k.replace(/_en$/, "_zh")])), not_applicable_but_asserted: extra ? f.filter((k) => /^(divergent|muscle)_channel_en$/.test(k)) : [] }); }

  const exams = cols.exams.records.filter((e) => !L.isDeprecated(e)); const pct = (a, b) => ({ have: a, of: b });
  const activeSym = cols.symptoms.records.filter((s) => !L.isDeprecated(s)), activeCond = cols.conditions.records.filter((s) => !L.isDeprecated(s)), drugs = cols.drugs.records.filter((s) => !L.isDeprecated(s));
  const biomedical = [
    { domain: "swcs1_physical_skills", label_zh: "SWCS1 理學檢查技能", status: "missing_knowledge", note: "15 組在 P06 Track E(未入庫)", duplicate_of: "schoolExamScope cee.swcs1_skills" },
    { domain: "swcs2_physical_exam", label_zh: "SWCS2 理學檢查", status: "existing", cards: exams.length, linked_to_condition: pct(exams.filter((e) => !L.isEmpty(e.supports_condition_ids)).length, exams.length), with_accuracy_number: pct(exams.filter((e) => e.accuracy && (e.accuracy.sensitivity || e.accuracy.specificity)).length, exams.length), with_action_if_positive: pct(exams.filter((e) => !L.isEmpty(e.if_positive)).length, exams.length), unlinked: exams.filter((e) => L.isEmpty(e.supports_condition_ids)).map(L.idOf) },
    { domain: "swcs3_labs", label_zh: "SWCS3 檢驗判讀", status: "missing_knowledge", note: "沒有 lab.* 集合", duplicate_of: "schoolExamScope cee.swcs3_labs" },
    { domain: "imaging_basics", label_zh: "影像基礎", status: "missing_knowledge", note: "沒有 imaging.* 集合", duplicate_of: "P18/19(分支 09949847)" },
    { domain: "differential_diagnosis", label_zh: "鑑別診斷", status: "existing", symptoms_with_differentiation: pct(activeSym.filter((s) => !L.isEmpty(s.differentiation_zh)).length, activeSym.length), conditions_reachable_from_symptom: pct(activeCond.filter((c) => !L.isEmpty(c.sign_symptom_ids)).length, activeCond.length), comparison_tables_filled: pct((comparisons || cols.comparisons.records).filter((c) => !L.isEmpty(c.cells)).length, (comparisons || cols.comparisons.records).length) },
    { domain: "red_flags", label_zh: "紅旗", status: "existing", conditions_with_red_flags: pct(activeCond.filter((c) => !L.isEmpty(c.red_flags_zh) || !L.isEmpty(c.red_flag_refs)).length, activeCond.length), symptoms_with_red_flags: pct(activeSym.filter((s) => !L.isEmpty(s.red_flags_zh)).length, activeSym.length) },
    { domain: "pharmacology", label_zh: "藥理", status: "existing", drugs: drugs.length, with_exam_trap: pct(drugs.filter((d) => !L.isEmpty(d.exam_trap_zh) || !L.isEmpty(d.exam_trap_en)).length, drugs.length), with_mnemonic: pct(drugs.filter((d) => !L.isEmpty(d.mnemonic_en) || !L.isEmpty(d.mnemonic_zh)).length, drugs.length) },
  ];
  const tagged = L.countBy((board.records || []).flatMap((r) => (r.tags || []).map((t) => `${t.exam}|${String(r.id).split(".")[0]}`)), (x) => x);

  const pathways = pathwaysReport || require("./audit-c6-pathways.js").run({ collections: cols });
  const ok = (s) => ["existing_reachable", "not_applicable"].includes(s.status);
  const pathOk = pathways.coverage.filter((t) => ["symptom", "biomedical_differential", "red_flags", "physical_exam"].every((k) => ok(t.stages[k]))).length;
  const pearlZh = points.filter((p) => usable(p).pearl_zh).length, pearlEn = points.filter((p) => usable(p).pearl_en).length, combEn = points.filter((p) => usable(p).combine_en).length;
  const usability = [
    { need: "tree_study", zh: "樹狀複習", support: "partial", basis: "特定穴分類、症狀分類、經絡都有 id;四海/四總/天窗/出入穴/交會穴沒有名單" },
    { need: "big_picture", zh: "大圖像", support: "partial", basis: `經絡 20 條都有循行;英文側有 ${channelRows.filter((c) => c.english_placeholder_fields.length).length} 條帶共用的空泛句` },
    { need: "bilingual_recall", zh: "雙語回想", support: "blocked", basis: `穴位英文配穴可用 ${combEn}/${points.length}、英文考點可用 ${pearlEn}/${points.length}(中文考點 ${pearlZh}/${points.length})` },
    { need: "comparison_tables", zh: "比較表", support: "partial", basis: `鑑別表有內容 ${biomedical[4].comparison_tables_filled.have}/${biomedical[4].comparison_tables_filled.of};穴位互比 ${points.filter((p) => usable(p).compare_with).length}/${points.length}` },
    { need: "clinical_scenarios", zh: "臨床情境題", support: "partial", basis: `15 個主題裡,症狀→鑑別→紅旗→檢查(或不適用)整段連通的 ${pathOk}/${pathways.coverage.length}` },
    { need: "back_to_source", zh: "回原卡", support: "supported", basis: "所有集合都有穩定 id;特定穴、理學檢查、病症都能直接開卡" },
    { need: "weak_area", zh: "弱點辨識", support: "partial", basis: `考綱標記有 ${(board.records || []).length} 筆,但 361 經穴 0 筆(${JSON.stringify(tagged)});穴位只能用特定穴分類當弱點軸` },
  ];
  const unlinkedExams = biomedical[1].unlinked, wrongPts = [...wrongRole.keys()].sort(); const setOf = (d) => acupuncture.find((a) => a.domain === d);
  const g = (rank, id, zh, evidence, axis, owner, dup) => ({ rank, id, title_zh: zh, evidence, source_axis: axis, recommended_owner: owner, duplicate_of: dup || null });
  const gaps = [
    g(1, "role_claims_wrong", "配穴段落把特定穴講錯(足三里、曲池、陽陵泉寫成原穴等)", `被講錯的穴 ${wrongPts.length} 個,出現在 ${new Set([...wrongRole.values()].flatMap((s) => [...s])).size} 張卡;跟特定穴名單直接矛盾`, "curriculum", "Antigravity 出修正提案,Ting 對課件核", "部分:ACUPOINT_EYESON_01 AP-18(30 穴樣本)"),
    g(2, "hollow_combine_en", "英文配穴只剩標點", `可用 ${combEn}/${points.length}`, "supplement", "Claude 決定先隱藏或清空,Antigravity 重譯", "ACUPOINT_EYESON_01 AP-19(已知未修)"),
    g(3, "channel_en_placeholder", "經絡英文側是所有經共用的空話,還蓋掉中文", channelRows.filter((c) => c.hidden_chinese_in_english_mode.length).map((c) => c.code).join("、"), "curriculum", "Codex 先改成顯示中文原文;Antigravity 重譯"),
    g(4, "extra_vessel_false_divergent", "奇經八脈英文寫有「經別」「經筋」", channelRows.filter((c) => c.not_applicable_but_asserted.length).map((c) => c.code).join("、"), "curriculum", "SOL 確認後拿掉"),
    g(5, "four_seas", "四海穴沒有名單", `課件 11 穴,卡上有標的 ${setOf("four_seas").identity_on_card};缺 ${setOf("four_seas").identity_missing.join("、")}`, "curriculum", "Claude 加分類(架構)", P11),
    g(6, "entry_exit", "出入穴沒有名單,也幾乎沒標", `課件 24 穴,卡上有標的 ${setOf("entry_exit").identity_on_card}`, "curriculum", "Claude 加分類(架構);P11 沒列"),
    g(7, "command_window", "四總穴、天窗穴沒有結構化名單", "只有 point_identity 散文", "curriculum", "Claude 加分類(架構)", P11),
    g(8, "crossing_points", "交會穴只有散文", `散文標「交會穴」${points.filter((p) => /交會穴/.test(L.textOf(p.point_identity_zh))).length} 張`, "curriculum", "Antigravity 照 AP Point Book 出名單", "schoolExamScope cee.crossing"),
    g(9, "cnt", "潔針技術沒有內容", "ACPL Domain II 佔 15%,正式庫 0 張", "national", "Ting 提供 CNT 手冊;SOL 審", "P11 CEE_CAND_03"),
    g(10, "pearl_template_zh", "中文考點是通用句", `有逐穴內容的 ${pearlZh}/${points.length}`, "curriculum", "Antigravity 依各經課件補", "ACUPOINT_EYESON_01 AP-29"),
    g(11, "pearl_en", "英文考點是通用句或殘骸", `可用 ${pearlEn}/${points.length}`, "curriculum", "Antigravity", "ACUPOINT_EYESON_01 AP-05、AP-29"),
    g(12, "exam_unlinked", "理學檢查沒有連病症", unlinkedExams.join("、"), "curriculum", "Antigravity 出 add_relation;5 張有現成病症卡可評估(腦膜炎、胸廓出口、莫頓神經瘤)"),
    g(13, "sciatica_chain", "坐骨神經痛從症狀走不到直腿抬高試驗", "sym.radiating_leg_pain 沒有任何病症連過來", "supplement", "Antigravity 出 add_relation(4 筆)"),
    g(14, "exam_action", "理學檢查陽性之後怎麼做", `有寫的 ${biomedical[1].with_action_if_positive.have}/${exams.length}`, "curriculum", "Antigravity;SOL 審"),
    g(15, "labs", "檢驗判讀沒有集合", "SWCS3、BIO 都會用到", "national", "Claude 契約 → Antigravity P18/19", "schoolExamScope cee.swcs3_labs"),
    g(16, "imaging", "影像基礎沒有集合", "同上", "national", "Claude 契約 → Antigravity P18/19", "P18/19"),
    g(17, "symptom_reach", "多數病症從症狀走不到", `${biomedical[4].conditions_reachable_from_symptom.have}/${activeCond.length}`, "supplement", "Antigravity P13 已有一部分", "P10 / P13"),
    g(18, "comparison_formula", "方劑鑑別表是空格", `有內容 ${biomedical[4].comparison_tables_filled.have}/${biomedical[4].comparison_tables_filled.of}`, "curriculum", "Ting(模板規定 owner-only)"),
    g(19, "symptom_shells", "兩張症狀卡是空殼", "sym.lumbar_soreness、sym.facial_redness", "supplement", "Antigravity"),
    g(20, "acupoint_board_axis", "361 經穴沒有考綱標記", "弱點分析無法對到 ACPL Domain", "national", "Claude(考綱沒有逐穴清單,只能對到分類,要先定規則)"),
  ];
  return { tool: "audit-c6-learning", contract: "c6-audit-v1", input_fingerprint: L.fingerprint(cols), school_scope: "SCHOOL_SCOPE_NOT_VERIFIED", policy: ["課件整理 ≠ 學校官方考試範圍;校內考試 ≠ NCBAHM 國考。", "這份只量知識庫能不能支援學習,不代表 Ting 已經學會。", "沒有生成題目。"], acupuncture, channels: channelRows, biomedical, board_tag_counts: tagged, usability, top_gaps: gaps };
}
const render = (r) => [`C6 學習準備度 — ${r.school_scope} / 輸入指紋 ${r.input_fingerprint}`, ...r.usability.map((u) => `${u.support.padEnd(10)} ${u.zh}:${u.basis}`), "", ...r.top_gaps.map((x) => `${String(x.rank).padStart(2)}. ${x.title_zh} — ${x.evidence}${x.duplicate_of ? ` 〔已知:${x.duplicate_of}〕` : ""}`)].join("\n");
if (require.main === module) L.emit(run(), render);
module.exports = { run, COURSE_SETS };
