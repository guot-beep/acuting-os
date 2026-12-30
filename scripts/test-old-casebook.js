#!/usr/bin/env node
/* test-old-casebook.js — 舊病例簿的比對規則(js/old-casebook.js)。用 app.js 真的 normalizeClinicalCase。全部虛構。
 * 最怕的錯:雲端沒有的東西沒列出來,她就按下清除。最後把規則弄壞,同一套檢查必須變紅。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "js/old-casebook.js"), "utf8").replace(/\r\n/g, "\n"), app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const load = (src) => { const m = { exports: {} }; vm.runInNewContext(src, { module: m }); return m.exports; };
/* 新舊兩邊都先過 normalize:新加的欄位不會被當成差異。這裡用最小的一版,只認得幾個欄位。 */
const norm = (v) => ({ id: String(v.id), patientCode: String(v.patientCode || ""), chiefComplaint: String(v.chiefComplaint || ""), tags: v.tags || [], baselineSeverity: v.baselineSeverity === 0 || v.baselineSeverity ? Number(v.baselineSeverity) : "", newField: "", updatedAt: v.updatedAt || "",
  soapNotes: (v.soapNotes || []).map((n) => ({ id: String(n.id), subjective: String(n.subjective || ""), points: n.points || [] })) });
const A = { id: "a", patientCode: "T1", chiefComplaint: "頸痛\n頭痛", tags: ["x"], baselineSeverity: 0, updatedAt: "1", soapNotes: [{ id: "s1", subjective: "虛構一", points: [{ code: "LI4", side: "L" }] }] };
const clone = (o, f) => { const c = JSON.parse(JSON.stringify(o)); if (f) f(c); return c; };

function suite(src) {
  const O = load(src), out = [], check = (n, ok, d) => out.push([n, !!ok, d]);
  const disk = (o) => ({ getItem: (k) => (k in o ? o[k] : null) }), B = O.BOOK_KEYS, J = JSON.stringify;
  const one = (was, now) => O.compare([norm(was)], now.map(norm))[0];
  const guard = (n, f) => { try { f(); } catch (e) { check(n, false, e.message); } };
  guard("比對", () => {
    check("一樣(只有更新時間不同、鍵的順序不同)→ 都有", one(A, [clone(A, (c) => { c.updatedAt = "9"; c.soapNotes[0].points = [{ side: "L", code: "LI4" }]; })]).kind === "same");
    check("雲端多寫一行、多一診 → 都有", one(A, [clone(A, (c) => { c.chiefComplaint += "\n新的一行"; c.tags.push("y"); c.soapNotes.push({ id: "s2" }); })]).kind === "same");
    check("雲端沒有這筆 → missing", one(A, [clone(A, (c) => { c.id = "b"; })]).kind === "missing");
    const n = one(A, [clone(A, (c) => { c.soapNotes = []; })]); check("雲端少一診 → 列出來", n.kind === "partial" && n.missingNotes.length === 1 && n.missingNotes[0].id === "s1");
    const e = one(A, [clone(A, (c) => { c.chiefComplaint = ""; })]); check("雲端那一欄是空的 → 標成沒有內容", e.kind === "partial" && e.fields[0].field === "chiefComplaint" && e.fields[0].lost === true);
    check("「頸痛」不算被「沒有頸痛」涵蓋", one(clone(A, (c) => { c.chiefComplaint = "頸痛"; }), [clone(A, (c) => { c.chiefComplaint = "沒有頸痛"; })]).kind === "partial");
    check("0 分是答案,不是空白", one(A, [clone(A, (c) => { c.baselineSeverity = ""; })]).kind === "partial");
    const s = one(A, [clone(A, (c) => { c.soapNotes[0].points = [{ code: "LI4", side: "R" }]; })]); check("SOAP 裡一根針換邊 → 列出來", s.kind === "partial" && s.noteDiffs[0].fields[0].field === "points");
  });
  guard("讀舊的", () => {
    const r = O.readOld(disk({ [B[0]]: J([A]), [B[1]]: J({ schema_version: 2, cases: [A, clone(A, (c) => { c.id = "b"; })] }), [B[3]]: J({ cases: [clone(A, (c) => { c.chiefComplaint = "衝突時的"; })] }), [O.POINTER]: "v2" }), norm);
    check("四個地方都讀、完全一樣的只算一次、不同版本都留", r.cases.length === 3 && !r.unreadable.length && Object.keys(r.raws).length === 4, r.cases.map((c) => c.id));
    const x = O.readOld(disk({ [B[0]]: "{壞掉", [B[2]]: J({ nope: 1 }), [B[3]]: J({ cases: [{ chiefComplaint: "沒有編號" }] }) }), norm);
    check("壞掉、形狀不對、沒有編號 → 說讀不懂,不當成沒有", x.unreadable.length === 3 && !x.cases.length);
    const old = O.readOld(disk({ [B[0]]: J([clone(A, (c) => { c.legacyMemo = "舊欄位的字"; c.soapNotes[0].oldPulse = "弦"; })]) }), norm), d = O.compare(old.cases, [norm(A)])[0];
    check("現在不認得的舊欄位也列出來", d.kind === "partial" && d.fields.some((f) => f.field === "legacyMemo") && d.noteDiffs[0].fields.some((f) => f.field === "oldPulse"));
    check("什麼都沒有", !O.readOld(disk({}), norm).cases.length);
  });
  return out;
}
let pass = 0, fail = 0;
const say = (n, ok, d) => { if (ok) pass++; else { fail++; console.log(`FAIL ${n}${d !== undefined ? " — " + JSON.stringify(d).slice(0, 300) : ""}`); } };
suite(SRC).forEach((x) => say(...x));
const breaks = {
  "少一診不說": ["if (!there) { missingNotes.push(n); continue; }", "if (!there) continue;"],
  "用子字串算涵蓋": ["return lines(was).every((x) => have.has(x));", "return now.includes(was);"],
  "雲端空白當沒事": ["blank(was[field]) || covered", "blank(was[field]) || blank(now[field]) || covered"],
  "讀不懂就跳過": ["catch (_) { unreadable.push(key); }", "catch (_) { }"],
  "不看舊欄位": ["withExtras(normalize(c), c)", "normalize(c)"],
  "0 當空白": ["v === false ||", "v === false || v === 0 ||"],
  "少讀一個地方": [', "acuting-clinical-conflict-backup"]', "]"],
};
for (const [name, [a, b]] of Object.entries(breaks)) { if (SRC.split(a).length !== 2) say(`負控「${name}」沒有換到東西`, false); else say(`負控「${name}」要變紅`, suite(SRC.replace(a, () => b)).some(([, ok]) => !ok)); }
/* 接線 */
say("不走 store.load()(會改掉存檔的樂觀鎖基準)", !/AcuTingClinicalStore\s*\.\s*load\(/.test(SRC));
say("只有清除按鈕那一處會刪", (SRC.match(/removeItem\(/g) || []).length === 1 && /again\.mark !== seen\.mark/.test(SRC));
say("匯出 / 匯入問的是現在用的病例庫,不是裝置上的舊標記", !/localStorage\.getItem\("acuting-clinical-active"\)/.test(app.slice(app.indexOf("function exportClinicalCases"))) && /activeStoreKey\("acuting-clinical-active"\)/.test(app));
console.log(`test-old-casebook: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
