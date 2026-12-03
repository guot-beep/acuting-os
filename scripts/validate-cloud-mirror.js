#!/usr/bin/env node
/* validate-cloud-mirror.js — Phase A5「我的臨床筆記 / 知識缺口上雲」的同步規則真值表。
 *
 * 守的是會掉資料或讓資料復活的情境(js/cloud-mirror.js 檔頭六條規則),外加 notes.js 的接線:
 *   - 第一次接上雲端 = 合併,本機舊筆記一則都不能丟
 *   - 本機有、雲端沒有、又不是待補 = 別台刪的 → 本機跟著丟(刪除不復活),跟時鐘無關
 *   - 雲端寫不進去 → 本機留著、標待補,下次自動補;409 會重試一次
 *   - 雲端那份壞掉 → 絕不覆蓋
 *   - 雲端鍵不准用 acuting-clinical- 開頭(409 備份會落到病例的衝突備份格)
 * 測試資料全是虛構的穴位心得,沒有任何病人資料。 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; }
  else { fail++; console.log("  ✗ " + name + (detail ? " — " + detail : "")); }
}

require(path.join(ROOT, "js", "cloud-mirror.js"));
const CM = globalThis.AcuTingCloudMirror;
check("cloud-mirror 載入", CM && typeof CM.reconcile === "function" && typeof CM.makeMirror === "function");

const n = (id, t, text) => ({ kind: "point", id, text: text || ("note " + id), updated_at: t });
const T1 = "2026-12-01T10:00:00.000Z", T2 = "2026-12-01T11:00:00.000Z", T3 = "2026-12-01T12:00:00.000Z";

/* ---------- reconcile 純函式 ---------- */
{
  const r = CM.reconcile({ "point:ST36": n("ST36", T2) }, { "point:ST36": n("ST36", T1), "point:LI4": n("LI4", T1) }, { synced: false });
  check("第一次合併:本機獨有的推上去", r.merged["point:LI4"] && r.cloudChanged && r.pushed === 1, JSON.stringify(r));
  check("第一次合併:雲端較新的留雲端", r.merged["point:ST36"].updated_at === T2);
}
{
  const r = CM.reconcile({ "point:ST36": n("ST36", T1) }, { "point:ST36": n("ST36", T3, "local newer") }, { synced: false });
  check("第一次合併:本機較新的贏", r.merged["point:ST36"].text === "local newer" && r.cloudChanged);
}
{
  const r = CM.reconcile({}, { "point:PC6": n("PC6", T1) }, { synced: true, dirty: {}, deleted: {} });
  check("已同步過、不是待補、雲端沒有 = 別台刪的 → 丟", !r.merged["point:PC6"] && r.dropped === 1 && !r.cloudChanged, JSON.stringify(r));
}
{
  // 時鐘差:本機時間戳比雲端新,但這台沒改過(不是待補)→ 仍以雲端為準,不推。
  const r = CM.reconcile({ "point:PC6": n("PC6", T1, "cloud") }, { "point:PC6": n("PC6", T3, "stale copy with skewed clock") }, { synced: true, dirty: {}, deleted: {} });
  check("不是待補時雲端為準(不看時間戳,防時鐘差)", r.merged["point:PC6"].text === "cloud" && !r.cloudChanged);
}
{
  const r = CM.reconcile({}, { "point:PC6": n("PC6", T2) }, { synced: true, dirty: { "point:PC6": T2 }, deleted: {} });
  check("待補、雲端沒有 → 推上去", r.merged["point:PC6"] && r.cloudChanged);
}
{
  const r = CM.reconcile({ "point:PC6": n("PC6", T1) }, {}, { synced: true, dirty: {}, deleted: { "point:PC6": T2 } });
  check("刪除標記:雲端那筆沒比刪除新 → 刪", !r.merged["point:PC6"] && r.removed === 1 && r.cloudChanged);
}
{
  const r = CM.reconcile({ "point:PC6": n("PC6", T3, "edited elsewhere after my delete") }, {}, { synced: true, dirty: {}, deleted: { "point:PC6": T2 } });
  check("刪除標記:別台在刪除之後又改過 → 保留", r.merged["point:PC6"] && !r.cloudChanged);
}
{
  const combine = (c, l) => Object.assign({}, c, l, { count: Math.max(c.count, l.count) });
  const r = CM.reconcile({ k: { count: 3, lastLoggedAt: T1 } }, { k: { count: 2, lastLoggedAt: T2 } }, { synced: true, dirty: { k: T2 }, deleted: {} },
    { stamp: (g) => g.lastLoggedAt, combine });
  check("combine:次數取大,不相加", r.merged.k.count === 3 && r.merged.k.lastLoggedAt === T2, JSON.stringify(r.merged.k));
}

