/* test-exam-tiers.js — D42 兩層理學檢查:加了 Clinical Extension,Core 的分母、題庫、學習中心畫面都不准變。
 *
 * 用真的 bundle、真的 js/study-hub.js 與 js/study-cee.js,在記憶體裡加合成延伸卡再比一次(不寫檔、不連網)。
 * 另查搜尋別名:Spurling 的各種寫法都要找到 exam.cervical_compression,而且只有那一張。
 * 執行:node scripts/test-exam-tiers.js(build-data 之後) */
"use strict";
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const { CORE_TOTAL } = require("./validate-exam-standard.js");
const base = require("./lib/load-knowledge").loadKnowledge();
const recs = base.clinicalExams.records;
assert.equal(recs.filter((r) => r.tier === "core_exam").length, CORE_TOTAL, "bundle 裡的 Core 不是 50 張(忘了跑 build-data?)");

const FIXTURES = 9;
const extra = (patch) => Array.from({ length: FIXTURES }, (_, i) => ({ ...recs[i * 5], id: `exam.fixture_ext_${i}`, name_en: `Fixture Extension ${i}`, name_zh: `合成延伸${i}`, aliases: [], tier: "clinical_extension", curriculum_refs: [], ...patch(i) }));
const withCards = (cards) => ({ ...base, clinicalExams: { ...base.clinicalExams, records: [...recs, ...cards] } });

/* 把學習中心開起來,逐頁記下畫面 */
function screens(K, mutate = source => source) {
  const handlers = {}, node = { focus() {}, scrollIntoView() {} }, side = {};
  const host = { addEventListener(t, f) { handlers[t] = f; }, querySelector: (s) => (s === "#ceeResults" ? side : node) };
  const math = Object.create(Math); math.random = () => 0.5; // 抽題固定,前後才能比
  const ctx = {
    ACUTING_KNOWLEDGE: K, Math: math, CSS: { escape: (s) => s }, location: {}, localStorage: { getItem: () => null, setItem() {} },
    document: { body: { dataset: { activeWs: "study", contentMode: "bilingual" } }, getElementById: (id) => (id === "studyBody" ? host : null),
      addEventListener(t, f) { handlers[t] = f; }, querySelector: () => ({ click() {} }) },
    addEventListener(t, f) { handlers[t] = f; },
    ACUTING_KNOWLEDGE_API: { studyCount: () => 0, openExam() {}, openPattern() {}, redFlagsHtml: () => "" }, AcuTingExplorer: { navigate() {} },
  };
  ctx.window = ctx; vm.createContext(ctx);
  for (const f of ["data/generated/points_361.js", "data/generated/app_data.js", "js/study-course-lists.js", "js/study-cee.js"]) vm.runInContext(read(f), ctx, { filename: f });
  let cee = null; const create = ctx.AcuTingCee.create;
  ctx.AcuTingCee = { ...ctx.AcuTingCee, create: (o) => (cee = create(o)) };
  vm.runInContext(mutate(read("js/study-hub.js")), ctx, { filename: "js/study-hub.js" });
  const click = (dataset) => { const b = { dataset, closest: () => null }; handlers.click({ target: { closest: (s) => (s === "button" || !dataset.go ? b : null) } }); };
  const out = { overview: host.innerHTML };
  for (const go of ["school", "browse", "start"]) { click({ go }); out[go] = host.innerHTML + (side.innerHTML || ""); }
  assert.ok(cee, "入診考沒有建起來,這支等於沒測");
  out.ceeExams = Array.from(cee.items().filter((i) => i.type === "exam"), (i) => String(i.exam)); // 轉成這一側的陣列,deepEqual 才比得到
  return out;
}

/* 唯一准變的是延伸區自己的張數:必須等於真實張數,核對後換成 N 再比其餘畫面 */
const EXT = /(臨床延伸 — |Clinical Extension — )(\d+)/g;
const masked = (out, count) => Object.fromEntries(Object.entries(out).map(([k, v]) => {
  if (typeof v !== "string") return [k, v];
  const seen = [...v.matchAll(EXT)].map((m) => Number(m[2]));
  if (k === "overview") assert.ok(seen.length, "學習總覽沒有延伸檢查的張數,這條等於沒測");
  assert.ok(seen.every((n) => n === count), `${k}:延伸檢查寫 ${seen} 張,實際 ${count} 張`);
  return [k, v.replace(EXT, "$1N")];
}));
const LIVE_EXT = recs.filter((r) => r.tier === "clinical_extension").length;
const before = masked(screens(base), LIVE_EXT);
assert.equal(before.ceeExams.length, CORE_TOTAL, "入診考題庫的檢查題不是 50");
assert.ok(before.browse.includes(`/ ${CORE_TOTAL} `), "找不到「/ 50」分母,這支等於沒測");
const after = masked(screens(withCards(extra(() => ({})))), LIVE_EXT + FIXTURES);
assert.throws(() => masked(screens(withCards(extra(() => ({})))), LIVE_EXT), /實際/, "負控:張數不符沒有被抓到");
assert.deepEqual(after, before, "加了延伸卡之後,學習中心或題庫變了");
/* 即使延伸卡誤帶核心課程編號，正式畫面也不混層。負控只在 VM 內移除護欄。 */
const mislabeled = withCards(extra((i) => ({ curriculum_refs: [`swcs2_lab#${i + 1}`] })));
assert.deepEqual(masked(screens(mislabeled), LIVE_EXT + FIXTURES), before, "誤帶課程編號的延伸卡進了核心");
const leaked = screens(mislabeled, source => {
  const guard = ' || (r.tier && r.tier!=="core_exam")';
  const duplicate = ' || slots.has(ref)';
  assert.ok(source.includes(guard) && source.includes(duplicate), "負控無法定位核心護欄");
  return source.replace(guard, "").replace(duplicate, "");
});
assert.equal(leaked.ceeExams.length, CORE_TOTAL + FIXTURES, "負控沒有觸發:這支測不出混層");
assert.notDeepEqual(leaked.browse, before.browse);

/* 搜尋別名 */
globalThis.window = globalThis;
require("../js/knowledge-explorer.js");
const { searchText, foldQuotes } = globalThis.AcuTingExplorer;
const find = (q) => recs.filter((r) => searchText(r).includes(foldQuotes(q.trim().toLowerCase()))).map((r) => r.id);
for (const q of ["Spurling", "spurling's test", "Spurling’s Test", "Spurling 試驗", "Foraminal compression test", "Neck compression test", "Cervical quadrant test"])
  assert.deepEqual(find(q), ["exam.cervical_compression"], `搜「${q}」`);
let aliases = 0;
for (const r of recs) for (const a of r.aliases || []) { assert.ok(find(a).includes(r.id), `${r.id} 的別名「${a}」搜不到自己`); aliases++; }
assert.ok(aliases > 0, "一個別名都沒查到");
assert.ok(!recs.some((r) => r.id === "exam.spurling_test"), "exam.spurling_test 跟 exam.cervical_compression 是同一項");
console.log(`PASS test-exam-tiers:Core ${CORE_TOTAL};加 ${FIXTURES} 張延伸卡後 4 個畫面與題庫不變,負控有抓到;別名 ${aliases} 個都搜得到`);
