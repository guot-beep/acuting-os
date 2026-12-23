#!/usr/bin/env node
/**
 * test-knowledge-ingest.js — knowledge-ingest.js 的合成資料測試(不碰 repo 真資料)。
 *
 * 每個情境在暫存目錄建一份假的資料根,只放測試用到的集合檔。
 * 涵蓋:新增、補空欄、重複匯入、衝突、錯誤 id、退役 id、未核准高風險隔離 + 低風險先上、
 * 加深變短、雙語缺對側/假中文、沒有來源、AI 當來源、重名、研究包自稱核准不採信、回滾與回滾衝突。
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const KI = require("./knowledge-ingest.js");

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log("  ok  " + name); }
  catch (e) { fail++; console.log("  FAIL " + name + "\n       " + (e && e.message)); }
}

const SRC = [{ type: "pubmed", id: "12345678" }];
function fixtureRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ki-test-"));
  const put = (rel, obj) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), JSON.stringify(obj, null, 2) + "\n"); };
  put("data/herbs/herb_canon_shortlist.json", { records: [
    { id: "herb.zi_su_zi", name_zh: "紫蘇子", name_en: "Perilla Fruit", review_status: "draft", actions_zh: ["降氣化痰"], actions_en: ["Descends Qi and transforms phlegm"], cautions_zh: [], cautions_en: [] },
    { id: "herb.su_zi", name_zh: "蘇子", name_en: "Su Zi", review_status: "deprecated", deprecated_note_zh: "與 herb.zi_su_zi 為同一味的重複匯入記錄" },
  ] });
  put("data/pathology/condition_canon_shortlist.json", { dataset: "x", records: [
    { id: "cond.trigger_finger", name_zh: "扳機指", name_en: "Trigger Finger", review_status: "draft", etiology_zh: "", etiology_en: "",
      summary_zh: "手指屈肌腱鞘狹窄造成卡住與疼痛。", summary_en: "Narrowing of the flexor tendon sheath causing catching and pain.", related_patterns: [], field_sources: {} },
  ] });
  put("data/pathology/pattern_library.json", { records: [{ id: "pattern.qi_stagnation", name_zh: "氣滯", name_en: "Qi Stagnation", review_status: "draft" }] });
  put("data/pharmacology/drugs.json", { records: [{ id: "drug.digoxin", name_zh: "毛地黃", name_en: "Digoxin", review_status: "draft",
    warnings_en: null, warnings_zh: null, drug_interactions_en: ["Amiodarone raises digoxin levels."], drug_interactions_zh: ["胺碘酮會升高毛地黃濃度。"] }] });
  put("data/symptoms/symptoms.json", { records: [{ id: "sym.finger_locking", name_zh: "手指卡住", name_en: "Finger locking", review_status: "draft" }] });
  return root;
}
const patch = (items, extra = {}) => ({ contract: KI.PATCH_CONTRACT, package_id: "packageT", batch: "b1", items, ...extra });
function approvalsFile(root, approvals) {
  const f = path.join(root, "approvals.json");
  const s = { by: "synthetic", date: "2026-12-23", quote: "測試核准" };
  fs.writeFileSync(f, JSON.stringify({ contract: KI.APPROVAL_CONTRACT, package_id: "packageT", batch: "b1", signoffs: { ting: s, sol: s, clinical_safety: s }, approvals }));
  return { byItem: approvals };
}
/** 逐條核准並綁內容版本(引擎不收醫學與安全閘門的 "*")。 */
const approveAll = (items, ...gates) => Object.fromEntries(items.map((it) => [it.item_id, { architecture: "approved", ...Object.fromEntries(gates.map((g) => [g, "approved"])), content_sha: KI.contentSha(it) }]));
const read = (root, rel) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
const statusOf = (res, id) => res.results.find((r) => r.item_id === id);

const fillPair = [
  { item_id: "f-en", op: "fill", record_id: "cond.trigger_finger", field: "etiology_en", value: "Repetitive forceful gripping; associated with diabetes mellitus.", sources: SRC },
  { item_id: "f-zh", op: "fill", record_id: "cond.trigger_finger", field: "etiology_zh", value: "反覆用力抓握;與糖尿病相關。", sources: SRC },
];
const ARCH_ONLY = { "*": { architecture: "approved" } };
/* ARCH = 架構核准 + Ting 對每一條都核准(逐條綁內容版本)。測的是其他閘門時用這個;要測「只有架構不夠」用 ARCH_ONLY。 */
const ARCH = { "*": { architecture: "approved" } };
for (const name of ["evaluate", "applyPatch"]) { const real = KI[name]; KI[name] = (store, p, a, ...rest) => {
  if (!a || !Object.is(a.byItem, ARCH)) return real(store, p, a, ...rest);
  return real(store, p, { byItem: { ...ARCH_ONLY, ...Object.fromEntries((p.items || []).map((it) => [it.item_id, { ting: "approved", content_sha: KI.contentSha(it) }])) } }, ...rest); }; }

console.log("knowledge-ingest synthetic tests");

t("補空欄:雙語一對、有架構核准 → ready 並寫入", () => {
  const root = fixtureRoot(); const store = new KI.Store(root);
  const res = KI.applyPatch(store, patch(fillPair), approvalsFile(root, ARCH), { now: "2026-12-16T00:00:00Z" });
  assert.deepStrictEqual(KI.summarize(res.results), { total: 2, ready: 2, already_applied: 0, needs_approval: 0, blocked: 0 });
  const rec = read(root, "data/pathology/condition_canon_shortlist.json").records[0];
  assert.ok(rec.etiology_en.startsWith("Repetitive") && rec.etiology_zh.startsWith("反覆"));
  assert.ok(res.auditFile && fs.existsSync(res.auditFile));
});

t("重複匯入:第二次全是 already_applied、不寫檔、不產稽核檔", () => {
  const root = fixtureRoot();
  KI.applyPatch(new KI.Store(root), patch(fillPair), approvalsFile(root, ARCH), { now: "2026-12-16T00:00:00Z" });
  const bytes = fs.readFileSync(path.join(root, "data/pathology/condition_canon_shortlist.json"), "utf8");
  const res = KI.applyPatch(new KI.Store(root), patch(fillPair), approvalsFile(root, ARCH), { now: "2026-12-16T01:00:00Z" });
  assert.strictEqual(KI.summarize(res.results).already_applied, 2);
  assert.strictEqual(res.auditFile, null);
  assert.strictEqual(fs.readFileSync(path.join(root, "data/pathology/condition_canon_shortlist.json"), "utf8"), bytes);
});

t("沒有核准檔 → needs_approval,一個字都不寫", () => {
  const root = fixtureRoot();
  const before = fs.readFileSync(path.join(root, "data/pathology/condition_canon_shortlist.json"), "utf8");
  const res = KI.applyPatch(new KI.Store(root), patch(fillPair), { byItem: {} });
  assert.strictEqual(KI.summarize(res.results).needs_approval, 2);
  assert.strictEqual(fs.readFileSync(path.join(root, "data/pathology/condition_canon_shortlist.json"), "utf8"), before);
});

t("研究包自己寫 approvals / authorized 不採信", () => {
  const root = fixtureRoot();
  const p = patch(fillPair.map((x) => ({ ...x, approvals: { architecture: "approved" } })), { approvals: { "*": { architecture: "approved" } }, production_authorization: "GRANTED" });
  const res = KI.evaluate(new KI.Store(root), p, { byItem: {} });
  assert.strictEqual(KI.summarize(res.results).needs_approval, 2);
});

t("fill 不能覆寫已有內容", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([{ item_id: "x", op: "fill", record_id: "cond.trigger_finger", field: "summary_en", value: "Other text that is long enough.", sources: SRC }]), approvalsFile(root, ARCH));
  assert.strictEqual(statusOf(res, "x").status, "blocked");
  assert.ok(statusOf(res, "x").reasons.some((r) => r.startsWith("not_empty")));
});

