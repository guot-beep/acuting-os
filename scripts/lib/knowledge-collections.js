"use strict";
/**
 * knowledge-collections.js — 知識批次整合(knowledge-ingest.js)用的集合登記表。
 *
 * 一個 id 屬於哪個檔、記錄放在哪個陣列,只在這裡寫一次。研究包不寫檔名,只寫 id;
 * 引擎依 id 前綴找集合(跟 app.js learningRefExists 同一個想法)。
 * 同一前綴出現在兩個檔(pattern.* 在 pattern_library 與 pattern_registry)時,
 * 預設落在 primary 那個;要寫另一個,item 要明寫 collection。
 *
 * 新領域(理學檢查、影像、衛教…)沒有正式檔之前**不登記**:引擎會擋下
 * 「collection 不存在」,而不是替它開一個新檔。開新檔是架構決定(Claude + Ting)。
 */

const COLLECTIONS = {
  herbs:            { file: "data/herbs/herb_canon_shortlist.json",         key: "records", prefixes: ["herb."] },
  formulas:         { file: "data/herbs/formulas.json",                     key: "records", prefixes: ["formula."] },
  conditions:       { file: "data/pathology/condition_canon_shortlist.json", key: "records", prefixes: ["cond."] },
  western_conditions:{ file: "data/pathology/conditions.json",              key: "records", prefixes: ["western_condition."] },
  patterns:         { file: "data/pathology/pattern_library.json",          key: "records", prefixes: ["pattern."], primary: true },
  pattern_registry: { file: "data/pathology/pattern_registry.json",         key: "records", prefixes: ["pattern."] },
  tcm_diseases:     { file: "data/pathology/tdis_registry.json",            key: "records", prefixes: ["tdis."] },
  red_flags:        { file: "data/pathology/red_flag_registry.json",        key: "records", prefixes: ["rf."] },
  symptoms:         { file: "data/symptoms/symptoms.json",                  key: "records", prefixes: ["sym."] },
  drugs:            { file: "data/pharmacology/drugs.json",                 key: "records", prefixes: ["drug."] },
  drug_classes:     { file: "data/pharmacology/drug_classes.json",          key: "records", prefixes: ["drugclass."] },
  drug_targets:     { file: "data/pharmacology/drug_targets.json",          key: "records", prefixes: ["drugtarget."] },
  drug_systems:     { file: "data/pharmacology/drug_systems.json",          key: "records", prefixes: ["drugsystem."] },
  medications:      { file: "data/medications/western_medications.json",    key: "records", prefixes: ["med."] },
  exams:            { file: "data/exams/clinical_exams.json",               key: "records", prefixes: ["exam."] },
  comparisons:      { file: "data/knowledge/comparisons.json",              key: "records", prefixes: ["cmp."] },
  extra_points:     { file: "data/acupoints/extra_points.json",             key: null,      prefixes: ["ex."] },
  acupoints:        { file: "data/acupoints/361.json",                      key: null,      pattern: /^(LU|LI|ST|SP|HT|SI|BL|KI|PC|TE|SJ|GB|LR|LV|GV|DU|CV|REN)\d+$/ },
};

/**
 * 臨床安全欄位:命中 = 高風險,要 SOL 與臨床安全兩個核准才能落庫。
 * 寧可多抓:誤判成高風險的代價是多等一個核准,漏抓的代價是未審的劑量上線。
 */
const SAFETY_FIELD_RE = /(dose|dosage|dosing|toxic|contraindicat|caution|warning|black_?box|boxed|pregnan|lactat|breastfeed|interaction|hdi|red_?flag|depth|needling|danger|acumethod|monitoring|renal_|hepatic_|mistreat|overdose|adverse|side_?effect|max_|safety|incompatib|forbidden|禁|毒)/i;

/** 這些集合整筆都視為安全層(每一欄都高風險)。 */
const SAFETY_COLLECTIONS = new Set(["red_flags"]);

