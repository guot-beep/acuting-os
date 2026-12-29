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
      summary_zh: "手指屈肌腱鞘狹窄造成卡住與疼痛。", summary_en: "Narrowing of the flexor tendon sheath causing catching and pain.", related_patterns: [] },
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
  fs.writeFileSync(f, JSON.stringify({ contract: KI.APPROVAL_CONTRACT, package_id: "packageT", batch: "b1", approvals }));
  return { byItem: approvals };
}
const read = (root, rel) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
const statusOf = (res, id) => res.results.find((r) => r.item_id === id);

const fillPair = [
  { item_id: "f-en", op: "fill", record_id: "cond.trigger_finger", field: "etiology_en", value: "Repetitive forceful gripping; associated with diabetes mellitus.", sources: SRC },
  { item_id: "f-zh", op: "fill", record_id: "cond.trigger_finger", field: "etiology_zh", value: "反覆用力抓握;與糖尿病相關。", sources: SRC },
];
const ARCH = { "*": { architecture: "approved" } };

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
  const shorter = KI.evaluate(store, patch([{ item_id: "d", op: "deepen", record_id: "cond.trigger_finger", field: "summary_en", value: "Short.", reason: "x", sources: SRC }]), approvalsFile(root, ARCH));
  assert.ok(statusOf(shorter, "d").reasons.some((r) => r.startsWith("shrinks")));
  const longer = KI.evaluate(store, patch([
    { item_id: "d-en", op: "deepen", record_id: "cond.trigger_finger", field: "summary_en", value: "Narrowing of the flexor tendon sheath at the A1 pulley causing catching, locking and pain.", reason: "add pulley", sources: SRC },
    { item_id: "d-zh", op: "deepen", record_id: "cond.trigger_finger", field: "summary_zh", value: "手指屈肌腱鞘在 A1 滑車處狹窄,造成卡住、鎖住與疼痛。", reason: "補滑車", sources: SRC },
  ]), approvalsFile(root, ARCH));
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
  const res = KI.applyPatch(new KI.Store(root), p, approvalsFile(root, { "*": { architecture: "approved", sol: "approved", clinical_safety: "approved" } }), { now: "2026-12-16T00:00:00Z" });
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
  const res = KI.evaluate(new KI.Store(root), patch(fillPair), approvalsFile(root, { "*": { architecture: "approved" }, "f-zh": { architecture: "rejected" } }));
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
  const src = { base_commit: "f81dfd8f", batch1_deep_xml_audit: [{ drug_id: "drug.digoxin", setid: "set-1", dailymed_xml_url: "https://dailymed.example/set-1.xml", live_spl_version: 9, live_published_date: "2026-01-01",
    field_deltas: [
      { field: "warnings_en / warnings_zh", change_type: "missing_field_fill", old_state: "null", spl_section: "5 WARNINGS", new_candidate_en: ["Heart block risk (§5.2)."], new_candidate_zh: ["可能造成房室傳導阻滯(§5.2)。"] },
      { field: "drug_interactions_en / drug_interactions_zh", change_type: "substantive_update", old_state: "partial", spl_section: "7 DRUG INTERACTIONS", new_candidate_en: ["Amiodarone raises digoxin levels.", "Verapamil raises digoxin levels."], new_candidate_zh: ["胺碘酮會升高毛地黃濃度。", "維拉帕米會升高毛地黃濃度。"] },
    ] }] };
  const { patch: p } = KI.liftDeltas(src, { packageId: "packageT", batch: "b1", store, baseSha: "abc1234" });
  assert.deepStrictEqual(p.items.map((i) => i.op), ["fill", "fill", "correct", "correct"]);
  assert.deepStrictEqual(p.items[2].expect, ["Amiodarone raises digoxin levels."]);
  const res = KI.evaluate(store, p, approvalsFile(root, ARCH));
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

