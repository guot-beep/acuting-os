#!/usr/bin/env node
"use strict";
/**
 * audit-c6-lib.js — C6 稽核工具共用底層(唯讀)。
 *
 * 範圍從 scripts/lib/knowledge-collections.js 的登記表取得,不在這裡重抄集合名單。
 * 這裡只放:載入、文字判斷、欄位分類、穩定的問題編號。
 *
 * 保證:不連網、不寫 canonical、不讀病例(data/clinical_cases)、同一份輸入永遠產生同一份輸出(沒有時間戳)。
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const REGISTRY = require("./lib/knowledge-collections.js");

const ROOT = path.resolve(__dirname, "..");
const SEVERITY_ORDER = ["critical", "high", "medium", "low", "info"];

const readJson = (rel, root = ROOT) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
const idOf = (r) => (r && (r.id || r.code)) || null;

function rowsOf(json, key) {
  if (key && json && Array.isArray(json[key])) return json[key];
  if (Array.isArray(json)) return json;
  const arr = Object.values(json || {}).find((v) => Array.isArray(v) && v.length && typeof v[0] === "object");
  return arr || [];
}

/** 依登記表載入全部集合。解析到 0 筆一律丟錯:抽 0 筆時每條「查不到」都會成立。 */
function loadCollections(root = ROOT) {
  const out = {};
  for (const [name, c] of Object.entries(REGISTRY.COLLECTIONS)) {
    const records = rowsOf(readJson(c.file, root), c.key).filter((r) => r && typeof r === "object");
    if (!records.length) throw new Error(`集合 ${name}(${c.file})讀到 0 筆,停止:0 筆會讓所有檢查假通過或假失敗`);
    out[name] = { name, file: c.file, records };
  }
  return out;
}

const fingerprint = (collections) => {
  const h = crypto.createHash("sha256");
  for (const k of Object.keys(collections).sort()) h.update(k).update(JSON.stringify(collections[k].records));
  return h.digest("hex").slice(0, 16);
};

const isDeprecated = (r) => /^(deprecated|retired|withdrawn)$/.test(String((r && r.review_status) || ""));
const isEmpty = (v) =>
  v === null || v === undefined || (typeof v === "string" && !v.trim()) ||
  (Array.isArray(v) && !v.some((x) => !isEmpty(x))) ||
  (typeof v === "object" && !Array.isArray(v) && !Object.values(v).some((x) => !isEmpty(x)));

const CJK = /[\u3400-\u9fff]/;
const cjkCount = (s) => (String(s).match(/[\u3400-\u9fff]/g) || []).length;
const wordCount = (s) => (String(s).match(/[A-Za-z]{2,}/g) || []).length;

/** 攤平成 [路徑, 字串]。 */
function* strings(v, p = "") {
  if (typeof v === "string") { if (v.trim()) yield [p, v]; }
  else if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) yield* strings(v[i], `${p}[${i}]`); }
  else if (v && typeof v === "object") { for (const k of Object.keys(v)) yield* strings(v[k], p ? `${p}.${k}` : k); }
}
const textOf = (v) => [...strings(v)].map((x) => x[1]).join("\n");

/**
 * 「被挖空的英文」:中文被逐字刪掉後剩下的標點殘骸,例如「： ， ， 100-200 。」。
 * 判準:連續兩個以上沒有字隔開的標點,且標點數多於英文單字數。單純短句(LU7, LI4.)不會中。
 */
function isHollowEnglish(s) {
  const t = String(s || "");
  if (!t.trim()) return false;
  const runs = (t.match(/[，。、；：,.;:（）()+]\s*[，。、；：,;:（）]/g) || []).length;
  const punct = (t.match(/[，。、；：,.;:+（）()]/g) || []).length;
  return runs >= 2 && punct > wordCount(t);
}

/* ---- 欄位分類 ------------------------------------------------------------------ */
/**
 * 必填清單取自 docs/*_CARD_TEMPLATE.md 標「必」的區塊。一格裡的陣列 = 任一有值就算有(渲染端本來就是 A || B)。
 * 登記表有、這裡沒有的集合 → 缺的欄位一律 unknown,不替它猜。
 */