/* ---------- makeMirror:假雲端 + 假 localStorage ---------- */
function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
function fakeCloud() {
  const kv = new Map();
  const c = {
    kv, writes: 0, failWrites: 0, poison: false,
    readKey(k) { if (c.poison) throw new Error("需要通行碼"); return kv.has(k) ? kv.get(k) : null; },
    writeKey(k, v) { if (c.poison) throw new Error("需要通行碼"); if (c.failWrites > 0) { c.failWrites--; throw new Error("拒絕寫入:409"); } c.writes++; kv.set(k, String(v)); }
  };
  return c;
}
const NOTES_CFG = (storage, cloud) => ({
  cloudKey: "acuting-my-notes-v1", localKey: "acuting-clinical-notes-v1", metaKey: "acuting-clinical-notes-sync-v1",
  storage: () => storage, backend: () => cloud,
  parse: (raw) => { if (!raw) return { version: 1, notes: {} }; const p = JSON.parse(raw); if (!p || typeof p.notes !== "object") throw new Error("shape"); return p; },
  serialize: (v) => JSON.stringify({ version: 1, notes: v.notes || {} }),
  toMap: (v) => (v && v.notes) || {}, fromMap: (map) => ({ version: 1, notes: map }), stamp: (x) => x && x.updated_at
});
const cloudNotes = (cloud) => JSON.parse(cloud.kv.get("acuting-my-notes-v1") || '{"notes":{}}').notes;