t("中藥功效的英文側是 actions_en:兩條一起改可過,只改一邊而條數不同會擋", () => {
  const root = fixtureRoot(); const f = path.join(root, "data/herbs/herb_canon_shortlist.json"); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ records: [{ id: "herb.t", functions_zh: ["止血", "活血"], actions_en: ["Stop Bleeding", "Invigorate Blood"] }] }));
  const zh = { item_id: "z", op: "correct", record_id: "herb.t", field: "functions_zh", expect: ["止血", "活血"], value: ["活血"], reason: "x", sources: SRC };
  const en = { item_id: "e", op: "correct", record_id: "herb.t", field: "actions_en", expect: ["Stop Bleeding", "Invigorate Blood"], value: ["Invigorate Blood"], reason: "x", sources: SRC };
  const both = KI.evaluate(new KI.Store(root), patch([zh, en]), { byItem: ARCH });
  assert.ok(["z", "e"].every((i) => statusOf(both, i).status === "needs_approval"), JSON.stringify(both.results));
  assert.ok(statusOf(KI.evaluate(new KI.Store(root), patch([zh]), { byItem: ARCH }), "z").reasons.some((x) => /bilingual_length_mismatch/.test(x)));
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

t("補充劑集合(2026-12-23 登記):supp.* 找得到集合,整張卡都算高風險,新卡要中英成對", () => {
  const K = require("./lib/knowledge-collections.js");
  assert.strictEqual(K.collectionForId("supp.vitamin_c"), "supplements");
  const root = fixtureRoot();
  fs.mkdirSync(path.join(root, "data/supplements"), { recursive: true });
  fs.writeFileSync(path.join(root, "data/supplements/supplements.json"), JSON.stringify({ records: [
    { id: "supp.melatonin", name_zh: "褪黑激素", name_en: "Melatonin", category: "antioxidants_coenzymes", review_status: "skeleton_unreviewed" }] }));
  const rec = { id: "supp.vitamin_c", name_zh: "維生素 C", name_en: "Vitamin C", category: "vitamins", review_status: "draft",
    evidence_snapshot_en: "Prevents and treats scurvy.", evidence_snapshot_zh: "可預防與治療壞血病。" };
  const ok = statusOf(KI.evaluate(new KI.Store(root), patch([{ item_id: "s1", op: "add_record", record_id: rec.id, record: rec, sources: SRC }]), { byItem: ARCH }), "s1");
  assert.strictEqual(ok.risk, "high");
  assert.strictEqual(ok.status, "needs_approval", JSON.stringify(ok.reasons));
  const oneSided = { ...rec };
  delete oneSided.evidence_snapshot_zh;
  const bad = statusOf(KI.evaluate(new KI.Store(root), patch([{ item_id: "s2", op: "add_record", record_id: rec.id, record: oneSided, sources: SRC }]), { byItem: ARCH }), "s2");
  assert.ok(bad.reasons.some((x) => /^bilingual_pair_missing/.test(x)), JSON.stringify(bad.reasons));
});

