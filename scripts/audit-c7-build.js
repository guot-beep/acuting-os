#!/usr/bin/env node
"use strict";
/**
 * audit-c7-build.js — 審核佇列診斷 + 待審清單(唯讀:只寫 data/staging/c7_ingestion_review/)。
 *
 *   node scripts/audit-c7-build.js --refresh        重抓各分支最新 SHA、寫進 pins.json,重算並寫檔
 *   node scripts/audit-c7-build.js                  用 pins.json 記的 SHA 重算並寫檔
 *   node scripts/audit-c7-build.js --check          用同一組 SHA 重算,跟已提交的檔逐字比對(不寫檔)
 *   node scripts/audit-c7-build.js --batch SOL-003  印一批的改前/改後對照(任何一批;≤30 個單位)
 *   node scripts/audit-c7-build.js --card LR14      印一張卡的全部待審單位
 *
 * 輸入全部用 git show <sha>:<檔> 讀,不讀工作目錄:同一組 pins 永遠算出同一份結果,也不受別人切分支影響。
 * 逐條狀態與退件原因來自 C7 整合線的 review_ledger.json,這裡不重判。不登記核准、不改佇列、不改正式資料。
 */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { execFile } = require("child_process");
const L = require("./audit-c7-lib.js"), REG = require("./lib/knowledge-collections.js"), P = require("./audit-c7-point-probe.js");
const ROOT = path.resolve(__dirname, ".."), OUT = path.join(ROOT, "data/staging/c7_ingestion_review");
const LEDGER_BRANCH = "origin/claude/c7-ingest-safety-20261223", C6_BRANCH = "origin/claude/c6-knowledge-integrity-20261222";
const OVERLAP_SINCE = "2026-12-01"; // 更早的未併分支離 main 太遠,逐欄比會全是雜訊;這個界線寫進輸出
const MD_BATCHES = 3; // 每個負責人先印好幾批;其他批用 --batch 隨時印,不把整包原文再存一份

const git = (...a) => new Promise((ok, no) => execFile("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }, (e, out, err) => (e ? no(new Error(`git ${a.slice(0, 3).join(" ")}: ${String(err).slice(0, 200)}`)) : ok(out))));
async function pool(list, fn, n = 8) {
  const out = new Array(list.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k); } }));
  return out;
}
const cache = new Map();
const show = (sha, file) => { const k = `${sha}:${file}`; if (!cache.has(k)) cache.set(k, git("show", k)); return cache.get(k); };
const FILES = [...new Set(Object.values(REG.COLLECTIONS).map((c) => c.file))];
const parsed = new Map();
/** 某個 SHA 的某集合 → Map(id → record)。讀不到回 null;讀到 0 筆丟錯。 */
function records(sha, coll) {
  const c = REG.COLLECTIONS[coll], k = `${sha}:${c.file}`;
  if (!parsed.has(k)) parsed.set(k, show(sha, c.file).then((t) => {
    const j = JSON.parse(t), rows = c.key ? j[c.key] : j;
    if (!Array.isArray(rows) || !rows.length) throw new Error(`${k} 讀到 0 筆`);
    return new Map(rows.filter(Boolean).map((r) => [r.id || r.code, r]));
  }, () => null));
  return parsed.get(k);
}
const J = async (sha, file) => JSON.parse(await show(sha, file));
const collOf = (it) => it.collection || REG.collectionForId(it.record_id);

