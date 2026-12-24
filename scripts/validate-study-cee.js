/* validate-study-cee.js — 入診考頁(js/study-cee.js)與課件清單(js/study-course-lists.js)。
 *
 * 守的事:課件清單每一列的原文真的在註明的那一頁;每個代碼有穴位卡;募、背俞、下合穴與卡片分類一致;
 * 每題都有答案且不重複;英文模式沒有未標示的中文;進度讀不懂時不覆蓋;這頁不連網、不碰病例。
 * 執行:node scripts/validate-study-cee.js(不需瀏覽器) */
"use strict";
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");
const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const K = require("./lib/load-knowledge").loadKnowledge();
let checks = 0;
const ok = (value, message) => { checks++; assert.ok(value, message); };

const saved = new Map();
const storage = { getItem: k => saved.has(k) ? saved.get(k) : null, setItem: (k, v) => saved.set(k, String(v)) };
const ctx = { localStorage: storage, CSS: { escape: s => s } };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["data/generated/points_361.js", "data/generated/app_data.js", "js/study-course-lists.js", "js/study-cee.js"]) vm.runInContext(read(f), ctx, { filename: f });
const C = ctx.AcuTingStudyCourse, Cee = ctx.AcuTingCee;
const points = new Map([...ctx.ACUTING_POINTS_361, ...ctx.ACUTING_APP_DATA.extraPoints].map(p => [p.code, p]));