t("2026-12-23 重交稿的四種新錯:中英結構不同、樣板句、壞句、查證過程印上卡", () => {
  const K = require("./lib/knowledge-collections.js");
  // 中英結構:方向、可否介入、連到哪張證型卡,兩側必須一樣
  const rf = (modifiable, direction) => [{ factor: "x", direction, modifiable, source: "PMID 1" }];
  const run = (zh, en) => {
    const res = KI.evaluate(new KI.Store(shapeRoot()), patch(pairItems("risk_factors", zh, en)), { byItem: ARCH });
    return ["zh", "en"].map((id) => statusOf(res, id).reasons.filter((x) => /^bilingual_structure_mismatch/.test(x)).length);
  };
  assert.deepStrictEqual(run(rf(true, "increases"), rf(false, "increases")), [1, 1]);
  assert.deepStrictEqual(run(rf(true, "increases"), rf(true, "decreases")), [1, 1]);
  assert.deepStrictEqual(run(rf(true, "increases"), rf(true, "increases")), [0, 0]);
  // 樣板句:同一句貼在五張以上的卡才算;四張不算
  const tpl = (n) => {
    const items = Array.from({ length: n }, (_, i) => ({ item_id: "t" + i, op: "deepen", record_id: "cond.t" + i, field: "acupuncture_scope_zh",
      value: { can_treat: "這張卡自己的內容第" + i + "句,各不相同。", precautions: "施針前詳細評估,並遵守無菌操作原則。", co_management: "共照", evidence: "unknown", source: "PMID 1" }, sources: SRC }));
    return KI.evaluate(new KI.Store(shapeRoot()), patch(items), { byItem: ARCH }).results.filter((r) => r.reasons.some((x) => /^template_sentence: acupuncture_scope_zh\.precautions/.test(x))).length;
  };
  assert.strictEqual(tpl(5), 5);
  assert.strictEqual(tpl(4), 0);
  // 壞句與沒填到的值
  for (const bad of ["PMID:undefined (PMID:37252462)", "神闕（，隔鹽灸）", "加重。。", "Middle Qi .", "BL13 and , BL23"]) assert.ok(K.BROKEN_TEXT_RE.test(bad), bad);
  for (const ok of ["疼痛（夜間加重）。", "Fever; and chills.", "Use BL13, BL23 and KI3.", "HT7 + KI3 (Yuan-Source pairing)", "undefinedness"]) assert.ok(!K.BROKEN_TEXT_RE.test(ok), ok);
  // 只叫人照規範、看中文卡的替代句:擋;真的寫出內容的安全句:不擋
  const line = (en) => statusOf(KI.evaluate(new KI.Store(shapeRoot()), patch(pairItems("red_flags", ["胸痛時立即就醫。"], [en])), { byItem: ARCH }), "en").reasons.some((x) => /^placeholder_line/.test(x));
  for (const bad of ["Clinical anatomical safety caution (aligned to cautions_zh[1] for BL15): follow CNT.", "Follow individualized Clean Needle Technique (CNT) depth and anatomical precautions.", "Clinical safety alignment (2): Maintain individualized CNT depth.", "Follow precautions listed on the canonical Chinese card."]) assert.ok(line(bad), bad);
  for (const ok of ["Chest pain needs immediate medical care.", "Avoid deep needling; follow Clean Needle Technique depth limits of 0.3-0.5 cun."]) assert.ok(!line(ok), ok);
  for (const bad of ["遵循正典英文卡片所載之解剖定位與安全進針注意事項。", "既有定位與基礎操作提示（詳見英文條目並配合個別體型調整）。"]) assert.ok(K.PLACEHOLDER_LINE_RE.test(bad), bad);
  // 進針寸數:禁止句、定位句不算;有刺法動詞的才算
  assert.deepStrictEqual(K.needleDepths("耳上髮際處，沿皮下平刺 0.5–0.8 寸。"), [0.8]);
  assert.deepStrictEqual(K.needleDepths("Hairline above ear; subcutaneous 0.5-0.8 cun."), [0.8]);
  for (const none of ["外踝上約 4–5 寸處穿出深筋膜。", "嚴禁直刺超過 1–2 寸。", "Never insert 1.0-2.0 cun.", "旁開 1.5 寸。"]) assert.deepStrictEqual(K.needleDepths(none), [], none);
  // 查證過程與研究包自評不印上卡
  for (const bad of ["verified via NCBI efetch XML", "P18 Batch 3 稿", "Research pack rating: moderate", "研究包標示:中等", "待 SOL 裁定", "（穴下緊鄰腎臟；已修正原「直刺 0.3～0.5 寸」）。"]) assert.ok(K.INTERNAL_NOTE_RE.test(bad), bad);
});

t("正式卡原有的英文引句一字不改就不重判;新寫的、改過的英文句照擋", () => {
  const root = fixtureRoot(); const f = path.join(root, "data/pharmacology/drugs.json");
  const quote = "課本寫傳統上不宜灸，原文「Traditionally not recommended to moxa」。";
  const j = JSON.parse(fs.readFileSync(f, "utf8")); j.records[0].drug_interactions_zh.push(quote); j.records[0].drug_interactions_en.push("Course text: moxa not recommended.");
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
  const old = j.records[0].drug_interactions_zh;
  const flagged = (value) => statusOf(KI.evaluate(new KI.Store(root), patch([{ item_id: "k", op: "deepen", record_id: "drug.digoxin", field: "drug_interactions_zh", value, reason: "測試", sources: SRC }]), { byItem: ARCH }), "k")
    .reasons.some((x) => x.startsWith("zh_has_english_sentence"));
  assert.strictEqual(flagged([...old, "併用利尿劑時監測血鉀。"]), false);
  assert.strictEqual(flagged([...old, "Monitor serum potassium with diuretics."]), true);
  assert.strictEqual(flagged([old[0], quote, quote.replace("moxa", "use moxa here")]), true);
});