async function refreshPins() {
  const rev = async (r) => (await git("rev-parse", r)).trim();
  const main = await rev("origin/main"), ledger = await rev(LEDGER_BRANCH), c6 = await rev(C6_BRANCH);
  const q = await J(ledger, "data/ingest/review_queue.json"), patches = [];
  for (const p of q.packages) for (const r of (p.gate && p.gate.patch_refs) || []) {
    const branch = r.ref === "this_branch" ? LEDGER_BRANCH : "origin/" + r.ref.split("@")[0];
    patches.push({ package_id: p.package_id, file: r.file, path: r.path, sha256: r.sha256, branch, ledger_sha: r.ref === "this_branch" ? ledger : await rev(r.ref.split("@")[1]), tip: await rev(branch) });
  }
  const refs = (await git("for-each-ref", "--no-merged=" + main, "--format=%(committerdate:short) %(objectname) %(refname:short)", "refs/remotes/origin")).trim().split("\n").map((l) => l.split(" ")).filter((x) => x[0] >= OVERLAP_SINCE);
  const branches = (await pool(refs, async ([date, sha, ref]) => {
    const base = (await git("merge-base", main, sha)).trim();
    const files = (await git("diff", "--name-only", base, sha, "--", ...FILES)).trim().split("\n").filter(Boolean);
    return files.length ? { ref: ref.replace(/^origin\//, ""), sha, base, date, files } : null;
  })).filter(Boolean);
  return { contract: "c7-pins-v1", main, ledger, c6, overlap_since: OVERLAP_SINCE, overlap_scanned: refs.length, patches, branches };
}

async function compute(pins) {
  const [led, order, c6] = await Promise.all([J(pins.ledger, "data/ingest/review_ledger.json"), J(pins.ledger, "data/ingest/sol_review_order.json"), J(pins.c6, "data/staging/c6_knowledge_integrity/priority_actions.json")]);
  if (!led.items.length) throw new Error("帳本 0 條");
  // 帳本是對著哪一份正式資料算的?跟 main 不同就不能用它的狀態
  const blobs = async (sha) => (await git("ls-tree", sha, "--", ...FILES)).trim();
  if ((await blobs(pins.main)) !== (await blobs(pins.ledger))) throw new Error("帳本分支的正式資料跟 main 不同:先重算 build-review-ledger.js,不要拿舊狀態來排");

  const items = new Map(), notes = { patch_moved: [], sha_mismatch: [] };
  for (const p of pins.patches) {
    const text = await show(p.ledger_sha, p.path);
    if (crypto.createHash("sha256").update(text).digest("hex").slice(0, 16) !== p.sha256) notes.sha_mismatch.push(p.file);
    if (p.tip !== p.ledger_sha) { const now = await show(p.tip, p.path).catch(() => null); if (now !== text) notes.patch_moved.push({ package_id: p.package_id, file: p.file }); }
    const j = JSON.parse(text);
    for (const it of j.items) { if (items.has(it.item_id)) throw new Error(`item_id 重複: ${it.item_id}`); items.set(it.item_id, { it, base: j.base_main_sha || null }); }
  }
  const missing = led.items.filter((r) => !items.has(r.item_id));
  if (missing.length || items.size !== led.items.length) throw new Error(`帳本 ${led.items.length} 條、patch ${items.size} 條,對不上(例:${(missing[0] || {}).item_id})`);
  for (const r of led.items) if (L.contentSha(items.get(r.item_id).it) !== r.content_sha) notes.sha_mismatch.push(r.item_id);
  if (notes.sha_mismatch.length) throw new Error(`內容版本對不上 ${notes.sha_mismatch.length} 個:${notes.sha_mismatch.slice(0, 3)}`);

  // 只看畫那一類卡的檔:zang_fu 出現在病例程式,不代表證型卡會印
  const app = await show(pins.main, "app.js"), CARD = ["js/knowledge.js", "js/knowledge-explorer.js"], kn = (await Promise.all(CARD.map((f) => show(pins.main, f)))).join("\n");
  const otherJs = (await git("ls-tree", "--name-only", pins.main, "js/")).trim().split("\n").filter((f) => f.endsWith(".js") && !CARD.includes(f));
  const other = L.stripComments((await pool(otherJs, (f) => show(pins.main, f))).join("\n"));
  const code = { point: L.stripComments(app), card: L.stripComments(kn) }, rcache = new Map();
  const renderer = (coll, f) => { const w = /points$/.test(coll) ? "point" : "card", k = w + f; if (!rcache.has(k)) rcache.set(k, L.rendererState(code[w], f, other)); return rcache.get(k); };
  const probe = P.makeProbe(app), dangerSlot = P.fieldSlots(probe, { code: "SP6", cautions_en: ["x"] }, "danger");
  const hidden = P.hiddenDanger(probe, [...(await records(pins.main, "acupoints")).values()]);
  const wrongSlot = (coll, it) => coll === "acupoints" && it.field === "danger" && dangerSlot.zh && !dangerSlot.en && ![].concat(it.value).every((s) => /[\u3400-\u9fff]/.test(s));
  const tags = await J(pins.main, "data/exams/board_tags.json"), tagText = JSON.stringify(tags);
  const signals = new Map(order.records.flatMap((g) => g.items.map((i) => [i.item_id, i.signals || []])));
  const phase = new Map(order.records.map((g) => [g.record_id, g.phase]));
  // C6 的 P0:只有「同一穴、同一件事」才算對得上;藥卡那件是改畫面,跟研究包無關
  const c6p0 = new Map(); for (const a of c6.actions) if (a.priority === "P0") for (const id of a.records || []) c6p0.set(id, [...(c6p0.get(id) || []), a.id]);
  // 要「英文那一格真的寫到這件事」才算有候選;只是動到同一欄不算
  const P0_NEED = { "C6-P0-1": /pregnan/i, "C6-P0-3": /\d\s*cun/i, "C6-P0-4": /pneumothora|\blung|pleura/i };
  const P0_FIELD = { "C6-P0-1": /^(cautions_en|contraindications_en|acumethod_en)$/, "C6-P0-3": /^acumethod_en$/, "C6-P0-4": /^(cautions_en|contraindications_en|acumethod_en)$/ };

  const blanket = L.blanketSources([...items.values()].map((x) => x.it));
  const rows = [];
  for (const r of led.items) {
    const { it, base } = items.get(r.item_id), coll = collOf(it);
    const cur = (await records(pins.main, coll)).get(it.record_id), curVal = cur && it.field ? L.getAt(cur, it.field) : undefined;
    let b = { known: false };
    if (base && it.field) { const m = await records(base, coll); if (m) b = { known: true, value: L.getAt(m.get(it.record_id) || {}, it.field) }; }
    const overlaps = [];
    if (it.field && it.op !== "source_update") for (const br of pins.branches) if (br.files.includes(REG.COLLECTIONS[coll].file)) {
      const [m0, m1] = await Promise.all([records(br.base, coll), records(br.sha, coll)]); if (!m1) continue;
      const s = L.overlapState(it, L.getAt((m0 && m0.get(it.record_id)) || {}, it.field), L.getAt(m1.get(it.record_id) || {}, it.field), curVal);
      if (s) overlaps.push({ branch: br.ref, state: s });
    }
    const root = String(it.field || "").split(/[.[]/)[0];
    rows.push({ ...r, collection: coll, baseline: L.baselineState(it, b, curVal), source_grade: L.bestGrade(it.sources), blanket: blanket.get(L.sourceKey(it)) || 0, renderer: it.field ? renderer(coll, root) : "named", ...(wrongSlot(coll, it) ? { wrong_slot: true } : {}), c6_ids: (c6p0.get(it.record_id) || []).filter((id) => P0_FIELD[id] && P0_FIELD[id].test(it.field || "") && P0_NEED[id].test(JSON.stringify(it.value))), edit_notes: it.field && it.op !== "source_update" ? L.editNotes(curVal, it.value) : [], new_fields_not_found: it.op === "add_record" ? Object.keys(it.record).filter((k) => renderer(coll, k) === "not_found") : [], overlaps, signals: signals.get(r.item_id) || [] });
  }
  const units = L.buildUnits(rows).map((u) => {
    const live = u.rows.filter((r) => r.state === "needs_approval"), blockers = L.unitBlockers(u), rec = u.record_id;
    const p0 = [...new Set(live.concat(u.rows.filter((r) => r.state === "returned")).flatMap((r) => r.c6_ids))];
    return { ...u, blockers, primary: L.primaryOf(blockers), owner: L.ownerOf(L.primaryOf(blockers)), tier: Math.min(9, ...live.map((r) => r.sol_tier || 9)), phase: phase.get(rec) ?? 2, c6_p0: p0.length > 0, c6_ids: p0, use_value: tagText.includes(JSON.stringify(rec)) ? 1 : 0, packages: [...new Set(u.rows.map((r) => r.package_id))] };
  }).sort(L.compareUnits);
  return { led, items, rows, units, notes, blanket, c6, hidden };
}

const tally = (l, f) => { const o = {}; for (const x of l) for (const k of [].concat(f(x))) o[k] = (o[k] || 0) + 1; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))); };
const PREFIX = { sol: "SOL", ting: "TING", claude: "CLAUDE", antigravity: "AG", codex: "CODEX" };
function batchesOf(units) {
  const out = {};
  for (const o of Object.keys(PREFIX)) out[o] = L.makeBatches(units.filter((u) => u.owner === o), PREFIX[o]);
  return out;
}