/** 安全欄位的來源必須是具名、可查的類型(憲法紅線 4)。 */
const NAMED_SOURCE_TYPES = new Set([
  "pubmed", "pmc", "doi", "dailymed", "fda_label", "spl", "rxnorm", "guideline",
  "pharmacopoeia", "textbook", "classical_text", "curriculum", "board_outline", "who", "ncbi_bookshelf", "url",
]);
/** 這些永遠不算來源(AI 自己的話)。 */
const FORBIDDEN_SOURCE_TYPES = new Set(["ai", "model", "llm", "chatgpt", "gemini", "claude", "antigravity", "self", "inferred"]);

function collectionForId(id) {
  if (typeof id !== "string") return null;
  for (const [name, c] of Object.entries(COLLECTIONS)) {
    if (c.pattern && c.pattern.test(id)) return name;
  }
  const hits = Object.entries(COLLECTIONS).filter(([, c]) => (c.prefixes || []).some((p) => id.startsWith(p)));
  if (!hits.length) return null;
  const primary = hits.find(([, c]) => c.primary);
  return (primary || hits[0])[0];
}

/** 看起來像 canonical id 的字串(用來檢查關聯值是否指得到)。 */
function looksLikeId(s) {
  return typeof s === "string" && !/\s/.test(s) && collectionForId(s) !== null && s.length < 120;
}

/**
 * 欄位名看不出來、但裡面裝著安全內容的鍵。acupuncture_scope.precautions 是「什麼情況不能碰」,
 * 欄位名卻不含安全字眼;2026-12-22 之前 P13 的 142 條因此只等架構核准就能上線。
 */
const SAFETY_SUBKEY_RE = /precaution/i;

/** 物件欄位裡只准填固定詞彙的鍵。validate-condition-standard.js C12 用同一份,不各寫一次。 */
const SCOPE_EVIDENCE = new Set(["guideline", "label_derived", "course", "clinical_judgment", "unknown"]);
const SUBFIELD_ENUMS = {
  "conditions.acupuncture_scope_zh": { evidence: SCOPE_EVIDENCE },
  "conditions.acupuncture_scope_en": { evidence: SCOPE_EVIDENCE },
};

/** 陣列欄位每一格只准填這些詞(PATTERN_CARD_TEMPLATE:氣/血/津液/精的病變;熱、濕、寒是病邪,屬 pathogenic_factor_ids)。 */
const ENTRY_ENUMS = {
  "patterns.qi_blood_fluid": new Set(["qi", "blood", "fluid", "essence", "phlegm", "yin", "yang"]),
};

/** 欄位名普通、內文卻在下急症/禁忌/停藥指示:照安全層審,不能只等架構核准(P14 配穴理由寫「嚴禁局部進針」、P18 問診寫「撥打 911」)。 */
const SAFETY_TEXT_RE = new RegExp([
  "\\b(?:911|988)\\b", "急診|急诊|急症|急救|救護車|救护车|嚴禁|严禁|禁用|禁針|禁针|禁忌|忌用|慎用|停藥|停药|停用|減藥|减药|黑框|氣胸|气胸|送醫|送医|休克|自殺|自杀|自傷|致命|危及生命",
  "(?:立即|立刻|盡速|尽速|盡快|儘速|儘快)(?:就醫|就医|送|轉診|转诊|醫療|医疗|起針|導尿)", "抗凝|(?:不可|切勿|勿|避免|不宜)[^,,。;;]{0,6}(?:針|针|直刺|深刺|刺入)",
  "\\b(?:emergenc(?:y|ies)|ambulance|contraindicat\\w*|boxed|black[- ]box|do not needle|never needle|avoid needling|stop taking|discontinu\\w*|withhold|pneumothorax|anticoagula\\w*|suicid\\w*|self-harm|anaphyla\\w*|life-threatening|fatal)\\b",
  "不可(?:使用|服用|用)|不宜(?:使用|服用)|(?:孕婦|孕妇|孕期|懷孕|妊娠)[^,,。;;]{0,6}(?:不|禁|忌|慎|避)|減量|减量|停止(?:服用|用藥)|交互作用|肝毒|腎毒|肾毒|中毒|致死|\\b119\\b",
  "not for use in|(?:avoid|not)[^.;]{0,20}pregnan|reduce the dose|dose reduction|stop (?:your|the|all) (?:medic|drug)|(?:hepato|nephro|cardio|neuro)tox|interacts? with|drug interaction|do not use|poisoning|\\d\\s*(?:g|克)(?![a-z/])",
  "\\bthe ER\\b", "\\bseek (?:immediate|urgent)", "\\d\\s*(?:mg|mcg|[µμ]g|毫克|微克)(?![a-z])", "\\d\\s*(?:cun\\b|寸)",
].join("|"), "i");
/**
 * 共同照護欄寫到停藥,卻沒說由開藥醫師決定 = 超出執業範圍。「絕不可建議停用」是反過來提醒,不算。
 * 引擎與 validate-condition-standard.js C12 用同一支。
 */
