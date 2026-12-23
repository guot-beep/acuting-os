#!/usr/bin/env node
/**
 * pharm-atomize-targets.js — 把 P12 的 161 張新藥卡 + 分類法,依 Ting 核准的甲方案
 * (drugtarget 原子化)轉成一份可直接 check 的契約 patch。
 *
 * 不改 Antigravity 的分支:來源用 data/ingest/drugtarget_atomization.json 裡釘住的 sha 讀,
 * 同一份輸入重跑得到同一份輸出。**只產生 staging,不寫正式資料、不核准醫學內容。**
 *
 *   node scripts/pharm-atomize-targets.js --out data/staging/package12_atomic   產生
 *     (<dir> 裡若有 refresh-dailymed-evidence.js --package 產出的證據檔,會用它判定仿單連結與成分是否相符)
 *   node scripts/pharm-atomize-targets.js --out <dir> --check                   只比對,不同就 exit 1
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const MAP_FILE = "data/ingest/drugtarget_atomization.json";

const uniq = (a) => [...new Set(a.filter(Boolean))];
const BOILERPLATE = /referenced by P12|對應 P12|^Pharmacologic molecular target:|^藥理分子靶點：|^Pharmacologic drug class|pharmacology system category\.?$/;
/** B1–B3 有 56 張的英文安全註記是同一句套版(只換藥名與 setid),跟旁邊那段中文講的不是同一件事。
 *  不上卡、退回補真的英文。中文那半逐字留在 manifest(zh),補好英文後成對 fill 回來(雙語要成對)。 */
const TEMPLATE_EN = /^(Evidence-tiered botanical caution for|Acupuncture clinic safety translation for) /;
/** 兩批把「與中藥的交互作用」寫成西藥卡不會印的陣列欄;對回畫面讀的欄位。 */
const NOTE_FROM_LIST = { herb_drug_interactions_en: "herb_drug_interaction_note_en", herb_drug_interactions_zh: "herb_drug_interaction_note_zh" };

/** 查證過程的中繼資料:正式卡沒有這些欄、畫面也不印。搬到條目的 provenance,不丟。 */
const PROVENANCE = ["rxnorm_tty", "rxnorm_ingredient_name", "rxnorm_url", "rxnorm_resolution_note", "rxnorm_ester_pin_rxcui",
  "dailymed_spl_version", "dailymed_published_date", "evidence_sources", "evidence_tier_policy", "priority_category", "sources"];
const LABEL_FIELDS = /^(boxed_warning|contraindications|warnings|adverse_effects|serious_adverse_effects|drug_interactions|monitoring_requirements|pregnancy_lactation|indications|mechanism)_(en|zh)$/;
/** 旗標受控詞彙跟驗證器同一份;詞彙外的不進卡片,列在 manifest 等對照。 */
function flagVocabulary() {
  const src = fs.readFileSync(path.join(ROOT, "scripts/validate-pharm-standard.js"), "utf8");
  const m = src.match(/INTEGRATIVE_CLINICAL_FLAGS = new Set\(\[([\s\S]*?)\]\)/);
  const v = new Set(((m && m[1]) || "").match(/[a-z_]+/g) || []);
  if (!v.size) throw new Error("讀不到旗標詞彙");
  return v;
}
/** 仿單的有效成分裡有卡片以外的藥(複方仿單):黑框、禁忌、不良反應都可能是別的成分的。 */
function extraIngredients(rec, ev) {
  const own = rec.id.slice(5).split("_").map((w) => w.slice(0, 6));
  const names = [...new Set(String(ev.active_ingredient).toLowerCase().split("; "))].filter((x) => x !== "isopropyl alcohol");
  const base = { "drug.valproate": ["valpro"], "drug.senna": ["senno"] }[rec.id] || own;
  return names.length > 1 ? names.filter((n) => !base.some((w) => n.includes(w))) : [];
}

/** 出處錨點對到仿單實際有的節。交件把兩節寫在同一個錨點、或用了舊式節名;對不到的降為標籤層級並回報,不硬留。 */
const ANCHOR_ALIAS = { "BOXED_WARNING (LOINC 34066-1)": "BOXED_WARNING", "USE_IN_SPECIFIC_POPULATIONS_8.1_8.2": "USE_IN_SPECIFIC_POPULATIONS",
  PRECAUTIONS_DRUG_INTERACTIONS: "DRUG_INTERACTIONS", PREGNANCY_PRECAUTIONS: "PREGNANCY", BOXED_WARNING: "BOXED_WARNING" };