{
  const st = fakeStorage();
  st.setItem("acuting-clinical-notes-v1", JSON.stringify({ version: 1, notes: { "point:ST36": n("ST36", T1) } }));
  const M = CM.makeMirror(NOTES_CFG(st, null));
  const r = M.load();
  check("沒有雲端服務 → mode local,讀本機", r.mode === "local" && r.value.notes["point:ST36"]);
}
{
  const st = fakeStorage(), cloud = fakeCloud();
  st.setItem("acuting-clinical-notes-v1", JSON.stringify({ version: 1, notes: { "point:ST36": n("ST36", T1), "point:LI4": n("LI4", T1) } }));
  const M = CM.makeMirror(NOTES_CFG(st, cloud));
  const r = M.load();
  check("第一次接上雲端:舊本機筆記全部上雲", r.mode === "cloud" && Object.keys(cloudNotes(cloud)).length === 2, JSON.stringify(r));
  check("第一次接上之後 meta.synced = true、沒有待補", M.pending().synced && M.pending().dirty === 0);
  const writes = cloud.writes;
  M.load(); M.load();
  check("沒有改動時重複讀不會一直寫雲端", cloud.writes === writes);
  const v = M.load().value; v.notes["point:FAKE"] = n("FAKE", T3);
  check("讀回來的是副本(呼叫端改它不會污染快取)", !M.load().value.notes["point:FAKE"]);
}
{
  const st = fakeStorage(), cloud = fakeCloud();
  const M = CM.makeMirror(NOTES_CFG(st, cloud));
  M.load();
  const s = M.load().value; s.notes["point:PC6"] = n("PC6", T2);
  cloud.failWrites = 1;   // 409 一次
  const r = M.commit(s, ["point:PC6"], []);
  check("409 一次 → 重試後寫進雲端", r.mode === "cloud" && cloudNotes(cloud)["point:PC6"], JSON.stringify(r));
}
{
  const st = fakeStorage(), cloud = fakeCloud();
  const M = CM.makeMirror(NOTES_CFG(st, cloud));
  M.load();
  const s = M.load().value; s.notes["point:PC6"] = n("PC6", T2);
  cloud.failWrites = 99;
  const r = M.commit(s, ["point:PC6"], []);
  check("雲端一直寫不進去 → cloud-down,本機留著", r.mode === "cloud-down" && JSON.parse(st.getItem("acuting-clinical-notes-v1")).notes["point:PC6"]);
  check("雲端寫不進去 → 標待補", M.pending().dirty === 1);
  check("雲端寫不進去時錯誤訊息說得出原因", /409/.test(r.error || ""), r.error);
  cloud.failWrites = 0;
  const r2 = M.load();
  check("雲端恢復後下一次讀自動補上去", r2.mode === "cloud" && cloudNotes(cloud)["point:PC6"] && M.pending().dirty === 0);
}
{
  const st = fakeStorage(), cloud = fakeCloud();
  st.setItem("acuting-clinical-notes-v1", JSON.stringify({ version: 1, notes: { "point:ST36": n("ST36", T1) } }));
  cloud.poison = true;
  const M = CM.makeMirror(NOTES_CFG(st, cloud));
  const r = M.load();
  check("雲端讀不到(沒登入)→ cloud-down,顯示本機副本", r.mode === "cloud-down" && r.value.notes["point:ST36"] && /通行碼/.test(r.error));
}
{
  const st = fakeStorage(), cloud = fakeCloud();
  st.setItem("acuting-clinical-notes-v1", JSON.stringify({ version: 1, notes: { "point:ST36": n("ST36", T1) } }));
  cloud.kv.set("acuting-my-notes-v1", "{broken");
  const M = CM.makeMirror(NOTES_CFG(st, cloud));
  const r = M.load();
  const s = r.value; s.notes["point:X"] = n("X", T3);
  M.commit(s, ["point:X"], []);
  check("雲端那份壞掉 → 標 cloudUnreadable", r.cloudUnreadable === true);
  check("雲端那份壞掉 → 絕不覆蓋它", cloud.kv.get("acuting-my-notes-v1") === "{broken" && cloud.writes === 0);
}
{
  // 兩台裝置共用一個雲端:A 刪掉,B 不能把它帶回來。
  const cloud = fakeCloud(), stA = fakeStorage(), stB = fakeStorage();
  const A = CM.makeMirror(NOTES_CFG(stA, cloud)), B = CM.makeMirror(NOTES_CFG(stB, cloud));
  A.load(); B.load();
  let s = A.load().value; s.notes["point:GB20"] = n("GB20", T1);
  A.commit(s, ["point:GB20"], []);
  check("A 寫的 B 讀得到", B.load().value.notes["point:GB20"]);
  s = A.load().value; delete s.notes["point:GB20"];
  A.commit(s, [], ["point:GB20"]);
  const rb = B.load();
  check("A 刪的 B 讀不到(刪除不復活)", !rb.value.notes["point:GB20"] && !cloudNotes(cloud)["point:GB20"]);
  check("B 的本機副本也跟著丟", !JSON.parse(stB.getItem("acuting-clinical-notes-v1")).notes["point:GB20"]);
}
{
  // 雲端沒接上時刪除,接上後要真的刪掉(不是被雲端那份帶回來)。
  const cloud = fakeCloud(), st = fakeStorage();
  const M = CM.makeMirror(NOTES_CFG(st, cloud));
  M.load();
  let s = M.load().value; s.notes["point:SP6"] = n("SP6", T1);
  M.commit(s, ["point:SP6"], []);
  cloud.failWrites = 99;
  s = M.load().value; delete s.notes["point:SP6"];
  M.commit(s, [], ["point:SP6"]);
  check("離線刪除:雲端還在、本機已刪", cloudNotes(cloud)["point:SP6"] && !JSON.parse(st.getItem("acuting-clinical-notes-v1")).notes["point:SP6"]);
  cloud.failWrites = 0;
  const r = M.load();
  check("離線刪除:接上後雲端也刪掉,沒有復活", !r.value.notes["point:SP6"] && !cloudNotes(cloud)["point:SP6"]);
}

