#!/usr/bin/env node
/**
 * build-data.js
 *
 * Builds data/generated/app_data.js from the JSON source-of-truth files.
 * The app is a static site (no fetch for local files), so JSON must be
 * wrapped into a .js file loaded via <script> before app.js.
 *
 * RULE: humans and agents edit data/**.json only.
 *       data/generated/* is machine-written. Never edit it by hand.
 *
 * Usage: node scripts/build-data.js
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// Short content digest for the generated-file banners. Provenance without
// volatility: identical inputs produce identical bytes, so `git diff` on
// data/generated means the DATA changed, not that someone re-ran the build.
const digest = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 12);

const ROOT = path.join(__dirname, "..");

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

function writeGlobalJson(rel, globalName, value, target = "globalThis") {
  fs.writeFileSync(
    path.join(ROOT, rel),
    target + "." + globalName + " = " + JSON.stringify(value, null, 2) + ";\n"
  );
}

const SOURCES = {
  starterPoints: "data/acupoints/embedded/starter_points.json",
  professionalPoints: "data/acupoints/embedded/professional_points.json",
  lungMeridianExpansion: "data/acupoints/embedded/meridian_lu.json",
  largeIntestineMeridianExpansion: "data/acupoints/embedded/meridian_li.json",
  stomachMeridianExpansion: "data/acupoints/embedded/meridian_st.json",
  spleenMeridianExpansion: "data/acupoints/embedded/meridian_sp.json",
  heartMeridianExpansion: "data/acupoints/embedded/meridian_ht.json",
  smallIntestineMeridianExpansion: "data/acupoints/embedded/meridian_si.json",
  bladderMeridianExpansion: "data/acupoints/embedded/meridian_bl.json",
  kidneyMeridianExpansion: "data/acupoints/embedded/meridian_ki.json",
  auricularPoints: "data/auricular/embedded/auricular_points.json",
  scalpPoints: "data/scalp/scalp_points_full.json",
  extraPoints: "data/acupoints/extra_points.json",
};
const I18N_SOURCE = "data/acupoints/embedded/i18n_maps.json";
const UI_CONFIG_SOURCE = "data/config/ui_config.json";

const payload = {};
for (const [name, rel] of Object.entries(SOURCES)) {
  payload[name] = readJson(rel);
}
// 死資料裁切（2026-08-24，Ting 同意）。這十個 embedded 陣列共 256 筆記錄裡，
// 有 254 筆的 code 屬於 361 標準經穴——app.js:717-719 在 runtime 用
// `.filter((point) => !standard361Codes.has(point.code))` 把它們全部丟掉，
// 只留 2 筆（EX-HN3 印堂、EX-HN5 太陽）。也就是說瀏覽器每次都下載並解析
// 1.3MB 的資料，只為了在啟動時把 99.2% 丟進垃圾桶（app.js:713-715 的註解
// 本來就寫明「embedded 陣列留著只為了貢獻 361 範圍之外的記錄」）。
// 這裡在發射前先套用同一個述詞（361.json 的 code 集合；adapt361Record 以
// `code: record.code` 原樣透傳，兩邊述詞逐字相同），app.js 一行都不用改——
// 它那條 runtime filter 保留當防禦，變成 no-op。
//
// 這是「刪除形狀」的改動，界線寫清楚：source JSON（data/acupoints/embedded/*.json）
// 一個字都沒動，退役的記錄仍在版控裡；被裁掉的只有**產出檔**中 runtime 已證明
// 會丟棄的部分。證據見 PR：defaultPoints 的 code 集合與完整記錄內容 before/after
// 逐字元相同。
{
  const standard361Codes = new Set(readJson("data/acupoints/361.json").map((r) => r.code));
  const EMBEDDED_POINT_KEYS = [
    "starterPoints", "professionalPoints",
    "lungMeridianExpansion", "largeIntestineMeridianExpansion", "stomachMeridianExpansion",
    "spleenMeridianExpansion", "heartMeridianExpansion", "smallIntestineMeridianExpansion",
    "bladderMeridianExpansion", "kidneyMeridianExpansion",
  ];
  let dropped = 0, kept = 0;
  for (const key of EMBEDDED_POINT_KEYS) {
    const before = payload[key] || [];
    const after = before.filter((point) => !standard361Codes.has(point && point.code));
    dropped += before.length - after.length;
    kept += after.length;
    payload[key] = after;
  }
  console.log(`Embedded point arrays: dropped ${dropped} records already rendered by the 361 layer, kept ${kept}`);
}

const i18n = readJson(I18N_SOURCE);
Object.assign(payload, i18n);
payload.uiConfig = readJson(UI_CONFIG_SOURCE);
payload.pointCategoryVocabulary = readJson("data/config/point_category_vocabulary.json");   // PC5 badge/filter labels

// The banner used to carry `new Date()`. That made every build produce a diff
// even when no data changed — noise in a repo whose knowledge layer is valuable
// precisely because its diffs mean something (D7), and a permanent false
// failure for the CI step that checks "did you forget to rebuild?". The content
// digest keeps the provenance (it says exactly what this was built from) while
// being deterministic: same inputs, same bytes.
const body = "globalThis.ACUTING_APP_DATA = " + JSON.stringify(payload) + ";\n";
const banner = `// GENERATED FILE - DO NOT EDIT.
// Built by scripts/build-data.js · content ${digest(body)}
// Source of truth: data/acupoints/embedded/*.json, data/auricular/embedded/*.json,
//                  data/config/ui_config.json
`;
const out = banner + body;

fs.mkdirSync(path.join(ROOT, "data/generated"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data/generated/app_data.js"), out);

const counts = Object.fromEntries(
  Object.entries(payload).map(([k, v]) => [k, Array.isArray(v) ? v.length : Object.keys(v).length])
);
console.log("Built data/generated/app_data.js");
console.log(JSON.stringify(counts, null, 2));

// ---- Knowledge bundle (formulas / conditions / sources / audit) ----------
const knowledge = {
  formulas: readJson("data/herbs/formulas.json"),
  herbs: readJson("data/herbs/herb_canon_shortlist.json"),
  conditions: readJson("data/pathology/conditions.json"),
  sources: readJson("data/sources/source_registry.json"),
  audit: readJson("data/audits/missing_report.json"),
  // CS4-2: registries the SOAP link pickers offer (ids must exist to be picked)
  patternLibrary: readJson("data/pathology/pattern_library.json"),
  // D10 names pattern_registry the ID AUTHORITY, but only the library (50) was
  // bundled — so the 13 registry-only ids had no names at runtime. Pilot 0 made
  // that visible: sym.headache points at pattern.wind_cold, and the chip read
  // "Wind cold", the humanised slug, instead of 風寒 / Wind Cold.
  patternRegistry: readJson("data/pathology/pattern_registry.json"),
  tdisRegistry: readJson("data/pathology/tdis_registry.json"),
  conditionCanon: readJson("data/pathology/condition_canon_shortlist.json"),
  // 兩軸 maturity 的第二軸。完整度說「欄位齊了」,這個說「內容可不可信」——
  // 92 張人工 eyes-on 判定過的卡的結論,原本只存在 docs 表格裡,畫面讀不到,
  // 所以有未修復安全缺陷的卡看起來與乾淨的卡一模一樣。
  // 由 scripts/build-content-quality-overlay.js 從 ledger 重新產生,不手改。
  contentQuality: readJson("data/quality/content_quality.json"),
  // 中西藥交互作用的逐條審查結論。渲染端只准顯示 render_eligible=true 的條目 ——
  // 26 段裡目前只有 1 段(小柴胡湯的干擾素禁忌,講危害且有文獻),其餘 25 段
  // 是無來源的效益宣稱,照規則留在資料裡但不上畫面。
  formulaHdiReview: (() => {
    // 雜湊比對在這裡做:瀏覽器沒有同步 sha1,而「顯示的必須就是被審過的那句話」
    // 這個保證不能只靠 JSON 裡的一個布林值 —— 有人改了字沒重審,旗標不會自己變。
    // 通過比對的原文放進 verified_texts,渲染端比對原文。
    const review = readJson("data/quality/formula_hdi_review.json");
    const formulas = readJson("data/herbs/formulas.json");
    const sha = (s) => require("crypto").createHash("sha1").update(String(s).trim()).digest("hex").slice(0, 10);
    const verified = [];
    for (const rec of formulas.records || formulas) {
      (rec.herb_drug_interactions_en || []).forEach((text, i) => {
        const e = (review.entries || {})[`${rec.id}#${i}`];
        if (e && e.render_eligible === true && e.text_sha1 === sha(text)) verified.push(String(text).trim());
      });
    }
    return { ...review, verified_texts: verified };
  })(),
  // §6.5 (B) — points carry tcm_pattern_ids; without the canon in the bundle
  // the card can only print "pat.肝氣鬱結" instead of the pattern's name.
  // 舊代號 pat.<中文> 對到的正式證型一起帶進去,畫面才能換成正式名稱、不重複印(2026-12-24)。
  tcmPatternCanon: (() => {
    const canon = readJson("data/config/tcm_pattern_canon.json"), map = readJson("data/config/pattern_alias_map.json");
    const retired = new Set((map.retired_as_import_artifact || []).map((r) => r.legacy_id));
    return { ...canon, records: canon.records.map((r) => (map.aliases[r.id] ? { ...r, canonical_id: map.aliases[r.id] } : retired.has(r.id) ? { ...r, retired_as_import_artifact: true } : r)) };
  })(),
  // D11's fourth namespace. Without it the app has the EDGES but not the
  // TARGETS: Pilot 0 put "key_signs_ids":["sym.headache"] into this bundle
  // while symptoms.json stayed out, so a diagnosis card could only print the
  // raw id and a click had nothing to open. A ghost node in the graph.
  symptoms: readJson("data/symptoms/symptoms.json"),
  // The edge list itself (D13). Bundled so the reverse index is DERIVED FROM
  // the registry rather than from a second hand-written list in knowledge.js —
  // a hardcoded copy is how the two sides drift, which is what D13 forbids.
  relationRegistry: readJson("data/config/relation_registry.json"),
  symptomTaxonomy: readJson("data/config/symptom_taxonomy.json"),
  // LABELS ONLY. sym.headache references metric.pain_score, which rendered as
  // the raw id. This is the existing 22-metric vocabulary, not the clinical
  // measurement layer — that is a separate design review and nothing here
  // prejudges it.
  outcomeMetrics: readJson("data/clinical_cases/outcome_metrics.json"),
  cloudtcmDiseaseCategories: readJson("data/pathology/cloudtcm_disease_categories.json"),
  cloudtcmDiseaseEntries: readJson("data/pathology/cloudtcm_disease_entries.json"),
  medications: readJson("data/medications/western_medications.json"),
  safetyFlags: readJson("data/herbs/formula_safety_flags.json"),
  comparisons: readJson("data/knowledge/comparisons.json"),   // LL3 contrast tables
  modernApplicationVocabulary: readJson("data/config/modern_application_vocabulary.json"),  // bilingual labels + type for 現代運用 tags
  comparisonGroupVocabulary: readJson("data/config/comparison_group_vocabulary.json"),      // bilingual labels for 鑑別群組
  safetyFlagVocabulary: readJson("data/config/safety_flag_vocabulary.json"),                 // bilingual labels for safety_flags
  integrativeFlagCrosswalk: readJson("data/config/integrative_flag_crosswalk.json"),     // D38 B-tier: drug-card flags × herb/supp-card flags (same KIND of risk, not an interaction claim)
  conditionCategoryVocabulary: readJson("data/config/condition_category_vocabulary.json"),  // bilingual labels for condition_canon `category` — lets point/herb/formula cards group related_conditions by system without storing the category twice
  // D11's four namespaces each group by their own controlled vocabulary. The
  // Diagnosis tab needs all three in the bundle or it can only print raw ids —
  // which is exactly why it used to render 中醫病名 and 證型 as two comma lines.
  tcmDiseaseTaxonomy: readJson("data/config/tcm_disease_taxonomy.json"),
  patternFamilyVocabulary: readJson("data/config/pattern_family_vocabulary.json"),
  // CloudTCM's pages joined onto the canonical records (Ting: it keeps no
  // classification of its own). Derived — see scripts/build-cloudtcm-ref-map.js.
  cloudtcmRefMap: readJson("data/config/cloudtcm_ref_map.json"),
  channelsAndCharts: readJson("data/channels/channels_and_charts.json"),
  herbPairs: readJson("data/herbs/herb_pairs.json"),                                        // 藥對
  herbPairRelations: readJson("data/config/herb_pair_relations.json"),                       // 七情配伍
  herbUrlMap: readJson("data/imports/cloudtcm/herb_url_map.json"),                           // direct per-herb source URLs
  // 雷達圖的 8 根軸（中英標籤 + 固定順序）。順序就是畫圖順序，所以必須來自
  // 同一份設定，不能在 knowledge.js 裡另抄一份 —— 抄第二份就會有一天不同步，
  // 而圖照樣畫得出來，只是軸錯位，畫面上看不出來。
  formulaActionGroups: readJson("data/config/formula_tag_glossary.json").action_groups,
  // 藥理層(2026-08-06)。四層一起帶進來:單藥卡要顯示分類名、標的部位與系統,
  // 而那三樣各住在自己的檔案 —— 少帶一個,卡片就只能印 id。
  pharmDrugs: readJson("data/pharmacology/drugs.json"),
  pharmDrugClasses: readJson("data/pharmacology/drug_classes.json"),
  pharmDrugTargets: readJson("data/pharmacology/drug_targets.json"),
  pharmDrugSystems: readJson("data/pharmacology/drug_systems.json"),
  // Structured safety layer (2026-08-08). Canonical red flags live here as
  // records with tier + evidence; the card arrays below are presentation.
  redFlagRegistry: readJson("data/pathology/red_flag_registry.json"),
  // D38 第 1 期(Ting 2026-11-25「Approve D38」):西醫檢查卡 exam.* 與紅旗組合 rfp.*。
  // 整份帶進來(含 sources 表與詞彙),畫面與 js/exam-check.js 讀同一份 —— 不重塑副本。
  clinicalExams: readJson("data/exams/clinical_exams.json"),
  // D40 考綱軸:產生檔(scripts/build-board-tags.js),畫面只讀這份;查不到 = 不顯示考綱標記。
  boardTags: readJson("data/exams/board_tags.json"),
  schoolExamScope: readJson("data/exams/school_exam_scope.json"),
  redFlagPatterns: readJson("data/pathology/red_flag_patterns.json"),
  // Initial-intake minimum dataset (2026-08-09). Self-reported race/ethnicity
  // checkboxes are rendered from this list at runtime — see
  // docs/INTAKE_MINIMUM_DATASET_AUDIT.md — instead of being hard-coded into
  // the case form, so the vocabulary can grow without touching index.html or
  // app.js again.
  demographicVocabulary: readJson("data/config/demographic_vocabulary.json"),
  // Phase D batch 2 (docs/SPRINT_2026-08-12_BRIEF.md) — D17 §5/§6 vocab five-
  // pack (Sonnet B3). Same "vocabulary first, records born when filled"
  // approach as symptom_taxonomy.json (D14 build order): supp.*/life.*/
  // exposure.*/adverse_event.*/modality.* records don't exist yet, but the
  // SOAP dialog needs bilingual option lists NOW. Whole file bundled as-is
  // (like safetyFlagVocabulary/demographicVocabulary above) — the SOAP form
  // and any future card read the vocab's own top-level shape (`records` for
  // four of the five, `categories` for supplementCategoryVocabulary), not a
  // re-shaped copy.
  supplementCategoryVocabulary: readJson("data/config/supplement_category_vocabulary.json"),
  lifestyleFactorVocabulary: readJson("data/config/lifestyle_factor_vocabulary.json"),
  exposureVocabulary: readJson("data/config/exposure_vocabulary.json"),
  adverseEventVocabulary: readJson("data/config/adverse_event_vocabulary.json"),
  modalityVocabulary: readJson("data/config/modality_vocabulary.json"),
  // 第一批 supp.* 骨架卡(2026-08-12,docs/SUPP_CARD_TEMPLATE.md)。跟
  // supplementCategoryVocabulary 同模式掛進 bundle:卡片讀自己的頂層形狀
  // (`records`),不重塑一份副本。
  supplementRecords: readJson("data/supplements/supplements.json"),
  // AVS v3(Visit Checkout):建議庫 + 診所資訊進 bundle,Checkout 引擎
  // (js/avs.js)從 ACUTING_KNOWLEDGE 讀 —— PHI-free 靜態 config(§11);
  // 病人資料永不進這兩份檔案(validate-avs-library.js 把關)。
  avsAdviceLibrary: readJson("data/config/avs_advice_library.json"),
  clinicProfile: readJson("data/config/clinic_profile.json"),
};