/* ---- 印給人看 ---------------------------------------------------------------- */
const GRADE_ZH = { exact: "點得到那一篇", page: "有頁碼/章節", document: "只有書名或網站首頁", identity: "只證明藥名編號", none: "沒有出處" };
const BASE_ZH = { stale: "⚠ 動工後 main 改過這一欄", base_unknown: "沒寫基準版,無法判斷是否過時", moved_expect_ok: "main 改過,作者看過新值", already_on_main: "已經在 main" };
const esc = (s) => String(s).replace(/\s*\n\s*/g, " ⏎ ");
const DRUG_SAFETY = /boxed_warning|contraindic|^warnings|interaction|acupuncture_note|monitoring|pregnan|overdose|renal|hepatic|serious_adverse/;
/** refs:整批共用的出處表(文字 → 編號),同一條出處只印一次全文。 */
async function renderUnit(R, pins, u, n, refs) {
  const o = [`### ${n}. ${u.record_id} · ${u.concept}`];
  const live = u.rows.filter((r) => r.state !== "superseded"), get = (r) => R.items.get(r.item_id).it, val = {};
  o.push(`先處理:**${L.BLOCKERS.find((b) => b[0] === u.primary)[3]}**${u.blockers.length > 1 ? `;之後:${u.blockers.filter((c) => c !== u.primary).map((c) => L.BLOCKERS.find((b) => b[0] === c)[3]).join(";")}` : ""}${u.c6_ids.length ? `;對應 ${u.c6_ids.join("、")}` : ""}`);
  for (const r of live.filter((x) => x.op !== "source_update")) {
    const it = get(r), cur = (await records(pins.main, r.collection)).get(r.record_id);
    if (it.op === "add_record") {
      const f = Object.keys(it.record); o.push(`- 新卡,${f.length} 欄。安全欄:`);
      for (const k of f.filter((k) => DRUG_SAFETY.test(k) && !L.isEmpty(it.record[k]))) o.push(`  - \`${k}\`:${esc([].concat(it.record[k]).map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" / "))}`);
      o.push(`  - 其他欄:${f.filter((k) => !DRUG_SAFETY.test(k)).join("、")}`);
    } else {
      const before = L.getAt(cur || {}, it.field), d = L.diffValue(before, it.value), lang = L.langOf(it.field) === "en" ? "en" : "zh"; if (L.isBilingual(it.field)) val[`${r.package_id}/${lang}`] = it.value;
      o.push(`- \`${it.field}\`(${it.op},${r.package_id}${r.state === "returned" ? `,**已退件 ${r.reason}**` : ""})${d.unchanged ? ` 不變 ${d.unchanged} 句` : ""}${d.kind === "cosmetic" ? " 只有標點或空白不同" : d.kind === "reorder_or_shape" ? " 只有順序或形狀不同" : ""}`);
      for (const x of d.removed) o.push(`  - 改前 − ${esc(x)}`);
      if (!d.before_parts) o.push("  - 改前 (空)");
      for (const x of d.added) o.push(`  - 改後 + ${esc(x)}`);
      if (it.reason) o.push(`  - 理由:${esc(it.reason).slice(0, 300)}`);
    }
    for (const x of r.overlaps) {
      o.push(`  - 另一條分支 \`${x.branch}\`:${x.state === "same_proposal" ? "內容相同" : "**內容不同**,它寫的是:"}`);
      if (x.state !== "same_proposal") { const br = pins.branches.find((y) => y.ref === x.branch), other = L.getAt((await records(br.sha, r.collection)).get(r.record_id) || {}, it.field), dd = L.diffValue(L.getAt(cur || {}, it.field), other);
        for (const y of dd.removed) o.push(`    - 另一份改前 − ${esc(y)}`); for (const y of dd.added) o.push(`    - 另一份 + ${esc(y)}`); }
    }
    if (BASE_ZH[r.baseline]) o.push(`  - 基準:${BASE_ZH[r.baseline]}`);
    if (r.renderer !== "named") o.push(`  - 畫面:${{ not_found: "**程式裡找不到這個欄位**", other_file: "卡片程式沒直接讀,別支 js 有讀", stem_only: "只找到字根,可能是動態組出來的" }[r.renderer]}`);
    if ((r.edit_notes || []).length) o.push("  - **這一條寫了改稿說明,核准會把舊的寫法印回卡上;不要核准這一條,等重交**");
    if (r.wrong_slot) o.push("  - 畫面:**英文會印在中文卡上,英文模式看不到**");
    if (r.signals.length) o.push(`  - 中英訊號(機械,可能誤報):${r.signals.join(";")}`);
  }
  for (const p of u.packages) if (`${p}/zh` in val || `${p}/en` in val) {
    const side = (x) => Object.keys(val).some((k) => k.endsWith("/" + x)), both = `${p}/zh` in val && `${p}/en` in val;
    const g = both || !(side("zh") && side("en")) ? L.bilingualGap(val[`${p}/zh`], val[`${p}/en`]) : []; if (g.length) o.push(`- 中英差異(${p},只看這次交的內容):${g.join(";")}`); }
  const src = new Map(); for (const r of live) for (const s of get(r).sources || []) { const t = [s.type, s.id, s.locator || s.title || s.url].filter(Boolean).join(" "); src.set(t, L.sourceGrade(s)); }
  o.push(`- 出處:${[...src].map(([t, g]) => { const k = `${esc(t)}〔${GRADE_ZH[g]}〕`; if (!refs.has(k)) refs.set(k, refs.size + 1); return `[${refs.get(k)}]`; }).join(" ") || "無"}`);
  const bl = Math.max(0, ...live.map((r) => r.blanket)); if (bl) o.push(`- 同一組出處原樣貼在 ${bl} 張卡上,不是逐條查證`);
  const off = u.rows.filter((r) => r.state !== "needs_approval"); if (off.length) o.push(`- 不在這次審的條目:${off.map((r) => `${r.item_id}(${r.state === "returned" ? "退件" : "已取代"})`).join("、")}`);
  o.push("");
  return o.join("\n");
}
const SHORT = { returned: "退件", edit_note_in_content: "退件", renderer_missing: "畫面沒讀", stale_baseline: "過時", other_branch_differs: "兩份稿", source_not_locatable: "缺頁碼", clinical_safety_review: "等 SOL", ting_approval: "等 Ting" };
/** 同一張卡還有別的單位卡在別人手上 → 明講,避免只核准半張卡(只改一半,深度守門會放行、兩個數字一起印)。 */
const siblingNote = (R, b) => { const inB = new Set(b.units.map((u) => u.unit_id)), recs = new Set(b.units.map((u) => u.record_id)), out = R.units.filter((u) => recs.has(u.record_id) && !inB.has(u.unit_id) && !["superseded", "already_on_main", "architecture_only"].includes(u.primary));
  return out.length ? ["同一張卡不在這批、卡在別人手上的單位(安全內容請一起裁,不要只核准半張卡):", ...[...recs].map((rec) => [rec, out.filter((u) => u.record_id === rec)]).filter(([, l]) => l.length).map(([rec, l]) => `- ${rec}:${l.map((u) => `${u.concept}(${SHORT[u.primary]})`).join("、")}`), ""] : []; };