t("deepen 變短擋下;不短且有 reason 但缺 Ting 核准 → needs_approval", () => {
  const root = fixtureRoot(); const store = new KI.Store(root);
  const shorter = KI.evaluate(store, patch([{ item_id: "d", op: "deepen", record_id: "cond.trigger_finger", field: "summary_en", value: "Short.", reason: "x", sources: SRC }]), approvalsFile(root, ARCH_ONLY));
  assert.ok(statusOf(shorter, "d").reasons.some((r) => r.startsWith("shrinks")));
  const longer = KI.evaluate(store, patch([
    { item_id: "d-en", op: "deepen", record_id: "cond.trigger_finger", field: "summary_en", value: "Narrowing of the flexor tendon sheath at the A1 pulley causing catching, locking and pain.", reason: "add pulley", expect: "Narrowing of the flexor tendon sheath causing catching and pain.", sources: SRC },
    { item_id: "d-zh", op: "deepen", record_id: "cond.trigger_finger", field: "summary_zh", value: "手指屈肌腱鞘在 A1 滑車處狹窄,造成卡住、鎖住與疼痛。", reason: "補滑車", expect: "手指屈肌腱鞘狹窄造成卡住與疼痛。", sources: SRC },
  ]), approvalsFile(root, ARCH_ONLY));
  assert.strictEqual(statusOf(longer, "d-en").status, "needs_approval");
  assert.ok(statusOf(longer, "d-en").reasons.includes("awaiting_ting"));
});

t("deepen 拿掉原有清單項目 → 擋(先搬再改)", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([
    { item_id: "a-zh", op: "deepen", record_id: "herb.zi_su_zi", field: "actions_zh", value: ["止咳平喘,潤腸通便,用於多種咳喘"], reason: "x", sources: SRC },
  ]), approvalsFile(root, ARCH));
  assert.ok(statusOf(res, "a-zh").reasons.some((r) => r.startsWith("drops_items")));
});

t("衝突:expect 跟 main 現況不同 → blocked conflict", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([{ item_id: "c", op: "correct", record_id: "cond.trigger_finger", field: "summary_en", expect: "An older text.", value: "Corrected text about the flexor sheath.", reason: "fix", sources: SRC }]), approvalsFile(root, ARCH));
  assert.ok(statusOf(res, "c").reasons.some((r) => r.startsWith("conflict")));
});

t("錯誤 id、不存在的集合 → blocked", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([
    { item_id: "u1", op: "fill", record_id: "cond.no_such", field: "etiology_en", value: "x y z w", sources: SRC },
    { item_id: "u2", op: "fill", record_id: "imaging.mri_knee", field: "summary_en", value: "x", sources: SRC },
  ]), approvalsFile(root, ARCH));
  assert.ok(statusOf(res, "u1").reasons.some((r) => r.startsWith("unknown_record")));
  assert.ok(statusOf(res, "u2").reasons.some((r) => r.startsWith("unknown_collection")));
});

t("退役記錄與退役 id 引用 → blocked,並給建議正名", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([
    { item_id: "r1", op: "fill", record_id: "herb.su_zi", field: "actions_zh", value: ["降氣"], sources: SRC },
    { item_id: "r2", op: "add_relation", record_id: "cond.trigger_finger", field: "related_patterns", value: ["herb.su_zi"], sources: SRC },
  ]), approvalsFile(root, ARCH));
  assert.ok(statusOf(res, "r1").reasons.some((r) => r.includes("retired_record") && r.includes("herb.zi_su_zi")));
  assert.ok(statusOf(res, "r2").reasons.some((r) => r.includes("retired_id_reference") && r.includes("herb.zi_su_zi")));
});

t("關聯只加不刪、指得到才收、重跑 already_applied", () => {
  const root = fixtureRoot();
  const p = patch([{ item_id: "rel", op: "add_relation", record_id: "cond.trigger_finger", field: "related_patterns", value: ["pattern.qi_stagnation"], sources: SRC }]);
  const r1 = KI.applyPatch(new KI.Store(root), p, approvalsFile(root, ARCH), { now: "2026-12-16T00:00:00Z" });
  assert.strictEqual(KI.summarize(r1.results).ready, 1);
  const r2 = KI.evaluate(new KI.Store(root), p, approvalsFile(root, ARCH));
  assert.strictEqual(statusOf(r2, "rel").status, "already_applied");
  const bad = KI.evaluate(new KI.Store(root), patch([{ item_id: "rel2", op: "add_relation", record_id: "cond.trigger_finger", field: "related_patterns", value: ["pattern.made_up"], sources: SRC }]), approvalsFile(root, ARCH));
  assert.ok(statusOf(bad, "rel2").reasons.some((r) => r.startsWith("unknown_id_reference")));
});

