#!/usr/bin/env node
/* test-home-backup-tile.js — Phase A6 首頁「備份(這台裝置)」磁貼的行為真值表。
 *
 * 為什麼要有(docs/audits/PHASE_A_ACCEPTANCE_2026-12-02.md §4 第 4 點):A6 上線時沒有任何 CI 測試守著,
 * 首頁版面一改(例如 Ocean Flow 改版)就可能無聲消失或門檻跑掉。這支從 app.js 抽出**真正在跑**的
 * renderHomeQuickGrid / getBackupMeta / backupAgeDays 與兩個常數,在 vm 裡用假的 DOM 跑,斷言畫出來的東西。
 * 不複製邏輯;抽不到就 FAIL(被改名或移除時測試必須跟著更新,不能默默跳過)。
 *
 * 真值表:
 *   - 有病例、從沒匯出 → 「還沒匯出過」+ 警示樣式
 *   - 0 / 3 / 6 天前 → 「今天」/「3 天前」/「6 天前」,沒有警示
 *   - 7 / 8 天前 → 有警示(門檻 = BACKUP_STALE_DAYS,>= 才警示)
 *   - 沒有病例 → 不畫這格(沒有東西可備份,不叫)
 *   - 字面一律寫「這台裝置」(備份紀錄存在這個瀏覽器,不能冒充全系統的備份狀態)
 *   - 點這格 → 呼叫 exportClinicalCases、preventDefault(不跳頁)
 *   - markCasesBackedUp 會重畫首頁(匯出完磁貼立刻歸零)
 * 全部虛構資料。 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
let pass = 0, fail = 0;
function check(label, cond, detail) {
  if (cond) { pass++; console.log("  ✓ " + label); }
  else { fail++; console.error("  ✗ " + label + (detail ? " — " + detail : "")); }
}

function grabFunction(name) {
  const start = app.indexOf("function " + name + "(");
  if (start < 0) throw new Error(`app.js 裡找不到 function ${name}`);
  let depth = 0;
  for (let j = app.indexOf("{", start); j < app.length; j++) {
    if (app[j] === "{") depth++;
    else if (app[j] === "}") { depth--; if (depth === 0) return app.slice(start, j + 1); }
  }
  throw new Error(`function ${name} 的括號沒有收斂`);
}
function grabConstLine(name) {
  const m = app.match(new RegExp(`const ${name} = .*;`));
  if (!m) throw new Error(`app.js 裡找不到 const ${name}`);
  return m[0];
}

// 時間固定:剛好 7.000 天才測得出門檻是 >= 還是 >(用真的 Date.now 會差幾毫秒,邊界永遠測不到)。
const NOW = Date.parse("2026-12-02T12:00:00.000Z");
class FixedDate extends Date {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
}

function fakeStorage(init) {
  const m = new Map(Object.entries(init || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

/* 跑一次 renderHomeQuickGrid,回傳 { html, tile: {cls, text, attrs} | null, click() }。 */
function render({ cases, lastBackupDaysAgo, en }) {
  const meta = lastBackupDaysAgo === undefined ? null
    : JSON.stringify({ lastBackupAt: new Date(NOW - lastBackupDaysAgo * 86400000).toISOString(), savesSinceBackup: 0 });
  const storage = fakeStorage(meta ? { "acuting-backup-meta-v1": meta } : {});
  const listeners = [];
  const host = {
    innerHTML: "",
    querySelector(sel) {
      if (sel !== "[data-home-backup]") return null;
      return /data-home-backup/.test(this.innerHTML) ? { addEventListener: (ev, fn) => listeners.push({ ev, fn }) } : null;
    }
  };
  let exported = 0;
  const sandbox = {
    console, JSON, Date: FixedDate, Math, Number, String, Array, Object, Infinity, Set, Map,
    localStorage: storage,
    document: { getElementById: (id) => (id === "homeQuickGrid" ? host : null) },
    window: {},
    globalThis: { ACUTING_KNOWLEDGE: {} },
    clinicalCases: cases,
    contentMode: en ? "english" : "bilingual",
    escapeHtml: (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]),
    localDateISO: (t) => new Date(t).toISOString().slice(0, 10),
    getDataQualityAudit: () => ({ total: 0 }),
    exportClinicalCases: () => { exported++; }
  };
  require("./lib/attach-knowledge-read.js")(sandbox, () => sandbox.globalThis.ACUTING_KNOWLEDGE);
  vm.createContext(sandbox);
  const src = [
    grabConstLine("BACKUP_META_KEY"), grabConstLine("BACKUP_STALE_DAYS"),
    grabFunction("getBackupMeta"), grabFunction("backupAgeDays"), grabFunction("renderHomeQuickGrid"),
    // 讓測試讀得到 const(vm 的 top-level const 不掛在 sandbox 上)
    "globalThis.__stale = BACKUP_STALE_DAYS;"
  ].join("\n\n");
  vm.runInContext(src.replace("globalThis.__stale", "this.__stale"), sandbox);
  vm.runInContext("renderHomeQuickGrid()", sandbox);
  const m = host.innerHTML.match(/<a class="home-tile ([^"]*)" href="[^"]*" data-home-backup>([\s\S]*?)<\/a>/);
  const tile = m ? { cls: m[1], text: m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() } : null;
  return {
    html: host.innerHTML, tile, stale: sandbox.__stale,
    click() {
      let prevented = false;
      for (const l of listeners) if (l.ev === "click") l.fn({ preventDefault: () => { prevented = true; } });
      return { exported, prevented };
    }
  };
}