/* ---------- notes.js 接線:在 vm 裡用假 DOM 跑真的 notes.js ---------- */
{
  const st = fakeStorage(), cloud = fakeCloud();
  st.setItem("acuting-clinical-notes-v1", JSON.stringify({ version: 1, notes: { "point:ST36": n("ST36", T1, "legacy local note") } }));
  const doc = {
    readyState: "complete", body: { dataset: {} },
    addEventListener() {}, querySelector() { return null }, getElementById() { return null },
    createElement() { return { appendChild() {}, setAttribute() {}, addEventListener() {} }; }
  };
  const ctx = { console, JSON, Date, Object, Array, String, Number, Math, Set, Map, Error, Blob: function () {}, URL: {},
    localStorage: st, document: doc, location: { origin: "https://example.test", href: "https://example.test/" }, CustomEvent: function () {} };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "cloud-mirror.js"), "utf8"), ctx);
  ctx.AcuTingClinicalBackend = cloud;
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js", "notes.js"), "utf8"), ctx);
  const N = ctx.AcuTingNotes;
  check("notes.js 載入", N && typeof N.setNote === "function");
  check("notes.js:舊本機筆記第一次讀就上雲", N.noteFor("point", "ST36") && cloudNotes(cloud)["point:ST36"] && cloudNotes(cloud)["point:ST36"].text === "legacy local note");
  N.setNote("point", "LI4", "虛構測試心得", "合谷 LI4");
  check("notes.js setNote 寫進雲端鍵 acuting-my-notes-v1", cloudNotes(cloud)["point:LI4"] && cloudNotes(cloud)["point:LI4"].text === "虛構測試心得");
  check("notes.js transferSummary 報 mode=cloud", N.transferSummary().mode === "cloud");
  st._m.delete("acuting-clinical-notes-v1");
  check("清掉本機副本後,從雲端讀回來", N.noteFor("point", "LI4") && N.noteFor("point", "LI4").text === "虛構測試心得");
  N.setNote("point", "LI4", "");
  check("notes.js 刪除 → 雲端也刪", !cloudNotes(cloud)["point:LI4"]);
  cloud.failWrites = 99;
  N.setNote("point", "PC6", "離線寫的虛構心得", "內關 PC6");
  check("雲端寫不進去 → setNote 不拋錯、本機有、mode=cloud-down", N.noteFor("point", "PC6") && N.transferSummary().mode === "cloud-down" && N.transferSummary().unsynced === 1);
  cloud.failWrites = 0;
  N.noteFor("point", "PC6");
  check("恢復後讀一次就補上雲端", cloudNotes(cloud)["point:PC6"] && N.transferSummary().unsynced === 0);
  cloud.kv.set("acuting-my-notes-v1", "{broken");
  let threw = false;
  try { N.setNote("point", "GB20", "不該寫進去"); } catch (_) { threw = true; }
  check("雲端那份壞掉 → setNote 拋錯(唯讀),雲端原樣", threw && cloud.kv.get("acuting-my-notes-v1") === "{broken");
}