const KC = require("./lib/knowledge-collections.js");
t("警告新寫的寸數比卡上針法深就擋;原句照舊、只在後面接新句的不擋", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ki-depth-")); fs.cpSync(fixtureRoot(), root, { recursive: true });
  const f = path.join(root, KC.COLLECTIONS.acupoints.file); fs.mkdirSync(path.dirname(f), { recursive: true });
  const live = "Temporal hairline; subcutaneous 0.5-0.8 cun.";
  const rec = { id: "GB4", code: "GB4", needling: "平刺0.3～0.5寸", cautions_zh: ["避開顳淺動脈。"], cautions_en: [live] };
  fs.writeFileSync(f, JSON.stringify([rec]));
  const deep = (field, value) => statusOf(KI.evaluate(new KI.Store(root), patch([{ item_id: "k", op: "correct", record_id: "GB4", field, value, expect: rec[field], reason: "測試", sources: SRC }]), { byItem: ARCH }), "k")
    .reasons.some((x) => x.startsWith("depth_deeper_than_card"));
  assert.strictEqual(deep("cautions_zh", ["避開顳淺動脈。", "沿皮下平刺 0.5–0.8 寸。"]), true);
  assert.strictEqual(deep("cautions_zh", ["避開顳淺動脈。", "沿皮下平刺 0.3–0.5 寸。"]), false);
  assert.strictEqual(deep("cautions_en", [live + " Avoid the superficial temporal artery."]), false);
  assert.strictEqual(deep("cautions_en", [live + " Insert 1.0-1.5 cun."]), true);
});

t("新增經外奇穴:中文側沒有 _zh 後綴也認得配對;真的缺一側、長度不同、英文欄混中文照擋", () => {
  const root = fixtureRoot(); const f = path.join(root, "data/acupoints/extra_points.json");
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, "[]\n");
  const full = { id: "ex.t1", code: "EX-T1", nameZh: "試穴", nameEn: "Test point", review_status: "draft",
    location: "肩前部。", locationEn: "Anterior shoulder.", needling: "直刺。", needlingEn: "Perpendicular.",
    cautions: ["勿向內側深刺。"], cautionsEn: ["Avoid deep medial insertion."],
    exam_importance: "考綱列名。", exam_importance_en: "Listed in the outline.", exam_pearl: "定位在前。", exam_pearl_en: "Located anteriorly." };
  const run = (over) => statusOf(KI.evaluate(new KI.Store(root), patch([{ item_id: "x", op: "add_record", record_id: "ex.t1", record: { ...full, ...over }, sources: SRC }]), { byItem: ARCH }), "x");
  assert.strictEqual(run({}).collection, "extra_points");
  assert.strictEqual(run({}).status, "needs_approval", JSON.stringify(run({}).reasons));
  for (const [en, zh] of [["locationEn", "location"], ["needlingEn", "needling"], ["cautionsEn", "cautions"], ["exam_importance_en", "exam_importance"], ["exam_pearl_en", "exam_pearl"]]) {
    for (const gone of [undefined, "", []]) assert.deepStrictEqual(run({ [zh]: gone }).reasons.filter((x) => /^bilingual_pair_missing/.test(x)), [`bilingual_pair_missing: ${en} 有值,對側沒有`], zh);
    assert.ok(run({ [en]: Array.isArray(full[en]) ? ["深刺 deep"] : "深刺 deep" }).reasons.some((x) => x === `en_has_cjk: ${en}`), en);
  }
  assert.ok(run({ cautionsEn: ["One.", "Two."] }).reasons.some((x) => /^bilingual_length_mismatch/.test(x)));
  // 有 _zh 欄的記錄照舊看 _zh,不會因為另有不帶後綴的欄位就放行
  assert.ok(run({ contraindications: "孕婦禁針。", contraindications_zh: "", contraindications_en: "No needling in pregnancy." }).reasons.some((x) => /^bilingual_pair_missing: contraindications_en/.test(x)));
});