const REQUIRED = {
  herbs: ["name_zh", "name_en", "pinyin", ["category", "category_zh"], ["properties_taste_temp", "taste_temperature_zh", "tcm_properties"], ["channels_zh", "channels_entered"], ["dosage", "dosage_g"], "functions_zh", "actions_en", "indications_zh", ["contraindications_zh", "safety_info"], ["cautions_zh", "safety_info"], "clinical_use_note", "field_sources"],
  formulas: ["name_zh", "name_en", "pinyin", "source_classic", ["category", "category_zh"], "composition", "actions_zh", "actions_en", "pattern_indications_zh", "pattern_indications_en", ["tongue_zh"], ["pulse_zh"], "symptoms_zh", ["applications_zh", "modern_applications_zh", "treats_zh"], ["contraindications_zh", "cautions_zh"], "field_sources"],
  conditions: ["name_zh", "name_en", "category", "summary_zh", "summary_en", ["red_flags_zh", "red_flag_refs"], ["red_flags_en", "red_flag_refs"], "western_pathology_zh", "western_pathology_en", "related_patterns", "field_sources"],
  patterns: ["name_zh", "name_en", ["key_signs_zh", "key_manifestations_zh"], ["key_signs_en", "key_manifestations_en"], "tongue_zh", "pulse_zh", "mechanism_zh", "mechanism_en", "treatment_principle_zh", "treatment_principle_en", "differential_patterns", "sources"],
  pattern_registry: ["name_zh", "name_en", "level", "system"],
  tcm_diseases: ["name_zh", "name_en", "pinyin", "taxonomy_id", "definition_zh", "definition_en", "etiology_zh", "etiology_en", "pathomechanism_zh", "pathomechanism_en", "key_manifestations_zh", "key_manifestations_en", "related_patterns"],
  red_flags: ["entity_id", "trigger_zh", "trigger_en", "tier", "evidence"],
  symptoms: ["name_zh", "name_en", "taxonomy_ids", "primary_mode", "definition_zh", "definition_en", "inquiry_zh", "inquiry_en", "differentiation_zh", "differentiation_en", "safety_review_status", "sources"],
  drugs: ["name_zh", "name_en", "drugclass_id", "drugsystem_ids", "mechanism_zh", "mechanism_en", "indications_zh", "indications_en", "contraindications_zh", "contraindications_en", ["adverse_effects_zh", "serious_adverse_effects_zh"], ["adverse_effects_en", "serious_adverse_effects_en"], ["warnings_en", "boxed_warning_en"], ["warnings_zh", "boxed_warning_zh"], "dailymed_setid", "field_sources"],
  drug_classes: ["name_zh", "name_en", "drugsystem_ids", "mechanism_overview_en", "mechanism_overview_zh", "representative_drug_ids"],
  drug_targets: ["name_zh", "name_en", ["location_en", "mechanism_note_en", "description_en"]],
  drug_systems: ["name_zh", "name_en"],
  exams: ["name_zh", "name_en", "screens_for_en", "screens_for_zh", "procedure_en", "procedure_zh", "positive_finding_en", "positive_finding_zh", "limitations_en", "limitations_zh", "supports_condition_ids", "field_sources"],
  comparisons: ["title_zh", "title_en", "compares", "dimensions", "cells"],
  extra_points: ["nameZh", "nameEn", "location", "locationEn", "functions", "functionsEn", "needling", "needlingEn", "cautions", "cautionsEn", ["anatomyZh"], ["pointIdentityZh"]],
  acupoints: ["name_zh", "name_en", "pinyin", "location_zh", "location_en", "acumethod_zh", "acumethod_en", ["contraindications", "cautions_zh", "cautions"], "cautions_en", "functions_zh", "functions_en", "indications_zh", "indications_en", "point_identity_zh", "exam_pearl", "anatomy_zh", "anatomy_en", "combine_points_zh", "combine_points_en"],
};

/** 有「刻意留空」證據的欄位。回傳原因字串或 null。沒有證據就不准說是刻意。 */
function withheldReason(coll, r, field) {
  if (coll === "conditions" && field === "related_patterns" && /context|文件情境/i.test(`${r.name_en} ${r.name_zh}`)) return "文件情境卡:只供辨識與轉介,不做辨證";
  if (coll === "drugs" && /warnings|boxed/.test(field) && (r.boxed_warning_checked_note_zh || r.gap_note_zh)) return "已查標籤並留說明(boxed_warning_checked_note_zh / gap_note_zh)";
  if (r.gap_note_zh && /mechanism|adverse|location/.test(field)) return "gap_note_zh 說明來源不足";
  if (coll === "symptoms" && r.safety_review_status === "no_specific_red_flags_identified" && /red_flags/.test(field)) return "查過,沒有本症特有紅旗";
  if (coll === "comparisons" && field === "cells" && r.type === "formula_comparison") return "COMPARISON 模板 §0:owner-only 骨架,AI 不准填格子";
  if (coll === "formulas" && r.needs_fill && field === "composition") return "needs_fill 標明待來源";
  if (coll === "exams" && field === "supports_condition_ids") return null;
  return null;
}
function notApplicable(coll, r, field) {
  if (coll === "pattern_registry") return false;
  if (coll === "patterns" && /tongue|pulse|key_signs|mechanism|treatment/.test(field) && r.level === "category") return true;
  if (coll === "conditions" && field === "related_patterns" && r.review_status === "skeleton") return false;
  return false;
}

/** present / required_missing / optional_missing / intentionally_withheld / not_applicable / deprecated / unknown */
function classifyField(coll, record, spec) {
  const fields = Array.isArray(spec) ? spec : [spec];
  if (isDeprecated(record)) return "deprecated";
  if (fields.some((f) => !isEmpty(record[f]))) return "present";
  if (fields.some((f) => withheldReason(coll, record, f))) return "intentionally_withheld";
  if (fields.some((f) => notApplicable(coll, record, f))) return "not_applicable";
  const req = REQUIRED[coll];
  if (!req) return "unknown";
  const inReq = req.some((s) => (Array.isArray(s) ? s : [s]).some((f) => fields.includes(f)));
  return inReq ? "required_missing" : "optional_missing";
}

