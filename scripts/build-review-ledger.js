#!/usr/bin/env node
/**
 * build-review-ledger.js — 把 review_queue.json 的每一包展開成逐條帳本,數字由這裡算,不手填。
 *
 *   node scripts/build-review-ledger.js            重算並寫三個檔(要抓得到 origin/antigravity/* 分支)
 *   node scripts/build-review-ledger.js --check    只驗已入庫的三個檔彼此一致(CI 用,不需要遠端分支)
 *
 * 產物:
 *   data/ingest/review_ledger.json     每一條一列:狀態、唯一退件原因、誰要處理、內容版本
 *   data/ingest/sol_review_order.json  等 SOL 的條目,以卡片為單位,依臨床風險與相依排序
 *   data/ingest/p18_safety_queue.json  P18 問診/鑑別裡夾帶的急症、停藥等句子,逐句、中英並列、等裁定
 * 並把 totals 與每包 gate 寫回 review_queue.json(只動機器欄位,人審欄位不碰)。
 *
 * 分類只回答「誰要看、先看哪個」,不判斷醫學內容對錯。
 */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { execFileSync } = require("child_process");
const KI = require("./knowledge-ingest.js"), K = require("./lib/knowledge-collections.js"), L = require("./lib/bilingual-safety-lint.js");
const ROOT = path.resolve(__dirname, ".."), F = (f) => path.join(ROOT, "data/ingest", f);
const git = (a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });

/** 退件原因 → 誰處理。一條只歸一個主因:排前面的先(前面的不解決,後面的修了也沒用)。 */
const REASONS = [
  ["held_by_package", "antigravity"], // 研究包自己列為不可收(檔名 *_held.patch.json)
  ["retired_record", "antigravity"], ["unknown_record", "antigravity"], ["unknown_collection", "claude"], ["collection_file_missing", "claude"], ["protected_field", "antigravity"], ["staging_metadata_in_record", "antigravity"], ["empty_value", "antigravity"], ["not_an_array", "antigravity"], ["conflict", "antigravity"], ["expect_missing", "antigravity"], ["duplicate_id", "antigravity"], ["possible_duplicate", "antigravity"],
  ["not_empty", "antigravity"], ["nothing_to_deepen", "antigravity"], ["drops_items", "antigravity"], ["shrinks", "antigravity"], ["new_field", "claude"], ["evidence_ledger_missing", "claude"], ["evidence_ledger_mismatch", "antigravity"],
  ["shape_mismatch", "antigravity"], ["value_not_in_vocabulary", "antigravity"], ["scope_of_practice", "antigravity"], ["internal_note_in_content", "antigravity"], ["op_field_mismatch", "antigravity"], ["path_gap", "antigravity"],
  ["no_sources", "antigravity"], ["source_incomplete", "antigravity"], ["source_is_ai", "antigravity"], ["source_id_malformed", "antigravity"], ["safety_needs_named_source", "antigravity"], ["unknown_id_reference", "antigravity"], ["retired_id_reference", "antigravity"], ["unknown_taxonomy_id", "antigravity"],
  ["en_has_cjk", "antigravity"], ["zh_has_english_sentence", "antigravity"], ["bilingual_pair_missing", "antigravity"], ["bilingual_length_mismatch", "antigravity"], ["rejected_by_reviewer", "antigravity"], ["pair_held", "follows_pair"],
];
const RANK = new Map(REASONS.map(([k], i) => [k, i])), OWNER = new Map(REASONS);
function primaryReason(reasons) {
  const codes = [...new Set(reasons.map((r) => r.split(":")[0]))];
  const known = codes.filter((c) => RANK.has(c)).sort((a, b) => RANK.get(a) - RANK.get(b));
  return { code: known[0] || codes[0] || "unknown", owner: known.length ? OWNER.get(known[0]) : "claude" };
}

/**
 * 等 SOL 的條目分四級(只看「放著不管的後果」,不看內容對錯):
 *   1 線上現在的安全句要改(correct 到安全內容)  2 中英兩側訊號不一致
 *   3 直接影響下針、劑量、黑框、孕期的新內容      4 其他夾帶安全字句
 */
