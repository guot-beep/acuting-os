#!/usr/bin/env node
"use strict";
/**
 * audit-c6-integrity.js — 全庫完整性稽核(唯讀)。
 *
 * 補既有工具沒看的地方,不重做它們:
 *   懸空/退役引用的「登記邊」已有 validate-relation-registry-integrity、validate-retired-id-references
 *   畫面沒讀的欄位已有 audit-dark-fields.js、report-card-slot-gaps.js(本工具只提供指令,不重算)
 * 本工具新增:全欄位引用掃描(不限登記邊)、跨卡樣板句、被挖空的英文、新舊欄位值打架、
 *   canonical ↔ generated 逐欄位比對、孤立卡、名稱與別名碰撞、逐欄位六分類缺口。
 *
 * 用法:node scripts/audit-c6-integrity.js [--json] [--out <檔>] [--worklist <RULE>]
 * 永遠 exit 0(報告,不是 gate);載入失敗或讀到 0 筆才會非 0。
 */
const L = require("./audit-c6-lib.js");
const { loadKnowledge, loadGeneratedGlobal } = require("./lib/load-knowledge.js");
const { collectionForId, looksLikeId } = L.REGISTRY;

/** 同一個內容在兩個欄位各存一份時,值必須相同。camelCase 副本自動找,這裡只列名字對不起來的。 */
const TWIN_FIELDS = { acupoints: [["chinese", "name_zh"], ["english", "name_en"]], };
const toCamel = (s) => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
/** 不是醫學內容、或本來就該逐卡相同的欄位,不查樣板。 */
const TEMPLATE_SKIP = /(source|url|status|_by$|_at$|note|hint|grade|^category|^channels|^channel_(?:zh|en)$|^meridian|region|policy|artifact|visual|diagram|evidence$|correction|tier|taxonomy|vocab|normalization|provenance|basis|citations|links$|name|^type$|specific|clinical_attributes|label|dosage|safety_review|tags|population|action_tier|^origin$|migrated|entity_type|exam_rating|clinical_frequency|image_url|composition|^modern_functions|^modern_pharm|^actions|^functions|^treats|^modern_disease|^modern_app|^indications|^patterns|^condition_|ba_fa|course_level|_flags$|related_|_ids$|^pattern_|cloudtcm_detail|study_|herb_formulas)/i;

function auditDuplicates(cols) {
  const out = [];
  for (const [coll, { records }] of Object.entries(cols)) {
    const seen = new Map(); const names = new Map();
    for (const r of records) {
      const id = L.idOf(r);
      if (!id) { out.push({ rule: "MISSING_ID", severity: "high", collection: coll, record_id: "(無 id)", field: "id", discriminator: L.clip(JSON.stringify(r), 60), message_zh: "記錄沒有 id" }); continue; }
      if (seen.has(id)) out.push({ rule: "DUP_ID", severity: "critical", collection: coll, record_id: id, field: "id", message_zh: "同一集合內 id 重複" });
      seen.set(id, 1);
      if (L.isDeprecated(r)) continue;
      const add = (term, kind) => {
        const k = String(term || "").trim().toLowerCase();
        if (k.length < 2) return;
        if (!names.has(k)) names.set(k, new Map());
        const m = names.get(k); if (!m.has(id) || kind === "name") m.set(id, kind);
      };
      add(r.name_zh || r.nameZh || r.title_zh, "name"); add(r.name_en || r.nameEn || r.title_en, "name");
      for (const a of [].concat(r.aliases_zh || [], r.aliases_en || [], r.aliases || [], r.otherNamesZh || [])) if (typeof a === "string") add(a, "alias");
    }
    for (const [term, m] of [...names].sort()) {
      if (m.size < 2) continue;
      const kinds = [...m.values()]; const ids = [...m.keys()].sort();
      const nn = kinds.filter((k) => k === "name").length;
      out.push({ rule: "NAME_COLLISION", severity: nn > 1 ? "medium" : "low", collection: coll, record_id: ids[0], field: "name/aliases", discriminator: `${term}|${ids.join(",")}`, message_zh: `「${term}」同時指向 ${ids.length} 張卡:${ids.join("、")}(${nn > 1 ? "正名相同" : nn ? "一邊是正名、一邊是別名" : "都是別名"})` });
    }
  }
  return out;
}