// Runtime red-flag resolver — IN THE BUNDLE ONLY (D13: derive, never write
// back to source files). Two explicit paths, never blended (2026-08-08):
//
//   WIRED   a card with red_flag_refs resolves EXACTLY those ids, in that
//           order. Ref membership is the canonical wiring authority — a
//           future authored registry record on the same entity must NOT leak
//           into presentation without a wiring decision. A dangling ref or
//           ownership mismatch ABORTS the build: broken wiring must never
//           produce a plausible bundle. The anti-drift validator guarantees
//           the expansion equals the card's inline arrays byte-for-byte, so
//           swapping the source of truth changes nothing on screen.
//
//   UNWIRED compatibility fallback: entity_id scan, the pre-wiring merge.
//           This is what keeps authored-only safety presentations (24
//           conditions today, plus any future tdis records) alive until
//           their own wiring round.
{
  const regRecords = knowledge.redFlagRegistry.records || [];
  const byId = new Map(regRecords.map((r) => [r.id, r]));
const isLegacyMigrationRecord = (r) =>
  String(r.origin || "").startsWith("legacy_card_migration_");

const fallbackByEntity = new Map();
for (const r of regRecords) {
  if (isLegacyMigrationRecord(r)) continue;
  if (!fallbackByEntity.has(r.entity_id)) fallbackByEntity.set(r.entity_id, []);
  fallbackByEntity.get(r.entity_id).push(r);
}
  const resolveWired = (rec) => {
    const flags = rec.red_flag_refs.map((id) => {
      const f = byId.get(id);
      if (!f) throw new Error(`build-data: ${rec.id} red_flag_refs has dangling id ${id}`);
      if (f.entity_id !== rec.id) throw new Error(`build-data: ${rec.id} ref ${id} belongs to ${f.entity_id}`);
      return f;
    });
    rec.red_flags_zh = flags.map((f) => f.trigger_zh);
    rec.red_flags_en = flags.map((f) => f.trigger_en);
    rec.red_flag_record_ids = rec.red_flag_refs.slice();
  };
  const mergeUnwired = (rec) => {
    const flags = fallbackByEntity.get(rec.id);
    if (!flags || !flags.length) return;
    const zh = new Set((rec.red_flags_zh || []).map((s) => String(s).trim()));
    const en = new Set((rec.red_flags_en || []).map((s) => String(s).trim()));
    for (const f of flags) {
      const tzh = String(f.trigger_zh || "").trim();
      const ten = String(f.trigger_en || "").trim();
      if (tzh && !zh.has(tzh)) { (rec.red_flags_zh = rec.red_flags_zh || []).push(tzh); zh.add(tzh); }
      if (ten && !en.has(ten)) { (rec.red_flags_en = rec.red_flags_en || []).push(ten); en.add(ten); }
    }
    rec.red_flag_record_ids = flags.map((f) => f.id);
  };
  for (const rec of (knowledge.conditionCanon.records || [])) {
    if (Array.isArray(rec.red_flag_refs) && rec.red_flag_refs.length) resolveWired(rec);
    else mergeUnwired(rec);
  }
  (knowledge.tdisRegistry.records || []).forEach(mergeUnwired);
}