t("衛教模組:整筆安全層,要 SOL 與臨床安全;內容要過衛教契約;自己的 action_id 不算關聯", () => {
  const root = fixtureRoot(); const f = path.join(root, KC.COLLECTIONS.patient_education.file);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const mod = { id: "edu.finger", title_en: "Finger care", title_zh: "手指照護", review_status: "draft", auto_selectable: false, external_image: "allowed", illustration_scene_en: "A hand resting on a table.", food_objects_en: ["a bowl of soup"], trigger_refs: ["cond.trigger_finger"],
    actions: [{ action_id: "edu.finger.warmth", domain: "thermal_therapy_hot_cold", evidence_layer: "general_wellness", evidence_status: "source_verified", source_ids: ["1"], requires: ["functional.thermalSensation"], target_site: "hand", instruction_en: "Use a warm pack.", instruction_zh: "用溫敷袋。" }],
    defined_red_flags: [{ tier: "emergency", text_en: "Get help now.", text_zh: "馬上求助。" }], contraindications: [{ text_en: "Not on open wounds.", text_zh: "有傷口不要敷。" }], stop_conditions: [{ text_en: "Stop if it burns.", text_zh: "覺得燙就停。" }],
    teach_back_en: "When do you stop?", teach_back_zh: "什麼時候要停?", sources: [{ type: "pubmed", id: "1", locator: "x" }] };
  const run = (over, approvals = ARCH, op = {}) => statusOf(KI.evaluate(new KI.Store(root), patch([{ item_id: "e", op: "add_record", record_id: "edu.finger", record: { ...mod, ...over }, sources: SRC, ...op }]), { byItem: approvals }), "e");
  fs.writeFileSync(f, JSON.stringify({ records: [] }));
  assert.deepStrictEqual([run({}).status, run({}).reasons], ["needs_approval", ["awaiting_sol", "awaiting_clinical_safety"]]);
  assert.strictEqual(run({}, { e: { architecture: "approved", ting: "approved", sol: "not_reviewed", clinical_safety: "not_reviewed" } }).status, "needs_approval");
  assert.strictEqual(run({}, { e: { architecture: "approved", sol: "approved", clinical_safety: "approved" } }).status, "ready");
  const why = (over) => run(over).reasons.join("\n");
  assert.match(why({ actions: [{ ...mod.actions[0], requires: [] }] }), /education_contract: .*functional\.thermalSensation/);
  assert.match(why({ defined_red_flags: [{ ...mod.defined_red_flags[0], tier: "same_day" }] }), /education_contract: .*至少一條 emergency/);
  assert.match(why({ trigger_refs: ["cond.nope"] }), /education_contract: .*正典查無 cond\.nope/);
  assert.match(why({ note: "x" }), /education_contract: 不認得的欄位 note/);
  assert.match(why({ illustration_scene_en: "手放在桌上" }), /en_has_cjk: illustration_scene_en/);
  assert.match(why({ title_zh: "" }), /bilingual_pair_missing: title_en/);
  // 改既有模組:改完的整個模組也要過契約
  fs.writeFileSync(f, JSON.stringify({ records: [mod] }));
  const edit = run({}, ARCH, { op: "correct", record: undefined, field: "actions[0].requires", expect: ["functional.thermalSensation"], value: ["safety.pregnancy"], reason: "測試" });
  assert.match(edit.reasons.join("\n"), /education_contract: .*functional\.thermalSensation/);
  // 欄名和內文都看不出是安全內容,也要兩個核准:整個集合都印給病人
  const plain = run({}, { e: { architecture: "approved", ting: "approved" } }, { op: "correct", record: undefined, field: "title_zh", expect: "手指照護", value: "手指照護須知", reason: "測試" });
  assert.deepStrictEqual([plain.status, plain.reasons], ["needs_approval", ["awaiting_sol", "awaiting_clinical_safety"]]);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
