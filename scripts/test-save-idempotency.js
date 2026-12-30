#!/usr/bin/env node
/* 重送同一筆「新增」只會有一筆,而且 console 不寫病人資料(CLAUDE-STABILITY-01:STATE-04、PRIV-01)。
 * 不需要瀏覽器;真的連點、慢網路、兩個分頁在 scripts/validate-save-integrity.js。
 * SRC_ROOT=<另一版的目錄> 可以量別版(舊版要紅)。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = process.env.SRC_ROOT || path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let pass = 0, fail = 0;
const ok = (name, got, want = true) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) pass++; else { fail++; console.log(`FAIL ${name}:要 ${b},實得 ${a}`); } };

/* ---------- 1 雲端連接器:沒收到回應 ≠ 沒寫進去 ---------- */
const KEY = "acuting-clinical-cases-v1", OTHER = "acuting-herb-inventory-v1";
function cloud() {
  const keys = new Map([[KEY, "[]"], [OTHER, "v1"]]), s = { revision: 1, keys, puts: 0, next: null };
  s.transport = (method, url, body, headers) => {
    const k = decodeURIComponent((url.match(/\/kv\/(.+)$/) || [])[1] || ""), reply = (status, o) => ({ status, text: JSON.stringify(o) });
    if (method === "GET" && !k) return s.down ? { status: 0, text: "" } : reply(200, { revision: s.revision, keys: Object.fromEntries(keys) });
    if (method === "GET") return s.down ? { status: 0, text: "" } : reply(keys.has(k) ? 200 : 404, { revision: s.revision, value: keys.has(k) ? keys.get(k) : null });
    const mode = k === KEY ? s.next : null; if (k === KEY) s.next = null;
    if (mode === "refused") return { status: 0, text: "" };
    if (headers["If-Match"] !== undefined && Number(headers["If-Match"]) !== s.revision) return reply(409, { error: "revision_conflict" });
    keys.set(k, body); s.revision++; if (k === KEY) s.puts++;
    if (mode === "other-writes") { keys.set(OTHER, "v2"); s.revision++; }
    if (mode === "dropped" || mode === "other-writes") return { status: 0, text: "" };
    if (mode === "dropped-offline") { s.down = true; return { status: 0, text: "" }; }
    if (mode === "500") return reply(500, { error: "internal" });
    if (mode === "login-page") return { status: 200, text: "<!doctype html>" };
    return reply(200, { revision: s.revision });
  };
  return s;
}
const ctx = vm.createContext({ console, JSON, Map, Error, String, Number, Date });
vm.runInContext(read("js/clinical-sqlite-backend.js"), ctx);
const connect = (s) => { const b = ctx.AcuTingClinicalSqliteBackend.makeBackend(s.transport, {}); b.refresh(); return b; };
const attempt = (f) => { try { f(); return ""; } catch (e) { return e.message; } };
for (const mode of ["dropped", "500", "login-page", "other-writes"]) {
  const s = cloud(), b = connect(s); s.next = mode;
  ok(`寫進去但回應壞了(${mode})→ 當成存到了`, attempt(() => b.writeKey(KEY, "[1]")), "");
  ok(`${mode}:只寫一次,接著還能存`, [attempt(() => b.writeKey(KEY, "[1,2]")), s.puts, s.keys.get(KEY)], ["", 2, "[1,2]"]);
  if (mode === "other-writes") ok("別台剛改的其他鍵要一起讀新的,不能只抄 revision", b.readKey(OTHER), "v2");
}
{ const s = cloud(), b = connect(s); s.next = "refused";
  ok("沒送到 → 照樣說沒存到,零寫入", [/沒有/.test(attempt(() => b.writeKey(KEY, "[1]"))), s.puts], [true, 0]);
  ok("重試 → 一次", [attempt(() => b.writeKey(KEY, "[1]")), s.puts], ["", 1]); }
{ const s = cloud(), b = connect(s); s.next = "dropped-offline";
  ok("寫完就斷線、也讀不回來 → 說不確定,不說沒寫", /不確定/.test(attempt(() => b.writeKey(KEY, "[1]")))); s.down = false;
  ok("網路回來原樣重送 → 認出已經寫過,不再寫", [attempt(() => b.writeKey(KEY, "[1]")), s.puts], ["", 1]); }
{ const s = cloud(), a = connect(s), b = connect(s); a.writeKey(KEY, "[1]");
  ok("別的分頁先寫(內容不同)→ 照樣擋下", [/拒絕寫入/.test(attempt(() => b.writeKey(KEY, "[2]"))), s.keys.get(KEY)], [true, "[1]"]); }