// 名稱歷史 → 搜尋別名(D38 第 8 點)—— IN THE BUNDLE ONLY。
// name_history 是名字的正本(誰、從何時、出處);兩個搜尋入口(app.js unifiedSearch 的身分欄、
// knowledge.js dxMatches)只讀 aliases_en。這裡把歷史裡「不是顯示名稱」的名字併進 aliases_en
// (併集、不覆寫、不改來源檔),所以打 PMOS 或新全名都找得到 cond.pcos,而別名不會變成第二份要手動同步的副本。
// 卡片上的「名稱歷史」那一行由 knowledge.js 直接讀 name_history 畫,不讀這裡併出來的別名。
for (const rec of (knowledge.conditionCanon.records || [])) {
  if (!Array.isArray(rec.name_history) || !rec.name_history.length) continue;
  const aliases = Array.isArray(rec.aliases_en) ? rec.aliases_en.slice() : [];
  const seen = new Set([rec.name_en, ...aliases].map((s) => String(s || "").trim().toLowerCase()));
  for (const h of rec.name_history) {
    const n = String((h && h.name_en) || "").trim();
    if (n && !seen.has(n.toLowerCase())) { aliases.push(n); seen.add(n.toLowerCase()); }
  }
  rec.aliases_en = aliases;
}