/* ---- 問題編號 ------------------------------------------------------------------ */
/** 編號只由「規則 + 集合 + 記錄 + 欄位 + 區別值」決定:內容改寫、順序改變都不會換號。 */
function issueId(rule, collection, recordId, field, discriminator = "") {
  const h = crypto.createHash("sha1").update([rule, collection, recordId, field, discriminator].join("\u0001")).digest("hex");
  return `C6-${rule}-${h.slice(0, 8)}`;
}
function makeIssue(o) {
  if (!SEVERITY_ORDER.includes(o.severity)) throw new Error(`未知嚴重度 ${o.severity}`);
  return { issue_id: issueId(o.rule, o.collection, o.record_id, o.field, o.discriminator || ""), rule: o.rule, severity: o.severity, collection: o.collection, record_id: o.record_id, field: o.field, message_zh: o.message_zh, evidence: o.evidence || null, locator: o.locator || null, ...(o.extra || {}) };
}
const sortIssues = (list) => list.slice().sort((a, b) =>
  SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
  (a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : 0) ||
  (String(a.record_id) < String(b.record_id) ? -1 : String(a.record_id) > String(b.record_id) ? 1 : 0) ||
  (a.issue_id < b.issue_id ? -1 : a.issue_id > b.issue_id ? 1 : 0));
const countBy = (list, f) => {
  const m = {};
  for (const x of list) { const k = f(x); m[k] = (m[k] || 0) + 1; }
  return Object.fromEntries(Object.entries(m).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
};
const clip = (s, n = 160) => { const t = String(s).replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };

/* ---- 既有工單對照 -------------------------------------------------------------- */
/**
 * 審核佇列裡每個 patch 的 (record_id, field)。用本機 git 物件讀 head_sha,不連網。
 * 讀不到的 patch 列進 unreadable,不當成「沒有工單」。
 */
function loadTickets(root = ROOT) {
  const { execFileSync } = require("child_process");
  const git = (args) => execFileSync("git", args, { cwd: root, maxBuffer: 1 << 29, stdio: ["ignore", "pipe", "ignore"] }).toString("utf8");
  const queue = readJson("data/ingest/review_queue.json", root).packages;
  const byRecord = new Map(); const unreadable = []; let items = 0;
  const heads = [...new Set(queue.map((p) => p.head_sha).filter(Boolean))];
  /** 轉換稿有時放在別包的分支(例:P13 第一批在 p12-atomic),或已在 main;先找自己的,再找其他登記過的分支,最後找工作目錄。 */
  const readPatch = (p, f) => {
    const rel = `${p.staging_dir || "data/staging"}/${f}`;
    for (const sha of [p.head_sha, ...heads].filter(Boolean)) { try { return JSON.parse(git(["show", `${sha}:${rel}`])); } catch (_) { /* 換下一個 */ } }
    return readJson(rel, root);
  };
  for (const p of queue) {
    for (const f of (p.gate && p.gate.patch_files) || []) {
      try {
        for (const it of readPatch(p, f).items || []) {
          items++;
          const id = it.record_id || (it.record && idOf(it.record));
          if (!byRecord.has(id)) byRecord.set(id, []);
          byRecord.get(id).push({ package_id: p.package_id, op: it.op, field: String(it.field || ""), text: textOf(it.value === undefined ? it.record : it.value) });
        }
      } catch (_) { unreadable.push(`${p.package_id}:${f}`); }
    }
  }
  return { byRecord, unreadable, items, packages: queue.length };
}

/** 命令列共用:--json 印 JSON、--out <檔> 寫檔(只准寫 data/staging/c6_knowledge_integrity/ 或 repo 外)。 */
function emit(report, renderText, argv = process.argv.slice(2)) {
  const at = argv.indexOf("--out");
  if (at >= 0) {
    const target = path.resolve(argv[at + 1] || "");
    const allowed = path.join(ROOT, "data", "staging", "c6_knowledge_integrity") + path.sep;
    if (target.startsWith(ROOT + path.sep) && !target.startsWith(allowed)) throw new Error("--out 在 repo 內只准寫 data/staging/c6_knowledge_integrity/");
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `${JSON.stringify(report, null, 1)}\n`);
  }
  if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(report, null, 1)}\n`);
  else process.stdout.write(`${renderText(report)}\n`);
}

module.exports = { ROOT, REGISTRY, REQUIRED, SEVERITY_ORDER, CJK, readJson, rowsOf, idOf, loadCollections, fingerprint, isDeprecated, isEmpty, cjkCount, wordCount, strings, textOf, isHollowEnglish, classifyField, withheldReason, issueId, makeIssue, sortIssues, countBy, clip, loadTickets, emit };
