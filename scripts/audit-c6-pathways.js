#!/usr/bin/env node
"use strict";
/**
 * audit-c6-pathways.js — 臨床推理鏈走不走得通(唯讀)。
 *
 * 症狀 → 西醫鑑別 → 紅旗 → 理學檢查 → 診斷檢驗 → 證型 → 治則 → 穴位/方劑/中藥 → 追蹤。
 * 每一段給六種狀態之一,並附真實 id;沒有關聯就說沒有,不推論、不建議中西醫一對一。
 *
 * 狀態:existing_reachable / existing_disconnected / existing_not_rendered / unsupported_relationship / missing_knowledge / not_applicable
 *
 * 「可達」的定義是資料裡有 id 連結,而且 js/exam-check.js、js/knowledge.js、js/knowledge-explorer.js 會讀那個欄位。
 * 正文提到但沒有 id 連結 = disconnected(附原句)。
 *
 * 用法:node scripts/audit-c6-pathways.js [--json] [--out <檔>]
 */
const fs = require("fs");
const path = require("path");
const L = require("./audit-c6-lib.js");

/** 主題 → 正式庫的卡。寫死 id 是為了可重現;run() 會核對每一個都存在且現行。 */
const TOPICS = [
  { id: "neck_pain", zh: "頸痛", symptoms: ["sym.neck_pain"], conditions: ["cond.neck_pain_stiff", "cond.cervical_spondylosis", "cond.whiplash"], tdis: ["tdis.luo_zhen"], words: /cervical|spurling|頸椎/i, region: /cervic|neck/i },
  { id: "shoulder_pain", zh: "肩痛", symptoms: ["sym.shoulder_pain"], conditions: ["cond.frozen_shoulder", "cond.rotator_cuff", "cond.subacromial_impingement", "cond.shoulder_labral_tear", "cond.shoulder_instability"], tdis: ["tdis.jian_ning"], region: /shoulder/i },
  { id: "frozen_shoulder", zh: "五十肩", symptoms: ["sym.shoulder_pain"], conditions: ["cond.frozen_shoulder"], tdis: ["tdis.jian_ning"], region: /shoulder/i },
  { id: "rotator_cuff_disorders", zh: "旋轉肌病變", symptoms: ["sym.shoulder_pain"], conditions: ["cond.rotator_cuff", "cond.subacromial_impingement"], tdis: ["tdis.jin_shang"], region: /shoulder/i },
  { id: "low_back_pain", zh: "下背痛", symptoms: ["sym.low_back_pain", "sym.lumbar_soreness"], conditions: ["cond.chronic_low_back_pain", "cond.acute_lumbar_sprain", "cond.lumbar_disc_herniation", "cond.lumbar_spinal_stenosis"], tdis: ["tdis.yao_tong"], region: /lumbar|low.?back|sacro/i },
  { id: "sciatica", zh: "坐骨神經痛", symptoms: ["sym.radiating_leg_pain"], conditions: ["cond.sciatica", "cond.lumbar_disc_herniation", "cond.piriformis_syndrome", "cond.radiculopathy"], tdis: ["tdis.yao_tong", "tdis.bi_zheng"], region: /lumbar|hip/i },
  { id: "headache", zh: "頭痛", symptoms: ["sym.headache"], conditions: ["cond.tension_headache", "cond.migraine", "cond.cluster_headache", "cond.cervicogenic_headache", "cond.medication_overuse_headache"], tdis: ["tdis.tou_tong"], region: /neuro|cranial/i },
  { id: "dizziness", zh: "頭暈/眩暈", symptoms: ["sym.dizziness", "sym.vertigo"], conditions: ["cond.dizziness_vertigo", "cond.bppv", "cond.migraine_vestibular", "cond.vestibular_neuritis", "cond.menieres"], tdis: ["tdis.xuan_yun", "tdis.er_xuan_yun"], region: /neuro|cranial/i },
  { id: "insomnia", zh: "失眠", symptoms: ["sym.insomnia"], conditions: ["cond.insomnia"], tdis: ["tdis.bu_mei"], examNA: "失眠沒有專屬理學檢查;評估靠問診、量表與共病篩檢" },
  { id: "fatigue", zh: "疲勞", symptoms: ["sym.fatigue"], conditions: ["cond.chronic_fatigue", "cond.cancer_related_fatigue", "cond.anemia", "cond.hypothyroidism"], tdis: ["tdis.xu_lao"], examNA: "疲勞沒有專屬理學檢查;靠生命徵象與抽血" },
  { id: "dysmenorrhea", zh: "痛經", symptoms: ["sym.dysmenorrhea"], conditions: ["cond.primary_dysmenorrhea", "cond.secondary_dysmenorrhea", "cond.endometriosis"], tdis: ["tdis.tong_jing"], examNA: "骨盆檢查屬轉介項目,不在針灸師執業的理學檢查卡範圍" },
  { id: "heavy_menstrual_bleeding", zh: "月經過多", symptoms: ["sym.heavy_menstrual_bleeding"], conditions: ["cond.menorrhagia", "cond.abnormal_uterine_bleeding", "cond.uterine_fibroids"], tdis: ["tdis.yue_jing_guo_duo", "tdis.beng_lou"], examNA: "骨盆檢查屬轉介項目,不在針灸師執業的理學檢查卡範圍" },
  { id: "constipation", zh: "便秘", symptoms: ["sym.constipation"], conditions: ["cond.chronic_constipation"], tdis: ["tdis.bian_mi"] },
  { id: "dyspepsia", zh: "消化不良", symptoms: ["sym.epigastric_fullness", "sym.epigastric_pain"], conditions: ["cond.functional_dyspepsia", "cond.chronic_gastritis"], tdis: ["tdis.pi_man", "tdis.wei_tong"] },
  { id: "knee_pain", zh: "膝痛", symptoms: ["sym.knee_pain"], conditions: ["cond.knee_osteoarthritis", "cond.meniscus_injury", "cond.patellofemoral_pain"], tdis: ["tdis.bi_zheng"], region: /knee/i },
];
const DX_WORDS = /\bMRI\b|X光|X-ray|磁振造影|超音波|[Uu]ltraso(?:und|nograph)|\bCT\b|抽血|血液檢查|\bCBC\b|\bTSH\b|鐵蛋白|[Ff]erritin|內視鏡|[Ee]ndoscop|大腸鏡|[Cc]olonoscop|神經傳導|\bEMG\b|[Nn]erve conduction|幽門螺旋桿菌|H\. pylori/;