// 藥對雙軌合流 — IN THE BUNDLE ONLY（D13：推導，絕不寫回來源檔）。2026-08-27
//
// 單味藥卡上「經典對藥」有兩個來源，各自半滿、往相反方向漂：
//   authored  record.key_pairs —— 手寫自由文字（52 味 / 94 條）。其中 45 條標明是
//             2026 NCBAHM Appendix B 或 Bastyr 的官方對藥，而藥對層完全沒有對應
//             記錄 —— 考綱要考的對藥只活在這裡。
//   structured data/herbs/herb_pairs.json 的 218 筆（帶七情 relation、主治、注意、
//             教學提示），是藥對頁與方劑卡共用的那一份。
// 渲染端過去寫 `keyPairs || herbPairsSection(record)`：手寫欄一存在就把結構化那段
// 整個蓋掉。結果是 36 味卡看不到自己的 109 條藥對記錄（黃耆 11、當歸 7、杜仲 7）——
// 填得越好的卡丟得越多，而且畫面上看不出少了東西。改成併集顯示。
//
// 這裡只算「哪些 pair 已被手寫標籤講過」，讓 view 只做 filter，不在渲染時做模糊比對。
// 判定用嚴格集合相等：標籤裡認得出的藥味集合 === 該 pair 的成員集合。
// 子集不算重複 —— 「川芎 + 白芷 + 細辛」是考綱三味組合，與獨立的二味藥對
// 「川芎配細辛」是兩件事，後者有自己的七情與主治；用子集比對會再把它藏起來
// （實測會多藏 9 條）。寧可偶爾並列兩張相近的卡，也不要無聲吞掉結構化內容。
{
  const herbRecords = knowledge.herbs.records || [];
  const pairRecords = (knowledge.herbPairs && knowledge.herbPairs.pairs) || [];
  const nameById = new Map();
  for (const h of herbRecords) if (h.name_zh) nameById.set(h.id, h.name_zh);
  // 長名優先切走，否則短名會在長名裡假命中（白朮 → 朮）。
  const allNames = [...new Set(nameById.values())].sort((a, b) => b.length - a.length);
  const namesIn = (label) => {
    const found = new Set();
    let rest = String(label || "");
    for (const n of allNames) {
      if (rest.includes(n)) { found.add(n); rest = rest.split(n).join(" "); }
    }
    return found;
  };
  const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

  const pairsByHerb = new Map();
  for (const p of pairRecords) {
    for (const id of (p.herbs || [])) {
      if (!pairsByHerb.has(id)) pairsByHerb.set(id, []);
      pairsByHerb.get(id).push(p);
    }
  }
  for (const h of herbRecords) {
    const authored = h.key_pairs || [];
    if (!authored.length) continue;                       // 沒手寫欄就沒有遮蔽問題
    const labelSets = authored.map((kp) => namesIn(kp && kp.pair));
    const covered = [];
    for (const p of (pairsByHerb.get(h.id) || [])) {
      const memberSet = new Set((p.herbs || []).map((id) => nameById.get(id)).filter(Boolean));
      if (!memberSet.size) continue;
      if (labelSets.some((s) => sameSet(s, memberSet))) covered.push(p.id);
    }
    h.key_pairs_covered_pair_ids = covered;
  }
}
// ---- Knowledge shard emission（P1 快取粒度分包，2026-08-24）------------------
// knowledge 依「變動頻率 × 消費時機」切成六片，每片以 Object.assign 合流到
// 同一個 globalThis.ACUTING_KNOWLEDGE 物件實例——消費端讀到的形狀零改動。
// 載入順序無關（合流可交換），但六片都必須排在 app.js 與 js/knowledge.js
// 之前：js/knowledge.js:10 在 IIFE 頂端一次性捕捉 const K，晚到的鍵它永遠看不到。
// 三條切片邊界是 build 期耦合強迫的，不能拆開：
//   (1) redFlagRegistry 的 resolver 就地改寫 conditionCanon/tdisRegistry → 三鍵同在 dx；
//   (2) formulaHdiReview.verified_texts 由 formulas 逐條 sha1 對出 → 兩鍵同在 rx；
//   (3) 其餘按 git 共變分群（近 150 個內容 commit 重放實測：88% 只落單一分片）。
// 新鍵沒進表 → 自動落 core 並警告，絕不讓鍵消失。注意 core 是 previsit.html
// （病人端）唯一載入的片，大鍵掉進去會讓那頁暴肥——警告出現就把鍵歸對位。
const KNOWLEDGE_PARTS = {
  core: [
    "sources", "audit", "contentQuality", "relationRegistry", "symptomTaxonomy",
    "outcomeMetrics", "safetyFlags", "modernApplicationVocabulary",
    "comparisonGroupVocabulary", "safetyFlagVocabulary", "conditionCategoryVocabulary",
    "tcmDiseaseTaxonomy", "patternFamilyVocabulary", "formulaActionGroups",
    "demographicVocabulary", "supplementCategoryVocabulary", "lifestyleFactorVocabulary",
    "exposureVocabulary", "adverseEventVocabulary", "modalityVocabulary",
    "avsAdviceLibrary", "clinicProfile",
  ],
  ref: [
    "channelsAndCharts", "pharmDrugs", "pharmDrugClasses", "pharmDrugTargets",
    "pharmDrugSystems", "supplementRecords", "medications", "integrativeFlagCrosswalk",
    "cloudtcmDiseaseEntries", "cloudtcmDiseaseCategories", "cloudtcmRefMap",
  ],
  rx: ["formulas", "formulaHdiReview"],
  mm: ["herbs", "herbPairs", "herbPairRelations", "herbUrlMap"],
  dx: ["conditionCanon", "tdisRegistry", "redFlagRegistry", "conditions", "clinicalExams", "redFlagPatterns"],
  pat: ["patternLibrary", "patternRegistry", "tcmPatternCanon", "symptoms", "comparisons"],
};
{
  // 分片表守衛：兩兩互斥、每個鍵都真的存在；沒被分派的鍵落 core（只加深不刪除）。
  const assigned = new Map();
  for (const [part, keys] of Object.entries(KNOWLEDGE_PARTS)) {
    for (const k of keys) {
      if (assigned.has(k)) throw new Error(`build-data: knowledge key "${k}" assigned to both "${assigned.get(k)}" and "${part}"`);
      if (!(k in knowledge)) throw new Error(`build-data: KNOWLEDGE_PARTS lists unknown knowledge key "${k}"`);
      assigned.set(k, part);
    }
  }
  for (const k of Object.keys(knowledge)) {
    if (!assigned.has(k)) {
      console.warn(`build-data: WARNING — knowledge key "${k}" is not in KNOWLEDGE_PARTS; landing in core. previsit.html 只載 core，請把它歸進正確的片。`);
      KNOWLEDGE_PARTS.core.push(k);
      assigned.set(k, "core");
    }
  }
}
const KNOWLEDGE_PART_NAMES = Object.keys(KNOWLEDGE_PARTS);
for (const [part, keys] of Object.entries(KNOWLEDGE_PARTS)) {
  const slice = {};
  for (const k of keys) slice[k] = knowledge[k];
  const sliceJson = JSON.stringify(slice);
  const d = digest(sliceJson);
  // 第二個 statement 把「這片載到了」記在獨立的 ACUTING_KNOWLEDGE_PARTS 上
  // （不塞進知識物件本身，避免污染 Object.keys 走訪）。core 片額外帶
  // __expected 清單，app.js 的 dataLoadGuard 逐一比對抓缺片——清單只寫在
  // 這裡一處，兩邊不可能漂移。
  const meta = part === "core" ? { __expected: KNOWLEDGE_PART_NAMES, [part]: d } : { [part]: d };
  const body =
    "globalThis.ACUTING_KNOWLEDGE = Object.assign(globalThis.ACUTING_KNOWLEDGE || {}, " + sliceJson + ");\n" +
    "globalThis.ACUTING_KNOWLEDGE_PARTS = Object.assign(globalThis.ACUTING_KNOWLEDGE_PARTS || {}, " + JSON.stringify(meta) + ");\n";
  const banner = `// GENERATED FILE - DO NOT EDIT.
// Built by scripts/build-data.js · knowledge shard "${part}" · content ${d}
// 六片 Object.assign 合流到同一個 globalThis.ACUTING_KNOWLEDGE；載入順序無關，
// 但全部必須排在 app.js 與 js/knowledge.js 之前。Source of truth: data/**.json
`;
  fs.writeFileSync(path.join(ROOT, `data/generated/knowledge_${part}.js`), banner + body);
  console.log(`Built data/generated/knowledge_${part}.js (${keys.length} keys, ${(sliceJson.length / 1048576).toFixed(2)}MB)`);
}