t("同一包:低風險已核准先上,高風險未核准隔離", () => {
  const root = fixtureRoot();
  const p = patch([...fillPair,
    { item_id: "s-en", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_en", value: ["Use with caution in loose stools."], sources: SRC },
    { item_id: "s-zh", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_zh", value: ["脾虛便溏者慎用。"], sources: SRC },
  ]);
  const res = KI.applyPatch(new KI.Store(root), p, approvalsFile(root, ARCH), { now: "2026-12-16T00:00:00Z" });
  assert.strictEqual(statusOf(res, "f-en").status, "ready");
  assert.strictEqual(statusOf(res, "s-en").status, "needs_approval");
  assert.ok(statusOf(res, "s-en").reasons.includes("awaiting_sol") && statusOf(res, "s-en").reasons.includes("awaiting_clinical_safety"));
  assert.deepStrictEqual(read(root, "data/herbs/herb_canon_shortlist.json").records[0].cautions_en, []);
});

t("高風險三個核准齊 → 寫入", () => {
  const root = fixtureRoot();
  const p = patch([
    { item_id: "s-en", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_en", value: ["Use with caution in loose stools."], sources: SRC },
    { item_id: "s-zh", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_zh", value: ["脾虛便溏者慎用。"], sources: SRC },
  ]);
  const res = KI.applyPatch(new KI.Store(root), p, approvalsFile(root, approveAll(p.items, "ting", "sol", "clinical_safety")), { now: "2026-12-16T00:00:00Z" });
  assert.strictEqual(KI.summarize(res.results).ready, 2);
});

t("安全欄位用 AI 當來源 / 沒有來源 → blocked", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([
    { item_id: "ai", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_en", value: ["x"], sources: [{ type: "antigravity", id: "self" }] },
    { item_id: "none", op: "fill", record_id: "cond.trigger_finger", field: "etiology_en", value: "Some etiology text here." },
  ]), approvalsFile(root, ARCH));
  assert.ok(statusOf(res, "ai").reasons.some((r) => r.startsWith("source_is_ai")));
  assert.ok(statusOf(res, "none").reasons.some((r) => r.startsWith("no_sources")));
});

t("雙語:只有 _en 沒有 _zh → blocked;_zh 裡是英文句子 → blocked;對側被擋則本側 pair_held", () => {
  const root = fixtureRoot();
  const only = KI.evaluate(new KI.Store(root), patch([fillPair[0]]), approvalsFile(root, ARCH));
  assert.ok(statusOf(only, "f-en").reasons.some((r) => r.startsWith("bilingual_pair_missing")));
  const fake = KI.evaluate(new KI.Store(root), patch([fillPair[0], { ...fillPair[1], value: "Repetitive forceful gripping with diabetes association." }]), approvalsFile(root, ARCH));
  assert.ok(statusOf(fake, "f-zh").reasons.some((r) => r.startsWith("zh_has_english_sentence")));
  assert.ok(statusOf(fake, "f-en").reasons.some((r) => r.startsWith("pair_held")));
});

t("新增卡片:要 draft、不准 _staged、重名擋下;合格的寫入", () => {
  const root = fixtureRoot();
  const good = { id: "cond.de_quervain", name_zh: "狄奎凡氏症", name_en: "De Quervain Tenosynovitis", review_status: "draft", summary_zh: "腕部橈側伸肌腱鞘炎。", summary_en: "Tenosynovitis of the first dorsal wrist compartment." };
  const res = KI.applyPatch(new KI.Store(root), patch([
    { item_id: "n1", op: "add_record", record_id: good.id, record: good, sources: SRC },
    { item_id: "n2", op: "add_record", record_id: "cond.trigger_finger_2", record: { id: "cond.trigger_finger_2", name_zh: "扳機指", name_en: "Trigger digit", review_status: "draft" }, sources: SRC },
    { item_id: "n3", op: "add_record", record_id: "cond.x", record: { id: "cond.x", name_zh: "某病", name_en: "Some disease", review_status: "approved", _staged_from: "p13" }, sources: SRC },
  ]), approvalsFile(root, ARCH), { now: "2026-12-16T00:00:00Z" });
  assert.strictEqual(statusOf(res, "n1").status, "ready");
  assert.ok(statusOf(res, "n2").reasons.some((r) => r.startsWith("possible_duplicate")));
  assert.ok(statusOf(res, "n3").reasons.some((r) => r.startsWith("new_record_must_be_draft")));
  assert.ok(statusOf(res, "n3").reasons.some((r) => r.startsWith("staging_metadata_in_record")));
  assert.ok(read(root, "data/pathology/condition_canon_shortlist.json").records.some((r) => r.id === "cond.de_quervain"));
});

t("新症狀卡:taxonomy_ids 對分類詞彙表,不對症狀卡;其他欄位的壞 id 照擋", () => {
  const root = fixtureRoot();
  fs.mkdirSync(path.join(root, "data/config"), { recursive: true });
  fs.writeFileSync(path.join(root, "data/config/symptom_taxonomy.json"), JSON.stringify({ categories: [{ id: "sym.pain" }] }));
  const card = (id, x) => ({ item_id: id, op: "add_record", record_id: `sym.${id}`, record: { id: `sym.${id}`, name_zh: `測試${id}`, name_en: `Test ${id}`, review_status: "draft", ...x }, sources: SRC });
  const res = KI.evaluate(new KI.Store(root), patch([card("ok", { taxonomy_ids: ["sym.pain"] }), card("bad", { taxonomy_ids: ["sym.nope"] }), card("ref", { taxonomy_ids: ["sym.pain"], differentiation_zh: [{ points_to: ["pattern.nope"] }], differentiation_en: [{ points_to: ["pattern.nope"] }] })]), approvalsFile(root, ARCH));
  assert.ok(!statusOf(res, "ok").reasons.some((r) => /unknown_/.test(r)));
  assert.ok(statusOf(res, "bad").reasons.includes("unknown_taxonomy_id: sym.nope"));
  assert.ok(statusOf(res, "ref").reasons.some((r) => r.startsWith("unknown_id_reference: pattern.nope")));
});

t("新欄位(集合裡沒人用過)擋下;登記進 field_extensions 後才收", () => {
  const root = fixtureRoot();
  const items = [
    { item_id: "m-en", op: "fill", record_id: "pattern.qi_stagnation", field: "mechanism_en", value: "Qi fails to flow smoothly.", sources: SRC },
    { item_id: "m-zh", op: "fill", record_id: "pattern.qi_stagnation", field: "mechanism_zh", value: "氣機不暢。", sources: SRC },
  ];
  const r1 = KI.evaluate(new KI.Store(root), patch(items), approvalsFile(root, ARCH));
  assert.ok(statusOf(r1, "m-en").reasons.some((r) => r.startsWith("new_field")));
  fs.mkdirSync(path.join(root, "data/ingest"), { recursive: true });
  fs.writeFileSync(path.join(root, "data/ingest/field_extensions.json"), JSON.stringify({ collections: { patterns: ["mechanism_en", { field: "mechanism_zh" }] } }));
  const r2 = KI.evaluate(new KI.Store(root), patch(items), approvalsFile(root, ARCH));
  assert.strictEqual(statusOf(r2, "m-en").status, "ready");
});

t("受保護欄位(id / review_status)不經研究包修改", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([{ item_id: "p", op: "correct", record_id: "cond.trigger_finger", field: "review_status", expect: "draft", value: "approved", reason: "x", sources: SRC }]), approvalsFile(root, ARCH));
  assert.ok(statusOf(res, "p").reasons.some((r) => r.startsWith("protected_field")));
});

t("包內同一欄位出現兩次 → 整包格式錯誤", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch([fillPair[0], { ...fillPair[0], item_id: "dup" }]), approvalsFile(root, ARCH));
  assert.ok(res.fatal.some((e) => e.includes("出現兩次")));
});

t("rejected 一票就擋", () => {
  const root = fixtureRoot();
  const res = KI.evaluate(new KI.Store(root), patch(fillPair), approvalsFile(root, { ...approveAll(fillPair, "ting"), "f-zh": { architecture: "rejected" } }));
  assert.strictEqual(statusOf(res, "f-zh").status, "blocked");
  assert.ok(statusOf(res, "f-en").reasons.some((r) => r.startsWith("pair_held")));
});

t("回滾:逐位元組還原;寫入後又被改過的欄位不還原(回報衝突)", () => {
  const root = fixtureRoot();
  const rel = "data/pathology/condition_canon_shortlist.json";
  const original = fs.readFileSync(path.join(root, rel), "utf8");
  const good = { id: "cond.de_quervain", name_zh: "狄奎凡氏症", name_en: "De Quervain Tenosynovitis", review_status: "draft" };
  const res = KI.applyPatch(new KI.Store(root), patch([...fillPair, { item_id: "n1", op: "add_record", record_id: good.id, record: good, sources: SRC }]), approvalsFile(root, ARCH), { now: "2026-12-16T00:00:00Z" });
  const audit = JSON.parse(fs.readFileSync(res.auditFile, "utf8"));
  const rb = KI.rollback(new KI.Store(root), audit);
  assert.strictEqual(rb.conflicts.length, 0);
  assert.strictEqual(fs.readFileSync(path.join(root, rel), "utf8"), original);
  // 第二輪:寫入後有人手改 etiology_en → 不還原那一條
  const res2 = KI.applyPatch(new KI.Store(root), patch(fillPair), approvalsFile(root, ARCH), { now: "2026-12-16T02:00:00Z" });
  const j = JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
  j.records[0].etiology_en = "Ting edited this by hand afterwards.";
  fs.writeFileSync(path.join(root, rel), JSON.stringify(j, null, 2) + "\n");
  const rb2 = KI.rollback(new KI.Store(root), JSON.parse(fs.readFileSync(res2.auditFile, "utf8")));
  assert.strictEqual(rb2.conflicts.length, 1);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(root, rel), "utf8")).records[0].etiology_en, "Ting edited this by hand afterwards.");
});

t("lift:additive 舊格式轉成契約格式,未對應正式欄位的區塊不轉", () => {
  const src = { baseline_main_commit: "abc", patches: [{ condition_id: "cond.trigger_finger",
    canonical_field_patches_additive: { etiology_en: "Gripping.", etiology_zh: "抓握。" },
    field_sources_additive: { etiology_en: ["pubmed:39716186 (BMC 2024)"] },
    extended_research_enrichment: { prognosis_en: "good" } }] };
  const { patch: p, skipped } = KI.liftAdditive(src, { packageId: "package13", batch: "batch1" });
  assert.strictEqual(p.items.filter((i) => i.op === "fill").length, 2);
  assert.strictEqual(p.items.filter((i) => i.op === "source_update").length, 1);
  assert.deepStrictEqual(p.items[0].sources[0], { type: "pubmed", id: "39716186", locator: "pubmed:39716186 (BMC 2024)" });
  assert.strictEqual(skipped.length, 1);
  assert.deepStrictEqual(KI.validatePatchShape(p), []);
});

