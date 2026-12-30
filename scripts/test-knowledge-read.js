#!/usr/bin/env node
/* 統一讀資料介面(js/knowledge-read.js):跟原本手寫的 records.find 逐筆同答案,而且直接讀全域的地方不准變多。
 * 用法:node scripts/test-knowledge-read.js [--self-test]。契約:docs/KNOWLEDGE_READ_CONTRACT.md */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, ".."), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const SRC = read("js/knowledge-read.js"), K = require("./lib/load-knowledge").loadKnowledge();

// 還直接讀 ACUTING_KNOWLEDGE 的檔案與次數上限(不含註解、不含 _API / _PARTS)。只准調低,新程式一律走 AcuTingKnowledge。
const LIMIT = {"app.js": 9, "js/herb-inventory-ui.js": 2, "js/knowledge.js": 1, "js/monthly-journal-ui.js": 1, "js/reader-text.js": 1, "js/study-hub.js": 1};
const directReads = (src) => (src.replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1").match(/ACUTING_KNOWLEDGE\b(?!_)/g) || []).length;

function load(src, knowledge) { const box = { ACUTING_KNOWLEDGE: knowledge }; box.window = box; vm.createContext(box); vm.runInContext(src, box); return box; }
function run(src, limit = LIMIT, extra = {}) {
  const bad = [], ok = (n, c, x = "") => { if (!c) bad.push(`${n} ${x}`); };
  const box = load(src, K), R = box.AcuTingKnowledge; let n = 0, kinds = 0;
  for (const [name, c] of Object.entries(K)) {
    if (!c || !Array.isArray(c.records)) continue; kinds++;
    ok(`${name}:records 是同一個陣列`, R.records(name) === c.records);
    const first = new Map(); for (const r of c.records) if (r && r.id && !first.has(r.id)) first.set(r.id, r);
    for (const [id, r] of first) { n++; if (R.find(name, id) !== r) { bad.push(`${name} ${id}:不是原本那一筆`); break; } }
  }
  ok("分母:至少 25 類、3000 筆", kinds >= 25 && n >= 3000, `${kinds} 類 ${n} 筆`);
  for (const [kind, coll] of Object.entries(R.COLLECTION)) ok(`種類 ${kind} → ${coll} 有資料`, R.records(kind).length > 0 && R.records(kind) === K[coll].records);
  const dep = K.formulas.records.concat(K.herbs.records).find((r) => /deprecated/.test(JSON.stringify([r.status, r.review_status, r.record_status])));
  if (dep) ok("退役卡照樣查得到(濾不濾由呼叫端決定)", !!(R.find("formula", dep.id) || R.find("herb", dep.id)));
  ok("查不到 → null / 空陣列", R.find("herb", "herb.nope") === null && R.find("herb", "") === null && R.records("nope").length === 0 && R.records("constructor").length === 0);
  for (const name of ["clinicProfile", "safetyFlags", "conditionCategoryVocabulary", "demographicVocabulary", "audit"]) ok(`${name}:整個集合是同一個物件`, !!K[name] && R.collection(name) === K[name]);
  ok("陣列型集合直接回陣列", Array.isArray(K.channelsAndCharts) && K.channelsAndCharts.length > 0 && R.records("channelsAndCharts") === K.channelsAndCharts);
  ok("沒有的集合 → null,不吃到內建屬性", R.collection("nope") === null && R.collection("constructor") === null);
  const dup = { herbs: { records: [{ id: "a", v: 1 }, { id: "a", v: 2 }] } }, d = load(src, dup).AcuTingKnowledge;
  ok("同 id 兩筆 → 第一筆", (d.find("herb", "a") || {}).v === 1);
  dup.herbs.records.push({ id: "b", v: 3 }); ok("後來加的也查得到", (d.find("herb", "b") || {}).v === 3);
  dup.herbs = { records: [{ id: "a", v: 9 }] }; ok("換一份資料不回舊的", (d.find("herb", "a") || {}).v === 9);
  const none = load(src, undefined).AcuTingKnowledge; ok("沒載入 ≠ 沒有這筆", none.ready() === false && R.ready() === true && none.records("herb").length === 0);

  const files = ["app.js", ...fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js") && f !== "knowledge-read.js").map((f) => "js/" + f)];
  for (const f of files) { const c = directReads(extra[f] || read(f)); ok(`${f} 直接讀 ACUTING_KNOWLEDGE`, c <= (limit[f] || 0), `${c} 次 > 上限 ${limit[f] || 0};改用 AcuTingKnowledge.records / find`); }
  const html = read("index.html"), at = (f) => html.indexOf(`src="${f}"`);
  ok("index.html:在資料之後、app.js 之前載入", at("js/knowledge-read.js") > at("data/generated/knowledge_pat.js") && at("js/knowledge-read.js") < at("app.js") && at("js/knowledge-read.js") < at("js/prepost-ui.js"));
  return { bad, n, kinds };
}
if (process.argv.includes("--self-test")) {
  const cases = [["回最後一筆", SRC.replace("&& !ix.map.has(r.id)", "")], ["索引不重建", SRC.replace("!ix || ix.size !== list.length", "!ix")], ["種類對錯集合", SRC.replace('herb: "herbs"', 'herb: "formulas"')], ["濾掉第一筆", SRC.replace("c && Array.isArray(c.records) ? c.records : []", "c && Array.isArray(c.records) ? c.records.slice(1) : []")]];
  cases.push(["陣列型集合讀不到", SRC.replace("Array.isArray(c) ? c : ", "")]);
  let miss = 0; const tell = (n, r) => { if (!r.bad.length) { miss++; console.log("  ✗ " + n + ":弄壞了還是綠"); } else console.log("  ✓ " + n); };
  for (const [n, s] of cases) { if (s === SRC) { miss++; console.log("  ✗ " + n + ":沒弄壞到"); } else tell(n, run(s)); }
  tell("新程式又直接讀全域", run(SRC, LIMIT, { "js/avs.js": "const x = globalThis.ACUTING_KNOWLEDGE.herbs;" }));
  console.log(miss ? "FAIL" : "PASS — 6 種破壞都抓得到"); process.exit(miss ? 1 : 0);
}
const r = run(SRC); r.bad.forEach((b) => console.log("FAIL " + b));
console.log(`${r.bad.length ? "FAIL" : "PASS"} test-knowledge-read:${r.kinds} 類 ${r.n} 筆逐筆相同;app.js 還有 ${directReads(read("app.js"))} 處直接讀`);
process.exit(r.bad.length ? 1 : 0);