/* ---------- 兩台裝置都寫過:一個字都不能丟(2026-12-02 修 bug) ----------
 * 上線後重讀才發現:第二台第一次同步時,同一張卡較舊的那則被直接蓋掉、沒有備份。每台各跑一份真的 notes.js,共用一個雲端;時間每次 +1 秒。 */
{
  let tick = Date.parse("2026-12-02T00:00:00.000Z");
  class TickDate extends Date { constructor(...a) { if (a.length) super(...a); else super((tick += 1000)); } static now() { return (tick += 1000); } }
  const device = (st, cloud) => {
    const doc = { readyState: "complete", body: { dataset: {} }, addEventListener() {}, querySelector() { return null; }, getElementById() { return null; }, createElement() { return { appendChild() {}, setAttribute() {}, addEventListener() {} }; } };
    const c = { console, JSON, Date: TickDate, Object, Array, String, Number, Math, Set, Map, Error, Blob: function () {}, URL: {}, localStorage: st, document: doc, location: { origin: "https://example.test", href: "https://example.test/" }, CustomEvent: function () {} };
    c.window = c; c.globalThis = c; c.AcuTingClinicalBackend = cloud; vm.createContext(c);
    for (const f of ["cloud-mirror.js", "notes.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "js", f), "utf8"), c);
    return c.AcuTingNotes;
  };
  const oldNote = (id, t, text) => JSON.stringify({ version: 1, notes: { ["point:" + id]: n(id, t, text) } });
  const both = (text, a, b) => text.includes(a) && text.includes(b);
  {
    const cloud = fakeCloud(), phone = fakeStorage(), pc = fakeStorage();
    pc.setItem("acuting-clinical-notes-v1", oldNote("LI4", T3, "電腦寫的虛構心得"));
    phone.setItem("acuting-clinical-notes-v1", oldNote("LI4", T1, "手機寫的虛構心得"));
    const rawPhone = phone.getItem("acuting-clinical-notes-v1");
    device(pc, cloud); const P = device(phone, cloud);
    check("兩台都寫過同一張卡:第二台第一次同步,兩段都留", both(cloudNotes(cloud)["point:LI4"].text, "電腦寫的", "手機寫的"), cloudNotes(cloud)["point:LI4"].text);
    check("第一次覆寫本機之前,原始內容另存一份", phone.getItem("acuting-clinical-notes-v1-before-cloud") === rawPhone);
    const t0 = P.noteFor("point", "LI4").text, D = device(pc, cloud);
    check("另一台讀到的是同一份合併內容", D.noteFor("point", "LI4").text === t0);
    for (let i = 0; i < 3; i++) { D.noteFor("point", "LI4"); P.noteFor("point", "LI4"); }
    check("合併後反覆同步,文字不會越貼越長", P.noteFor("point", "LI4").text === t0 && D.noteFor("point", "LI4").text === t0);
  }
  {
    const cloud = fakeCloud(), a = fakeStorage(), b = fakeStorage(), A = device(a, cloud), B = device(b, cloud);
    for (const t of ["一", "二", "三"]) A.setNote("point", "ST36", "第" + t + "版");
    check("同一台連改三次:只有最後一版,不會貼上舊文字", B.noteFor("point", "ST36").text === "第三版", B.noteFor("point", "ST36").text);
    B.setNote("point", "ST36", "換電腦改"); A.noteFor("point", "ST36"); A.setNote("point", "ST36", "再換手機改");
    check("兩台輪流改(中間有同步):不會貼上舊文字", B.noteFor("point", "ST36").text === "再換手機改", B.noteFor("point", "ST36").text);
    cloud.failWrites = 99; A.setNote("point", "ST36", "手機離線改的"); cloud.failWrites = 0; B.setNote("point", "ST36", "電腦同時改的"); A.noteFor("point", "ST36");
    check("離線期間兩台都改:接上後兩段都留", both(cloudNotes(cloud)["point:ST36"].text, "手機離線改的", "電腦同時改的"), cloudNotes(cloud)["point:ST36"].text);
    B.setNote("point", "PC6", "會被改的"); A.noteFor("point", "PC6"); cloud.failWrites = 99; A.setNote("point", "PC6", ""); cloud.failWrites = 0; B.setNote("point", "PC6", "刪除之後別台又改"); A.noteFor("point", "PC6");
    check("離線刪除、別台又改過:保留別台的字", cloudNotes(cloud)["point:PC6"] && cloudNotes(cloud)["point:PC6"].text === "刪除之後別台又改");
    const seen = A.noteFor("point", "ST36").updated_at; B.noteFor("point", "ST36"); B.setNote("point", "ST36", "電腦後來改的");
    let refused = false; try { A.setNote("point", "ST36", "", undefined, seen); } catch (_) { refused = true; }
    check("畫面是舊的時候按刪除:拒絕,別台的字還在", refused && cloudNotes(cloud)["point:ST36"].text === "電腦後來改的");
    A.setNote("point", "ST36", "手機舊畫面存的", undefined, seen);
    check("畫面是舊的時候按儲存:兩段都留", both(cloudNotes(cloud)["point:ST36"].text, "手機舊畫面存的", "電腦後來改的"), cloudNotes(cloud)["point:ST36"].text);
    const before = Object.keys(A.allNotes()).length; cloud.kv.delete("acuting-my-notes-v1"); A.noteFor("point", "ST36");
    check("雲端那份整個不見:本機不清空,並補回雲端", before >= 2 && Object.keys(A.allNotes()).length === before && Object.keys(cloudNotes(cloud)).length === before);
    const set = a.setItem; a.setItem = (k, v) => { if (k === "acuting-clinical-notes-sync-v1") throw new Error("quota"); set(k, v); };
    let told = false; try { A.setNote("point", "GB20", "空間不足時寫的"); } catch (_) { told = true; } a.setItem = set;
    check("空間不足、待補標記寫不進去:報錯,不說已儲存", told);
  }
  {
    const LQ = require(path.join(ROOT, "js", "learning-queue.js")), e = (answer, links, updatedAt) => ({ status: "answered", answer, links, updatedAt });
    const m = CM.keepBoth(e("電腦答的", ["point:LI4"], T2), e("手機答的", ["point:ST36"], T1), { text: "answer", stamp: "updatedAt", union: ["links"] }, T3);
    check("學習佇列兩台都答過:兩段都留、卡片連結取聯集", both(m.answer, "電腦答的", "手機答的") && m.links.length === 2 && m.updatedAt === T3, m);
    const st = { items: { q: e("別台剛答的", [], T2) } };
    check("學習佇列舊畫面存檔:兩段都留", both(LQ.guardStale(st, ["q"], "", { answer: "我答的" }, "|").answer, "我答的", "別台剛答的") && LQ.guardStale(st, ["q"], "別台剛答的", { answer: "我改的" }, "|").answer === "我改的" && !("answer" in LQ.guardStale(st, ["q"], "舊的", { answer: "舊的", links: [] }, "|")));
  }
}

/* ---------- 靜態接線 ---------- */
{
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const iMirror = html.indexOf('src="js/cloud-mirror.js"'), iNotes = html.indexOf('src="js/notes.js"'), iApp = html.indexOf('src="app.js"');
  check("index.html 載入 cloud-mirror.js,且在 notes.js 與 app.js 之前", iMirror > 0 && iMirror < iNotes && iMirror < iApp);
  const notes = fs.readFileSync(path.join(ROOT, "js", "notes.js"), "utf8");
  const cloudKey = (notes.match(/const CLOUD_KEY = "([^"]+)"/) || [])[1];
  check("notes.js 雲端鍵存在", !!cloudKey);
  check("notes.js 雲端鍵不是 acuting-clinical- 開頭(409 備份會落到病例那格)", cloudKey && !cloudKey.startsWith("acuting-clinical-"), cloudKey);
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  check("app.js 知識缺口走 cloud-mirror", /getKnowledgeGapMirror\(\)/.test(app) && /AcuTingCloudMirror/.test(app));
  check("app.js 缺口鍵宣告在檔頭(TDZ):早於 readKnowledgeGaps", app.indexOf("let knowledgeGapMirror") > 0 && app.indexOf("let knowledgeGapMirror") < app.indexOf("function readKnowledgeGaps"));
  const handler = fs.readFileSync(path.join(ROOT, "src", "clinical-handler.mjs"), "utf8");
  const prot = (handler.match(/PROTECTED_KEYS = new Set\(\[([\s\S]*?)\]\)/) || [])[1] || "";
  check("PROTECTED_KEYS 含 acuting-my-notes-v1", prot.includes('"acuting-my-notes-v1"'));
  check("PROTECTED_KEYS 含 acuting-knowledge-gaps-v1", prot.includes('"acuting-knowledge-gaps-v1"'));
  const pull = fs.readFileSync(path.join(ROOT, "scripts", "pull-clinical-from-d1.js"), "utf8");
  check("pull-clinical-from-d1 備份筆記與缺口", pull.includes('"acuting-my-notes-v1"') && pull.includes('"acuting-knowledge-gaps-v1"'));
}

console.log(`validate-cloud-mirror: ${pass} passed, ${fail} failed`);
if (fail) { console.log("FAIL"); process.exit(1); }
console.log("PASS");
