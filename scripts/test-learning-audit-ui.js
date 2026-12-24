#!/usr/bin/env node
/* test-learning-audit-ui.js — 學習筆記掛不回病歷時,學習佇列要說出來(契約 CLINICAL_RECORD_CONTRACT §5)。
 *
 * 就診日期改過或那一診被刪掉,forNote() 就回 null,筆記從病例卡上無聲消失。這裡跑真正的 js/learning-queue-ui.js
 * 與真正的 js/case-learning.js(audit),確認:對得上不出聲;對不上會列、給得出病例才給按鈕;病例不符不猜是哪位;
 * 讀不懂要說讀不懂;畫面不印筆記內文;整個過程 0 次寫入。
 * 負控:把畫面裡的 ${learningAudit()} 拿掉,「列得出來」那幾條一定要失敗。
 * 全部虛構病例,不讀任何真實資料、不連雲端。 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

const ITEM = (id) => ({ id, section: "observation", source: "student_observation", en: "SENTINEL fictional note", zh: "SENTINEL 虛構筆記" });
const CASE = (id, code, notes) => ({ id, displayCode: code, caseTitle: "Fictional", soapNotes: notes });
const BASE = [CASE("case.fx-a", "ZQX", [{ id: "soap.fx-a1", visitDate: "2026-12-01" }]), CASE("case.fx-b", "ZQW", [{ id: "soap.fx-b1", visitDate: "2026-12-08" }])];
const DOC = { "soap.fx-a1": { caseId: "case.fx-a", visitDate: "2026-12-01", items: [ITEM("n1"), ITEM("n2")] } };
const clone = (v) => JSON.parse(JSON.stringify(v));

function screen({ cases, notes, raw, cloudDown, mode = "bilingual", ui = read("js/learning-queue-ui.js") }) {
  let writes = 0;
  const el = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, contains: () => false };
  const LS = { getItem: () => null, setItem() { writes++; }, removeItem() { writes++; } };
  const w = {
    clinicalCases: cases, console, localStorage: LS, addEventListener() {}, location: { hash: "#ws/learn" },
    document: { body: { dataset: { contentMode: mode } }, getElementById: (id) => (id === "learnApp" ? el : null), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
    AcuTingKeepTyping: { make: () => ({ after() {}, base() {}, clear() {}, before() {} }) },
  };
  if (cloudDown) w.AcuTingCloudMirror = { makeMirror: () => ({ load: () => ({ mode: "cloud-down", error: "HTTP 401", value: null }) }) };
  w.window = w; w.globalThis = w;
  vm.createContext(w);
  for (const f of ["js/case-search.js", "js/learning-queue.js", "js/case-learning.js"]) vm.runInContext(read(f), w, { filename: f });
  const api = w.AcuTingCaseLearning;
  const text = raw !== undefined ? raw : JSON.stringify({ ...api.emptyDoc(), notes });
  w.AcuTingCaseLearning = { ...api, ...api.createReader({ read: () => { if (cloudDown) throw new Error("HTTP 401"); return text; }, cases: () => cases }) };
  vm.runInContext(ui, w, { filename: "js/learning-queue-ui.js" });
  w.AcuTingLearningQueueUI.render();
  const m = /<details class="lq-audit">[\s\S]*?<\/details>/.exec(el.innerHTML);
  return { html: el.innerHTML, audit: m ? m[0] : "", writes, shown: (id) => w.AcuTingCaseLearning.forNote(id, cases) };
}

function run(ui) {
  const out = [];
  const check = (name, ok) => out.push([name, !!ok]);
  const S = (o) => screen({ ui, ...o });

  const good = S({ cases: clone(BASE), notes: clone(DOC) });
  check("對得上:病例看得到筆記,學習佇列不出聲", good.shown("soap.fx-a1") && good.html.length > 200 && !good.audit && !/無法核對/.test(good.html));

  const moved = clone(BASE); moved[0].soapNotes[0].visitDate = "2026-12-02";
  const date = S({ cases: moved, notes: clone(DOC) });
  check("改了就診日期:病例上看不到,學習佇列列出兩個日期", date.shown("soap.fx-a1") === null && /· 1<\/summary>/.test(date.audit) && date.audit.includes("2026-12-01") && date.audit.includes("2026-12-02"));
  check("改了就診日期:給病例名稱與打開按鈕", /data-lq-case="case\.fx-a"[^>]*>[^<]*ZQX/.test(date.audit));
  check("說明後果與怎麼恢復", /不會顯示在病例裡/.test(date.audit) && /再出現/.test(date.audit));

  const gone = clone(BASE); gone[0].soapNotes = [];
  const orphan = S({ cases: gone, notes: clone(DOC) });
  check("刪了那一診:列出日期、2 項、原病例按鈕", /找不到唯一就診/.test(orphan.audit) && orphan.audit.includes("2 項") && /data-lq-case="case\.fx-a"/.test(orphan.audit));

  const swapped = clone(BASE); swapped[1].soapNotes.push(swapped[0].soapNotes.pop());
  const wrong = S({ cases: swapped, notes: clone(DOC) });
  check("病例不符:只說不符,不給按鈕、不猜是哪位", /病例不符/.test(wrong.audit) && !/data-lq-case/.test(wrong.audit) && !/ZQX|ZQW/.test(wrong.audit));

  const bad = clone(DOC); bad["soap.fx-a1"].items.push({ id: "n3" });
  check("形狀不合格的項目列出編號", /n3/.test(S({ cases: clone(BASE), notes: bad }).audit));

  const broken = S({ cases: clone(BASE), raw: "{壞掉" });
  check("學習層讀不懂:明說無法核對,不當成沒事", /暫時無法核對/.test(broken.html));

  const down = S({ cases: [], cloudDown: true });
  check("沒登入:只說雲端沒接上,不再多報一個錯", /雲端沒接上/.test(down.html) && !/暫時無法核對/.test(down.html));

  const en = S({ cases: moved, notes: clone(DOC), mode: "english" });
  check("英文模式:有英文說明,沒有中文", /hidden from the case/.test(en.audit) && !/[\u4e00-\u9fff]/.test(en.audit));

  const all = [good, date, orphan, wrong, broken, down, en];
  check("不印筆記內文;0 次寫入", all.every((r) => !r.html.includes("SENTINEL") && r.writes === 0));
  return out;
}

const src = read("js/learning-queue-ui.js");
const results = run(src);
for (const [n, ok] of results) console.log(ok ? "PASS" : "FAIL", n);
const mark = "${learningAudit()}";
if (src.split(mark).length !== 2) { console.error("FAIL 負控找不到接線點"); process.exit(1); }
const neg = run(src.replace(mark, "")).filter(([, ok]) => !ok).length;
console.log(neg >= 5 ? "PASS" : "FAIL", `負控:拿掉接線後有 ${neg} 條失敗(至少 5)`);
const failed = results.filter(([, ok]) => !ok).length + (neg >= 5 ? 0 : 1);
console.log(failed ? `FAIL — ${failed} 項` : `PASS — ${results.length} 條 + 負控`);
process.exit(failed ? 1 : 0);