const arr = (v) => (Array.isArray(v) ? v : v === null || v === undefined || v === "" ? [] : [v]);
const uniq = (a) => [...new Set(a)].sort();
function firstMention(rec, re, skip) {
  for (const [p, s] of L.strings(rec)) { if (/source|artifact|url|normalization/.test(p) || (skip && skip.test(p))) continue; const m = s.match(re); if (m) return { record: L.idOf(rec), field: p, quote: L.clip(s.slice(Math.max(0, m.index - 40), m.index + 60), 120) }; }
  return null;
}

/** 檢查的識別詞:專有名詞才算(「drawer」「compression」這種一般詞會誤中)。 */
const EXAM_WORDS = { "exam.kernig_sign": /\bKernig/, "exam.brudzinski_sign": /\bBrudzinski/, "exam.babinski_sign": /\bBabinski/, "exam.straight_leg_raise": /straight[- ]leg[- ]rais|\bSLR\b|直腿抬高|Las[eè]gue/i, "exam.homan_sign": /\bHoman/, "exam.thompson_test": /\bThompson/, "exam.mcmurray": /\bMcMurray/, "exam.anterior_drawer_ankle": /anterior drawer|前抽屜/i, "exam.romberg_test": /\bRomberg/, "exam.cervical_compression": /\bSpurling/, "exam.adson_test": /\bAdson/, "exam.wright_test": /\bWright(?:'s)? (?:test|sign|maneuver)/, "exam.painful_arc": /painful[- ]arc|疼痛弧/i, "exam.drop_arm": /drop[- ]arm/i, "exam.obrien_test": /\bO['’]Brien/, "exam.speed_test": /\bSpeed['’]?s? test/, "exam.yergason_test": /\bYergason/, "exam.cozen_test": /\bCozen/, "exam.mills_test": /\bMills? test|\bMill['’]s/, "exam.tinel_elbow": /\bTinel/, "exam.reverse_phalen": /reverse Phalen/i, "exam.finkelstein_test": /\bFinkelstein/, "exam.slump_test": /slump test/i, "exam.faber_patrick": /\bFABER\b|\bPatrick/, "exam.ober_test": /\bOber/, "exam.patellar_grind": /patellar grind|\bClarke['’]?s?\b/i, "exam.apley_compression": /Apley.{0,12}(?:compression|grind)/i, "exam.morton_test": /Morton['’]?s? (?:test|squeeze)|\bMulder/ };
/** 病症卡正文點名了某項檢查,那張檢查卡卻沒有連回這個病症:知識已經在,只差一條 id。 */
function examMentions(cols) {
  const out = []; const ex = new Map(cols.exams.records.map((e) => [L.idOf(e), e]));
  for (const c of cols.conditions.records) {
    if (L.isDeprecated(c)) continue;
    for (const [id, re] of Object.entries(EXAM_WORDS)) {
      const e = ex.get(id); if (!e || L.isDeprecated(e) || arr(e.supports_condition_ids).includes(c.id)) continue;
      const m = firstMention(c, re, /^(acupoint_protocol|risk_factors)/); if (m) out.push({ condition: c.id, exam: id, field: m.field, quote: m.quote });
    }
  }
  return out.sort((a, b) => (a.condition + a.exam < b.condition + b.exam ? -1 : 1));
}
function run({ collections, topics = TOPICS } = {}) {
  const cols = collections || L.loadCollections(); const by = {};
  for (const [n, c] of Object.entries(cols)) by[n] = new Map(c.records.map((r) => [L.idOf(r), r]));
  const active = (n, id) => { const r = by[n] && by[n].get(id); return r && !L.isDeprecated(r) ? r : null; };
  const registry = by.pattern_registry || new Map(); const lib = by.patterns || new Map();
  const formulaByName = new Map((cols.formulas ? cols.formulas.records : []).filter((r) => !L.isDeprecated(r)).map((r) => [r.name_zh, L.idOf(r)]));
  const onCard = require("./audit-c6-safety.js").tdisFieldsOnCard(fs.readFileSync(path.join(L.ROOT, "js", "knowledge.js"), "utf8"));
  const rows = []; const issues = [];
  for (const t of topics) {
    for (const [n, ids] of [["symptoms", t.symptoms], ["conditions", t.conditions], ["tcm_diseases", t.tdis]]) for (const id of ids) if (!active(n, id)) throw new Error(`${t.id}:${id} 不存在或已退役,主題表要更新`);
    const syms = t.symptoms.map((i) => by.symptoms.get(i)), conds = t.conditions.map((i) => by.conditions.get(i));
    const stage = {}; const put = (k, status, o) => { stage[k] = { status, ...o }; };
    const flag = (sev, key, rec, field, msg, evidence) => issues.push({ rule: "PATHWAY_GAP", severity: sev, collection: "pathway", record_id: `${t.id}:${rec}`, field, discriminator: key, message_zh: msg, evidence });

    const shells = syms.filter((s) => L.isEmpty(s.definition_zh) || L.isEmpty(s.inquiry_zh)).map(L.idOf);
    put("symptom", shells.length === syms.length ? "missing_knowledge" : "existing_reachable", { ids: t.symptoms, shell_cards: shells });
    for (const s of shells) flag("medium", "shell", s, "definition/inquiry", "症狀卡是空殼");

    const linkedBy = (c) => arr(c.sign_symptom_ids).filter((i) => t.symptoms.includes(i));
    const linked = conds.filter((c) => linkedBy(c).length).map(L.idOf), unlinked = conds.filter((c) => !linkedBy(c).length).map(L.idOf);
    const others = cols.conditions.records.filter((c) => !L.isDeprecated(c) && !t.conditions.includes(c.id) && linkedBy(c).length).map(L.idOf);
    put("biomedical_differential", linked.length ? (unlinked.length ? "existing_disconnected" : "existing_reachable") : "existing_disconnected", { linked, core_cards_not_linked_from_symptom: unlinked, also_linked: others });
    for (const c of unlinked) flag("medium", "sym-cond", c, "sign_symptom_ids", `核心病症卡沒有連回主題症狀(${t.symptoms.join("、")}),從症狀走不到`, `現有 sign_symptom_ids:${JSON.stringify(by.conditions.get(c).sign_symptom_ids || [])}`);
    const symNoCond = t.symptoms.filter((s) => !cols.conditions.records.some((c) => arr(c.sign_symptom_ids).includes(s)));
    for (const s of symNoCond) flag("medium", "sym-none", s, "sign_symptom_ids", "沒有任何病症卡連到這張症狀卡");

    const rfS = syms.filter((s) => arr(s.red_flags_zh).length), rfC = conds.filter((c) => arr(c.red_flags_zh).length || arr(c.red_flag_refs).length);
    const noRf = conds.filter((c) => !rfC.includes(c)).map(L.idOf);
    put("red_flags", rfS.length || rfC.length ? "existing_reachable" : "missing_knowledge", { symptom_cards: rfS.map(L.idOf), condition_cards: rfC.map(L.idOf), condition_cards_without_red_flags: noRf });
    for (const c of noRf) flag("high", "rf", c, "red_flags_zh", "核心病症卡沒有紅旗,也沒說明是查過沒有還是沒查");

    const exams = cols.exams.records.filter((e) => !L.isDeprecated(e));
    const exLinked = exams.filter((e) => arr(e.supports_condition_ids).some((c) => t.conditions.includes(c)));
    const reach = exLinked.filter((e) => arr(e.supports_condition_ids).some((c) => linked.includes(c))).map(L.idOf);
    const regional = t.region ? exams.filter((e) => t.region.test(`${e.region} ${e.name_en}`) && !exLinked.includes(e)).map(L.idOf) : [];
    if (t.examNA) put("physical_exam", "not_applicable", { reason: t.examNA });
    else put("physical_exam", reach.length ? "existing_reachable" : exLinked.length || regional.length ? "existing_disconnected" : "missing_knowledge", { reachable_from_symptom: reach, linked_but_symptom_cannot_reach: exLinked.map(L.idOf).filter((i) => !reach.includes(i)), same_region_without_link: regional });
    if (!t.examNA) {
      for (const e of exLinked.filter((x) => !reach.includes(L.idOf(x)))) flag("medium", "exam-reach", L.idOf(e), "supports_condition_ids", "檢查卡連到病症,但那張病症沒有連主題症狀,建議檢查清單(sym→cond→exam)走不到");
      for (const e of regional) if (!arr(by.exams.get(e).supports_condition_ids).length) flag("medium", "exam-orphan", e, "supports_condition_ids", "同部位檢查卡沒有連任何病症");
      const none = conds.filter((c) => !exLinked.some((e) => arr(e.supports_condition_ids).includes(L.idOf(c)))).map(L.idOf); stage.physical_exam.conditions_without_exam = none;
    }

    const mention = conds.map((c) => firstMention(c, DX_WORDS, /^acupoint_protocol/)).filter(Boolean);
    put("diagnostic_tests", mention.length ? "existing_disconnected" : "missing_knowledge", { note: "正式庫沒有檢驗/影像集合(lab.*、imaging.* 未登記);只有病症卡正文提到", prose_mentions: mention });

    const fromSym = uniq(syms.flatMap((s) => arr(s.differentiation_zh).flatMap((d) => arr(d.points_to)))), fromCond = uniq(conds.flatMap((c) => arr(c.related_patterns)));
    const both = fromSym.filter((p) => fromCond.includes(p)); const pats = uniq([...fromSym, ...fromCond]);
    const unresolved = pats.filter((p) => !lib.has(p) && !registry.has(p)), regOnly = pats.filter((p) => !lib.has(p) && registry.has(p)), retired = pats.filter((p) => lib.has(p) && L.isDeprecated(lib.get(p)));
    put("tcm_pattern", pats.length ? "existing_reachable" : "missing_knowledge", { from_symptom_card: fromSym, from_condition_cards: fromCond, agreed_by_both: both, registry_only_no_card: regOnly, unresolved, retired, relation: "many_to_many" });
    for (const p of [...unresolved, ...retired]) flag("high", "pat", p, "related_patterns", "證型 id 不存在或已退役");
    for (const p of regOnly) flag("medium", "pat-card", p, "patterns", "證型只在登錄檔,沒有內容卡");
    const condNoPat = conds.filter((c) => !arr(c.related_patterns).length).map(L.idOf); stage.tcm_pattern.conditions_without_pattern = condNoPat;

    // 中醫病名卡:病機、治則、紅旗都有資料,但卡片沒有印(audit-c6-safety 的 FIELD_NOT_ON_CARD)
    const tdisHidden = ["red_flags_zh", "pathomechanism_zh", "treatment_principle_zh"].filter((k) => !onCard.has(k) && t.tdis.some((i) => !L.isEmpty(by.tcm_diseases.get(i)[k])));
    put("tcm_disease_card", tdisHidden.length ? "existing_not_rendered" : "existing_reachable", { ids: t.tdis, fields_with_data_not_on_card: tdisHidden });

    const cards = pats.map((p) => lib.get(p)).filter((p) => p && !L.isDeprecated(p));
    const noTx = cards.filter((p) => L.isEmpty(p.treatment_principle_zh)).map(L.idOf);
    put("treatment_principle", cards.length ? (noTx.length ? "existing_disconnected" : "existing_reachable") : "missing_knowledge", { pattern_cards: cards.length, without_principle: noTx });

    const noPts = cards.filter((p) => !arr(p.typical_points).length).map(L.idOf), noF = cards.filter((p) => !arr(p.typical_formulas).length).map(L.idOf);
    const badPts = uniq(cards.flatMap((p) => arr(p.typical_points))).filter((p) => !active("acupoints", p) && !(by.extra_points && by.extra_points.has(p))), badF = uniq(cards.flatMap((p) => arr(p.typical_formulas))).filter((f) => !active("formulas", f));
    put("acupoints", cards.length && noPts.length < cards.length ? "existing_reachable" : "missing_knowledge", { patterns_without_points: noPts, unresolved_points: badPts, via: "pattern.typical_points" });
    put("formulas", cards.length && noF.length < cards.length ? "existing_reachable" : "missing_knowledge", { patterns_without_formulas: noF, unresolved_formulas: badF, via: "pattern.typical_formulas" });
    for (const f of badF) flag("medium", "formula", f, "typical_formulas", "證型卡的代表方指向不存在的方劑卡");
    const fIds = uniq(cards.flatMap((p) => arr(p.typical_formulas))).filter((f) => active("formulas", f));
    const herbLinks = fIds.flatMap((f) => arr(by.formulas.get(f).composition).map((x) => x.herb_id)); const broken = herbLinks.filter((h) => h && !active("herbs", h)).length;
    put("herbs", herbLinks.length ? "existing_reachable" : "missing_knowledge", { via: "formula.composition[].herb_id", formulas: fIds.length, herb_links: herbLinks.filter(Boolean).length, unresolved: broken });

    // 病症卡直接掛的穴位/方劑:匯入清單,沒有逐穴查證
    const direct = conds.map((c) => { const names = arr(c.herb_formulas); return { condition: L.idOf(c), points: arr(c.acupoint_protocols).length, protocol_status: (c.acupoint_protocol_evidence || {}).protocol_status || (arr(c.acupoint_protocols).length ? "(沒有標示)" : "no_protocol"), formulas_as_names: names.length, formula_names_resolvable: names.filter((n) => formulaByName.has(n)).length }; });
    const unsupported = direct.filter((d) => (d.points && !/^(supported|limited)$/.test(d.protocol_status)) || d.formulas_as_names > 15);
    put("condition_direct_treatment", unsupported.length ? "unsupported_relationship" : "not_applicable", { note: "病症卡上的匯入清單,不是處方建議;畫面有標「未逐穴查證」。推理鏈請走證型,不要用這一段", details: direct });

    const metrics = uniq(syms.flatMap((s) => arr(s.supporting_measurements))); const coman = conds.filter((c) => !L.isEmpty((c.acupuncture_scope_zh || {}).co_management)).map(L.idOf);
    put("follow_up", metrics.length && coman.length ? "existing_reachable" : metrics.length || coman.length ? "existing_disconnected" : "missing_knowledge", { outcome_metrics: metrics, co_management_in: coman, conditions_without_co_management: t.conditions.filter((c) => !coman.includes(c)) });
    if (!metrics.length) flag("low", "metric", t.symptoms.join("+"), "supporting_measurements", "症狀卡沒有指定追蹤量表");
    rows.push({ topic: t.id, topic_zh: t.zh, cohort: { symptoms: t.symptoms, conditions: t.conditions, tcm_diseases: t.tdis }, stages: stage, summary: L.countBy(Object.values(stage), (s) => s.status) });
  }
  const out = L.sortIssues(issues.map(L.makeIssue));
  const seen = new Set(); const dedup = out.filter((i) => (seen.has(i.issue_id) ? false : seen.add(i.issue_id)));
  const matrix = {}; for (const r of rows) for (const [k, s] of Object.entries(r.stages)) { matrix[k] = matrix[k] || {}; matrix[k][s.status] = (matrix[k][s.status] || 0) + 1; }
  return { tool: "audit-c6-pathways", contract: "c6-audit-v1", input_fingerprint: L.fingerprint(cols), policy: ["中西醫關係一律多對多,不建立一對一等同。", "缺口只列出,不推論應該連什麼;要補關聯走 knowledge-ingest add_relation。", "existing_reachable 只代表連得到,不代表內容經臨床核准。"], topics: rows.length, stage_status_counts: matrix, counts: { by_severity: L.countBy(dedup, (i) => i.severity), by_field: L.countBy(dedup, (i) => i.field) }, exam_named_in_condition_text_without_link: examMentions(cols), coverage: rows, issues: dedup };
}
const render = (r) => { const S = Object.keys(r.stage_status_counts); const M = { existing_reachable: "通", existing_disconnected: "斷", existing_not_rendered: "未顯示", unsupported_relationship: "未查證", missing_knowledge: "缺", not_applicable: "不適用" }; return [`C6 臨床推理鏈 — ${r.topics} 個主題 / 輸入指紋 ${r.input_fingerprint}`, ...r.coverage.map((t) => `${t.topic_zh.padEnd(8, " ")} ${S.map((k) => `${k}=${M[t.stages[k].status]}`).join(" ")}`), JSON.stringify(r.stage_status_counts), JSON.stringify(r.counts)].join("\n"); };
if (require.main === module) L.emit(run(), render);
module.exports = { run, examMentions, TOPICS };