/** 新舊兩種仿單格式的對等節(只在前者真的不存在、後者真的存在時才換)。 */
const ANCHOR_FORMAT_PEER = { WARNINGS_AND_PRECAUTIONS: ["WARNINGS", "PRECAUTIONS"], WARNINGS: ["WARNINGS_AND_PRECAUTIONS"], PRECAUTIONS: ["WARNINGS_AND_PRECAUTIONS"],
  BOXED_WARNING: ["BOXED_WARNING_UNCODED"], USE_IN_SPECIFIC_POPULATIONS: ["PREGNANCY", "PRECAUTIONS"], PREGNANCY: ["USE_IN_SPECIFIC_POPULATIONS", "PRECAUTIONS"], DRUG_INTERACTIONS: ["PRECAUTIONS"], CLINICAL_PHARMACOLOGY: ["MECHANISM_OF_ACTION"], MECHANISM_OF_ACTION: ["CLINICAL_PHARMACOLOGY"] };
function fixAnchors(r, ev, report) {
  const have = new Set(ev.verified_sections);
  for (const [field, list] of Object.entries(r.field_sources || {})) {
    if (!LABEL_FIELDS.test(field)) continue; // 自由註記欄的說明性錨點原樣保留
    r.field_sources[field] = uniq(list.flatMap((src) => {
      const m = /^dailymed:([^#]+)#(.+)$/.exec(src);
      if (!m || m[1] !== r.dailymed_setid) return [src];
      const good = [];
      for (const raw of m[2].split(";").map((x) => x.trim())) {
        const a = ANCHOR_ALIAS[raw] || raw;
        if (have.has(a)) good.push(a);
        else good.push(...(ANCHOR_FORMAT_PEER[a] || []).filter((x) => have.has(x)));
      }
      if (!good.length) { report.push({ id: r.id, field, claimed: m[2] }); return [`dailymed:${m[1]}`]; }
      return uniq(good).map((g) => `dailymed:${m[1]}#${g}`);
    }));
  }
}

function normalizeDrug(rec, map, log) {
  const out = {};
  const renamed = [];
  const renames = new Map(map.field_renames.map((r) => [r.from, r.to]));
  const target = (k) => renames.get(k) || NOTE_FROM_LIST[k] || k;
  for (const [k, v] of Object.entries(rec)) {
    const nk = target(k);
    if (nk !== k) {
      if (rec[nk] !== undefined) throw new Error(`${rec.id}: ${k} 與 ${nk} 同時存在,不猜哪個對`);
      renamed.push(`${k}→${nk}`);
    }
    out[nk] = NOTE_FROM_LIST[k] && Array.isArray(v) ? v.join("\n") : v;
  }
  if (out.field_sources) {
    out.field_sources = Object.fromEntries(Object.entries(out.field_sources).map(([k, v]) => [target(k), v]));
  }
  const old = out.drugtarget_id || null;
  const m = old && map.legacy_map[old];
  let ids = old ? [old] : [], primary = old;
  if (m) { ids = m.targets.slice(); primary = m.primary; }
  const o = map.drug_overrides[rec.id];
  if (o) {
    if (!String(rec.mechanism_en || "").includes(o.evidence)) throw new Error(`${rec.id}: 卡片機轉裡找不到「${o.evidence}」,這條標的修正沒有依據`);
    if (o.set) { ids = o.set.slice(); primary = o.set[0]; }
    if (o.add) ids = uniq([...ids, ...o.add]);
  }
  out.drugtarget_id = primary;
  out.drugtarget_ids = uniq(ids);
  if (m && m.kind === "not_a_target") {
    const t = log.legacyRecords.get(old) || {};
    out.target_note_en = `No single molecular target; acts by: ${t.name_en}.`;
    out.target_note_zh = `沒有單一分子標的；作用方式：${t.name_zh}。`;
  }
  log.drugs.push({ id: rec.id, from: old, to: out.drugtarget_ids, override: o ? o.reason : undefined, renamed: renamed.length ? renamed : undefined });
  return out;
}

function stripBoilerplate(rec, log) {
  const out = { ...rec };
  for (const k of Object.keys(out)) if (typeof out[k] === "string" && BOILERPLATE.test(out[k])) { delete out[k]; log.boilerplate++; }
  // 只剩一種語言就兩邊都拿掉(雙語必須成對)
  for (const k of Object.keys(out)) {
    const sib = /_en$/.test(k) ? k.replace(/_en$/, "_zh") : /_zh$/.test(k) ? k.replace(/_zh$/, "_en") : null;
    if (sib && !out[sib]) { delete out[k]; log.boilerplate++; }
  }
  return out;
}

/** 分類法的來源改成「引用它的藥的 DailyMed 標籤」;原交件只給 DailyMed / RxNav 首頁,查不到東西。 */
function labelSources(drugs) {
  return drugs.filter((d) => d.dailymed_setid).sort((a, b) => (a.id < b.id ? -1 : 1)).slice(0, 3).map((d) => ({
    type: "dailymed", id: d.dailymed_setid, url: `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${d.dailymed_setid}`,
    locator: `${d.name_en} label, mechanism of action` }));
}

function build(map, patches, canonicalTargetIds, evidence = {}) {
  const log = { drugs: [], boilerplate: 0, legacyRecords: new Map() };
  const items = patches.flatMap((p) => p.items);
  const byKind = (re) => items.filter((i) => i.op === "add_record" && re.test(i.record_id));
  const stagedTargets = byKind(/^drugtarget\./), classes = byKind(/^drugclass\./), systems = byKind(/^drugsystem\./), drugItems = byKind(/^drug\./);
  if (!drugItems.length || !stagedTargets.length) throw new Error("來源抽到 0 筆,不產生");
  if (items.length !== stagedTargets.length + classes.length + systems.length + drugItems.length) throw new Error("來源裡有不認得的條目,不准默默丟掉");
  stagedTargets.forEach((i) => log.legacyRecords.set(i.record_id, i.record));

  const outDrugs = drugItems.map((i) => ({
    item_id: i.item_id, op: "add_record", record_id: i.record_id, record: normalizeDrug(i.record, map, log), sources: i.sources }));
  const vocab = flagVocabulary(), unmappedFlags = {}, wrongLabel = [], badAnchors = [], notInLabel = [], templateEn = [];
  let labelOnly = 0;
  for (const i of outDrugs) {
    const r = i.record;
    for (const k of Object.keys(r)) if (typeof r[k] === "string" && TEMPLATE_EN.test(r[k])) { const z = k.replace(/_en$/, "_zh");
      templateEn.push({ id: r.id, field: k, zh: r[z] || null, zh_sources: (r.field_sources || {})[z] || null });
      for (const x of [k, z]) { delete r[x]; if (r.field_sources) delete r.field_sources[x]; }
    }
    const prov = Object.fromEntries(PROVENANCE.filter((k) => r[k] !== undefined).map((k) => [k, r[k]]));
    for (const k of Object.keys(prov)) delete r[k];
    if (Object.keys(prov).length) i.provenance = prov;
    const flags = r.integrative_clinical_flags || [], odd = flags.filter((x) => !vocab.has(x));
    if (odd.length) { unmappedFlags[r.id] = odd; r.integrative_clinical_flags = flags.filter((x) => vocab.has(x)); }
    if (r.integrative_clinical_flags && !r.integrative_clinical_flags.length) delete r.integrative_clinical_flags;
    // 沒有逐欄出處的安全欄位:條目本身指名了那份標籤,只寫到標籤層級,不替它編區段。
    const missing = Object.keys(r).filter((k) => LABEL_FIELDS.test(k) && r[k] && r[k].length && !((r.field_sources || {})[k]));
    if (missing.length) {
      if (!JSON.stringify([i.sources, prov.sources]).includes(r.dailymed_setid)) throw new Error(`${r.id}: 條目來源沒有指名 setid`);
      r.field_sources = { ...(r.field_sources || {}), ...Object.fromEntries(missing.map((k) => [k, [`dailymed:${r.dailymed_setid}`]])) };
      labelOnly++;
    }
    const ev = (evidence.dailymed || {})[r.id];
    if (ev && ev.setid === r.dailymed_setid) {
      fixAnchors(r, ev, badAnchors);
      // 卡片說有黑框/禁忌,但自己引用的那份仿單沒有這一節 → 內容問題,退回,不替它改。
      const has = (re) => ev.verified_sections.some((x) => re.test(x));
      if (r.boxed_warning_en && r.boxed_warning_en.length && !has(/^BOXED_WARNING/)) notInLabel.push({ id: r.id, field: "boxed_warning_en", setid: r.dailymed_setid });
      if (r.contraindications_en && r.contraindications_en.length && !has(/^(CONTRAINDICATIONS|DO_NOT_USE)$/)) notInLabel.push({ id: r.id, field: "contraindications_en", setid: r.dailymed_setid });
      const extra = extraIngredients(r, ev);
      if (extra.length) wrongLabel.push({ id: r.id, setid: r.dailymed_setid, label_ingredients: ev.active_ingredient, not_this_drug: extra });
      else if (!r.dailymed_url_kind) r.dailymed_url_kind = "verified_exact"; // 實際抓過、成分相符
    }
    const ml = (evidence.medline || {})[r.id];
    if (ml && ml.medlineplus_url === r.medlineplus_url && ml.mentions_drug && !r.medlineplus_url_kind) { r.medlineplus_url_kind = "verified_exact"; r.medlineplus_title = r.medlineplus_title || ml.live_title; r.medlineplus_verified_on = r.medlineplus_verified_on || ml.checked_on; }
  }

  const legacyIds = {};
  for (const [old, m] of Object.entries(map.legacy_map)) for (const t of m.targets) if (t !== old) (legacyIds[t] = legacyIds[t] || []).push(old);
  const usedTargets = new Set(outDrugs.flatMap((i) => i.record.drugtarget_ids));
  const drugsUsing = (id) => outDrugs.map((i) => i.record).filter((d) => d.drugtarget_ids.includes(id) || d.drugclass_id === id || (d.drugsystem_ids || []).includes(id));
  const taxonomy = [];
  const push = (id, rec, note) => taxonomy.push({ item_id: `package12.atomic.${id}`, op: "add_record", record_id: id, record: rec, sources: labelSources(drugsUsing(id)), ...(note ? { reason: note } : {}) });
  const rename = (rec) => { const n = map.renamed_in_place[rec.id]; return n ? { ...rec, name_en: n.name_en, name_zh: n.name_zh } : rec; };
  for (const i of systems) push(i.record_id, stripBoilerplate(i.record, log));
  for (const i of classes) push(i.record_id, stripBoilerplate(rename(i.record), log), (map.renamed_in_place[i.record_id] || {}).reason);
  for (const i of stagedTargets) {
    const m = map.legacy_map[i.record_id];
    if (m && !m.targets.includes(i.record_id)) continue; // 複合/別名/非標的:不進正式庫
    const rec = stripBoilerplate(rename(i.record), log);
    if (map.renamed_in_place[i.record_id]) for (const k of Object.keys(rec)) if (/^(description|location)_/.test(k)) delete rec[k];
    if (legacyIds[rec.id]) rec.legacy_ids = legacyIds[rec.id];
    push(rec.id, rec, (map.renamed_in_place[i.record_id] || {}).reason);
  }
  for (const [id, n] of Object.entries(map.new_targets)) push(id, { id, ...n, ...(legacyIds[id] ? { legacy_ids: legacyIds[id] } : {}), review_status: "draft" });

  const have = new Set([...canonicalTargetIds, ...taxonomy.map((t) => t.record_id)]);
  const missing = [...usedTargets].filter((t) => !have.has(t));
  const unused = taxonomy.filter((t) => /^drugtarget\./.test(t.record_id) && !usedTargets.has(t.record_id)).map((t) => t.record_id);
  if (missing.length) throw new Error("引用不到的標的: " + missing.join(", "));
  if (unused.length) throw new Error("沒有任何藥引用的新標的: " + unused.join(", "));
  const head = { contract: "acuting-knowledge-patch-v1", package_id: "package12_atomic", branch: "claude/p12-atomic-20261221" };
  // 退回的卡另放一份,不混在可審的那份裡;其餘照常往前走。
  const heldIds = new Set([...wrongLabel, ...notInLabel].map((x) => x.id));
  const okDrugs = outDrugs.filter((i) => !heldIds.has(i.record_id)), heldDrugs = outDrugs.filter((i) => heldIds.has(i.record_id));
  return {
    held: { ...head, batch: "drugs_held", scope: `退回 Antigravity 修正的 ${heldDrugs.length} 張(原因見 master_manifest.return_to_antigravity),不要落庫`, items: heldDrugs },
    taxonomy: { ...head, batch: "taxonomy", scope: `P12 分類法(原子標的):系統 ${systems.length}、分類 ${classes.length}、標的 ${taxonomy.length - systems.length - classes.length}`, items: taxonomy },
    drugs: { ...head, batch: "drugs", scope: `P12 新藥卡 ${okDrugs.length} 張,標的已原子化、欄名已對回正式欄位`, items: okDrugs },
    manifest: {
      package_id: "package12_atomic", status: "draft_REVIEW_ONLY", decision: map.decision,
      supersedes: map.sources, apply_order: ["p12_atomic_taxonomy.patch.json", "p12_atomic_drugs.patch.json"],
      counts: { drugs: outDrugs.length, drugs_reviewable: okDrugs.length, drugs_held: heldDrugs.length, systems: systems.length, classes: classes.length, targets: taxonomy.length - systems.length - classes.length,
        drugs_retargeted: log.drugs.filter((d) => d.to.length !== 1 || d.to[0] !== d.from).length, drugs_multi_target: log.drugs.filter((d) => d.to.length > 1).length,
        drugs_no_molecular_target: log.drugs.filter((d) => !d.to.length).length, drugs_fields_renamed: log.drugs.filter((d) => d.renamed).length,
        drugs_label_level_sources_only: labelOnly, boilerplate_strings_dropped: log.boilerplate, drugs_with_unmapped_flags: Object.keys(unmappedFlags).length, drugs_on_combination_label: wrongLabel.length },
      return_to_antigravity: { combination_label: wrongLabel, claimed_section_absent_from_label: notInLabel, source_section_not_in_label: badAnchors, english_is_template: templateEn, flags_outside_vocabulary: unmappedFlags },
      drug_target_changes: log.drugs.filter((d) => d.to.length !== 1 || d.to[0] !== d.from).map(({ id, from, to, override }) => ({ id, from, to, ...(override ? { override } : {}) })),
      sol_questions: map.sol_questions
    }
  };
}

function loadSources(map) {
  return map.sources.flatMap((s) => s.files.map((f) => JSON.parse(execFileSync("git", ["show", `${s.ref}:data/staging/${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }))));
}

function main(argv) {
  const out = argv[argv.indexOf("--out") + 1];
  if (!argv.includes("--out") || !out) { console.error("usage: pharm-atomize-targets.js --out <dir> [--check]"); return 2; }
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, MAP_FILE), "utf8"));
  const canonical = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pharmacology/drug_targets.json"), "utf8")).records.map((r) => r.id);
  const evid = (n) => { const f = path.join(path.resolve(ROOT, out), n); return fs.existsSync(f) ? Object.fromEntries(JSON.parse(fs.readFileSync(f, "utf8")).map((e) => [e.drug_id, e])) : {}; };
  const res = build(map, loadSources(map), canonical, { dailymed: evid("dailymed_evidence.json"), medline: evid("medlineplus_evidence.json") });
  const files = { "p12_atomic_taxonomy.patch.json": res.taxonomy, "p12_atomic_drugs.patch.json": res.drugs, "p12_atomic_drugs_held.patch.json": res.held, "master_manifest.json": res.manifest };
  const dir = path.resolve(ROOT, out);
  let diff = 0;
  for (const [name, obj] of Object.entries(files)) {
    const text = JSON.stringify(obj, null, 2) + "\n", f = path.join(dir, name);
    if (argv.includes("--check")) { if (!fs.existsSync(f) || fs.readFileSync(f, "utf8").replace(/\r\n/g, "\n") !== text) { diff++; console.error("不同: " + name); } }
    else { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, text); }
  }
  console.log(JSON.stringify(res.manifest.counts));
  return diff ? 1 : 0;
}
if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { build, normalizeDrug, loadSources, MAP_FILE };