async function renderBatch(R, pins, b, owner) {
  const head = [`# ${b.batch_id}`, "", `REVIEW_ONLY。Production Authorization = NOT_GRANTED。${b.units.length} 個審核單位(${b.units.reduce((n, u) => n + u.rows.length, 0)} 條)、${new Set(b.units.map((u) => u.record_id)).size} 張卡;負責:${owner}。`, "改前 = main `" + pins.main.slice(0, 8) + "`。只列變動的句子。這份清單不是核准;核准要逐條登記,條目編號與內容版本在 `review_units.json` 同名單位的 `items`。", "", ...siblingNote(R, b)];
  const body = [], refs = new Map(); let n = 0; for (const u of b.units) body.push(await renderUnit(R, pins, u, ++n, refs));
  return head.join("\n") + "\n" + body.join("\n") + "\n## 出處\n\n" + [...refs].map(([t, i]) => `[${i}] ${t}`).join("\n") + "\n";
}

/* ---- 產物 -------------------------------------------------------------------- */
const lines = (head, key, list) => JSON.stringify(head, null, 2).replace(/\n}$/, `,\n  "${key}": [\n`) + list.map((r) => "    " + JSON.stringify(r)).join(",\n") + "\n  ]\n}\n";
async function outputs(R, pins) {
  const { rows, units, items } = R, live = rows.filter((r) => r.state === "needs_approval"), files = {}, bat = batchesOf(units);
  const row = (f) => live.filter(f).length;
  const where = new Map(); for (const [, bs] of Object.entries(bat)) for (const b of bs) for (const u of b.units) where.set(u.unit_id, b.batch_id);
  const recsBy = (f) => [...new Set(live.filter(f).map((r) => r.record_id))].sort();
  const p0 = R.c6.actions.filter((a) => /^C6-P0-[134]$/.test(a.id)).map((a) => { const hit = new Map(); for (const u of units) if (u.c6_ids.includes(a.id)) hit.set(u.record_id, [...(hit.get(u.record_id) || []), `${u.concept}→${where.get(u.unit_id) || u.owner}`]);
    return { id: a.id, title_zh: a.title_zh, records: a.records.length, with_candidate: Object.fromEntries([...hit].sort()), no_candidate: a.records.filter((x) => !hit.has(x)), already_in_danger_field_but_not_printed_in_english: a.id === "C6-P0-3" ? [] : R.hidden.filter((h) => a.records.includes(h.code) && { "C6-P0-1": /pregnan/i, "C6-P0-4": /pneumothora|lung/i }[a.id].test(h.danger)).map((h) => h.code) }; });
  const diag = { contract: "c7-queue-diagnostics-v1", production_authorization: "NOT_GRANTED", reproduce: "node scripts/audit-c7-build.js --check",
    note: "結構與流程的狀態,不是醫學結論;沒有任何一條因此核准。rows = 帳本條數;units = 同一張卡同一件事合併後的審核單位。",
    pinned: { main: pins.main, ledger: pins.ledger, c6: pins.c6 },
    totals: { rows: rows.length, by_state: tally(rows, (r) => r.state), units: units.length, units_to_review: units.filter((u) => u.owner !== "handled").length, cards: new Set(units.map((u) => u.record_id)).size },
    primary_blocker_units: tally(units, (u) => u.primary), primary_blocker_rows: Object.fromEntries(L.BLOCKERS.map(([c]) => [c, units.filter((u) => u.primary === c).reduce((n, u) => n + u.rows.length, 0)])),
    any_blocker_units: tally(units, (u) => u.blockers), owner_units: tally(units, (u) => u.owner), sol_units_by_tier: tally(units.filter((u) => u.blockers.includes("clinical_safety_review")), (u) => "tier_" + u.tier),
    rules: {
      duplicate_proposals: { cross_package_units: units.filter((u) => new Set(u.rows.filter((r) => r.state !== "superseded" && r.op !== "source_update").map((r) => r.package_id)).size > 1).map((u) => ({ unit: u.unit_id, packages: u.packages })), superseded_rows: rows.filter((r) => r.state === "superseded").length },
      baseline: tally(live, (r) => r.baseline), stale_items: live.filter((r) => r.baseline === "stale").map((r) => r.item_id), base_unknown_packages: tally(live.filter((r) => r.baseline === "base_unknown"), (r) => r.package_id),
      other_branches: { since: pins.overlap_since, scanned: pins.overlap_scanned, with_canonical_change: pins.branches.map((b) => ({ ref: b.ref, sha: b.sha.slice(0, 8), date: b.date, same_proposal: row((r) => r.overlaps.some((o) => o.branch === b.ref && o.state === "same_proposal")), different_proposal: row((r) => r.overlaps.some((o) => o.branch === b.ref && o.state === "different_proposal")), records: recsBy((r) => r.overlaps.some((o) => o.branch === b.ref)) })) },
      field_conflict_or_schema: tally(rows.filter((r) => r.state === "returned"), (r) => r.reason),
      sources: { grade_all: tally(live, (r) => r.source_grade), grade_needs_sol: tally(live.filter((r) => (r.awaiting || []).includes("sol")), (r) => r.source_grade), blanket_min_cards: 10, blanket_rows: row((r) => r.blanket), blanket_sets: R.blanket.size, needs_sol_not_locatable_by_package: tally(live.filter((r) => r.awaiting.includes("sol") && r.op !== "source_update" && !["exact", "page"].includes(r.source_grade)), (r) => r.package_id) },
      renderer: Object.fromEntries(["stem_only", "other_file", "not_found"].map((s) => [s, tally(live.filter((r) => r.renderer === s && r.op !== "source_update"), (r) => `${r.collection}.${String(r.field).split(/[.[]/)[0]}`)])),
      new_card_fields_not_found: tally(live.filter((r) => r.op === "add_record"), (r) => r.new_fields_not_found.map((f) => `${r.collection}.${f}`)),
      edit_note_in_content: live.filter((r) => r.edit_notes.length).map((r) => ({ item_id: r.item_id, text: r.edit_notes })),
      renderer_wrong_slot: { rows: row((r) => r.wrong_slot), field: "acupoints.danger", why: "app.js adapt361Record 把 danger 併進中文安全提醒;needlingArticle 的英文分支不印它", on_main_hidden_in_english: R.hidden },
      approvals_needed_rows: tally(live, (r) => r.awaiting), patch_moved_since_ledger: R.notes.patch_moved },
    c6_p0_coverage: p0 };
  // 讀的量:同一批條目,逐條 JSON 原稿 vs 待審清單
  const todo = units.filter((u) => u.owner !== "handled"), brief = (await Promise.all(Object.entries(bat).flatMap(([o, bs]) => bs.map((x) => renderBatch(R, pins, x, o))))).join("\n");
  diag.reading_size = { raw_chars: todo.reduce((n, u) => n + u.rows.reduce((m, r) => m + JSON.stringify(items.get(r.item_id).it).length, 0), 0), brief_chars: brief.length };
  files["DECISION_SUMMARY.md"] = decisionSummary(R, diag, bat, pins);
  files["pins.json"] = JSON.stringify(pins, null, 1) + "\n";
  files["diagnostics.json"] = JSON.stringify(diag, null, 2) + "\n";
  files["review_units.json"] = lines({ contract: "c7-review-units-v1", production_authorization: "NOT_GRANTED", note: "一行一個審核單位,依先後排好。items 保留每一條的研究包、內容版本與狀態;核准仍逐條登記。", blockers: Object.fromEntries(L.BLOCKERS.map(([c, o, k, zh]) => [c, { owner: o, kind: k, zh }])) }, "units",
    units.map((u) => ({ unit: u.unit_id, owner: u.owner, batch: where.get(u.unit_id) || null, blockers: u.blockers, ...(u.tier < 9 ? { tier: u.tier } : {}), ...(u.c6_ids.length ? { c6: u.c6_ids } : {}), items: u.rows.map((r) => [r.item_id, r.package_id, r.content_sha, r.state]) })));
  files["batches.json"] = lines({ contract: "c7-review-batches-v1", max_units: L.BATCH_MAX, print: "node scripts/audit-c7-build.js --batch <batch_id>" }, "batches",
    Object.entries(bat).flatMap(([o, bs]) => bs.map((b) => ({ batch_id: b.batch_id, owner: o, units: b.units.length, rows: b.units.reduce((n, u) => n + u.rows.length, 0), blockers: tally(b.units, (u) => u.primary), cards: [...new Set(b.units.map((u) => u.record_id))] }))));
  for (const o of ["sol", "ting"]) for (const b of bat[o].slice(0, MD_BATCHES)) files[`batches/${b.batch_id}.md`] = await renderBatch(R, pins, b, o === "sol" ? "SOL + 臨床安全,之後 Ting" : "Ting");
  const two = units.filter((u) => u.concept === "red_flags" && u.blockers.includes("other_branch_differs"));
  if (two.length) files["batches/RED_FLAGS_TWO_DRAFTS.md"] = await renderBatch(R, pins, { batch_id: "紅旗兩份稿並排", units: two }, "Ting 選底稿,SOL 審內容");
  return { files, diag, bat, items };
}