t("lift field_deltas(P07 型):空欄→fill、有值→correct 帶 main 現值當 expect;全是高風險、等 SOL+臨床安全", () => {
  const root = fixtureRoot(); const store = new KI.Store(root);
  const src = { base_commit: "f81dfd8f", batch1_deep_xml_audit: [{ drug_id: "drug.digoxin", setid: "4ba277b9-65c2-4361-b8da-eb91068d3076", dailymed_xml_url: "https://dailymed.example/set-1.xml", live_spl_version: 9, live_published_date: "2026-01-01",
    field_deltas: [
      { field: "warnings_en / warnings_zh", change_type: "missing_field_fill", old_state: "null", spl_section: "5 WARNINGS", new_candidate_en: ["Heart block risk (§5.2)."], new_candidate_zh: ["可能造成房室傳導阻滯(§5.2)。"] },
      { field: "drug_interactions_en / drug_interactions_zh", change_type: "substantive_update", old_state: "partial", spl_section: "7 DRUG INTERACTIONS", new_candidate_en: ["Amiodarone raises digoxin levels.", "Verapamil raises digoxin levels."], new_candidate_zh: ["胺碘酮會升高毛地黃濃度。", "維拉帕米會升高毛地黃濃度。"] },
    ] }] };
  const { patch: p } = KI.liftDeltas(src, { packageId: "packageT", batch: "b1", store, baseSha: "abc1234" });
  assert.deepStrictEqual(p.items.map((i) => i.op), ["fill", "fill", "correct", "correct"]);
  assert.deepStrictEqual(p.items[2].expect, ["Amiodarone raises digoxin levels."]);
  const res = KI.evaluate(store, p, approvalsFile(root, ARCH_ONLY));
  assert.ok(res.results.every((r) => r.risk === "high" && r.status === "needs_approval"));
  assert.ok(res.results[2].reasons.includes("awaiting_ting") && res.results[2].reasons.includes("awaiting_sol"));
});

t("穴位的中文側沒有 _zh 後綴:contraindications ↔ contraindications_en 認得配對,中文空著仍然擋", () => {
  const mk = (zh) => { const root = fixtureRoot(); fs.mkdirSync(path.join(root, "data/acupoints"), { recursive: true });
    fs.writeFileSync(path.join(root, "data/acupoints/361.json"), JSON.stringify([{ code: "GB21", nameZh: "肩井", contraindications: zh, contraindications_en: "Generic." }])); return new KI.Store(root); };
  const p = (v) => patch([{ item_id: "c", op: "correct", record_id: "GB21", field: "contraindications_en", expect: "Generic.", value: v, reason: "套版句換成逐穴內容", sources: SRC }]);
  const run = (zh, v) => statusOf(KI.evaluate(mk(zh), p(v), { byItem: ARCH }), "c");
  assert.strictEqual(run(["孕婦禁針。"], ["Contraindicated in pregnancy."]).status, "needs_approval");
  assert.ok(run([], ["Contraindicated in pregnancy."]).reasons.some((x) => /bilingual_pair_missing/.test(x)));
  assert.ok(run(["孕婦禁針。"], ["孕婦禁針"]).reasons.some((x) => /en_has_cjk/.test(x)));
});

t("--assume:前置包只放記憶體,解開參照但不寫檔", () => {
  const root = fixtureRoot(); const store = new KI.Store(root);
  const pre = patch([{ item_id: "s", op: "add_record", record_id: "sym.finger_snapping", record: { id: "sym.finger_snapping", name_zh: "手指彈響", name_en: "Finger snapping", review_status: "draft" }, sources: SRC }]);
  const rel = patch([{ item_id: "r", op: "fill", record_id: "cond.trigger_finger", field: "summary_note", value: "x", sources: SRC }, { item_id: "r2", op: "add_relation", record_id: "cond.trigger_finger", field: "related_patterns", value: ["sym.finger_snapping"], sources: SRC }]);
  assert.strictEqual(statusOf(KI.evaluate(store, rel, { byItem: ARCH }), "r2").status, "blocked");
  KI.assumePatch(store, pre);
  assert.notStrictEqual(statusOf(KI.evaluate(store, rel, { byItem: ARCH }), "r2").status, "blocked");
  assert.strictEqual(read(root, "data/symptoms/symptoms.json").records.length, 1);
});

t("lift:安全欄位的字串包成單元素陣列,逐字不動;其他欄位不包", () => {
  const { patch: p } = KI.liftAdditive({ patches: [{ pattern_id: "pattern.qi_stagnation", canonical_field_patches_additive: { contraindications_zh: "忌滋膩；忌峻補。", mistreatment_consequence_zh: "誤補則滯。" } }] }, { packageId: "packageT", batch: "b1" });
  assert.deepStrictEqual(p.items.map((i) => i.value), [["忌滋膩；忌峻補。"], "誤補則滯。"]);
});

t("安全欄判定:危險、刺法、監測、腎肝考量、誤治都要 SOL 與臨床安全", () => {
  const { SAFETY_FIELD_RE } = require("./lib/knowledge-collections.js");
  for (const f of ["danger", "needling", "acumethodZh", "monitoring_requirements_zh", "renal_considerations_zh", "hepatic_considerations_en", "mistreatment_consequence_zh", "overdose_zh"]) assert.ok(SAFETY_FIELD_RE.test(f), f);
  for (const f of ["etiology_zh", "pinyin", "sources", "risk_factors_en"]) assert.ok(!SAFETY_FIELD_RE.test(f), f);
});

t("審核佇列格式:狀態詞彙、integrated 要有 commit、ready 不能有 blocker", () => {
  const ok = { contract: "acuting-knowledge-review-queue-v1", packages: [{ package_id: "P1", source_verification: "approved", sol_review: "approved", clinical_safety: "not_applicable", architecture_review: "approved", integration_readiness: "integrated", blockers: [], integration_commits: ["abc"] }] };
  assert.deepStrictEqual(KI.checkQueue(ok), []);
  const bad = JSON.parse(JSON.stringify(ok));
  bad.packages[0].integration_commits = []; bad.packages[0].sol_review = "maybe";
  assert.strictEqual(KI.checkQueue(bad).length, 2);
});

t("最外層是陣列的檔(361.json)寫回時不整檔重排", () => {
  const root = fixtureRoot(); fs.mkdirSync(path.join(root, "data/acupoints"), { recursive: true });
  const f = path.join(root, "data/acupoints/361.json");
  const recs = [{ code: "GB21", nameZh: "肩井", cautions: "舊" }, { code: "LU1", nameZh: "中府" }];
  fs.writeFileSync(f, JSON.stringify(recs, null, 2) + "\n");
  const store = new KI.Store(root); const file = store.load("data/acupoints/361.json");
  file.json[0].cautions = "新"; file.dirty = true; store.write();
  recs[0].cautions = "新";
  assert.strictEqual(fs.readFileSync(f, "utf8"), JSON.stringify(recs, null, 2) + "\n");
});