const oneCase = [{ id: "case.fake1", caseTitle: "虛構病例", soapNotes: [], updatedAt: "2026-11-01T00:00:00.000Z" }];

{
  const r = render({ cases: oneCase });
  check("BACKUP_STALE_DAYS 抽得到且是 7", r.stale === 7, String(r.stale));
  check("從沒匯出 → 畫出備份格", !!r.tile, r.html.slice(0, 200));
  check("從沒匯出 → 「還沒匯出過」", r.tile && /還沒匯出過/.test(r.tile.text), r.tile && r.tile.text);
  check("從沒匯出 → 警示樣式", r.tile && /home-tile--warn/.test(r.tile.cls));
  check("字面寫「這台裝置」", r.tile && /這台裝置/.test(r.tile.text));
  const c = r.click();
  check("點這格 → 呼叫匯出", c.exported === 1);
  check("點這格 → preventDefault(不跳頁)", c.prevented === true);
}
for (const [d, want] of [[0, "今天"], [3, "3 天前"], [3.5, "3 天前"], [6.9, "6 天前"]]) {   // 3.5 / 6.9:天數無條件捨去,6.9 天還不到門檻
  const r = render({ cases: oneCase, lastBackupDaysAgo: d });
  check(`${d} 天前 → 「${want}」`, r.tile && r.tile.text.includes(want), r.tile && r.tile.text);
  check(`${d} 天前 → 沒有警示`, r.tile && !/home-tile--warn/.test(r.tile.cls));
}
for (const d of [7, 8]) {
  const r = render({ cases: oneCase, lastBackupDaysAgo: d });
  check(`剛好 ${d}.000 天前 → 有警示(>= 門檻)`, r.tile && /home-tile--warn/.test(r.tile.cls), r.tile && r.tile.cls);
  check(`${d} 天前 → 寫出天數`, r.tile && r.tile.text.includes(`${d} 天前`), r.tile && r.tile.text);
}
{
  const r = render({ cases: [] });
  check("沒有病例 → 不畫備份格", !r.tile && !/data-home-backup/.test(r.html));
}
{
  const r = render({ cases: oneCase, lastBackupDaysAgo: 2, en: true });
  check("英文模式 → 寫 this device", r.tile && /this device/i.test(r.tile.text), r.tile && r.tile.text);
}
{
  const fn = grabFunction("markCasesBackedUp");
  check("markCasesBackedUp 匯出後重畫首頁(磁貼立刻歸零)", /renderHomeQuickGrid\(\)/.test(fn));
}

console.log(`\ntest-home-backup-tile: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