function solTier(item, r) {
  if (item.op === "correct") return 1;
  if ((r.review_signals || []).some((s) => s.kind !== "urgency" || s.side)) return 2;
  if (item.op === "add_record" ? /^drug\./.test(item.record_id) : /needling|acumethod|contraindic|caution|danger|dose|dosage|boxed|pregnan|interaction|overdose|red_flag/i.test(item.field || "")) return 3;
  return 4;
}
const PHASE = { drugsystem: 0, drugclass: 0, drugtarget: 0, drug: 1 };
const phaseOf = (id) => PHASE[id.split(".")[0]] ?? 2;

const SPLIT = /(?<=[。;;!!??])|(?<=[.;!?])\s+|\n/;
const KINDS = [["emergency", /911|988|急診|急症|急救|救護車|送醫|emergenc|ambulance|the ER\b|life-threatening|危及生命/i], ["stop_medication", /停藥|停用|減藥|stop taking|discontinu|withhold/i], ["boxed_warning", /黑框|boxed|black[- ]box/i],
  ["anticoagulant", /抗凝|anticoagula/i], ["self_harm", /自殺|自傷|suicid|self-harm/i], ["needling", /嚴禁|禁針|氣胸|do not needle|never needle|pneumothorax|寸|\bcun\b/i], ["dose", /\d\s*(?:mg|mcg|毫克|微克)/i], ["contraindication", /禁忌|禁用|忌用|慎用|contraindicat/i], ["critical_event", /休克|致命|fatal|anaphyla/i]];
function safetySentences(v) {
  return L.strings(v).flatMap((s, i) => String(s).split(SPLIT).map((x) => x.trim()).filter(Boolean).filter((x) => K.SAFETY_TEXT_RE.test(L.normalizeText(x)))
    .map((x) => ({ part: i, text: x, kinds: KINDS.filter(([, re]) => re.test(L.normalizeText(x))).map(([k]) => k) })));
}

/** 訊號攤成一行字:「unit_number 中 0.3 cun ↔ 英 0.8 cun」。 */
const signalRows = (l) => l.map((s) => [s.field, s.kind, s.index === null || s.index === undefined ? "" : `#${s.index}`, s.side || `${(s.zh || []).join("/")} ↔ ${(s.en || []).join("/")}`].filter(Boolean).join(" "));

function resolvePatch(p, file) {
  const tracked = git(["ls-files", "data/staging"]).split("\n").find((x) => x.endsWith("/" + file) && (x.includes("queue_lift") || (p.staging_dir && x.startsWith(p.staging_dir + "/"))));
  if (tracked) return { ref: "this_branch", path: tracked, text: fs.readFileSync(path.join(ROOT, tracked), "utf8") };
  for (const ref of [`origin/${p.branch}`, "origin/claude/p12-atomic-staging-20261221"]) {
    let hit; try { hit = git(["ls-tree", "-r", "--name-only", ref, "--", "data/staging"]).split("\n").filter((x) => x.endsWith("/" + file)); } catch { continue; }
    if (hit.length > 1) throw new Error(`${ref} 有 ${hit.length} 個 ${file},不猜哪一個`);
    if (hit.length) return { ref: `${ref.replace(/^origin\//, "")}@${git(["rev-parse", "--short=8", ref]).trim()}`, path: hit[0], text: git(["show", `${ref}:${hit[0]}`]) };
  }
  throw new Error(`${p.package_id}: 找不到 ${file} —— 佇列列了一個遠端沒有的檔`);
}