/* ---- 決策摘要(數字全由上面算出,不手填) ------------------------------------------ */
function decisionSummary(R, diag, bat, pins) {
  const U = R.units, n = (f) => U.filter(f).length, prim = (c) => n((u) => u.primary === c), rowsOf = (f) => U.filter(f).reduce((a, u) => a + u.rows.length, 0);
  const cards = (f) => [...new Set(U.filter(f).map((u) => u.record_id))], T = diag.sol_units_by_tier, rg = diag.rules;
  const solTier = (t) => n((u) => u.owner === "sol" && u.tier === t), [p1, p3, p4] = diag.c6_p0_coverage;
  const codexBr = rg.other_branches.with_canonical_change.find((x) => x.ref === "codex/condition-safety-b1") || { different_proposal: 0, records: [] };
  const byReason = Object.entries(rg.field_conflict_or_schema).map(([k, v]) => `${k} ${v}`).join("、");
  const list = (a, max = 20) => a.slice(0, max).join("、") + (a.length > max ? ` 等 ${a.length} 個` : "");
  const redFlag = cards((u) => u.concept === "red_flags" && u.blockers.includes("other_branch_differs"));
  return `# 最小審核決策摘要

REVIEW_ONLY。Production Authorization = NOT_GRANTED。沒有任何一條因為這份清單而核准。
由 \`node scripts/audit-c7-build.js\` 產生,不手改。基準 main \`${pins.main.slice(0, 8)}\`,帳本 \`${pins.ledger.slice(0, 8)}\`。

${diag.totals.rows} 條併成 **${diag.totals.units}** 個審核單位(同一張卡同一件事:中文、英文、出處一起看)。每條的來源與內容版本都留著。
待處理的逐條原稿 ${diag.reading_size.raw_chars.toLocaleString("en-US")} 字元;待審清單 ${diag.reading_size.brief_chars.toLocaleString("en-US")} 字元(${Math.round(100 * diag.reading_size.brief_chars / diag.reading_size.raw_chars)}%)。

## 先做這幾件(依臨床風險與解除阻塞的效益)

1. **${rg.renderer_wrong_slot.on_main_hidden_in_english.length} 個穴位的危險警告,英文模式沒印(線上現況)。** \`danger\` 欄併在中文安全提醒裡,英文模式不讀它。
   例:GB22、GB23 氣胸、CV2、CV3 孕期禁忌、GV15 延髓。文字早就在庫裡、中文模式也在印,只要改顯示。
   不先修,P17 的 ${rg.renderer_wrong_slot.rows} 條 \`danger\` 核准後也是英文印在中文卡上、英文模式看不到。
   重現:\`node scripts/audit-c7-point-probe.js\`
2. **SOL 第 1 級 ${solTier(1)} 個單位**:線上現在的安全句要改(SOL-001 起)。
3. **C6 的 P0 裡沒有任何候選稿的穴**:孕期 ${list(p1.no_candidate)};氣胸 ${list(p4.no_candidate)};刺深 ${list(p3.no_candidate)}。
4. **${rg.edit_note_in_content.length} 條穴位安全稿把「已修正原『舊深度』」寫進正文**,核准後舊深度會重新印在卡上;入庫引擎沒擋到:${rg.edit_note_in_content.map((x) => x.item_id.split(".").slice(-2).join(".")).join("、")}。退 Antigravity 刪掉那半句。
5. **病症卡有兩份稿**:\`codex/condition-safety-b1\`(未併)跟 P13 對同一欄寫了不同內容,${codexBr.different_proposal} 條、${codexBr.records.length} 張卡;其中 ${redFlag.length} 張是紅旗。先決定用哪一份,再審。

## 誰要做什麼

| 誰 | 單位 | 條 | 內容 | 從哪裡看 |
|---|---:|---:|---|---|
| **SOL**(與臨床安全) | ${n((u) => u.owner === "sol")} | ${rowsOf((u) => u.owner === "sol")} | 第 1 級 ${solTier(1)}、第 2 級 ${solTier(2)}、第 3 級 ${solTier(3)}、第 4 級 ${solTier(4)} | SOL-001 至 ${bat.sol[bat.sol.length - 1].batch_id} |
| **Ting** | ${prim("ting_approval")} | ${rowsOf((u) => u.primary === "ting_approval")} | 沒有安全訊號的內容。關鍵字會漏,所以仍要逐條核准 | TING-001 至 ${bat.ting[bat.ting.length - 1].batch_id} |
| **Antigravity**:重交 | ${prim("returned")} | ${rowsOf((u) => u.primary === "returned")} | 退件原因(條):${byReason} | \`review_units.json\` 的 \`returned\` |
| **Antigravity**:刪改稿說明 | ${n((u) => u.blockers.includes("edit_note_in_content"))} | ${rg.edit_note_in_content.length} | 見上面第 4 件;同一欄另有乾淨的稿,所以單位仍算在 SOL 名下 | \`edit_note_in_content\` |
| **Antigravity**:補頁碼 | ${prim("source_not_locatable")} | ${rowsOf((u) => u.primary === "source_not_locatable")} | 安全內容只引書名或網站首頁,SOL 找不到那一句 | \`source_not_locatable\` |
| **Codex** | ${prim("renderer_missing")} | ${rowsOf((u) => u.primary === "renderer_missing")} | 畫面沒讀的欄位:${Object.entries(rg.renderer.not_found).map(([k, v]) => `${k} ${v} 條`).join("、")}。另有上面第 1 件 | \`renderer_missing\` |
| **Claude**:對稿 | ${prim("other_branch_differs")} | ${rowsOf((u) => u.primary === "other_branch_differs")} | 兩份稿並排,等 Ting 選定來源線 | \`other_branch_differs\` |
| **Claude**:架構 | ${prim("architecture_only")} | ${rowsOf((u) => u.primary === "architecture_only")} | 只補出處 | \`architecture_only\` |
| 已處理 | ${n((u) => u.owner === "handled")} | ${rg.duplicate_proposals.superseded_rows} | 被較新的版本取代(條數含其他單位裡的舊條目) | \`superseded\` |

一個單位只算在最先要動的人名下。要經過 SOL 的總共 ${diag.any_blocker_units.clinical_safety_review} 個單位,要 Ting 的總共 ${diag.any_blocker_units.ting_approval} 個。

## 要 Ting 裁的(只有這三題)

1. 病症卡以哪一份為底:P13(Antigravity)或 \`codex/condition-safety-b1\`?建議:逐卡併排給 SOL 看,紅旗 ${redFlag.length} 張先看(已並排在 \`batches/RED_FLAGS_TWO_DRAFTS.md\`)。
2. 英文模式把 \`danger\` 印出來,可以嗎?建議可以:不改任何醫學文字。
3. 中醫證型的分類欄(${Object.keys(rg.renderer.not_found).map((k) => k.split(".")[1]).join("、")})要不要上卡?不上就先不收這 ${rowsOf((u) => u.primary === "renderer_missing")} 條。

## 新藥卡裡畫面不會印的欄位

${Object.entries(rg.new_card_fields_not_found).filter(([k]) => /patient_education|dosage_forms|location_|mechanism_overview|drugtarget_ids|integrative_clinical/.test(k)).map(([k, v]) => `\`${k}\` ${v}`).join("、")}(張)。內容沒錯,只是核准後在藥卡上看不到。

