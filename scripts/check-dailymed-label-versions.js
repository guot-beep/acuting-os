#!/usr/bin/env node
/* check-dailymed-label-versions.js — 我們引用的 DailyMed 標籤,上次查證之後有沒有出新版?(唯讀、要連網,不在 CI)
 *
 * 只回答「標籤有沒有換版」,不回答「卡片內容跟標籤一不一致」(那是 audit-drug-label-sections.js 與人核)。
 * 比的是官方版本歷史的發布日 vs 清單的 retrieved_date;不看清單自己記的 label_published_date
 * (2026-12-24 查到 39 筆裡 32 筆不在官方歷史裡,19 筆是 2023-01-01 這種佔位)。
 * 同一天發布 = 分不出先後,當成要看。查不到、讀不到歷史 = UNKNOWN 並 exit 2,不當成沒改版。
 *
 * 用法:node scripts/check-dailymed-label-versions.js [--json out.json]     離開碼 0 沒有新版、1 有要看的、2 有查不到的
 *       node scripts/check-dailymed-label-versions.js --self-test
 * 有新版時的下一步:下載 getFile.cfm?setid=<id>&type=zip&version=<舊/新> 比安全章節,再決定卡片要不要改。 */
"use strict";
const fs = require("fs"), path = require("path");
const MANIFEST = path.join(__dirname, "..", "data/pharmacology/dailymed_verified_labels_manifest.json");
const iso = (d) => { const t = Date.parse(`${d} UTC`); return Number.isNaN(t) ? "" : new Date(t).toISOString().slice(0, 10); };

/** 純函式。history = DailyMed 的 [{spl_version, published_date}]。 */
function classify(label, history) {
  const h = (Array.isArray(history) ? history : []).map((x) => ({ version: x.spl_version, published: iso(x.published_date) })).filter((x) => x.published)
    .sort((a, b) => b.version - a.version);
  if (!h.length || !/^\d{4}-\d{2}-\d{2}$/.test(label.retrieved_date || "")) return { state: "UNKNOWN" };
  const state = h[0].published < label.retrieved_date ? "UNCHANGED" : h[0].published === label.retrieved_date ? "SAME_DAY" : "NEW_VERSION";
  const seen = h.find((x) => x.published <= label.retrieved_date);
  return { state, current: h[0], seen: seen || null };
}
function selfTest() {
  const L = { retrieved_date: "2026-08-09" }, H = (...d) => d.map((x, i) => ({ spl_version: d.length - i, published_date: x }));
  const t = [["UNCHANGED", classify(L, H("Aug 08, 2026"))], ["NEW_VERSION", classify(L, H("Dec 07, 2026", "May 04, 2026"))], ["SAME_DAY", classify(L, H("Aug 09, 2026"))],
    ["UNKNOWN", classify(L, [])], ["UNKNOWN", classify({}, H("Aug 08, 2026"))], ["UNKNOWN", classify(L, H("不是日期"))]];
  const bad = t.filter(([want, got]) => got.state !== want);
  if (t[1][1].seen.version !== 1) bad.push(["seen", t[1][1]]);
  console.log(bad.length ? "FAIL " + JSON.stringify(bad) : `PASS self-test ${t.length} 組`);
  process.exit(bad.length ? 1 : 0);
}
async function historyOf(setid) {
  for (let k = 0; k < 3; k++) {
    try {
      const r = await fetch(`https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${encodeURIComponent(setid)}/history.json`, { signal: AbortSignal.timeout(20000) });
      if (r.status === 404) return null;
      if (r.ok) return (await r.json()).data.history;
    } catch (_) { /* 重試 */ }
    await new Promise((s) => setTimeout(s, 800));
  }
  return null;
}
(async () => {
  if (process.argv.includes("--self-test")) return selfTest();
  const labels = JSON.parse(fs.readFileSync(MANIFEST, "utf8")).labels || [];
  if (!labels.length) { console.error("FAIL 清單抽到 0 筆"); process.exit(2); }
  const queue = [...labels], rows = [];
  await Promise.all([1, 2, 3, 4].map(async () => { for (let l; (l = queue.shift());) rows.push({ drug_id: l.drug_id, setid: l.setid, retrieved_date: l.retrieved_date, ...classify(l, await historyOf(l.setid)) }); }));
  rows.sort((a, b) => (a.drug_id < b.drug_id ? -1 : 1));
  const count = (s) => rows.filter((r) => r.state === s).length;
  rows.filter((r) => r.state !== "UNCHANGED").forEach((r) => console.log(`${r.state}  ${r.drug_id}  查證 ${r.retrieved_date}  現行 ${r.current ? `v${r.current.version} ${r.current.published}` : "—"}  ${r.setid}`));
  console.log(`共 ${rows.length}:沒改版 ${count("UNCHANGED")}、有新版 ${count("NEW_VERSION")}、同一天 ${count("SAME_DAY")}、查不到 ${count("UNKNOWN")}`);
  const j = process.argv.indexOf("--json");
  if (j > 0 && process.argv[j + 1]) fs.writeFileSync(process.argv[j + 1], JSON.stringify(rows, null, 1));
  process.exitCode = count("UNKNOWN") ? 2 : count("UNCHANGED") === rows.length ? 0 : 1;
})();