const STOP_DRUG_RE = /停藥|停用|discontinu\w*|stop(?:ping)? taking/gi;
function stopsDrugWithoutPrescriber(text) {
  const s = String(text || "");
  if (/聯絡|諮詢|contact|consult/i.test(s)) return false;
  return [...s.matchAll(STOP_DRUG_RE)].some((m) => !/(?:不可|不得|不要|勿|避免|不應|never|not|don't|avoid)[^。.;;!!]{0,24}$/i.test(s.slice(0, m.index)));
}

/**
 * 有些欄位的「已查證」要靠另一本查證帳:帳裡沒有這味藥,validate-pharm-standard 會擋(P0)。
 * 研究包要把帳一起交(--evidence <file>),不能只交卡。2026-12-23:P12 的 153 張新藥卡引擎 0 擋下,落庫卻多 306 個 P0。
 */
const EVIDENCE_LEDGERS = {
  drugs: [
    { file: "data/pharmacology/dailymed_api_responses.json", when: (r) => r.dailymed_setid, ok: (r, e) => e.setid === r.dailymed_setid, need: ["drug_id", "setid", "active_ingredient", "verified_sections", "source_endpoint", "retrieved_date"] },
    { file: "data/pharmacology/medlineplus_verified_links.json", when: (r) => /^verified_/.test(r.medlineplus_url_kind || ""), ok: (r, e) => e.medlineplus_url_kind === r.medlineplus_url_kind && (e.medlineplus_url || "") === (r.medlineplus_url || ""), need: ["drug_id", "medlineplus_url_kind", "medlineplus_verified_on", "source_index_page"] },
  ],
};

/** 只有這些欄位能用 source_update;別的欄位用它等於繞過 Ting 與安全核准把正文加進去。 */
const SOURCE_FIELD_RE = /^(?:sources|field_sources|safety_review_sources|classical_refs|curriculum_refs)$/;
/** 給開發者看的註記,不能印到卡片上。 */
const INTERNAL_NOTE_RE = /\b[\w-]+\.json\b|待建錄|尚待建|pending canonical|\baligned to [a-z_]+(?:\[\d+\])?|clinical safety alignment \(\d+\)|listed on the canonical|verified consistent with|正典(?:英文|中文)卡片|\b[a-z]+_(?:zh|en)\[\d+\]|(?<=[\s\S])\bexam\.\w+\b|\bexam\.\w+\b(?=[\s\S])|\bSWCS\d\b/i;

module.exports = { stopsDrugWithoutPrescriber, EVIDENCE_LEDGERS, SOURCE_FIELD_RE, ENTRY_ENUMS, SAFETY_TEXT_RE, INTERNAL_NOTE_RE, SAFETY_SUBKEY_RE, SCOPE_EVIDENCE, SUBFIELD_ENUMS, COLLECTIONS, SAFETY_FIELD_RE, SAFETY_COLLECTIONS, NAMED_SOURCE_TYPES, FORBIDDEN_SOURCE_TYPES, collectionForId, looksLikeId };
