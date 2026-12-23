#!/usr/bin/env node
/**
 * lift-diagnostics.js — package06 Track E 與 package18_19 的檢驗、影像、理學檢查轉成同一份契約(docs/KNOWLEDGE_PATCH_CONTRACT.md「檢驗與檢查」)。
 *
 *   node scripts/lift-diagnostics.js            讀兩個遠端分支,寫 data/staging/diagnostics_unified/
 *   node scripts/lift-diagnostics.js --check    只驗已入庫的 staging 檔(CI 用,不需要遠端)
 *
 * 機械轉換:改欄位名、合併兩包重複的項目、標出缺什麼。不補內容、不改句子、不替任何一條決定轉診等級。
 * 沒有逐條出處的數字列進 numbers_without_source,核准前要拿掉或補出處。lab.* / img.* 整批是安全層,要 SOL + 臨床安全。
 */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, ".."), DIR = path.join(ROOT, "data/staging/diagnostics_unified");
const P18 = "origin/antigravity/p18-19-diagnostics-labs-imaging-batch1-20261216", P06 = "origin/antigravity/p06-swcs-board-pack-20261216";
const show = (ref, f) => JSON.parse(execFileSync("git", ["show", `${ref}:data/staging/${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }));
const arr = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const strings = (v, o = []) => (typeof v === "string" ? o.push(v) : Array.isArray(v) ? v.forEach((x) => strings(x, o)) : v && typeof v === "object" ? Object.values(v).forEach((x) => strings(x, o)) : 0, o);
/** 門檻數字:帶比較符號或檢驗單位的數字。年份、PMID、「24 項」不算。 */
const THRESH = /(?:[<>≤≥]=?\s*\d[\d,.]*)|\d[\d,.]*\s*(?:–|-|~|至)?\s*[\d,.]*\s*(?:mg\/dL|g\/dL|mEq\/L|mmol\/L|mcg?\/[a-z]+|ng\/mL|IU\/L|U\/L|\/mcL|\/µL|%|fL|mm\s?Hg)/gi;
const thresholds = (v) => [...new Set(strings(v).flatMap((s) => s.match(THRESH) || []).map((x) => x.trim()))];
const LAB_PAIRS = ["purpose", "range_caveat"], LAB_LISTS = ["high_causes", "low_causes", "confounders", "urgent_referral"];
/** Track E 是「類」,package18_19 是「項」。只列類名或縮寫直接點名的項目;對到一項才搬檢體與用途,對到多項只掛課程編號(一類的說明不能套到每一項)。 */
const FAMILY = { "swcs3_lab_family.01_cbc": ["lab.cbc"], "swcs3_lab_family.02_iron_studies": ["lab.ferritin", "lab.iron_tibc_tsat"], "swcs3_lab_family.03_bmp_cmp": ["lab.cmp"], "swcs3_lab_family.04_liver_panel": ["lab.liver_panel"],
  "swcs3_lab_family.05_renal_panel": ["lab.creatinine_egfr", "lab.urinalysis", "lab.urine_acr"], "swcs3_lab_family.06_endocrine_panel": ["lab.tsh_free_t4", "lab.hba1c", "lab.fasting_glucose"], "swcs3_lab_family.07_inflammatory_markers": ["lab.esr_crp"],
  "swcs3_lab_family.08_cardiac_coag": ["lab.troponin", "lab.bnp", "lab.d_dimer", "lab.pt_inr", "lab.aptt"] };
/** 只差大小寫與連接詞的部位;腹部、前庭這些是新部位,要架構決定,不在這裡猜。 */
const REGION = { "Knee": "knee", "Shoulder": "shoulder", "Wrist & Hand": "wrist_hand" };

function lab(r) {
  const o = { id: r.id, review_status: "draft", name_en: r.name_en, name_zh: r.name_zh, abbreviations: [r.abbrev].filter(Boolean), panel_member_ids: [], specimen: null, unit: r.units_us || null, unit_si: r.units_si || null, family: r.family,
    purpose_en: null, purpose_zh: null, high_causes_en: arr(r.elevated_causes_en), high_causes_zh: arr(r.elevated_causes_zh), low_causes_en: arr(r.decreased_causes_en), low_causes_zh: arr(r.decreased_causes_zh),
    confounders_en: arr(r.interferences_and_limitations_en), confounders_zh: arr(r.interferences_and_limitations_zh), range_caveat_en: r.reference_vs_diagnostic_note_en || null, range_caveat_zh: r.reference_vs_diagnostic_note_zh || null,
    urgent_referral_en: arr(r.clinical_red_flags_en), urgent_referral_zh: arr(r.clinical_red_flags_zh), related_condition_ids: arr(r.related_condition_ids), curriculum_refs: [], field_sources: { record: arr(r.guideline_refs).concat(r.medlineplus_url || []) } };
  return o;
}
function missing(o) {
  const m = []; for (const k of ["specimen", "purpose_en", "purpose_zh", "unit"]) if (!o[k]) m.push(k);
  for (const k of LAB_LISTS) if (o[k + "_en"].length !== o[k + "_zh"].length) m.push(`${k}: en ${o[k + "_en"].length} / zh ${o[k + "_zh"].length}`);
  if (Object.keys(o.field_sources).every((k) => k === "record")) m.push("field_sources 只有整張卡層級,沒有逐欄出處"); return m;
}
function build() {
  const L = show(P18, "package18_19/lab_medicine_panel_24_bilingual.json").records, I = show(P18, "package18_19/imaging_modalities_and_report_terms_bilingual.json"), X = show(P18, "package18_19/physical_exam_expansion_beyond_swcs2_50.json").records, E = show(P06, "package06/track_e_swcs1_lab_and_swcs3_diagnostics.json");
  const canon = JSON.parse(fs.readFileSync(path.join(ROOT, "data/exams/clinical_exams.json"), "utf8")), labs = L.map(lab), byId = new Map(labs.map((x) => [x.id, x]));
  const conds = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, "data/pathology/condition_canon_shortlist.json"), "utf8")).records.map((r) => [r.id, r]));
  // Track E 的 SWCS3 九類:能對上的只補檢體與課程編號,內容不同的留著給人看,不自動選
  const families = E.swcs3_9_lab_diagnostic_families.map((f, i) => { const to = (FAMILY[f.staged_id] || []).filter((x) => byId.has(x)); for (const id of to) { const o = byId.get(id); if (to.length === 1) { o.specimen = o.specimen || f.specimen; o.purpose_en = o.purpose_en || f.physiology_pathology_en; o.purpose_zh = o.purpose_zh || f.physiology_pathology_zh; } o.curriculum_refs.push(`swcs3_lab#${i + 1}`); }
    return { staged_id: f.staged_id, name_en: f.family_en, name_zh: f.family_zh, abbreviations: f.abbreviations, merged_into: to, needs: to.length ? [] : ["要指定對應哪幾個 lab.* 或新增 lab.*(由人決定,不靠名稱猜)"] }; });
  const refs = (o, k) => o[k].filter((x) => !conds.has(x) || conds.get(x).review_status === "deprecated");
  const labRows = labs.map((o) => ({ record: o, missing: missing(o), numbers_without_source: thresholds([o.range_caveat_en, o.range_caveat_zh, o.high_causes_en, o.low_causes_en, o.confounders_en, o.urgent_referral_en, o.urgent_referral_zh]), unresolved_condition_ids: refs(o, "related_condition_ids") }));
  const img = [...I.modalities.map((r) => ({ kind: "modality", r })), ...I.report_terminology.map((r) => ({ kind: "report_term", r }))].map(({ kind, r }) => { const { sources, ...rest } = r; return { record: { ...rest, kind, review_status: "draft", field_sources: { record: arr(sources) } }, missing: ["field_sources 只有整張卡層級,沒有逐欄出處"], numbers_without_source: thresholds(rest), unresolved_condition_ids: arr(r.related_condition_ids).filter((x) => !conds.has(x) || conds.get(x).review_status === "deprecated") }; });
  // 15 張理學檢查 → 現有 50 張的欄位。類型、部位對不到現有詞彙的列出來,不自動改
  const types = new Set(canon.records.map((r) => r.exam_type)), regions = new Set(canon.records.map((r) => r.region)), have = new Set(canon.records.map((r) => r.id));
  const exams = X.map((r) => { const o = { id: r.id, exam_type: r.exam_type, region: REGION[r.region] || r.region, name_en: r.name_en, name_zh: r.name_zh, aliases: arr(r.aliases), curriculum_refs: [], screens_for_en: r.indications_en, screens_for_zh: r.indications_zh, supports_condition_ids: arr(r.supports_condition_ids), procedure_en: r.procedure_en, procedure_zh: r.procedure_zh, positive_finding_en: r.positive_finding_en, positive_finding_zh: r.positive_finding_zh, limitations_en: r.limitations_en || "", limitations_zh: r.limitations_zh || "", cautions_en: r.cautions_en || "", cautions_zh: r.cautions_zh || "",
      accuracy: { sensitivity: null, specificity: null, lr_positive: null, population_en: "", population_zh: "", source: null, quote_en: "" }, if_positive: null, field_sources: {}, review_status: "draft" };
    const need = ["procedure_en、positive_finding_en 要逐字引句與來源", "limitations / cautions 有寫就要有來源"]; if (!types.has(r.exam_type)) need.push(`exam_type「${r.exam_type}」不在現有詞彙`); if (!regions.has(REGION[r.region] || r.region)) need.push(`region「${r.region}」不在現有詞彙`); if (have.has(r.id)) need.push("id 已存在,改用 deepen");
    const a = r.accuracy || {}, nums = ["sensitivity", "specificity", "lr_positive"].filter((k) => a[k]); if (nums.length) need.push("準確度數字移到 held_accuracy:要附原文引句,數字要出現在引句裡");
    if (r.if_positive_referral_guidance_en) need.push("陽性處置移到 held_referral:轉診等級要引句寫明時效,由 SOL 定");
    return { record: o, missing: need, held_accuracy: nums.length ? a : null, held_referral: r.if_positive_referral_guidance_en ? { text_en: r.if_positive_referral_guidance_en, text_zh: r.if_positive_referral_guidance_zh } : null, held_sources: arr(r.sources), unresolved_condition_ids: refs(o, "supports_condition_ids") }; });
  const skills = E.swcs1_15_lab_skill_groups.map((g, i) => ({ staged_id: g.staged_id, name_en: g.group_en, name_zh: g.group_zh, curriculum_ref: `swcs1_lab#${i + 1}`, skills: g.skills, needs: ["一組多項技能,要拆成一項一張 exam.*;現有驗證器的課程編號只收 swcs2_lab#1–50,收第一張時要一起放寬"] }));
  return { labs: { records: labRows, swcs3_families: families }, imaging: { records: img }, exams: { records: exams, swcs1_groups: skills } };
}
const HEAD = { contract: "acuting-diagnostics-staging-v1", review_status: "REVIEW_ONLY", note: "機械轉換,不是核准。每筆的 missing 是入庫前還缺什麼;numbers_without_source 核准前要補出處或拿掉。" };
function check() {
  const errs = []; const J = (n) => JSON.parse(fs.readFileSync(path.join(DIR, n + ".json"), "utf8")); const labs = J("labs"), img = J("imaging"), ex = J("exams"); let n = 0;
  const pairs = (o, at) => { for (const k of Object.keys(o)) if (/_en$/.test(k)) { const z = o[k.replace(/_en$/, "_zh")]; const e = (v) => v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length); if (z === undefined) errs.push(`${at}: ${k} 沒有中文欄`); else if (e(o[k]) !== e(z)) errs.push(`${at}: ${k} 只有一側有內容`); } };
  for (const [f, re] of [[labs, /^lab\.[a-z0-9_]+$/], [img, /^img(?:term)?\.[a-z0-9_]+$/], [ex, /^exam\.[a-z0-9_]+$/]]) { const seen = new Set(); if (f.review_status !== "REVIEW_ONLY") errs.push("staging 檔只能是 REVIEW_ONLY"); if (!f.records.length) errs.push("0 筆");
    for (const x of f.records) { n++; const o = x.record; if (!re.test(o.id) || seen.has(o.id)) errs.push(`${o.id}: id 格式不對或重複`); seen.add(o.id); if (o.review_status !== "draft") errs.push(`${o.id}: 要是 draft`); if (!Array.isArray(x.missing)) errs.push(`${o.id}: 沒有 missing`); pairs(o, o.id); } }
  for (const x of labs.records) { for (const k of LAB_PAIRS) if (!(k + "_en" in x.record)) errs.push(`${x.record.id}: 缺欄 ${k}`); const now = thresholds([x.record.range_caveat_en, x.record.range_caveat_zh, x.record.high_causes_en, x.record.low_causes_en, x.record.confounders_en, x.record.urgent_referral_en, x.record.urgent_referral_zh]); if (JSON.stringify(now) !== JSON.stringify(x.numbers_without_source)) errs.push(`${x.record.id}: 沒出處的數字清單不是現況`); }
  for (const x of ex.records) if (x.record.if_positive !== null || x.record.accuracy.sensitivity !== null) errs.push(`${x.record.id}: 轉診或準確度沒有引句,不准放進正式欄位`);
  console.log(errs.length ? "FAIL diagnostics staging\n  " + errs.slice(0, 15).join("\n  ") : `PASS diagnostics staging:${n} 筆(檢驗 ${labs.records.length}、影像 ${img.records.length}、理學檢查 ${ex.records.length});SWCS3 九類對上 ${labs.swcs3_families.filter((f) => f.merged_into.length).length}、SWCS1 技能 ${ex.swcs1_groups.length} 組待拆`); return errs.length ? 1 : 0;
}
if (require.main === module) {
  if (!process.argv.includes("--check")) { fs.mkdirSync(DIR, { recursive: true }); for (const [k, v] of Object.entries(build())) fs.writeFileSync(path.join(DIR, k + ".json"), JSON.stringify({ ...HEAD, ...v }, null, 1) + "\n"); }
  process.exit(check());
}
module.exports = { thresholds, lab, missing };