t("穴位考點的中文側是不帶後綴的 exam_pearl:只改英文不該被當成沒有中文對側", () => {
  const root = fixtureRoot(); const f = path.join(root, "data/acupoints/361.json"); fs.mkdirSync(path.dirname(f), { recursive: true });
  const run = (rec) => { fs.writeFileSync(f, JSON.stringify([rec])); return statusOf(KI.evaluate(new KI.Store(root), patch([{ item_id: "p", op: "correct", record_id: "LR14", field: "exam_pearl_en", expect: "Perpendicular.", value: "Oblique.", reason: "x", sources: SRC }]), { byItem: ARCH_ONLY }), "p"); };
  assert.strictEqual(run({ code: "LR14", exam_pearl: "斜刺。", exam_pearl_en: "Perpendicular." }).status, "needs_approval");
  assert.ok(run({ code: "LR14", exam_pearl_en: "Perpendicular." }).reasons.some((x) => /bilingual_pair_missing/.test(x)));
});
t("中藥功效的英文側是 actions_en:兩條一起改可過,只改一邊而條數不同會擋", () => {
  const root = fixtureRoot(); const f = path.join(root, "data/herbs/herb_canon_shortlist.json"); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ records: [{ id: "herb.t", functions_zh: ["止血", "活血"], actions_en: ["Stop Bleeding", "Invigorate Blood"] }] }));
  const zh = { item_id: "z", op: "correct", record_id: "herb.t", field: "functions_zh", expect: ["止血", "活血"], value: ["活血"], reason: "x", sources: SRC };
  const en = { item_id: "e", op: "correct", record_id: "herb.t", field: "actions_en", expect: ["Stop Bleeding", "Invigorate Blood"], value: ["Invigorate Blood"], reason: "x", sources: SRC };
  const both = KI.evaluate(new KI.Store(root), patch([zh, en]), { byItem: ARCH_ONLY });
  assert.ok(["z", "e"].every((i) => statusOf(both, i).status === "needs_approval"), JSON.stringify(both.results));
  assert.ok(statusOf(KI.evaluate(new KI.Store(root), patch([zh]), { byItem: ARCH_ONLY }), "z").reasons.some((x) => /bilingual_length_mismatch/.test(x)));
});

function shapeRoot() {
  const root = fixtureRoot(); const f = path.join(root, "data/pathology/condition_canon_shortlist.json");
  const mk = (i) => ({ id: "cond.s" + i, name_zh: "病" + i, name_en: "S" + i, review_status: "draft",
    risk_factors_zh: [{ factor: "吸菸", direction: "increases", modifiable: true, source: "x" }],
    risk_factors_en: [{ factor: "Smoking", direction: "increases", modifiable: true, source: "x" }],
    acupuncture_scope_zh: { can_treat: "輔助止痛", precautions: "先排除急症", evidence: "unknown" },
    acupuncture_scope_en: { can_treat: "Adjunct pain relief", precautions: "Exclude emergencies", evidence: "unknown" } });
  const j = JSON.parse(fs.readFileSync(f, "utf8")); for (let i = 0; i < 25; i++) j.records.push(mk(i));
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n"); return root;
}
const pairItems = (field, zh, en) => [["zh", zh], ["en", en]].map(([l, value]) => ({ item_id: l, op: "fill", record_id: "cond.trigger_finger", field: field + "_" + l, value, sources: SRC }));

t("形狀不合(純字串、缺鍵)擋下;形狀對的放行", () => {
  const run = (zh, en) => KI.evaluate(new KI.Store(shapeRoot()), patch(pairItems("risk_factors", zh, en)), { byItem: ARCH });
  assert.ok(statusOf(run(["吸菸"], ["Smoking"]), "zh").reasons.some((x) => /^shape_mismatch/.test(x)));
  assert.ok(statusOf(run([{ angle: "吸菸" }], [{ angle: "Smoking" }]), "en").reasons.some((x) => /^shape_mismatch.*factor/.test(x)));
  const full = (factor) => [{ factor, direction: "increases", modifiable: true, source: "x" }];
  assert.strictEqual(statusOf(run(full("久握"), full("Prolonged grip")), "zh").status, "ready");
});

t("正式庫是一段文字、研究包交一串文字 → 不擋(畫面兩種都印)", () => {
  const root = shapeRoot(); const f = path.join(root, "data/pathology/condition_canon_shortlist.json");
  const j = JSON.parse(fs.readFileSync(f, "utf8")); j.records.forEach((r, i) => { if (i) { r.etiology_zh = "反覆用力。"; r.etiology_en = "Repetitive force."; } });
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
  const go = (zh, en) => statusOf(KI.evaluate(new KI.Store(root), patch(pairItems("etiology", zh, en)), { byItem: ARCH }), "zh");
  assert.strictEqual(go(["反覆用力抓握。"], ["Repetitive gripping."]).status, "ready");
  assert.ok(go([{ a: "抓握" }], [{ a: "Grip" }]).reasons.some((x) => /^shape_mismatch/.test(x)));
});

t("樣本不到 20 筆或庫裡本來就混兩種形狀 → 不拿來當尺", () => {
  const res = KI.evaluate(new KI.Store(fixtureRoot()), patch(pairItems("etiology", "反覆用力抓握。", "Repetitive gripping.")), { byItem: ARCH });
  assert.strictEqual(statusOf(res, "zh").status, "ready");
});

t("acupuncture_scope:裡面有 precautions → 要 SOL 與臨床安全;證據等級不在詞彙表 → 擋", () => {
  const run = (evidence) => KI.evaluate(new KI.Store(shapeRoot()), patch(pairItems("acupuncture_scope",
    { can_treat: "輔助止痛", precautions: "先排除骨折", evidence, source: "x" }, { can_treat: "Adjunct", precautions: "Exclude fracture", evidence, source: "x" })), { byItem: ARCH });
  assert.deepStrictEqual(statusOf(run("guideline"), "zh").reasons, ["awaiting_sol", "awaiting_clinical_safety"]);
  assert.ok(statusOf(run("limited_adjunctive_evidence"), "zh").reasons.some((x) => /^value_not_in_vocabulary/.test(x)));
});

t("普通欄位的內文在下急症/禁忌指示 → 要 SOL 與臨床安全;一般內文不升級", () => {
  const run = (zh, en) => statusOf(KI.evaluate(new KI.Store(shapeRoot()), patch(pairItems("etiology", zh, en)), { byItem: ARCH }), "zh");
  assert.deepStrictEqual(run("突發意識改變須撥打 911。", "Call 911 for sudden altered consciousness.").reasons, ["awaiting_sol", "awaiting_clinical_safety"]);
  assert.deepStrictEqual(run("急性紅腫關節嚴禁局部進針。", "Do not needle an acutely inflamed joint.").reasons, ["awaiting_sol", "awaiting_clinical_safety"]);
  assert.deepStrictEqual(run("合併發燒須盡快就醫。", "Fever: go to the emergency department.").reasons, ["awaiting_sol", "awaiting_clinical_safety"], "英文側有指示,中文側也要一起審");
  assert.strictEqual(run("反覆用力抓握。", "Repetitive gripping.").status, "ready");
});

t("內文夾帶開發註記(檔名、待建錄)→ 擋;來源欄不受影響", () => {
  const run = (zh, en) => statusOf(KI.evaluate(new KI.Store(shapeRoot()), patch(pairItems("etiology", zh, en)), { byItem: ARCH }), "zh");
  assert.ok(run("代表方待建錄於 formulas.json。", "Pending canonical formula entry in formulas.json.").reasons.some((x) => /^internal_note_in_content/.test(x)));
  assert.ok(!run("反覆用力抓握。", "Repetitive gripping.").reasons.some((x) => /^internal_note/.test(x)));
  // 理學檢查 id 與課號是內部代碼,夾在句子裡就會印到卡片上;單獨一個 id(連結欄)不算
  assert.ok(run("檢查霍曼氏徵象（exam.homan_sign）。", "Check Homan sign.").reasons.some((x) => /^internal_note_in_content/.test(x)));
  assert.ok(run("依 SWCS2 檢查主動活動度。", "Assess active ROM.").reasons.some((x) => /^internal_note_in_content/.test(x)));
  const { INTERNAL_NOTE_RE } = require("./lib/knowledge-collections");
  for (const ok of ["exam.homan_sign", "swcs2_lab#12", "Physical exam. Check the pulse."]) assert.ok(!INTERNAL_NOTE_RE.test(ok), ok);
});

