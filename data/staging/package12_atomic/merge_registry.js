/* P12 入庫時,把 152 張新卡的標籤佐證併進兩份正式登記檔。只加新的,不改既有條目;重跑安全。
 * 用法(在要入庫的 worktree 根目錄):node data/staging/package12_atomic/merge_registry.js [--dry-run]
 * 順序:先入庫分類包與藥卡包,再跑這支,再 build-data。不是核准檔。 */
"use strict";
const fs = require("fs"), path = require("path");
const J = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const D = __dirname, P = "data/pharmacology/", dry = process.argv.includes("--dry-run");
const cards = J(path.join(D, "p12_atomic_drugs.patch.json")).items.map((i) => i.record);
const spl = new Map(J(path.join(D, "dailymed_evidence.json")).map((e) => [e.drug_id, e]));
const mlp = new Map(J(path.join(D, "medlineplus_evidence.json")).map((e) => [e.drug_id, e]));
const bad = [], addSpl = [], addMlp = [];
for (const r of cards) {
  const s = spl.get(r.id), m = mlp.get(r.id);
  if (!s || s.setid !== r.dailymed_setid || !(s.verified_sections || []).length) bad.push(r.id + " DailyMed 佐證缺或 setid 不合");
  if (!m || m.medlineplus_url !== r.medlineplus_url || m.live_title !== r.medlineplus_title || !m.mentions_drug || !m.source_index_page) bad.push(r.id + " MedlinePlus 佐證缺或不合");
  if (bad.length) continue;
  addSpl.push({ ...s, title: s.title || r.dailymed_label_title || null });
  addMlp.push({
    drug_id: r.id, name_en: r.name_en, medlineplus_url: m.medlineplus_url, medlineplus_url_kind: "verified_exact",
    medlineplus_title: m.live_title, source_index_page: m.source_index_page, medlineplus_verified_on: m.checked_on,
    search_sources_checked: [m.source_index_page], unresolved_reason: null,
  });
}
if (bad.length) { console.error("停,一個檔都沒寫:\n  " + bad.join("\n  ")); process.exit(1); }
for (const [name, add] of [["dailymed_api_responses.json", addSpl], ["medlineplus_verified_links.json", addMlp]]) {
  const cur = J(P + name), have = new Set(cur.map((e) => e.drug_id)), fresh = add.filter((e) => !have.has(e.drug_id));
  if (!dry && fresh.length) fs.writeFileSync(P + name, JSON.stringify([...cur, ...fresh], null, 2) + "\n");
  console.log(`${name}:原有 ${cur.length},新增 ${fresh.length},已存在 ${add.length - fresh.length}${dry ? "(dry-run)" : ""}`);
}
