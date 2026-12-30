#!/usr/bin/env node
/**
 * 病例讀不到(還沒輸入通行碼、通行證過期、服務掛掉)時,畫面不准寫成「沒有」(2026-12-24 修 bug)。
 *
 * 守的地方:首頁的學習佇列題數與筆記格、學習佇列頁、搜尋的「找不到」、知識卡的「我的病例」與筆記、筆記匯出。
 * 跑的是真的 js/cloud-mirror.js、learning-queue(-ui).js、case-learning.js、notes.js,以及從 app.js 原文取出的那幾個函式。
 * 反方向也守:讀得到而且真的是空的時候,原本的「沒有」要照舊出現,不准一律改說「讀不到」。
 * 全部虛構資料,不連網。負控:每一處改回原樣(或改成永遠說讀不到),檢查必須變紅。
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/\r\n/g, "\n");
const SRC = Object.fromEntries(["app.js", "js/cloud-mirror.js", "js/case-search.js", "js/learning-queue.js", "js/case-learning.js", "js/learning-queue-ui.js", "js/notes.js"].map((f) => [f, read(f)]));
const LOCK = "需要通行碼才能開病例。", T = "2026-12-01T00:00:00.000Z";

const appParts = (app) => {
  const pick = (re, what) => { const m = app.match(re); assert(m, "app.js 找不到 " + what); return m[0]; };
  const fn = (n) => pick(new RegExp("^function " + n + "\\([\\s\\S]*?^}$", "m"), n);
  return [pick(/^const OUTCOME_VERDICTS = \{[\s\S]*?^\};$/m, "OUTCOME_VERDICTS"), ...["modeText", "escapeHtml", "escapeAttribute", "renderGlobalResults", "renderHomeQuickGrid"].map(fn),
    pick(/^window\.AcuTingCases = \{[\s\S]*?^\};$/m, "AcuTingCases")].join("\n");
};
const GAP = { fieldName: "symptomLinks", query: "虛構詞", count: 1, firstLoggedAt: T, lastLoggedAt: T };

/* down:病例讀不到(app.js 開機時留的記號);cloud:"locked" 讀雲端就丟錯 / "ok";old:這台裝置以前解鎖過,留著本機副本 */
function world(src, { down = false, cloud = "ok", cases = [], old = false, mode = "bilingual", kv = {} } = {}) {
  const ls = new Map(), store = new Map(Object.entries(kv)), els = {};
  const el = (id) => (els[id] = els[id] || { id, innerHTML: "", hidden: false, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, contains: () => false });
  if (old) ls.set("acuting-learning-queue-local-v1", JSON.stringify({ version: 1, items: { ["g:" + GAP.fieldName + "␟" + GAP.query]: { status: "answered", answer: "虛構答案", links: ["point:ST36"], updatedAt: T } } }));
  const locked = () => { throw new Error(LOCK); };
  const w = {
    console, clinicalCases: cases, contentMode: mode, selectedCaseId: "", ACUTING_KNOWLEDGE: {}, globalResultsEl: el("globalResults"), KNOWLEDGE_GAP_STORAGE_KEY: "x",
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) },
    location: { hash: "#ws/learn", origin: "https://example.test", protocol: "https:" }, addEventListener() {}, setTimeout, clearTimeout,
    document: { readyState: "complete", body: { dataset: { contentMode: mode } }, getElementById: (id) => (["learnApp", "homeQuickGrid"].includes(id) ? el(id) : null), querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    AcuTingKeepTyping: { make: () => ({ after() {}, base() {}, clear() {}, before() {} }) },
    AcuTingClinicalBackend: cloud === "locked" ? { readKey: locked, writeKey: locked } : { readKey: (k) => (store.has(k) ? store.get(k) : null), writeKey: (k, v) => store.set(k, v) },
    readKnowledgeGaps: () => (old ? [GAP] : []), unifiedSearch: () => new Proxy({}, { get: () => ({ items: [], total: 0, best: 0 }) }), getDataQualityAudit: () => ({ total: 1 }), localDateISO: () => "2026-12-01",
    getBackupMeta: () => ({}), backupAgeDays: () => 0, BACKUP_STALE_DAYS: 7, exportClinicalCases() {}, renderClinicalCases() {}, normalizeSearch: (s) => s,
  };
  if (down) w.__acutingBootIntegrityError = LOCK;
  w.window = w; w.globalThis = w;
  require("./lib/attach-knowledge-read.js")(w);
  vm.createContext(w);
  for (const f of Object.keys(SRC)) vm.runInContext(f === "app.js" ? appParts(src[f]) : src[f], w, { filename: f });
  w.AcuTingLearningQueueUI.render(); w.renderHomeQuickGrid(); w.renderGlobalResults("虛構代號");
  const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return { learn: text(els.learnApp.innerHTML), home: text(els.homeQuickGrid.innerHTML), search: text(els.globalResults.innerHTML),
    card: text(w.AcuTingCases.useSectionHtml("point", "ST36", "穴")), note: text(w.AcuTingNotes.panel("point", "ST36", "足三里")), exported: w.AcuTingNotes.runExport().message, summary: w.AcuTingLearningQueueUI.summary() };
}