// 單體暫時繼續雙寫，讓分片 PR 全程可回滾；確認上線正常後由獨立 PR 移除
// （P1-E）。Deterministic banner — see the app_data.js note above.
const kBody = "globalThis.ACUTING_KNOWLEDGE = " + JSON.stringify(knowledge) + ";\n";
const kBanner = `// GENERATED FILE - DO NOT EDIT.
// Built by scripts/build-data.js · content ${digest(kBody)}
// Source of truth: data/herbs/formulas.json, data/herbs/herb_canon_shortlist.json,
//                  data/pathology/conditions.json, data/sources/source_registry.json,
//                  data/audits/missing_report.json, data/knowledge/comparisons.json
`;
fs.writeFileSync(
  path.join(ROOT, "data/generated/knowledge_data.js"),
  kBanner + kBody
);
console.log("Built data/generated/knowledge_data.js");
console.log(JSON.stringify({
  formulas: knowledge.formulas.records.length,
  herbs: knowledge.herbs.records.length,
  conditions: knowledge.conditions.records.length,
  eastern: knowledge.conditions.eastern_diseases.length,
  patterns: knowledge.conditions.tcm_patterns.length,
  sources: knowledge.sources.sources.length,
  comparisons: knowledge.comparisons.records.length,
  symptoms: knowledge.symptoms.records.length,
  relation_edges: knowledge.relationRegistry.edges.length,
  audit_missing: knowledge.audit.total_missing,
}));