function build() {
  const q = JSON.parse(fs.readFileSync(F("review_queue.json"), "utf8"));
  const applied = new Set();
  for (const f of fs.readdirSync(F("audit"))) for (const e of JSON.parse(fs.readFileSync(path.join(F("audit"), f), "utf8")).entries) applied.add(`${e.record_id}::${String(e.path).split(/[.[]/)[0]}`);
  const evidence = git(["ls-files", "data/staging"]).split("\n").filter((x) => x.endsWith(".ledger.json")).map((x) => JSON.parse(fs.readFileSync(path.join(ROOT, x), "utf8")));
  const patches = [];
  for (const p of q.packages) for (const file of (p.gate && p.gate.patch_files) || []) {
    if ((p.superseded_patches || []).includes(file)) continue;
    const r = resolvePatch(p, file);
    patches.push({ p, file, ...r, patch: JSON.parse(r.text), sha256: crypto.createHash("sha256").update(r.text).digest("hex").slice(0, 16) });
  }
  const replacedBy = new Map(q.packages.flatMap((p) => (p.supersedes_fields || []).map((k) => [k, p.package_id])));
  const adds = patches.filter((x) => x.patch.items.some((i) => i.op === "add_record"));
  const items = [], sol = new Map(), p18 = [];
  for (const x of patches) {
    const store = new KI.Store(ROOT);
    for (const e of evidence) store.addEvidence(e.ledger, e.rows);
    if (x.p.package_id === "package12_atomic" && !/taxonomy/.test(x.file)) for (const a of adds) if (/taxonomy/.test(a.file)) KI.assumePatch(store, a.patch);
    const ev = KI.evaluate(store, x.patch, { byItem: {} });
    if (ev.fatal.length) throw new Error(`${x.file}: ${ev.fatal[0]}`);
    const byKey = new Map(x.patch.items.map((it) => [`${it.record_id}::${it.field}`, it]));
    x.patch.items.forEach((it, i) => {
      const r = ev.results[i], key = `${it.record_id}::${String(it.field).split(/[.[]/)[0]}`;
      if (/_held\.patch\.json$/.test(x.file)) { r.status = "blocked"; r.reasons = ["held_by_package: 研究包列為不可收(標籤成分對不上),要換標籤重交"]; }
      const row = { package_id: x.p.package_id, item_id: it.item_id, record_id: it.record_id, field: it.field || null, op: it.op, content_sha: r.content_sha || KI.contentSha(it), state: r.status };
      const newer = it.op !== "source_update" && replacedBy.get(`${it.record_id}::${it.field}`);
      if (newer && newer !== x.p.package_id) { row.state = "superseded"; row.reason = "replaced_by:" + newer; row.owner = "none"; }
      else if (r.status === "blocked") {
        const why = primaryReason(r.reasons);
        // 同一欄已經由較新的核准包寫進庫:舊 patch 作廢,不是退件
        if (applied.has(key) && /^(conflict|not_empty|shrinks|drops_items|expect_missing)$/.test(why.code)) { row.state = "superseded"; row.reason = "newer_approved_value_on_main"; row.owner = "none"; }
        else { row.state = "returned"; row.reason = why.code; row.owner = why.owner; row.detail = r.reasons.find((s) => s.startsWith(why.code)).slice(0, 200); }
      } else if (r.status === "needs_approval") {
        row.awaiting = r.reasons.map((s) => s.replace(/^awaiting_/, ""));
        if (r.risk_reasons && r.risk_reasons.length) row.risk = r.risk_reasons;
        if (row.awaiting.includes("sol")) {
          const tier = solTier(it, r), k = it.record_id, g = sol.get(k) || { record_id: k, tier: 9, phase: phaseOf(k), packages: [], items: [] };
          row.sol_tier = tier; g.tier = Math.min(g.tier, tier); if (!g.packages.includes(x.p.package_id)) g.packages.push(x.p.package_id);
          g.items.push({ item_id: it.item_id, field: it.field || "(整張新卡)", op: it.op, tier, content_sha: row.content_sha, ...(r.review_signals ? { signals: signalRows(r.review_signals) } : {}) }); sol.set(k, g);
        }
      }
      items.push(row);
      if (/^package18/.test(x.p.package_id) && r.risk === "high" && it.op !== "source_update" && !/_en$/.test(it.field || "")) {
        const mate = /_zh$/.test(it.field || "") ? byKey.get(`${it.record_id}::${it.field.replace(/_zh$/, "_en")}`) : null;
        const zh = safetySentences(it.op === "add_record" ? it.record : it.value), en = mate ? safetySentences(mate.value) : [];
        p18.push({ package_id: x.p.package_id, record_id: it.record_id, field: it.field || null, item_ids: [it.item_id, mate && mate.item_id].filter(Boolean), content_sha: [row.content_sha, mate && KI.contentSha(mate)].filter(Boolean), state: row.state,
          kinds: [...new Set([...zh, ...en].flatMap((s) => s.kinds))], sentences_zh: zh.map((s) => s.text), sentences_en: en.map((s) => s.text), one_sided: Boolean(mate) && (zh.length === 0) !== (en.length === 0), signals: signalRows(r.review_signals || []), sources: (it.sources || []).map((s) => [s.type, s.id || s.locator || s.url].filter(Boolean).join(":").slice(0, 120)), sol_ruling: null });
      }
    });
  }
  const count = (pred) => items.filter(pred).length;
  const tally = (rows, f) => rows.reduce((o, r) => ((o[f(r)] = (o[f(r)] || 0) + 1), o), {});
  // 兩包都想改同一欄:先審哪一包要有人決定,不能照落庫先後蓋來蓋去
  const live = items.filter((r) => r.state === "needs_approval" && r.op !== "source_update" && r.field), seen = {};
  for (const r of live) (seen[`${r.record_id}::${r.field}`] = seen[`${r.record_id}::${r.field}`] || new Set()).add(r.package_id);
  const collisions = Object.entries(seen).filter(([, s]) => s.size > 1).map(([k, s]) => ({ field: k, packages: [...s].sort() }));
  const byPkg = (id) => items.filter((r) => r.package_id === id);
  for (const p of q.packages) {
    const rows = byPkg(p.package_id); if (!rows.length) continue;
    const aw = (g) => rows.filter((r) => (r.awaiting || []).includes(g)).length, { note } = p.gate;
    p.gate = { patch_files: p.gate.patch_files, patch_refs: patches.filter((x) => x.p === p).map((x) => ({ file: x.file, ref: x.ref, path: x.path, sha256: x.sha256 })), ready: 0,
      needs_approval: rows.filter((r) => r.state === "needs_approval").length, blocked: rows.filter((r) => r.state === "returned").length, awaiting: { architecture: aw("architecture"), ting: aw("ting"), sol: aw("sol"), clinical_safety: aw("clinical_safety") },
      no_sol_or_ting_gate: rows.filter((r) => r.awaiting && !r.awaiting.includes("sol") && !r.awaiting.includes("ting")).length, superseded: rows.filter((r) => r.state === "superseded").length, returned_reasons: tally(rows.filter((r) => r.state === "returned"), (r) => r.reason), ...(note ? { note } : {}) };
  }
  const aw = (g) => count((r) => (r.awaiting || []).includes(g));
  const T = q.totals;
  q.totals = { packages: q.packages.length, with_contract_patch: new Set(items.map((r) => r.package_id)).size, superseded: T.superseded, legacy_or_research: T.legacy_or_research, items: items.length, ready: 0,
    needs_approval: count((r) => r.state === "needs_approval"), blocked: count((r) => r.state === "returned"), superseded_items: count((r) => r.state === "superseded"), already_applied: count((r) => r.state === "already_applied"),
    awaiting: { ting: aw("ting"), sol: aw("sol"), clinical_safety: aw("clinical_safety") }, no_sol_or_ting_gate: count((r) => r.awaiting && !r.awaiting.includes("sol") && !r.awaiting.includes("ting")),
    returned_by_reason: tally(items.filter((r) => r.state === "returned"), (r) => r.reason), returned_by_owner: tally(items.filter((r) => r.state === "returned"), (r) => r.owner), sol_by_tier: tally(items.filter((r) => r.sol_tier), (r) => r.sol_tier), cross_package_collisions: collisions.length, returned_by_review: T.returned_by_review };
  const order = [...sol.values()].sort((a, b) => a.tier - b.tier || a.phase - b.phase || b.items.length - a.items.length || a.record_id.localeCompare(b.record_id));
  return { q, ledger: { contract: "acuting-review-ledger-v1", generated_by: "scripts/build-review-ledger.js", collisions, items },
    order: { contract: "acuting-sol-review-order-v1", tiers: { 1: "線上現在的安全句要改", 2: "中英兩側訊號不一致(機械訊號,可能誤報)", 3: "直接影響下針、劑量、黑框、孕期的新內容", 4: "其他夾帶安全字句" }, apply_after: "phase 0(分類、標的)要先於 phase 1(藥卡),再來 phase 2", records: order },
    p18: { contract: "acuting-p18-safety-queue-v1", note: "關鍵字挑出來要人看的句子,不代表內容錯;sol_ruling 由 SOL 原話填,核准仍要另外登記並綁 content_sha", entries: p18 } };
}
const oneLine = (o, key) => { const { [key]: rows, ...head } = o; return JSON.stringify(head, null, 2).replace(/\n}$/, `,\n  "${key}": [\n`) + rows.map((r) => "    " + JSON.stringify(r)).join(",\n") + "\n  ]\n}\n"; };