const CASES = [{ id: "case.fx", patientCode: "ZQX", caseTitle: "Fictional", updatedAt: T, soapNotes: [{ id: "soap.fx1", visitDate: "2026-12-01", referralOrSupervisorQuestion: "虛構問題?" }] }];

function runAll(src) {
  const names = [];
  const has = (name, s, yes, no) => {
    for (const re of [].concat(yes)) assert(re.test(s), `${name} —— 少了 ${re}:${s.slice(0, 160)}`);
    for (const re of [].concat(no || [])) assert(!re.test(s), `${name} —— 不該有 ${re}:${s.slice(0, 160)}`);
    names.push(name);
  };
  const fresh = world(src, { down: true, cloud: "locked" });
  has("[新裝置,沒通行碼] 首頁學習佇列說「無法確認」,不說 0 題", fresh.home, /學習佇列.*— 無法確認題數/, /(\d+|null) 題待處理/);
  has("[新裝置,沒通行碼] 首頁筆記格說只算這台裝置", fresh.home, /我的筆記 0 雲端沒接上 · 只算這台裝置/, /從未匯出/);
  has("[新裝置,沒通行碼] 學習佇列頁說看不全、數字是 —", fresh.learn, [/不是沒有題目/, /待處理 —/, /問 preceptor — 待處理/], [/沒有待處理的題目/, /待處理 0/, /0 待處理/]);
  has("[新裝置,沒通行碼] 搜尋不說找不到病例", fresh.search, [/找不到「虛構代號」/, /這次沒有搜尋病例/], /證型、病例/);
  has("[新裝置,沒通行碼] 知識卡筆記說看不到雲端", fresh.note, /看不到雲端筆記/, /尚未記錄/);
  has("[新裝置,沒通行碼] 匯出筆記不叫她去別的網址找", fresh.exported, /可能都在雲端/, /另一個網址/);
  assert.strictEqual(fresh.summary.open, null, "summary().open 應該是 null(不知道)"); names.push("[新裝置,沒通行碼] summary().open 是 null");

  const old = world(src, { down: true, cloud: "locked", old: true });
  has("[通行證過期的舊裝置] 知識卡說看不到哪幾診,本機的問答照樣印", old.card, [/看不到哪幾診用過這個穴/, /虛構答案/], /還沒有就診用過/);

  const en = world(src, { down: true, cloud: "locked", mode: "english" });
  has("[英文模式] 同樣說清楚", [en.home, en.learn, en.search, en.note, en.exported].join(" ¦ "),
    [/count unavailable/, /this device only/, /does not mean there are no questions/, /Cases are not loaded and were not searched/, /cloud notes not loaded/, /may all be in the cloud/], [/No open questions/, /add a note/, /another URL/]);

  const empty = world(src, {});
  has("[讀得到、真的是空的] 原本的「沒有」照舊", [empty.home, empty.learn, empty.search, empty.note].join(" ¦ "),
    [/0 題待處理/, /我的筆記 0 雲端 · 手機電腦同一本/, /待處理 0/, /沒有待處理的題目/, /證型、病例、症狀/, /尚未記錄/], [/無法確認/, /看不全/, /沒有載入/, /看不到/]);
  has("[讀得到、真的是空的] 匯出照舊說這個來源沒有筆記", empty.exported, /沒有任何筆記/, /可能都在雲端/);
  has("[讀得到、只問過問題] 知識卡照舊說還沒有就診用過", world(src, { old: true, kv: {} }).card, /還沒有就診用過這個穴/, /看不到/);

  const full = world(src, { cases: CASES });
  has("[讀得到、有病例] 題數與題目照常", full.home + " ¦ " + full.learn, [/1 題待處理/, /待處理 1/, /虛構問題/], [/無法確認/, /看不全/]);

  const doc = JSON.stringify({ version: 1, notes: { "soap.fx1": { caseId: "case.fx", visitDate: "2026-12-01", items: [{ id: "n1", section: "observation", source: "student_observation", en: "x", zh: "虛構" }] } } });
  const key = SRC["js/case-learning.js"].match(/STORAGE_KEY = "([^"]+)"/)[1];
  has("[病例壞掉、雲端還通] 學習筆記說無法核對,不說全都對不上", world(src, { down: true, kv: { [key]: doc } }).learn, /暫時無法核對學習項目/, /對不上病歷/);
  return names;
}