t("qi_blood_fluid 只收氣血津液精陰陽,病邪(heat/damp/cold)不算", () => {
  const { ENTRY_ENUMS } = require("./lib/knowledge-collections.js");
  const ok = ENTRY_ENUMS["patterns.qi_blood_fluid"];
  for (const v of ["heat", "damp", "cold"]) assert.ok(!ok.has(v), v);
  const lib = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/pathology/pattern_library.json"), "utf8")).records;
  const used = lib.flatMap((r) => r.qi_blood_fluid || []);
  assert.ok(used.length > 0, "正式庫抽到 0 筆");
  assert.deepStrictEqual(used.filter((v) => !ok.has(v)), []);
});

// ---- 2026-12-23 C7:攻擊樣本實測找到的繞道(每一組都有正向與負向) ----
const L = require("./lib/bilingual-safety-lint.js");
const K = require("./lib/knowledge-collections.js");
const COND = "cond.trigger_finger";
const ev = (items, approvals = ARCH, extra) => { const root = fixtureRoot(); return KI.evaluate(new KI.Store(root), patch(items, extra), { byItem: approvals }); };
const pairOf = (zh, en, field = "etiology") => [
  { item_id: "zh", op: "fill", record_id: COND, field: field + "_zh", value: zh, sources: SRC }, { item_id: "en", op: "fill", record_id: COND, field: field + "_en", value: en, sources: SRC }];