/** 分類詞彙的 id(sym.pain 這類)跟卡片 id 同前綴,但不是卡片;解析得到就不算懸空。 */
function vocabularyIds() {
  const ids = new Set();
  for (const f of ["data/config/symptom_taxonomy.json", "data/config/tcm_disease_taxonomy.json"]) for (const [p, s] of L.strings(L.readJson(f))) if (/(^|\.)id$/.test(p)) ids.add(s);
  return ids;
}
function auditReferences(cols, vocab = vocabularyIds()) {
  const index = new Map(); const dep = new Set(); const out = [];
  const inDeg = new Map(); const outDeg = new Map();
  for (const { records } of Object.values(cols)) for (const r of records) { const id = L.idOf(r); if (id) { index.set(id, r); } }
  for (const [id, r] of index) if (L.isDeprecated(r)) dep.add(id);
  // pattern.* 同時在 library 與 registry:兩邊有一邊現行就不算退役
  for (const { records } of Object.values(cols)) for (const r of records) if (!L.isDeprecated(r)) dep.delete(L.idOf(r));
  let refs = 0;
  for (const [coll, { records }] of Object.entries(cols)) for (const r of records) {
    const id = L.idOf(r);
    for (const [p, s] of L.strings(r)) {
      const root = p.split(/[.[]/)[0];
      if (/^(id|code|display_code|legacy_ids|migrated_from|supersedes|import_artifacts|field_sources|deprecated_note_zh|name_history|acupoint_code_normalization)$/.test(root)) continue;
      const v = s.trim();
      if (v === id || !looksLikeId(v)) continue;
      const target = collectionForId(v); refs++;
      if (!index.has(v) && vocab.has(v)) continue;
      if (index.has(v)) {
        outDeg.set(id, (outDeg.get(id) || 0) + 1); inDeg.set(v, (inDeg.get(v) || 0) + 1);
        if (dep.has(v) && !L.isDeprecated(r) && !(coll === "formulas" && root === "composition")) out.push({ rule: "REF_RETIRED", severity: "high", collection: coll, record_id: id, field: p, discriminator: v, message_zh: `指向退役卡 ${v}` });
        continue;
      }
      if (L.isDeprecated(r)) continue;
      out.push({ rule: "REF_BROKEN", severity: "medium", collection: coll, record_id: id, field: p, discriminator: v, message_zh: `指向不存在的 ${target} id:${v}` });
    }
  }
  return { issues: out, inDeg, outDeg, refs, index };
}

/** 引用欄位的類型:用同欄位最常見的目標集合當基準,少數派(<5%)列待查。 */
function auditReferenceTypes(cols, index) {
  const stat = new Map();
  for (const [coll, { records }] of Object.entries(cols)) for (const r of records) for (const k of Object.keys(r)) {
    if (!/(_ids?|_refs|related_|typical_|compares|points_to|members|member_of|develops_into)/.test(k) || /import_artifacts|legacy/.test(k)) continue;
    for (const [, s] of L.strings(r[k])) { if (!index.has(s)) continue; const key = `${coll}.${k}`; if (!stat.has(key)) stat.set(key, []); stat.get(key).push([L.idOf(r), s, L.REGISTRY.collectionForId(s)]); }
  }
  const out = [];
  for (const [key, list] of stat) {
    const c = L.countBy(list, (x) => x[2]); const total = list.length;
    if (total < 20) continue;
    for (const [id, target, t] of list) if (c[t] / total < 0.05) out.push({ rule: "REF_WRONG_TYPE", severity: "medium", collection: key.split(".")[0], record_id: id, field: key.split(".")[1], discriminator: target, message_zh: `這個欄位通常指向 ${Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]},這裡指向 ${t}:${target}` });
  }
  return out;
}

function auditOrphans(cols, inDeg, outDeg) {
  const out = [];
  for (const coll of ["conditions", "symptoms", "patterns", "tcm_diseases", "herbs", "formulas", "exams", "drugs", "drug_classes", "drug_targets", "acupoints", "extra_points", "comparisons", "red_flags"]) {
    if (!cols[coll]) continue;
    for (const r of cols[coll].records) {
      const id = L.idOf(r); if (L.isDeprecated(r)) continue;
      const i = inDeg.get(id) || 0, o = outDeg.get(id) || 0;
      if (!i && !o) out.push({ rule: "ORPHAN", severity: coll === "exams" ? "medium" : "low", collection: coll, record_id: id, field: "(relations)", message_zh: "沒有任何關聯進出:只能靠搜尋或清單找到" });
    }
  }
  return out;
}

const normSentence = (s) => s.replace(/[\s「」『』"'()()【】*★⚠️\-–—、,,.:;;:]/g, "").toLowerCase();
/** 把記錄自己的名字與代碼換成 ◯:「Course of ◯ in classic verse.」換了名字也還是同一句樣板。 */
function maskNames(r) {
  const names = [r.name_zh, r.name_en, r.nameZh, r.nameEn, r.pinyin, r.code, r.chinese, r.english].filter((x) => typeof x === "string" && x.length > 1).sort((a, b) => b.length - a.length);
  return (s) => names.reduce((t, n) => (/^[A-Za-z0-9 ]+$/.test(n) ? t.replace(new RegExp(`\\b${n.replace(/ /g, "\\s?")}\\b`, "gi"), "◯") : t.split(n).join("◯")), s);
}
/** 跨卡樣板句:同一句(正規化後中文 ≥ 14、英文 ≥ 40 字元;短的是標籤詞彙,本來就會重複)出現在同集合同欄位 ≥ min 張卡。 */
function auditTemplates(cols, min = 10) {
  const out = []; const clusters = [];
  for (const [coll, { records }] of Object.entries(cols)) {
    if (coll === "pattern_registry") continue;
    const map = new Map();
    for (const r of records) {
      if (L.isDeprecated(r)) continue; const id = L.idOf(r); const mask = maskNames(r);
      for (const [p, s0] of L.strings(r)) {
        const s = s0; const root = p.split(/[.[]/)[0];
        if (TEMPLATE_SKIP.test(root) || /source|url|evidence|direction/i.test(p.split(".").pop())) continue;
        if (toCamel(root) === root && /[A-Z]/.test(root) && coll === "acupoints") continue; // camelCase 副本不重複計
        for (const sent of s.split(/[。\n;;]|\.\s/)) {
          const n = normSentence(sent.length < 400 ? mask(sent) : sent); if (n.length < (L.CJK.test(n) ? 14 : 40) || L.isHollowEnglish(sent)) continue;
          const key = `${root}\u0001${n}`;
          if (!map.has(key)) map.set(key, { field: root, sample: sent.trim(), ids: new Set() });
          map.get(key).ids.add(id);
        }
      }
    }
    for (const c of map.values()) if (c.ids.size >= min) clusters.push({ collection: coll, field: c.field, sample: L.clip(c.sample, 200), count: c.ids.size, ids: [...c.ids].sort() });
  }
  clusters.sort((a, b) => b.count - a.count || (a.sample < b.sample ? -1 : 1));
  for (const c of clusters) {
    const safety = L.REGISTRY.SAFETY_FIELD_RE.test(c.field);
    out.push({ rule: "TEMPLATE", severity: safety && c.count >= 30 ? "high" : c.count >= 30 ? "medium" : "low", collection: c.collection, record_id: `(${c.count} 張)`, field: c.field, discriminator: normSentence(c.sample), message_zh: `同一句出現在 ${c.count} 張卡${safety ? "(安全欄位)" : ""}`, evidence: c.sample, extra: { affected_count: c.count, affected_sample: c.ids.slice(0, 12) } });
  }
  return out;
}

/** 登記表沒有、但打包檔裡有中英內容的集合(經絡、耳穴、頭皮針…)。小集合用比例判樣板:≥3 筆且 ≥25%。 */
function auditUnregistered(bundle, list) {
  const out = [];
  for (const { bundle_key: k } of list) {
    if (/ocabulary|^cloudtcm|^boardTags|^tcmPatternCanon|^outcomeMetrics/.test(k)) continue;
    const v = bundle[k]; const records = (Array.isArray(v) ? v : v.records).map((r) => ({ ...r }));
    out.push(...auditTemplates({ [`bundle:${k}`]: { records } }, Math.max(3, Math.ceil(records.length * 0.25))).map((i) => ({ ...i, severity: /_en$|En$/.test(i.field) && i.extra.affected_count >= records.length * 0.5 ? "medium" : "low", message_zh: `${i.message_zh}(共 ${records.length} 筆)` })));
  }
  return out;
}
function pairOf(k, r) {
  if (/_zh$/.test(k)) return k.replace(/_zh$/, "_en");
  if (/Zh$/.test(k)) return k.replace(/Zh$/, "En");
  if (/ZhList$/.test(k)) return k.replace(/ZhList$/, "EnList");
  return null;
}
const BI_SKIP = /note|song|classical|tier|pinyin|source|artifact|rhyme|review|diagram|^alias|^other_?names/i;
/** 英文側欄名不是「換尾碼」就能猜到的:沿用正式庫的實際配對,缺了才算缺。 */
const ALT_EN = { herbs: { functions_zh: ["actions_en"], category_zh: ["category", "category_en"], channels_zh: ["channels_en"] }, acupoints: { cautions_en: ["contraindications", "cautions"], pointIdentityZh: ["point_identity_en"] } };
function auditBilingual(cols) {
  const out = []; const oneSided = new Map(); const hollow = new Map();
  for (const [coll, { records }] of Object.entries(cols)) {
    const fields = new Set(); for (const r of records) for (const k of Object.keys(r)) fields.add(k);
    for (const r of records) {
      if (L.isDeprecated(r)) continue; const id = L.idOf(r);
      for (const k of Object.keys(r)) {
        if (/(_en|En|EnList)$/.test(k)) {
          const t = L.textOf(r[k]);
          if (L.isHollowEnglish(t)) { const key = `${coll}|${k}`; if (!hollow.has(key)) hollow.set(key, []); hollow.get(key).push([id, t]); }
          else if (L.cjkCount(t) > 12 && L.cjkCount(t) > L.wordCount(t)) out.push({ rule: "CJK_IN_EN", severity: "medium", collection: coll, record_id: id, field: k, message_zh: "英文欄主要是中文", evidence: L.clip(t, 120) });
        }
        const e = pairOf(k, r); if (!e || BI_SKIP.test(k) || !fields.has(e)) continue;
        const za = r[k], ea = r[e]; const zEmpty = L.isEmpty(za), eEmpty = L.isEmpty(ea);
        if (zEmpty !== eEmpty) {
          const alt = (ALT_EN[coll] || {})[zEmpty ? e : k] || [];
          if (alt.some((f) => !L.isEmpty(r[f]))) continue;
          const key = `${coll}|${zEmpty ? e : k}|${zEmpty ? "zh" : "en"}`;
          if (!oneSided.has(key)) oneSided.set(key, []); oneSided.get(key).push(id);
        } else if (!zEmpty && Array.isArray(za) && Array.isArray(ea) && za.length !== ea.length)
          out.push({ rule: "BI_LENGTH", severity: coll === "acupoints" && k === "cautions_zh" ? "low" : "medium", collection: coll, record_id: id, field: k, message_zh: `中英陣列長度不同(${za.length} vs ${ea.length})` });
      }
    }
  }
  for (const [key, list] of [...hollow].sort()) {
    const [coll, field] = key.split("|");
    out.push({ rule: "HOLLOW_EN", severity: "high", collection: coll, record_id: `(${list.length} 張)`, field, message_zh: `${list.length} 張卡的英文欄只剩標點殘骸(中文被逐字刪掉後留下的)`, evidence: `${list[0][0]}: ${L.clip(list[0][1], 120)}`, extra: { affected_count: list.length, affected_ids: list.map((x) => x[0]).sort() } });
  }
  for (const [key, ids] of [...oneSided].sort()) {
    const [coll, field, miss] = key.split("|"); const safety = L.REGISTRY.SAFETY_FIELD_RE.test(field);
    out.push({ rule: "BI_ONE_SIDED", severity: safety ? "high" : ids.length >= 20 ? "medium" : "low", collection: coll, record_id: `(${ids.length} 張)`, field, discriminator: miss, message_zh: `${ids.length} 張卡只有${miss === "en" ? "中" : "英"}文,缺${miss === "en" ? "英" : "中"}文${safety ? "(安全欄位)" : ""}`, extra: { affected_count: ids.length, affected_sample: ids.slice().sort().slice(0, 12) } });
  }
  return out;
}

/** 缺字的英文句:字還在一些,但標點前面沒有字(「Located at ; , 12 artery veinbranch」)。整段只剩標點的歸 HOLLOW_EN。 */
const orphanPunct = (s) => (String(s).match(/(?:^|[\s;,.:(（])[;,:](?=\s|$)|\s\.(?=\s|$)|（\s*）|\(\s*\)/g) || []).length;
/** 同一張卡裡,不同的中文標籤翻成同一個英文(「消腫 / 活絡 / 下血」全是 TCM Action)。 */
function auditEnglishDamage(cols) {
  const out = []; const broken = new Map(), collapsed = new Map(); const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  for (const [coll, { records }] of Object.entries(cols)) for (const r of records) {
    if (L.isDeprecated(r)) continue; const id = L.idOf(r);
    for (const k of Object.keys(r)) {
      if (/_en$/.test(k)) { const t = L.textOf(r[k]); if (!L.isHollowEnglish(t) && orphanPunct(t) >= 3) push(broken, `${coll}|${k}`, [id, t]); }
      const zk = k.replace(/_en$/, "_zh"); if (!/_en$/.test(k) || !Array.isArray(r[k]) || !Array.isArray(r[zk]) || r[k].length !== r[zk].length) continue;
      const m = new Map(); r[k].forEach((e, i) => { if (typeof e === "string" && typeof r[zk][i] === "string") push(m, e.trim(), r[zk][i].trim()); });
      for (const [e, zs] of m) if (new Set(zs).size >= 3) push(collapsed, `${coll}|${k}|${e}`, [id, `${[...new Set(zs)].join("、")} → ${e}`]);
    }
  }
  const emitAll = (m, rule, sev, msg) => { for (const [key, l] of [...m].sort()) { const [coll, field, disc] = key.split("|"); if (l.length < (disc ? 10 : 3)) continue; out.push({ rule, severity: sev, collection: coll, record_id: `(${l.length} 張)`, field, discriminator: disc || "", message_zh: `${l.length} 張卡${msg}`, evidence: `${l[0][0]}: ${L.clip(l[0][1], 140)}`, extra: { affected_count: l.length, affected_ids: l.map((x) => x[0]).sort() } }); } };
  emitAll(broken, "BROKEN_EN", "medium", "的英文句子缺字(標點前面沒有字)"); emitAll(collapsed, "EN_LABEL_COLLAPSED", "medium", "把 3 個以上不同的中文標籤印成同一個英文");
  return out;
}
function auditTwins(cols) {
  const out = [];
  for (const [coll, { records }] of Object.entries(cols)) for (const r of records) {
    if (L.isDeprecated(r)) continue;
    const pairs = (TWIN_FIELDS[coll] || []).slice();
    for (const k of Object.keys(r)) { const c = toCamel(k); if (c !== k && c in r) pairs.push([k, c]); }
    for (const [a, b] of pairs) {
      if (L.isEmpty(r[a]) || L.isEmpty(r[b]) || JSON.stringify(r[a]) === JSON.stringify(r[b])) continue;
      out.push({ rule: "TWIN_CONFLICT", severity: /status/i.test(a) ? "low" : "medium", collection: coll, record_id: L.idOf(r), field: `${a} ≠ ${b}`, message_zh: "同一內容存兩份而且不一樣", evidence: `${L.clip(JSON.stringify(r[a]), 80)} ｜ ${L.clip(JSON.stringify(r[b]), 80)}` });
    }
  }
  return out;
}

/** canonical ↔ generated。bundle 裡哪個陣列對應哪個集合,用 id 重疊自動配對,不寫死。 */
function auditGenerated(cols, bundle) {
  const out = []; const mapping = {}; const unregistered = [];
  const arrays = Object.entries(bundle).map(([k, v]) => [k, Array.isArray(v) ? v : v && v.records]).filter(([, v]) => Array.isArray(v) && v.length && typeof v[0] === "object" && L.idOf(v[0]));
  const used = new Set();
  for (const [coll, { records }] of Object.entries(cols)) {
    const ids = new Set(records.map(L.idOf)); let best = null;
    for (const [k, arr] of arrays) {
      const hit = arr.filter((x) => ids.has(L.idOf(x))).length;
      const shape = Object.keys(arr[0]).filter((f) => f in records[0]).length;
      if (hit / arr.length > 0.5 && hit / ids.size > 0.3 && (!best || shape > best[2])) best = [k, arr, shape];
    }
    if (!best) { out.push({ rule: "NOT_IN_BUNDLE", severity: "info", collection: coll, record_id: "(整個集合)", field: "-", message_zh: "打包檔裡找不到對應陣列(可能刻意不上畫面)" }); continue; }
    mapping[coll] = best[0]; used.add(best[0]);
    const gen = new Map(best[1].map((x) => [L.idOf(x), x])); const missingField = new Map(); const diff = new Map();
    for (const r of records) {
      const g = gen.get(L.idOf(r));
      if (!g) { if (!L.isDeprecated(r)) out.push({ rule: "GEN_MISSING", severity: "high", collection: coll, record_id: L.idOf(r), field: "-", message_zh: "正式資料有這張卡,打包檔沒有" }); continue; }
      for (const k of Object.keys(r)) {
        if (L.isEmpty(r[k])) continue;
        if (L.isEmpty(g[k])) { if (!missingField.has(k)) missingField.set(k, []); missingField.get(k).push(L.idOf(r)); }
        else if (JSON.stringify(g[k]) !== JSON.stringify(r[k])) { if (!diff.has(k)) diff.set(k, []); diff.get(k).push(L.idOf(r)); }
      }
    }
    for (const [k, l] of missingField) out.push({ rule: "GEN_FIELD_DROPPED", severity: "low", collection: coll, record_id: `(${l.length} 張)`, field: k, message_zh: `打包時拿掉這個欄位(${l.length} 張有值)`, extra: { affected_count: l.length, affected_sample: l.slice(0, 8) } });
    for (const [k, l] of diff) out.push({ rule: "GEN_VALUE_DIFF", severity: "low", collection: coll, record_id: `(${l.length} 張)`, field: k, message_zh: `打包後的值跟正式資料不同(${l.length} 張);打包腳本會合併或改寫,要對照 build-data.js`, extra: { affected_count: l.length, affected_sample: l.slice(0, 8) } });
    for (const id of gen.keys()) if (!records.some((r) => L.idOf(r) === id)) out.push({ rule: "GEN_NO_SOURCE", severity: "high", collection: coll, record_id: id, field: "-", message_zh: "打包檔有這張卡,登記的正式檔沒有" });
  }
  for (const [k, arr] of arrays) if (!used.has(k)) unregistered.push({ bundle_key: k, records: arr.length, sample_id: L.idOf(arr[0]) });
  return { issues: out, mapping, unregistered };
}

function fieldMatrix(cols) {
  const m = {}; const issues = [];
  for (const [coll, { records }] of Object.entries(cols)) {
    m[coll] = { records: records.length, deprecated: records.filter(L.isDeprecated).length, required: {}, optional_or_unknown_fields: {} };
    const specs = L.REQUIRED[coll] || []; const shell = new Map();
    for (const spec of specs) {
      const label = [].concat(spec).join(" | "); const c = {};
      for (const r of records) {
        const k = L.classifyField(coll, r, spec); c[k] = (c[k] || 0) + 1;
        if (k === "required_missing") { shell.set(L.idOf(r), (shell.get(L.idOf(r)) || []).concat(label)); }
      }
      m[coll].required[label] = c;
      if (c.required_missing) issues.push({ rule: "REQUIRED_MISSING", severity: L.REGISTRY.SAFETY_FIELD_RE.test(label) ? "high" : "medium", collection: coll, record_id: `(${c.required_missing} 張)`, field: label, message_zh: `模板列為必填,${c.required_missing} 張空著`, extra: { affected_count: c.required_missing, affected_sample: [...shell].filter(([, v]) => v.includes(label)).map((x) => x[0]).slice(0, 12) } });
    }
    const covered = new Set(specs.flat()); const keys = new Set(); for (const r of records) for (const k of Object.keys(r)) keys.add(k);
    for (const k of [...keys].sort()) if (!covered.has(k)) {
      const c = {}; for (const r of records) { const s = L.classifyField(coll, r, k); c[s] = (c[s] || 0) + 1; } m[coll].optional_or_unknown_fields[k] = c;
    }
    if (!specs.length) m[coll].policy = "unknown:沒有卡片模板可依據,缺的欄位不判定";
    // 空殼:必填內容欄缺一半以上
    for (const r of records) { const miss = shell.get(L.idOf(r)) || []; if (specs.length && miss.length >= specs.length / 2) issues.push({ rule: "SHELL_CARD", severity: "medium", collection: coll, record_id: L.idOf(r), field: "-", message_zh: `必填 ${specs.length} 格缺 ${miss.length} 格`, evidence: miss.join("、") }); }
  }
  return { matrix: m, issues };
}

function run({ collections, bundle, templateMin } = {}) {
  const cols = collections || L.loadCollections();
  const refs = auditReferences(cols); const fm = fieldMatrix(cols);
  const gen = bundle === null ? { issues: [], mapping: {}, unregistered: [] } : auditGenerated(cols, (bundle = bundle || loadBundle()));
  const raw = [...auditDuplicates(cols), ...refs.issues, ...auditReferenceTypes(cols, refs.index), ...auditOrphans(cols, refs.inDeg, refs.outDeg), ...auditTemplates(cols, templateMin), ...auditBilingual(cols), ...auditEnglishDamage(cols), ...auditTwins(cols), ...(bundle ? auditUnregistered(bundle, gen.unregistered) : []), ...gen.issues, ...fm.issues];
  const issues = L.sortIssues(raw.map(L.makeIssue));
  return {
    tool: "audit-c6-integrity", contract: "c6-audit-v1", input_fingerprint: L.fingerprint(cols),
    scope: Object.fromEntries(Object.entries(cols).map(([k, c]) => [k, { file: c.file || null, records: c.records.length, deprecated: c.records.filter(L.isDeprecated).length }])),
    bundle_mapping: gen.mapping, bundle_arrays_not_in_registry: gen.unregistered, references_checked: refs.refs,
    delegated: [{ topic: "畫面沒讀的欄位", command: "node scripts/audit-dark-fields.js" }, { topic: "卡面空格", command: "node scripts/report-card-slot-gaps.js --json" }, { topic: "登記邊懸空", command: "node scripts/validate-relation-registry-integrity.js --json" }],
    counts: { by_severity: L.countBy(issues, (i) => i.severity), by_rule: L.countBy(issues, (i) => i.rule), by_collection: L.countBy(issues, (i) => i.collection) },
    field_matrix: fm.matrix, issues,
  };
}
function loadBundle() {
  const k = loadKnowledge(); if (!k) throw new Error("data/generated 讀不到,先跑 node scripts/build-data.js");
  const p = loadGeneratedGlobal("data/generated/points_361.js", "ACUTING_POINTS_361"); const app = loadGeneratedGlobal("data/generated/app_data.js", "ACUTING_APP_DATA") || {};
  const b = { ...k, points361: p };
  for (const [n, v] of Object.entries(app)) b[`app.${n}`] = v;
  return b;
}
const render = (r) => {
  const w = process.argv.indexOf("--worklist");
  const lines = [`C6 完整性稽核 — ${Object.values(r.scope).reduce((a, x) => a + x.records, 0)} 筆 / ${Object.keys(r.scope).length} 個集合 / 引用 ${r.references_checked} 條 / 輸入指紋 ${r.input_fingerprint}`, "", "嚴重度:" + JSON.stringify(r.counts.by_severity), "規則:"];
  for (const [k, n] of Object.entries(r.counts.by_rule)) lines.push(`  ${k.padEnd(20)} ${n}`);
  if (w >= 0) for (const i of r.issues.filter((x) => x.rule === process.argv[w + 1])) lines.push(`${i.severity} ${i.collection} ${i.record_id} ${i.field} — ${i.message_zh}${i.evidence ? ` 「${i.evidence}」` : ""}${i.affected_sample ? ` [${i.affected_sample.slice(0, 5).join(",")}]` : ""}`);
  return lines.join("\n");
};
if (require.main === module) L.emit(run(), render);
module.exports = { run, auditTemplates, auditBilingual, auditReferences, auditGenerated, fieldMatrix, auditTwins, auditDuplicates, auditEnglishDamage };