const passed = runAll(SRC);
passed.forEach((n) => console.log("PASS", n));

const LQ = "js/learning-queue-ui.js", N = "js/notes.js", A = "app.js";
const MUTANTS = [
  ["學習佇列不看病例有沒有載入", LQ, "const casesDown = () => !!window.__acutingBootIntegrityError;", "const casesDown = () => false;"],
  ["學習佇列永遠說沒載入", LQ, "const casesDown = () => !!window.__acutingBootIntegrityError;", "const casesDown = () => true;"],
  ["題數照樣印 0", LQ, 'down ? "—" : all.filter', "all.filter"],
  ["來源題數照樣印 0", LQ, 'down ? "—" : s.byKind', "s.byKind"],
  ["summary 回 0 而不是不知道", LQ, "{ ...s, open: null }", "s"],
  ["拿空的病例去核對學習筆記", LQ, "    if (casesDown()) return lastLoad.mode", "    if (false) return lastLoad.mode"],
  ["首頁不處理「不知道」", A, "learning.open === null ?", "false ?"],
  ["首頁筆記格又寫從未匯出", A, `      : notesSummary.mode === "cloud-down"\n        ? (en ? "cloud not`, `      : false\n        ? (en ? "cloud not`],
  ["搜尋又說找不到病例", A, "escapeHtml(window.__acutingBootIntegrityError ? modeText(", "escapeHtml(false ? modeText("],
  ["搜尋永遠說沒搜尋病例", A, "escapeHtml(window.__acutingBootIntegrityError ? modeText(", "escapeHtml(true ? modeText("],
  ["知識卡又說還沒有就診用過", A, "escapeHtml(window.__acutingBootIntegrityError ? `病例沒有載入", "escapeHtml(false ? `病例沒有載入"],
  ["筆記又寫尚未記錄", N, 'syncMode === "cloud-down" ? (en ? "cloud notes', 'false ? (en ? "cloud notes'],
  ["筆記永遠說看不到", N, 'syncMode === "cloud-down" ? (en ? "cloud notes', 'true ? (en ? "cloud notes'],
  ["匯出又叫她去別的網址找", N, 'if (!total && syncMode === "cloud-down")', "if (false)"],
];
let bad = 0;
for (const [name, file, from, to] of MUTANTS) {
  if (SRC[file].split(from).length !== 2) { bad++; console.log("FAIL 負控沒有換到剛好一處:" + name); continue; }
  let caught = null;
  try { runAll({ ...SRC, [file]: SRC[file].split(from).join(to) }); } catch (e) { caught = e; }
  if (caught && caught.code === "ERR_ASSERTION") console.log("PASS 負控變紅:" + name + " ← " + caught.message.split("\n")[0].slice(0, 90));
  else { bad++; console.log("FAIL 負控" + (caught ? "是程式錯誤,不是檢查抓到:" : "沒被抓到:") + name + (caught ? " " + caught.message : "")); }
}
console.log(`\n${passed.length} 條檢查通過,負控 ${MUTANTS.length - bad}/${MUTANTS.length} 變紅`);
process.exit(bad ? 1 : 0);