function check() {
  const errs = [], J = (f) => JSON.parse(fs.readFileSync(F(f), "utf8")), q = J("review_queue.json"), led = J("review_ledger.json"), ord = J("sol_review_order.json"), p18 = J("p18_safety_queue.json");
  if (!led.items.length) errs.push("帳本 0 筆");
  for (const c of led.collisions) errs.push(`兩包搶同一欄,沒寫誰取代誰: ${c.field} ← ${c.packages.join("、")}`);
  const ids = new Set(), live = new Map(), n = (f) => led.items.filter(f).length;
  for (const r of led.items) {
    if (ids.has(r.item_id)) errs.push(`item_id 重複: ${r.item_id}`); ids.add(r.item_id); live.set(r.item_id, r);
    if (r.state === "returned" && (!r.reason || !r.owner)) errs.push(`${r.item_id}: 退件沒有原因或負責人`);
    if (r.state === "needs_approval" && !(r.awaiting || []).length) errs.push(`${r.item_id}: 待核准但沒寫等誰`);
    if (r.state === "ready") errs.push(`${r.item_id}: 沒有核准檔不可能 ready`);
    if (!/^[0-9a-f]{16}$/.test(r.content_sha || "")) errs.push(`${r.item_id}: 沒有內容版本`);
  }
  for (const [k, v] of [["needs_approval", n((r) => r.state === "needs_approval")], ["blocked", n((r) => r.state === "returned")], ["superseded_items", n((r) => r.state === "superseded")], ["items", led.items.length]]) if (q.totals[k] !== v) errs.push(`totals.${k} ${q.totals[k]} ≠ 帳本 ${v}`);
  for (const p of q.packages) if (p.gate && p.gate.patch_refs) { const got = n((r) => r.package_id === p.package_id && r.state === "needs_approval"); if (got !== p.gate.needs_approval) errs.push(`${p.package_id}: gate ${p.gate.needs_approval} ≠ 帳本 ${got}`); }
  const inOrder = new Set(ord.records.flatMap((g) => g.items.map((i) => i.item_id)));
  for (const r of led.items) if ((r.awaiting || []).includes("sol") !== inOrder.has(r.item_id)) errs.push(`${r.item_id}: SOL 排序與帳本不一致`);
  for (const e of p18.entries) e.item_ids.forEach((id, i) => { const r = live.get(id); if (!r) errs.push(`p18: ${id} 不在帳本`); else if (r.content_sha !== e.content_sha[i]) errs.push(`p18: ${id} 內容版本過期`); });
  if (errs.length) { console.error(`FAIL review ledger:${errs.length} 個不一致\n  ` + errs.slice(0, 20).join("\n  ")); return 1; }
  console.log(`PASS review ledger:${led.items.length} 條;待核准 ${q.totals.needs_approval}、退件 ${q.totals.blocked}(每條一個原因一個負責人)、已取代 ${q.totals.superseded_items};SOL ${inOrder.size} 條分 ${ord.records.length} 張卡;P18 安全佇列 ${p18.entries.length} 筆`);
  return 0;
}
if (require.main === module) {
  if (process.argv.includes("--check")) process.exit(check());
  const r = build();
  fs.writeFileSync(F("review_queue.json"), JSON.stringify(r.q, null, 2) + "\n"); fs.writeFileSync(F("review_ledger.json"), oneLine(r.ledger, "items"));
  fs.writeFileSync(F("sol_review_order.json"), oneLine(r.order, "records")); fs.writeFileSync(F("p18_safety_queue.json"), oneLine(r.p18, "entries"));
  console.log(JSON.stringify(r.q.totals, null, 1)); process.exit(check());
}
module.exports = { primaryReason, solTier, safetySentences, REASONS };