// ---- CloudTCM per-point map (code -> numeric page id + image filename) -----
const cloudtcm = readJson("data/sources/cloudtcm_point_map.json");
fs.writeFileSync(
  path.join(ROOT, "data/generated/cloudtcm_map.js"),
  "// GENERATED FILE - DO NOT EDIT. Built by scripts/build-data.js\n" +
  "// Source: data/sources/cloudtcm_point_map.json\n" +
  "globalThis.ACUTING_CLOUDTCM_MAP = " + JSON.stringify(cloudtcm.points) + ";\n"
);
console.log("Built data/generated/cloudtcm_map.js (" + Object.keys(cloudtcm.points).length + " points)");

// ---- 病人衛教:結帳視窗用。只放已核准、而且核准紀錄對得上內容的;對不上的不放,不讓畫面自己判斷 ----
const education = require(path.join(ROOT, "scripts/patient-education-contract.js"));
const landedEducation = education.readLanded(ROOT);
const educationModules = landedEducation.modules.filter((m) => m.review_status === "approved" && !education.checkLanded(m, landedEducation).length);
fs.writeFileSync(
  path.join(ROOT, "data/generated/patient_education.js"),
  "// GENERATED FILE - DO NOT EDIT. Built by scripts/build-data.js\n" +
  "// Source: data/patient_education/modules.json + data/ingest/approvals/\n" +
  "globalThis.ACUTING_PATIENT_EDUCATION = " + JSON.stringify({ modules: educationModules }) + ";\n"
);
console.log(`Built data/generated/patient_education.js (${educationModules.length}/${landedEducation.modules.length} modules)`);

// ---- 361 standard acupoint layer (Phase 2 runtime adapter) -----------------
const points361 = readJson("data/acupoints/361.json");
fs.writeFileSync(
  path.join(ROOT, "data/generated/points_361.js"),
  "// GENERATED FILE - DO NOT EDIT. Built by scripts/build-data.js\n" +
  "// Source of truth: data/acupoints/361.json\n" +
  "globalThis.ACUTING_POINTS_361 = " + JSON.stringify(points361) + ";\n"
);
console.log("Built data/generated/points_361.js (" + points361.length + " points)");

// ---- JS twins generated from JSON source files ----------------------------
writeGlobalJson("data/tung/point_index.js", "ACUTING_TUNG_INDEX", readJson("data/tung/point_index.json"), "window");
writeGlobalJson("data/auricular/gb93_index.js", "ACUTING_AURICULAR_GB93", readJson("data/auricular/gb93_index.json"));
writeGlobalJson("data/auricular/gb93_worklist.js", "ACUTING_AURICULAR_GB93_WORKLIST", readJson("data/auricular/gb93_worklist.json"));
console.log("Built Tung/GB93 JS twins from JSON sources");