## 讀這些數字要小心

- 「出處找得到」只看格式,不代表那篇真的支持該說法。
- 「畫面有讀」只代表程式裡有這個欄名,不保證印得出來;「沒讀」是所有 js 都找不到這個欄名。穴位 \`danger\` 是跑真函式量的。
- 中英差異與風險分級是機械訊號,會誤報也會漏。
- 別條分支只比 ${pins.overlap_since} 之後有動的 ${pins.overlap_scanned} 條未併分支。
`;
}

async function main() {
  const arg = (f) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : null; }, has = (f) => process.argv.includes(f);
  const pinFile = path.join(OUT, "pins.json");
  const pins = has("--refresh") ? await refreshPins() : JSON.parse(fs.readFileSync(pinFile, "utf8"));
  const R = await compute(pins);
  if (arg("--batch") || arg("--card")) {
    const bat = batchesOf(R.units); let b, o;
    if (arg("--card")) { b = { batch_id: arg("--card"), units: R.units.filter((u) => u.record_id === arg("--card")) }; o = "見各單位"; }
    else for (const [k, bs] of Object.entries(bat)) for (const x of bs) if (x.batch_id === arg("--batch")) { b = x; o = k; }
    if (!b || !b.units.length) throw new Error("找不到這一批或這張卡");
    process.stdout.write(await renderBatch(R, pins, b, o)); return 0;
  }
  const { files, diag } = await outputs(R, pins);
  const norm = (s) => s.replace(/\r\n/g, "\n");
  if (has("--check")) {
    const bad = Object.keys(files).filter((f) => !fs.existsSync(path.join(OUT, f)) || norm(fs.readFileSync(path.join(OUT, f), "utf8")) !== files[f]);
    const dir = path.join(OUT, "batches"), extra = fs.readdirSync(dir).filter((f) => !(`batches/${f}` in files));
    if (bad.length || extra.length) { console.error(`FAIL audit-c7-build:跟重算結果不同 ${bad.join("、")} ${extra.length ? "多出 " + extra.join("、") : ""}`); return 1; }
    console.log(`PASS audit-c7-build --check:${diag.totals.rows} 條 → ${diag.totals.units} 個審核單位;${Object.keys(files).length} 個檔與重算一致`); return 0;
  }
  fs.mkdirSync(path.join(OUT, "batches"), { recursive: true });
  for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(OUT, f), t);
  console.log(JSON.stringify({ totals: diag.totals, primary: diag.primary_blocker_units, any: diag.any_blocker_units, owner: diag.owner_units, tiers: diag.sol_units_by_tier, rules: { ...diag.rules, stale_items: diag.rules.stale_items.length }, p0: diag.c6_p0_coverage, files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.length])) }, null, 1));
  return 0;
}
if (require.main === module) main().then((c) => { process.exitCode = c; }, (e) => { console.error("FAIL audit-c7-build: " + e.message); process.exitCode = 1; });
module.exports = { compute, outputs, renderUnit };