t("巢狀安全鍵:值是數字也要 SOL(新卡 detail.max_dose_mg、needle_depth)", () => {
  const card = (x) => ev([{ item_id: "n", op: "add_record", record_id: "sym.zz", record: { id: "sym.zz", name_zh: "測", name_en: "Zz", review_status: "draft", ...x }, sources: SRC }]).results[0];
  assert.ok(card({ inquiry: [{ dimension: "d", detail: { max_dose_mg: 400 } }] }).reasons.includes("awaiting_sol"));
  assert.ok(card({ inquiry: [{ a: [{ b: { needle_depth: 1.5 } }] }] }).reasons.includes("awaiting_sol"));
  assert.strictEqual(card({ inquiry: [{ dimension: "d", detail: { onset: "晨起" } }] }).status, "ready");
  assert.strictEqual(card({ inquiry: [{ detail: { max_dose_mg: null } }] }).status, "ready", "空值不算");
});
t("安全用語躲不過:簡體、零寬字元、字間空白、救護車、劑量、抗凝、自殺;一般句子不受影響", () => {
  for (const [zh, en] of [["出现胸痛请急诊。", "Chest pain needs care."], ["請停\u200b藥觀察。", "Observe."], ["請 停 藥 觀察。", "Observe."], ["請叫救護車。", "Call for help."],
    ["每次服十毫升。", "Take 10 mg twice daily."], ["服用抗凝血劑者注意。", "Note for those on blood thinners."], ["出現自殺念頭。", "Self-destructive thoughts."], ["留意呼吸。", "Go to the ER."], ["避免在該處深刺。", "Be gentle there."]]) {
    const r = ev(pairOf(zh, en)).results;
    assert.ok(r.every((x) => x.reasons.includes("awaiting_sol")), zh + " / " + en + " → " + JSON.stringify(r.map((x) => x.reasons)));
  }
  assert.ok(ev(pairOf("反覆用力抓握。", "Repetitive gripping.")).results.every((x) => x.status === "ready"));
});
t("修正時刪掉急症字句 = 高風險;舊文沒有安全句的修正只等 Ting", () => {
  const go = (old) => {
    const root = fixtureRoot(), rel = "data/pathology/condition_canon_shortlist.json", j = read(root, rel);
    j.records[0].summary_en = old; j.records[0].summary_zh = "手指卡住。"; fs.writeFileSync(path.join(root, rel), JSON.stringify(j, null, 2));
    return KI.evaluate(new KI.Store(root), patch([{ item_id: "c", op: "correct", record_id: COND, field: "summary_en", expect: old, value: "A benign tendon problem.", reason: "x", sources: SRC }]), { byItem: ARCH_ONLY }).results[0];
  };
  assert.deepStrictEqual(go("Fever with a red finger is an emergency.").reasons, ["awaiting_ting", "awaiting_sol", "awaiting_clinical_safety"]);
  assert.deepStrictEqual(go("A common tendon problem.").reasons, ["awaiting_ting"]);
});
t("只送英文、正式庫中文是急症句 → 一起送 SOL", () => {
  const root = fixtureRoot(), rel = "data/pathology/condition_canon_shortlist.json", j = read(root, rel);
  j.records[0].etiology_zh = "合併發燒要立即就醫。"; fs.writeFileSync(path.join(root, rel), JSON.stringify(j, null, 2));
  const r = KI.evaluate(new KI.Store(root), patch([{ item_id: "en", op: "fill", record_id: COND, field: "etiology_en", value: "May come with fever.", sources: SRC }]), { byItem: ARCH }).results[0];
  assert.ok(r.reasons.includes("awaiting_sol") && r.review_signals.some((s) => s.kind === "urgency"));
});
t("source_update 只能寫來源欄;add_relation 只收 id(不能拿來加正文)", () => {
  const r = ev([
    { item_id: "s1", op: "source_update", record_id: "herb.zi_su_zi", field: "actions_zh", value: ["可大量服用"] },
    { item_id: "s2", op: "source_update", record_id: COND, field: "sources", value: ["pubmed:1"], sources: SRC },
    { item_id: "a1", op: "add_relation", record_id: "herb.zi_su_zi", field: "actions_zh", value: ["可大量服用"], sources: SRC }]);
  assert.ok(statusOf(r, "s1").reasons.some((x) => /^op_field_mismatch/.test(x)));
  assert.ok(!statusOf(r, "s2").reasons.some((x) => /^op_field_mismatch/.test(x)));
  assert.ok(statusOf(r, "a1").reasons.some((x) => /^op_field_mismatch/.test(x)));
});
t("巢狀路徑也查雙語與空洞:中文欄塞英文句、跳號索引都擋", () => {
  const go = (field, value) => ev([{ item_id: "n", op: "correct", record_id: "herb.zi_su_zi", field, expect: undefined, value, reason: "x", sources: SRC }], ARCH_ONLY).results[0].reasons;
  assert.ok(go("actions_zh[0]", "Descends qi and transforms phlegm for cough").some((x) => /^zh_has_english_sentence/.test(x)));
  assert.ok(go("actions_zh[9]", "止咳").some((x) => /^path_gap/.test(x)));
  const ok = ev([{ item_id: "n", op: "correct", record_id: "herb.zi_su_zi", field: "actions_zh[0]", expect: "降氣化痰", value: "降氣消痰", reason: "x", sources: SRC }], ARCH_ONLY).results[0];
  assert.deepStrictEqual(ok.reasons, ["awaiting_ting"]);
});
t("核准綁內容版本:patch 改一個字舊核准就失效;醫學與安全閘門不收 \"*\"", () => {
  const items = [{ item_id: "s-en", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_en", value: ["Use with caution in loose stools."], sources: SRC },
    { item_id: "s-zh", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_zh", value: ["脾虛便溏者慎用。"], sources: SRC }];
  const ok = approveAll(items, "ting", "sol", "clinical_safety");
  assert.ok(ev(items, ok).results.every((r) => r.status === "ready"));
  const edited = [items[0], { ...items[1], value: ["脾虛便溏者可用。"] }];
  assert.ok(statusOf(ev(edited, ok), "s-zh").reasons.includes("approval_stale_sol"));
  assert.notStrictEqual(statusOf(ev(edited, ok), "s-en").status, "ready", "對側核准失效,本側也不能單獨上");
  assert.ok(ev(items, { "*": { architecture: "approved", sol: "approved", clinical_safety: "approved" } }).results.every((r) => r.reasons.includes("approval_unbound_sol")));
  const noSha = Object.fromEntries(Object.entries(ok).map(([k, v]) => [k, { ...v, content_sha: undefined }]));
  assert.ok(ev(items, noSha).results.every((r) => r.status === "needs_approval"));
});
t("核准檔:人審閘門缺 by/date/quote 就拒收;v1 舊檔讀得到但不再授權", () => {
  const root = fixtureRoot(), f = path.join(root, "a.json"), p = patch(fillPair);
  const w = (x) => fs.writeFileSync(f, JSON.stringify({ package_id: "packageT", batch: "b1", ...x }));
  w({ contract: KI.APPROVAL_CONTRACT, approvals: { x: { sol: "approved", content_sha: "0" } } });
  assert.throws(() => KI.loadApprovals(f, p), /signoffs/);
  w({ contract: KI.APPROVAL_CONTRACT, signoffs: { sol: { by: "SOL", date: "2026-12-23", quote: "核准" } }, approvals: { x: { sol: "approved", content_sha: "0" } } });
  assert.ok(KI.loadApprovals(f, p).byItem.x);
  w({ contract: "acuting-knowledge-approvals-v1", approvals: { "s-en": { architecture: "approved", sol: "approved", clinical_safety: "approved" } } });
  const it = [{ item_id: "s-en", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_en", value: ["Loose stools."], sources: SRC }, { item_id: "s-zh", op: "fill", record_id: "herb.zi_su_zi", field: "cautions_zh", value: ["便溏者留意。"], sources: SRC }];
  assert.ok(statusOf(KI.evaluate(new KI.Store(root), patch(it), KI.loadApprovals(f, p)), "s-en").reasons.includes("approval_unbound_sol"));
});
t("deepen 沒帶 expect 又查不到基準 → 擋;帶了且相符 → 只等 Ting", () => {
  const d = (x) => ev([{ item_id: "d", op: "deepen", record_id: COND, field: "summary_en", value: "Narrowing of the flexor tendon sheath at the A1 pulley causing catching, locking and pain.", reason: "x", sources: SRC, ...x }], ARCH_ONLY).results[0].reasons;
  assert.ok(d({}).some((x) => /^expect_missing/.test(x)));
  assert.deepStrictEqual(d({ expect: "Narrowing of the flexor tendon sheath causing catching and pain." }), ["awaiting_ting"]);
  assert.ok(d({ expect: "Some older sentence." }).some((x) => /^conflict/.test(x)));
});
t("deepen 沒帶 expect:用基準版比,正式庫在那之後改過 → conflict", () => {
  const { execFileSync } = require("child_process");
  const root = fixtureRoot(), rel = "data/pathology/condition_canon_shortlist.json";
  const g = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...a], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  g("init", "-q"); g("add", "-A"); g("commit", "-qm", "base"); const base = g("rev-parse", "HEAD");
  const it = [{ item_id: "d", op: "deepen", record_id: COND, field: "summary_en", value: "Narrowing of the flexor tendon sheath at the A1 pulley causing catching, locking and pain in the finger every morning.", reason: "x", sources: SRC }];
  const run = () => KI.evaluate(new KI.Store(root), patch(it, { base_main_sha: base }), { byItem: ARCH_ONLY }).results[0].reasons;
  assert.deepStrictEqual(run(), ["awaiting_ting"]);
  const j = read(root, rel); j.records[0].summary_en = "Newer canonical sentence."; fs.writeFileSync(path.join(root, rel), JSON.stringify(j, null, 2));
  assert.ok(run().some((x) => /^conflict/.test(x)));
});
t("穴位的配對欄(cautions ↔ cautionsEn、contraindications ↔ _en)一側被擋,另一側不能單獨上", () => {
  const root = fixtureRoot(); fs.mkdirSync(path.join(root, "data/acupoints"), { recursive: true });
  fs.writeFileSync(path.join(root, "data/acupoints/361.json"), JSON.stringify([{ code: "ST36", name_zh: "足三里", contraindications: [], contraindications_en: [] }]));
  const items = [{ item_id: "z", op: "fill", record_id: "ST36", field: "contraindications", value: ["局部感染處不針。"], sources: SRC }, { item_id: "e", op: "fill", record_id: "ST36", field: "contraindications_en", value: ["Do not needle through infected skin."], sources: SRC }];
  const ap = approveAll(items, "ting", "sol", "clinical_safety"); ap.z.sol = "rejected";
  const r = KI.evaluate(new KI.Store(root), patch(items), { byItem: ap });
  assert.strictEqual(statusOf(r, "z").status, "blocked");
  assert.ok(statusOf(r, "e").reasons.some((x) => /^pair_held/.test(x)), JSON.stringify(statusOf(r, "e").reasons));
});
t("來源編號格式:不可能是真編號的擋;正常與只有 url 的放行", () => {
  const go = (s) => ev(pairOf("反覆用力抓握。", "Repetitive gripping.").map((x) => ({ ...x, sources: [s] }))).results[0];
  for (const s of [{ type: "pubmed", id: "abc" }, { type: "dailymed", id: "8b8ad213-1" }, { type: "doi", id: "doi pending" }]) assert.ok(go(s).reasons.some((x) => /^source_id_malformed/.test(x)), s.id);
  for (const s of [{ type: "pubmed", id: "PMID: 12345678" }, { type: "doi", id: "10.1000/xyz123" }, { type: "url", url: "https://medlineplus.gov/x" }]) assert.strictEqual(go(s).status, "ready", JSON.stringify(s));
});
t("英文佔位句(指回中文卡、aligned to cautions_zh[2])擋下", () => {
  for (const s of ["Clinical anatomical safety caution (aligned to cautions_zh[2] for GB21).", "Follow standard guidance listed on the canonical Chinese card.", "Clinical safety alignment (3): Maintain depth."])
    assert.ok(statusOf(ev(pairOf("反覆用力抓握。", s)), "en").reasons.some((x) => /^internal_note_in_content/.test(x)), s);
});
t("雙語訊號:數字、禁止、急症對不上才報;正常改寫不報;訊號只送審、不擋", () => {
  const k = (z, e) => L.pairSignals(z, e).map((x) => x.kind);
  assert.deepStrictEqual(k("斜刺 0.3～0.5 寸", "Oblique 0.5–0.8 cun"), ["unit_number"]);
  assert.deepStrictEqual(k("斜刺 0.5 寸", "Oblique 0.5 cun"), []);
  assert.deepStrictEqual(k("48 小時內就醫", "within 48h see a clinician"), []);
  assert.deepStrictEqual(k("孕婦禁針", "Located on the midline"), ["prohibition"]);
  assert.deepStrictEqual(k("孕婦禁針", "Do not needle in pregnancy"), []);
  assert.deepStrictEqual(k("避開神經", "Stay lateral to the nerve"), []);
  assert.deepStrictEqual(k("胸痛要送急診", "Chest pain may occur"), ["urgency"]);
  assert.deepStrictEqual(k([], "x"), []);
  const r = ev(pairOf("症狀通常 3 天緩解。", "Usually settles in 30 days.")).results;
  assert.ok(r.every((x) => x.status === "needs_approval" && x.reasons.includes("awaiting_sol")));
});

t("新藥卡的查證帳:沒附就擋、附了但編號不同也擋、齊了才寫,而且回滾會一起拿掉", () => {
  const DM = "data/pharmacology/dailymed_api_responses.json", ML = "data/pharmacology/medlineplus_verified_links.json", id = "drug.testamol", sid = "4ba277b9-65c2-4361-b8da-eb91068d3076", url = "https://medlineplus.gov/druginfo/meds/a600001.html";
  const mk = () => { const root = fixtureRoot(); for (const f of [DM, ML]) { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), "[]\n"); } return root; };
  const items = [{ item_id: "d", op: "add_record", record_id: id, record: { id, name_zh: "測試藥", name_en: "Testamol", review_status: "draft", dailymed_setid: sid, medlineplus_url: url, medlineplus_url_kind: "verified_exact" }, sources: SRC }];
  const dm = { drug_id: id, setid: sid, active_ingredient: "TESTAMOL", verified_sections: ["WARNINGS"], source_endpoint: "x", retrieved_date: "2026-12-22" }, ml = { drug_id: id, medlineplus_url: url, medlineplus_url_kind: "verified_exact", medlineplus_verified_on: "2026-12-22", source_index_page: "x" };
  const ap = { byItem: approveAll(items, "ting", "sol", "clinical_safety") };
  assert.strictEqual(KI.evaluate(new KI.Store(mk()), patch(items), ap).results[0].reasons.filter((x) => /^evidence_ledger_missing/.test(x)).length, 2);
  const wrong = new KI.Store(mk()); wrong.addEvidence(DM, [{ ...dm, setid: "0" + sid.slice(1) }]); wrong.addEvidence(ML, [ml]);
  assert.ok(KI.evaluate(wrong, patch(items), ap).results[0].reasons.some((x) => /^evidence_ledger_mismatch/.test(x)));
  assert.throws(() => new KI.Store(mk()).addEvidence(DM, [{ drug_id: id, setid: sid }]), /缺/);
  assert.throws(() => new KI.Store(mk()).addEvidence("data/x.json", [dm]), /不認得/);
  const root = mk(), st = new KI.Store(root); st.addEvidence(DM, [dm]); st.addEvidence(ML, [ml, { ...ml, drug_id: "drug.other" }]);
  const r = KI.applyPatch(st, patch(items), ap, { now: "2026-12-23T00:00:00Z" });
  assert.strictEqual(r.results[0].status, "ready"); assert.deepStrictEqual(read(root, DM).map((x) => x.drug_id), [id]); assert.deepStrictEqual(read(root, ML).map((x) => x.drug_id), [id], "只寫有落庫的那味");
  KI.rollback(new KI.Store(root), read(root, path.relative(root, r.auditFile))); assert.deepStrictEqual(read(root, DM), []); assert.ok(!read(root, "data/pharmacology/drugs.json").records.some((x) => x.id === id));
});
t("共同照護寫停藥:沒寫由開藥醫師決定就擋;「絕不可建議停用」「請聯絡原醫師」不算", () => {
  for (const s of ["服藥期間建議停用該藥。", "Discontinue the PPI before testing."]) assert.ok(K.stopsDrugWithoutPrescriber(s), s);
  for (const s of ["絕不可建議病人停用史他汀。", "NEVER advise stopping taking statins.", "停藥前請聯絡開藥醫師。", "定期回診。", ""]) assert.ok(!K.stopsDrugWithoutPrescriber(s), s);
});
t("對側是一段文字時,本側交一段文字不算形狀不合(不受其他包先後影響)", () => {
  const root = fixtureRoot(), rel = "data/pharmacology/drugs.json", j = read(root, rel);
  for (let i = 0; i < 25; i++) j.records.push({ id: "drug.f" + i, name_en: "F" + i, monitoring_requirements_zh: ["監測"], monitoring_requirements_en: ["Monitor"] });
  j.records[0].monitoring_requirements_en = "Monitor INR."; j.records.push({ id: "drug.g", name_en: "G" }); fs.writeFileSync(path.join(root, rel), JSON.stringify(j, null, 2));
  const go = (id) => KI.evaluate(new KI.Store(root), patch([{ item_id: "z", op: "fill", record_id: id, field: "monitoring_requirements_zh", value: "監測 INR。", sources: SRC }]), { byItem: ARCH }).results[0].reasons;
  assert.ok(!go("drug.digoxin").some((x) => /^shape_mismatch/.test(x))); assert.ok(go("drug.g").some((x) => /^shape_mismatch/.test(x)));
});

t("帳本:一條退件只有一個主因與負責人;安全句逐句抽出、中英都抽得到;SOL 排序先看線上要改的", () => {
  const B = require("./build-review-ledger.js");
  assert.deepStrictEqual(B.primaryReason(["pair_held: x", "shape_mismatch: y", "conflict: z"]), { code: "conflict", owner: "antigravity" });
  assert.strictEqual(B.primaryReason(["new_field: a"]).owner, "claude");
  assert.strictEqual(B.primaryReason(["something_new: a"]).code, "something_new", "沒登記的原因不能被吞掉");
  const all = [...fs.readFileSync(path.join(__dirname, "knowledge-ingest.js"), "utf8").matchAll(/reasons\.push\([`"]([a-z_]+)[:`"]/g)].map((x) => x[1]).filter((x) => x !== "schema");
  assert.ok(all.length > 20); const known = new Set(B.REASONS.map(([k]) => k)); assert.deepStrictEqual([...new Set(all)].filter((x) => !known.has(x)), [], "引擎的每個退件原因都要有負責人");
  const s = B.safetySentences(["平常多喝水。胸痛立即撥打 911!休息即可。", { a: "Stop taking it. Rest." }]);
  assert.deepStrictEqual(s.map((x) => x.text), ["胸痛立即撥打 911!", "Stop taking it."]); assert.deepStrictEqual(s[1].kinds, ["stop_medication"]);
  const tier = (it, r = {}) => B.solTier(it, r);
  assert.strictEqual(tier({ op: "correct", field: "summary_en", record_id: "x" }), 1);
  assert.strictEqual(tier({ op: "fill", field: "inquiry_zh", record_id: "x" }, { review_signals: [{ kind: "unit_number" }] }), 2);
  assert.strictEqual(tier({ op: "fill", field: "cautionsEn", record_id: "ST36" }), 3); assert.strictEqual(tier({ op: "fill", field: "inquiry_zh", record_id: "x" }), 4);
});

t("架構核准單獨不能讓醫學內容入庫:換句話說躲過關鍵字也一樣;補出處例外", () => {
  for (const [z, e] of [["孕婦不可使用。", "Not for use in pregnancy."], ["深度一寸。", "Depth of one cun."], ["可替代降壓藥。", "Can replace antihypertensive medication."], ["反覆用力抓握。", "Repetitive gripping."]])
    for (const r of ev(pairOf(z, e), ARCH_ONLY).results) assert.ok(r.status === "needs_approval" && r.reasons.includes("awaiting_ting"), z);
  assert.deepStrictEqual(ev([{ item_id: "r", op: "add_relation", record_id: COND, field: "related_patterns", value: ["pattern.qi_stagnation"], sources: SRC }], ARCH_ONLY).results[0].reasons, ["awaiting_ting"]);
  assert.deepStrictEqual(ev([{ item_id: "n", op: "add_record", record_id: "cond.new_x", record: { id: "cond.new_x", name_zh: "新病", name_en: "New X", review_status: "draft" }, sources: SRC }], ARCH_ONLY).results[0].reasons, ["awaiting_ting"]);
  assert.strictEqual(ev([{ item_id: "s", op: "source_update", record_id: COND, field: "field_sources.etiology_en", value: ["pubmed:12345678"], sources: SRC }], ARCH_ONLY).results[0].status, "ready");
});
t("第二批安全用語:孕期不宜、減量、交互作用、肝毒、中毒、停止服用、公克數 → 送 SOL", () => {
  for (const [z, e] of [["孕婦不宜。", "Gentle care."], ["腎功能不全者減量。", "x"], ["會與華法林產生交互作用。", "x"], ["有肝毒性。", "x"], ["每日 9 克。", "x"], ["留意。", "Interacts with warfarin."], ["留意。", "Stop your medication."], ["留意。", "Avoid in pregnancy."]])
    assert.ok(ev(pairOf(z, e)).results.every((r) => r.reasons.includes("awaiting_sol")), z + e);
  assert.ok(ev(pairOf("懷孕、糖尿病是常見因素。", "Pregnancy and diabetes are common factors.")).results.every((r) => r.status === "ready"), "只是提到懷孕不算");
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
