"use strict";
/**
 * medical-release-scope.js — 哪些來源檔會上正式站,其中哪些要有核准紀錄。只在這裡分類一次。
 *
 * 2026-12-31:放行守門原本只認 knowledge-collections 登記的 20 個檔加 4 個設定檔,
 * 但 build-data.js 還讀經絡、內嵌穴位、耳穴、頭皮針、藥對等檔 —— 改那些檔不用任何紀錄就能上線。
 * validate-release-gate-coverage.js 會實際追蹤 build-data.js 讀了什麼;讀到沒分類的檔就紅燈。
 */
const { COLLECTIONS, SAFETY_COLLECTIONS } = require("./knowledge-collections.js");

/** 整檔視為安全層(入庫稽核這條路要 SOL 與臨床安全都核准)。 */
const SAFETY_EXTRA = [
  "data/config/integrative_flag_crosswalk.json",   // 決定交互提醒跳不跳
  "data/config/safety_flag_vocabulary.json",
  "data/config/avs_advice_library.json",           // 印給病人
  "data/pathology/red_flag_patterns.json",
  "data/herbs/formula_safety_flags.json",
  "data/quality/formula_hdi_review.json",          // 決定方劑交互作用句准不准印
  "data/quality/content_quality.json",             // 決定「安全暫扣」橫幅
];
/** 醫學內容;安全欄位照欄名判斷。 */
const MEDICAL_EXTRA = [
  ...["i18n_maps", "meridian_bl", "meridian_ht", "meridian_ki", "meridian_li", "meridian_lu", "meridian_si", "meridian_sp", "meridian_st",
    "professional_points", "starter_points"].map((n) => `data/acupoints/embedded/${n}.json`),
  "data/auricular/embedded/auricular_points.json",
  "data/auricular/gb93_index.json",
  "data/channels/channels_and_charts.json",
  "data/scalp/scalp_points_full.json",
  "data/tung/point_index.json",
  "data/herbs/herb_pairs.json",
  "data/config/herb_pair_relations.json",          // 相反、相惡的臨床意義
  "data/config/tcm_pattern_canon.json",            // 證候的方劑與症狀
  "data/clinical_cases/outcome_metrics.json",      // 量表判讀
];
/** 會被讀進網站、但不含臨床主張的檔。每個都要寫理由。 */
const NOT_MEDICAL = {
  "data/audits/missing_report.json": "建庫進度統計",
  "data/auricular/gb93_worklist.json": "待查證代碼清單,檔內寫明不是臨床記錄",
  "data/config/adverse_event_vocabulary.json": "只有名稱",
  "data/config/clinic_profile.json": "診所名稱與聯絡欄",
  "data/config/cloudtcm_ref_map.json": "外部網頁連結對照",
  "data/config/comparison_group_vocabulary.json": "只有名稱",
  "data/config/condition_category_vocabulary.json": "只有名稱",
  "data/config/demographic_vocabulary.json": "只有名稱",
  "data/config/exposure_vocabulary.json": "只有名稱",
  "data/config/formula_tag_glossary.json": "短標籤中英對照",
  "data/config/lifestyle_factor_vocabulary.json": "只有名稱",
  "data/config/modality_vocabulary.json": "只有名稱",
  "data/config/modern_application_vocabulary.json": "標籤名稱對照",
  "data/config/pattern_alias_map.json": "舊代號對照",
  "data/config/pattern_family_vocabulary.json": "只有名稱",
  "data/config/point_category_vocabulary.json": "只有名稱",
  "data/config/relation_registry.json": "欄位關聯定義",
  "data/config/supplement_category_vocabulary.json": "只有名稱",
  "data/config/symptom_taxonomy.json": "分類名稱與連結",
  "data/config/tcm_disease_taxonomy.json": "分類名稱",
  "data/config/ui_config.json": "畫面設定",
  "data/exams/board_tags.json": "考綱標記(產生檔)",
  "data/exams/school_exam_scope.json": "考試範圍分類",
  "data/imports/cloudtcm/herb_url_map.json": "外部網頁連結對照",
  "data/pathology/cloudtcm_disease_categories.json": "外部分類名稱",
  "data/pathology/cloudtcm_disease_entries.json": "外部條目名稱與連結",
  "data/sources/cloudtcm_point_map.json": "外部網頁連結對照",
  "data/sources/source_registry.json": "來源書目",
};
/** 核准檔本身就是紀錄。 */
const NOT_MEDICAL_DIRS = { "data/ingest/approvals/": "核准檔,就是紀錄本身" };

const PROTECTED = new Set([...Object.values(COLLECTIONS).map((c) => c.file), ...SAFETY_EXTRA, ...MEDICAL_EXTRA]);
const SAFETY_FILES = new Set([...SAFETY_EXTRA, ...[...SAFETY_COLLECTIONS].map((n) => COLLECTIONS[n].file)]);
const classify = (f) => PROTECTED.has(f) ? "protected"
  : NOT_MEDICAL[f] || Object.keys(NOT_MEDICAL_DIRS).some((d) => f.startsWith(d)) ? "not_medical" : null;

module.exports = { PROTECTED, SAFETY_FILES, NOT_MEDICAL, classify };