/* 1. 課件原文回頁核對 */
const squash = s => s.replace(/[•\s]+/g, " ").trim();
const pages = new Map();
function pageText({ file, page }) {
  if (!pages.has(file)) pages.set(file, new Map(read(file).split(/^## p\./m).slice(1).map(t => [parseInt(t, 10), squash(t.replace(/^\d+/, ""))])));
  const t = pages.get(file).get(page);
  assert.ok(t, `${file} 沒有第 ${page} 頁`);
  return t;
}
const quote = (source, text, who) => ok(pageText(source).includes(squash(text)), `${who}:課件第 ${source.page} 頁找不到原文「${text}」`);
const code = (c, who) => ok(points.has(c), `${who}:${c} 沒有穴位卡`);
for (const [name, l] of [["muShu", C.muShu], ["lowerHe", C.lowerHe], ["vesselXi", C.vesselXi], ["windows", C.windows]])
  for (const r of l.rows) { quote(l.source, r.quote, name); [r.code, r.mu, r.shu].filter(Boolean).forEach(c => code(c, name)); }
for (const r of C.command.rows) { quote(r.source, r.quote, "四總穴 " + r.code); code(r.code, "四總穴"); }
for (const r of C.seas.rows) { quote(C.seas.source, r.quote, r.sea[0]); quote(C.seas.other, r.otherQuote, r.sea[0]); [...r.codes, ...r.otherCodes].forEach(c => code(c, r.sea[0])); }
for (const r of C.entryExit.rows) { quote(C.entryExit.source, r.quote, "出入穴 " + r.channel); quote(C.entryExit.other, r.bookQuote, "出入穴 " + r.channel); [r.entry, r.exit, r.bookExit].forEach(c => code(c, "出入穴")); }
/* 原文裡的數字也要等於代碼裡的數字(抄錯一碼,原文照樣找得到) */
/* 括號裡是課件另註的起止穴,不算 */
const nums = s => (s.replace(/\([^)]*\)/g, "").match(/\d+/g) || []).map(Number), n = c => Number(c.match(/\d+$/)[0]);
for (const r of C.entryExit.rows) {
  ok(nums(r.quote)[0] === n(r.entry) && nums(r.quote)[1] === n(r.exit), `${r.channel} 出入穴與原文數字不同`);
  ok(nums(r.bookQuote).at(-1) === n(r.bookExit) && nums(r.bookQuote).at(-2) === n(r.entry), `${r.channel} 出入穴與第二份課件數字不同`);
}
for (const r of C.muShu.rows) ok(nums(r.quote)[0] === n(r.mu) && nums(r.quote)[1] === n(r.shu), `${r.organ[1]} 募俞與原文數字不同`);
for (const r of C.lowerHe.rows) ok(nums(r.quote)[0] === n(r.code), `${r.code} 與原文數字不同`);
for (const r of C.seas.rows) ok(r.codes.every(c => nums(r.quote).includes(n(c))) && r.codes.length === nums(r.quote).length, `${r.sea[0]} 與原文數字不同`);

/* 2. 有結構化分類的,課件清單必須與卡片一致 */
const members = cat => Array.from(ctx.ACUTING_POINTS_361.filter(p => p.point_categories?.includes(cat)), p => p.code).sort(); // 轉成這一側的陣列,deepEqual 才比得到
const same = (a, b, who) => { checks++; assert.deepEqual([...a].sort(), [...b], who + " 與穴位卡分類不一致"); };
same(C.muShu.rows.map(r => r.mu), members("front_mu"), "募穴");
same(C.muShu.rows.map(r => r.shu), members("back_shu"), "背俞穴");
same(C.lowerHe.rows.map(r => r.code), members("lower_he"), "下合穴");
for (const r of C.vesselXi.rows) ok(members("xi").includes(r.code), r.code + " 不是卡片上的郄穴");

/* 3. 題庫 */
const live = r => r.status !== "retired" && r.review_status !== "deprecated";
const esc = v => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
let lang = "bilingual";
const english = () => lang === "english";
const pair = (zh, en) => english() && en ? esc(en) : esc(zh) + (en && zh !== en ? `<span lang="en">${esc(en)}</span>` : "");
const exams = K.clinicalExams.records.filter(r => live(r) && r.curriculum_refs?.some(x => /^swcs2_lab#/.test(x)));
const make = () => Cee.create({ K, api: { redFlagsHtml: c => c.red_flags_zh?.length ? "<details>flags</details>" : "" }, english, text: (z, e) => english() ? e : z, esc, pair, exams: () => exams, courses: () => "", random: () => 0.5 });
let page = make();
const items = page.items(), tally = {};
for (const i of items) tally[i.type] = (tally[i.type] || 0) + 1;
ok(new Set(items.map(i => i.id)).size === items.length, "題目 id 重複");
for (const i of items) { ok(i.body || i.codes.length, i.id + " 沒有答案"); for (const c of i.codes || []) code(c, i.id); }
for (const cat of ctx.ACUTING_APP_DATA.pointCategoryVocabulary.categories) {
  const inDeck = new Set(items.filter(i => i.type === "cat" && (i.cat === cat.id || i.id === "cat|" + cat.id)).flatMap(i => i.codes));
  checks++; assert.deepEqual([...inDeck].sort(), members(cat.id), `${cat.label_zh}:題庫與穴位卡的成員不同`);
}
ok(tally.loc === ctx.ACUTING_POINTS_361.filter(live).length && tally.exam === 50, "定位或理學檢查題數不對 " + JSON.stringify(tally));
for (const p of ctx.ACUTING_POINTS_361) ok(Cee.REGION_OF.has(p.region), `${p.code} 的部位「${p.region}」沒有對到身體分區`);
for (const e of exams) ok(Cee.EXAM_REGION[e.region], `${e.id} 的部位 ${e.region} 沒有對到分區`);

/* 4. 每一頁都畫得出來;英文模式不得有沒標示的中文 */
const visible = html => html.replace(/<(span|p|li)[^>]*lang="zh-Hant"[^>]*>[\s\S]*?<\/\1>/g, "").replace(/<[^>]*>/g, " ");
const go = (cee, val = "") => page.click({ cee, val });
function sweep(label) {
  const html = page.view();
  ok(html.length > 200 && !/undefined|\[object|NaN|null/.test(visible(html)), `${label} 畫面有 undefined 之類的殘留:` + (visible(html).match(/.{0,40}(undefined|\[object|NaN|null).{0,40}/) || [""])[0]);
  if (english()) { const left = visible(html).match(/.{0,30}[\u3400-\u9fff]+.{0,30}/); ok(!left, `${label} 英文模式有未標示的中文:${left && left[0]}`); }
  return html;
}
const values = (html, cee) => [...html.matchAll(new RegExp(`data-cee="${cee}" data-val="([^"]*)"`, "g"))].map(m => m[1]);
for (lang of ["bilingual", "english"]) {
  page = make(); const L = m => `${lang}/${m}`;
  ok((english() ? /Not the official school exam scope/ : /非學校官方考試範圍/).test(sweep(L("dash"))), "少了「非學校官方」標示");
  checks++; assert.equal((page.view().match(/cee-tile"/g) || []).length, 8, "入口不是 8 個");
  go("page", "tree");
  for (const b of values(sweep(L("tree")), "branch")) {
    go("branch", b);
    for (const nodeId of values(sweep(L(b)), "node")) {
      go("node", nodeId);
      const html = sweep(L(nodeId));
      checks++; assert.equal((html.match(/data-cee="node"[^>]*aria-expanded="true"/g) || []).length, 1, "同時展開超過一層");
      for (const leaf of values(html, "leaf")) { go("leaf", leaf); sweep(L(leaf)); }
    }
  }
  go("page", "compare"); for (const t of ["shu", "source", "organ", "flow"]) { go("table", t); const cells = (sweep(L(t)).match(/<td>—<\/td>/g) || []).length; checks++; assert.equal(cells, t === "organ" ? 6 : 0, `${t} 對照表空格數不對`); }
  go("page", "safety"); ok(sweep(L("safety")).includes(esc(K.schoolExamScope.domains.find(d => d.id === "cee.cnt_safety").gap_zh)), "潔針缺口沒寫出來");
  go("page", "swcs"); sweep(L("swcs"));
  for (const region of Cee.SWCS) { go("region", region); for (const s of values(sweep(L(region)), "step")) { if (page.state.step !== s) go("step", s); sweep(L(region + "/" + s)); } }
  go("page", "ddx"); page.change({ id: "ceeDdx", value: "sym.headache" }); ok(!/cee-case/.test(sweep(L("ddx"))), "鑑別題一打開就露出答案");
  go("reveal", "ddx|sym.headache"); ok(/cee-case/.test(sweep(L("ddx open"))), "鑑別題按了看不到答案");
  go("page", "patterns"); for (const f of values(sweep(L("patterns")), "family")) { go("family", f); const ids = values(sweep(L(f)), "pattern"); for (const p of ids) { go("pattern", p); sweep(L(p)); } }
  go("page", "cards"); sweep(L("cards"));
  for (const type of ["cat", "course", "loc", "exam", "pattern"]) { page.change({ dataset: { ceeFilter: "type" }, value: type }); go("begin"); ok(!/cee-answer/.test(sweep(L("card " + type))), "翻卡一打開就露出答案"); go("flip"); ok(/cee-answer/.test(sweep(L("flip " + type))), "翻不開"); go("stop"); }
}
lang = "bilingual";

/* 5. 四海與出入穴:兩份課件不同時兩份都要在 */
page = make();
const differ = page.items().filter(i => i.other).map(i => i.id).sort();
checks++; assert.deepEqual(Array.from(differ), ["course|exit|TE", "course|seas|Sea of Marrow", "course|seas|Sea of Qi"], "課件寫法不同的題目清單變了");

/* 6. 進度:翻卡會記、可取消、讀不懂時不覆蓋、另一分頁剛寫的不會被蓋掉 */
saved.clear(); page = make();
go("page", "cards"); page.change({ dataset: { ceeFilter: "type" }, value: "exam" }); go("begin");
const first = page.state.deck.cards[0], second = page.state.deck.cards[1];
go("flip"); go("again"); go("flip"); go("know");
ok(page.progress.state(first) === "review" && page.progress.state(second) === "learned", "翻卡結果沒有記下來");
go("page", "dash"); go("due"); checks++; assert.deepEqual(Array.from(page.state.deck.cards), [first], "待複習的牌不對");
storage.setItem(Cee.KEY, JSON.stringify({ version: 1, items: { ...JSON.parse(saved.get(Cee.KEY)).items, "loc|LU1": { s: "learned" } } }));
page.progress.set("loc|LU2", "learned"); ok(page.progress.state("loc|LU1") === "learned", "蓋掉了另一個分頁的進度");
go("learned", "loc|LU2"); ok(page.progress.state("loc|LU2") === "", "取消不了已學");
for (const bad of ["{", "null", '{"version":2,"items":{}}', '{"version":1,"items":[]}']) {
  saved.set(Cee.KEY, bad); page = make();
  ok(page.progress.set("loc|LU1", "learned") === false && saved.get(Cee.KEY) === bad, "讀不懂的進度被覆蓋:" + bad);
  ok(/讀不懂/.test(page.view()), "讀不懂時畫面沒說");
}
ok([...saved.keys()].every(k => k === Cee.KEY), "寫了別的儲存鍵");

/* 7. 這頁不連網、不碰病例 */
ok(!/fetch\(|XMLHttpRequest|sendBeacon|clinicalCases|AcuTingCaseWrite|CloudMirror/.test(read("js/study-cee.js").replace(/\/\*[\s\S]*?\*\//g, "")), "入診考頁不該連網或碰病例");
console.log(`[study-cee] PASS ${checks} 項 · 題庫 ${items.length}:`, JSON.stringify(tally));