/* ---------- 2 表單:一次儲存只跑一次、同一次新增同一個 id ---------- */
const app = read("app.js");
const fn = (name) => { const i = app.indexOf(`\nfunction ${name}(`); if (i < 0) return ""; const end = app.indexOf("\n}\n", i); return app.slice(i + 1, end + 2); };
const guard = fn("submitOnce") + "\n" + fn("releaseSave") + "\n" + fn("alreadySaved");
ok("app.js 有 submitOnce / releaseSave / alreadySaved", ["submitOnce", "releaseSave", "alreadySaved"].every((n) => guard.includes(`function ${n}(`)));
if (guard.includes("function submitOnce(")) {
  const dialog = { open: true }, attrs = {}, timers = [], button = { setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; } };
  const form = { dataset: {}, closest: () => dialog, querySelector: () => button }, ev = { preventDefault() {}, currentTarget: form };
  let answer = true, asked = 0, runs = 0;
  const c = vm.createContext({ SAVE_UNLOCK_MS: 1, setTimeout: (f) => timers.push(f), confirm: () => { asked++; return answer; }, modeText: (z) => z });
  vm.runInContext(guard, c);
  const press = (result) => c.submitOnce(ev, () => { runs++; ok("儲存中按鈕鎖著", attrs["aria-disabled"], "true"); c.submitOnce(ev, () => runs++); if (result === "saved") dialog.open = false; if (result === "throw") throw new Error("x"); });
  press("failed"); press("failed"); ok("沒存到:排隊的第二下不重跑", runs, 1);
  timers.splice(0).forEach((f) => f()); ok("之後放開,可以重試", attrs, {}); press("saved"); press("saved"); ok("存到、視窗關了:多按的不理", runs, 2);
  dialog.open = true; attempt(() => press("throw")); timers.splice(0).forEach((f) => f()); ok("存檔程式丟錯也會放開", [form.dataset.saving, attrs], [undefined, {}].map((x) => x === undefined ? null : x));
  ok("這個 id 沒存過 → 新的一筆,不問", [c.alreadySaved([{ id: "a" }], "b", "病例"), asked], [{ id: "" }, 0]);
  ok("已經存過 → 問,確定就更新那一筆", [c.alreadySaved([{ id: "a" }], "a", "病例"), asked], [{ id: "a" }, 1]); answer = false;
  ok("已經存過、按取消 → 不存", c.alreadySaved([{ id: "a" }], "a", "病例"), { stop: true });
}
ok("兩張表單的送出都經過 submitOnce", ["saveCaseFromForm", "saveSoapFromForm"].map((f) => app.includes(`submitOnce(event, ${f})`) && !app.includes(`("submit", ${f})`)), [true, true]);
ok("新增用開表單時定好的 id", [/id: current\?\.id \|\| newCaseId \|\|/.test(fn("saveCaseFromForm")), /id: current\?\.id \|\| newSoapId \|\|/.test(fn("saveSoapFromForm"))], [true, true]);

/* ---------- 3 console:不寫病人編號、不轉述錯誤物件(JSON 解析錯誤的訊息會夾一段病歷原文) ---------- */
const CLINICAL = ["app.js", ...fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => "js/" + f)];
const NOT_CLINICAL = new Set(["js/knowledge.js", "js/review.js"]);   // 只碰知識卡,沒有病人資料
function leaks(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const m of line.matchAll(/console\.(?:log|warn|error|info|debug)\((.*)/g)) {
      const code = m[1].replace(/errorKind\(\w+\)|\((\w+) && \1\.name\)/g, "");
      if (/patientCode|displayCode|caseTitle|\$\{code\}|chiefComplaint|subjective|\bnote\b/.test(code)) out.push(`${i + 1} 病人欄位`);
      else if (/,\s*(?:e|err|error)\s*\)|\.message|\bmsg\b/.test(code)) out.push(`${i + 1} 錯誤原文`);
    }
  });
  return out;
}
const files = CLINICAL.filter((f) => !NOT_CLINICAL.has(f));
ok("掃到檔案", files.length > 40);
/* 連接器這兩句的訊息是本檔自己寫的固定文字或瀏覽器的連線錯誤,發生在讀到任何病例之前。 */
const known = { "js/clinical-sqlite-backend.js": 2 };
for (const f of files) { const hit = leaks(read(f)); if (hit.length !== (known[f] || 0)) ok(`${f} 的 console 沒有病人資料`, hit, []); else pass++; }
ok("掃描自己抓得到(反例)", [leaks('console.error(`id for "${clash.patientCode}"`);').length, leaks('console.error("x", e);').length, leaks("console.error(`x ${errorKind(e)}`);").length], [1, 1, 0]);

console.log(`test-save-idempotency: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
