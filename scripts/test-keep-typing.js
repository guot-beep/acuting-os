#!/usr/bin/env node
/* test-keep-typing.js — 重畫整頁不洗掉打到一半的字;兩台裝置改同一個月 / 同一場活動不互蓋(js/keep-typing.js)。
 * 假 DOM + 真的 monthly-journal.js / outreach.js 儲存層。全部虛構文字。 */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const K = require("../js/keep-typing.js"), J = require("../js/monthly-journal.js"), O = require("../js/outreach.js");
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 300) : ""}`); } };

/* ---------- 合併規則 ---------- */
const M = K.mergeValue;
check("沒改過 → 不送(別台的留著)", M("舊", "舊", "別台新寫的") === undefined && M("a\r\nb", "a\nb", "x") === undefined);
check("只有我改 → 我的", M("舊", "我的", "舊") === "我的");
check("兩邊都改 → 兩段都留", /我的/.test(M("舊", "我的", "別台的")) && /別台的/.test(M("舊", "我的", "別台的")));
check("我清空、別台剛寫了新的 → 留別台的", M("舊", "", "別台的") === "別台的");
check("我清空、別台沒動 → 清空", M("舊", "", "舊") === "");
check("一行一則:補上別台新增的行,不重複、不把我刪的帶回來", M("a\nb", "a\nc", "a\nb\nd", "lines") === "a\nc\nd", M("a\nb", "a\nc", "a\nb\nd", "lines"));
check("單行欄位不塞換行", !/\n/.test(M("舊", "我的", "別台的", "line")) && /別台的/.test(M("舊", "我的", "別台的", "line")));
check("日期 / 勾選:這次選的為準,沒動就不送", M("2026-11-01", "2026-11-02", "2026-11-03", "value") === "2026-11-02" && M(true, true, false) === undefined && M(true, false, true) === false);

/* ---------- 重畫留住打到一半的字 ---------- */
const field = (name, value, type) => ({ name, type: type || "textarea", value: type === "checkbox" ? name : value, checked: type === "checkbox" ? value : undefined });
const page = () => { const on = []; return { els: [], querySelectorAll() { return this.els; }, addEventListener: (e, f) => on.push(f), type(el, v) { if (el.type === "checkbox") el.checked = v; else el.value = v; on.forEach((f) => f({ target: el })); }, listeners: on }; };
{
  const t = K.make(), p = page(), key = (el) => "2026-12|" + el.name;
  p.els = [field("reflection", "存好的"), field("hl", true, "checkbox")]; t.after(p, key);
  p.type(p.els[0], "打到一半"); p.type(p.els[1], false);
  p.els = [field("reflection", "存好的"), field("hl", true, "checkbox")]; t.after(p, key);
  check("重畫之後字還在、勾選還在", p.els[0].value === "打到一半" && p.els[1].checked === false);
  p.els = [field("reflection", "別台這時存了新的"), field("hl", true, "checkbox")]; t.after(p, key);
  const m = t.merge("2026-12|reflection", p.els[0].value, "別台這時存了新的");
  check("中途別台存過:基準仍是開始打字時那一版 → 兩段都留", /打到一半/.test(m) && /別台這時存了新的/.test(m), m);
  check("知道有沒有未存的字", t.has("2026-12|") && !t.has("2026-11|"));
  t.clear("2026-12|"); p.els = [field("reflection", "存好的")]; t.after(p, key);
  check("存好 / 取消之後不再帶回", p.els[0].value === "存好的" && !t.has("2026-12|"));
  check("監聽只掛一次(重畫不會越掛越多)", p.listeners.length === 1);
  check("沒有觸發 input 事件的值(瀏覽器自動填入)也存得到", t.merge("2026-12|reflection", "自動填入的", "存好的") === "自動填入的");
}

/* ---------- 兩台裝置:真的月誌 / 活動儲存層 ---------- */
const cloud = { rev: 0, kv: {} };
const device = () => { let m = { ...cloud.kv }, rev = cloud.rev; const refresh = () => { m = { ...cloud.kv }; rev = cloud.rev; };
  return { refresh, io: (k) => ({ read: () => (k in m ? m[k] : null), write: (v) => { if (rev !== cloud.rev) { refresh(); throw new Error("409"); } cloud.kv[k] = v; m[k] = v; rev = ++cloud.rev; } }) }; };
const T = "2026-12-01T00:00:00.000Z";
{
  const a = device(), b = device(), A = J.makeSession(a.io(J.STORAGE_KEY)), B = J.makeSession(b.io(J.STORAGE_KEY));
  const open = (s) => { const t = K.make(), p = page(), e = J.getEntry(s.ensure(), "2026-12") || J.normalizeEntry({ month: "2026-12" }); p.els = J.FIELD_KEYS.map((k) => field(k, e[k])); t.after(p, (el) => el.name); return { t, p }; };
  const save = (s, f) => { const cur = J.getEntry(s.ensure(), "2026-12") || J.normalizeEntry({ month: "2026-12" }), fields = {}; f.p.els.forEach((el) => { const v = f.t.merge(el.name, el.value, cur[el.name]); if (v !== undefined) fields[el.name] = v; }); return s.commit(J.saveEntry(s.ensure(), "2026-12", fields, T)); };
  const fa = open(A), fb = open(B), el = (f, k) => f.p.els.find((x) => x.name === k);
  fb.p.type(el(fb, "reflection"), "電腦寫的虛構心得"); fb.p.type(el(fb, "learned"), "電腦寫的想再查"); check("第二台先存", save(B, fb).ok);
  a.refresh(); fa.p.type(el(fa, "reflection"), "手機寫的虛構心得"); check("第一台後存", save(A, fa).ok);
  const e = J.getEntry(A.ensure(), "2026-12");
  check("月誌同一個月、同一欄兩台都寫:兩段都留", /電腦寫的虛構心得/.test(e.reflection) && /手機寫的虛構心得/.test(e.reflection), e.reflection);
  check("月誌:我沒碰的欄位不會被我的舊畫面清掉", e.learned === "電腦寫的想再查", e.learned);
}
{
  const a = device(), A = O.makeSession(a.io(O.STORAGE_KEY)), ev = { id: "evt.fake-2026", title: "虛構活動", date: "2026-11-30" };
  let d = O.addEvent(A.ensure(), ev, T); d = O.editEvent(d, "evt.fake-2026", { summaryZh: "別台寫的心得", nextPlan: "別台寫的計畫" }, T);
  const cur = O.normalize(d).events[0], changed = {}, v = M("", "我寫的心得", cur.summaryZh); if (v !== undefined) changed.summaryZh = v;
  const out = O.normalize(O.editEvent(d, "evt.fake-2026", changed, T)).events[0];
  check("義診:只送改過的欄位,其他欄位不動、同一欄兩段都留", out.nextPlan === "別台寫的計畫" && /別台寫的心得/.test(out.summaryZh) && /我寫的心得/.test(out.summaryZh) && out.title === "虛構活動", out);
}

/* ---------- 病例 / SOAP 草稿還原:不把存好的病歷倒回去 ---------- */
{
  const kind = (k) => ({ advice: "text", pulse: "line" })[k] || "";
  const F = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [].concat(v)]));
  const r = K.mergeFields(F({ pulse: "手機打一半", advice: "", verdict: "", date: "2026-12-01" }), F({ pulse: "", advice: "", verdict: "", date: "2026-12-01" }), F({ pulse: "", advice: "電腦寫完的", verdict: "improved", date: "2026-12-02" }), kind, "__r");
  check("只放回她改過的欄位,電腦存好的不動", r.pulse[0] === "手機打一半" && r.advice[0] === "電腦寫完的" && r.verdict[0] === "improved" && r.date[0] === "2026-12-02", r);
  const b = K.mergeFields(F({ advice: "手機的", verdict: "worsened" }), F({ advice: "舊", verdict: "" }), F({ advice: "電腦的", verdict: "improved" }), kind, "__r");
  check("兩邊都改:文字兩段都留,下拉以存好的為準", /手機的/.test(b.advice[0]) && /電腦的/.test(b.advice[0]) && b.verdict[0] === "improved", b);
  const o = K.mergeFields(F({ advice: "", pulse: "草稿" }), null, F({ advice: "存好的", pulse: "" }), kind, "__r");
  check("舊版草稿(沒有基準):空白不會清掉存好的", o.advice[0] === "存好的" && o.pulse[0] === "草稿", o);
  const rows = JSON.parse(K.mergeFields({ __r: [JSON.stringify({ ae: [{ t: "手機加的" }] })] }, { __r: [JSON.stringify({ ae: [] })] }, { __r: [JSON.stringify({ ae: [{ t: "電腦加的" }] })] }, kind, "__r").__r[0]);
  check("不良反應列:兩台各加的都留", rows.ae.length === 2, rows);
}

/* ---------- app.js 真正的草稿函式(在 vm 裡跑):一筆一份、存好不留殘影 ---------- */
{
  const vm = require("vm"), app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  const fn = (name) => { const i = app.indexOf("\nfunction " + name + "("); if (i < 0) throw new Error("app.js 找不到 " + name); let d = 0; for (let j = app.indexOf(") {", i) + 2; j < app.length; j++) { if (app[j] === "{") d++; else if (app[j] === "}" && --d === 0) return app.slice(i + 1, j + 1); } };
  const m = new Map(), dialog = { open: true }, leave = []; let full = false;
  const form = { values: {}, elements: { pulse: { tagName: "INPUT", type: "text", dataset: {} }, advice: { tagName: "TEXTAREA", dataset: {} } }, on: null, closest: () => dialog, addEventListener(e, f) { if (e === "input") this.on = f; } };
  const c = { console, JSON, Date, Object, String, Error, document: { visibilityState: "hidden", addEventListener: (e, f) => leave.push(f) }, localStorage: { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if (full) throw Object.assign(new Error("滿了"), { name: "QuotaExceededError" }); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }, soapForm: form, caseForm: {}, selectedCaseId: "A", editingSoapId: "1", editingCaseId: null, SOAP_DRAFT_KEY: "S", CASE_DRAFT_KEY: "C", DRAFT_ROWS_KEY: "__r", window: { AcuTingKeepTyping: K, addEventListener: (e, f) => leave.push(f) }, serializeFormDraft: (f) => JSON.parse(JSON.stringify(f.values)) };
  vm.createContext(c);
  vm.runInContext(["draftContextOf", "allDrafts", "flushDraft", "readDraft", "writeDraft", "clearDraft", "errorKind", "wireDraftAutosave"].map(fn).join("\n") + "\nwireDraftAutosave(soapForm, 'S', () => selectedCaseId + ':' + (editingSoapId || 'new'), null, () => 'soap.new1');", c);
  const open = (cs, id, saved) => { c.selectedCaseId = cs; c.editingSoapId = id; form.values = saved; form.draftBase = JSON.parse(JSON.stringify(saved)); };
  const type = (k, v) => { form.values[k] = [v]; form.on(); };
  open("A", "1", { pulse: [""], advice: [""] }); type("pulse", "病人 A 打一半");
  open("B", "2", { pulse: [""], advice: [""] }); type("pulse", "病人 B");
  open("A", "1", { pulse: [""], advice: ["電腦寫完的"] });
  const a = c.readDraft("S"); check("馬上換病人:A 的草稿還在,而且不蓋掉電腦存好的醫囑", a && a.fields.pulse[0] === "病人 A 打一半" && a.fields.advice[0] === "電腦寫完的", a);
  open("B", "2", { pulse: [""], advice: [""] }); check("B 的草稿也在", c.readDraft("S").fields.pulse[0] === "病人 B");
  type("pulse", "存檔前最後一個字"); check("打字當下就寫進去,不等計時器也不等關頁(STATE-03)", (m.get("S") || "").includes("存檔前最後一個字"));
  check("草稿記著這次新增的 id,還原後重送還是同一筆(STATE-04)", c.readDraft("S").newId === "soap.new1");
  c.clearDraft("S"); dialog.open = false; form.on(); check("存好關窗後補送的 change 不會變成草稿", c.readDraft("S") === null); dialog.open = true;
  full = true; type("pulse", "空間滿了"); full = false; check("沒寫成的不丟", form.draftPending && form.draftPending.fields.pulse[0] === "空間滿了");
  leave.forEach((f) => f()); check("關頁前再試一次就寫進去", (m.get("S") || "").includes("空間滿了") && !form.draftPending);
  c.clearDraft("S");
  open("A", "1", { pulse: [""], advice: [""] }); check("存 B 不會清掉 A 的草稿", !!c.readDraft("S"));
}

/* ---------- 接線 ---------- */
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), at = (s) => html.indexOf(`src="js/${s}"`);
for (const f of ["monthly-journal-ui.js", "outreach-ui.js", "learning-queue-ui.js"]) {
  const s = fs.readFileSync(path.join(ROOT, "js", f), "utf8");
  check(`${f}:重畫之後放回、存檔用 merge / 基準、成功才清掉`, /typing\.after\(el, keyOf\)/.test(s) && /typing\.(merge|base)\(/.test(s) && /typing\.clear\(/.test(s));
  check(`keep-typing.js 在 ${f} 之前載入`, at("keep-typing.js") > 0 && at("keep-typing.js") < at(f));
}
console.log(`test-keep-typing: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
