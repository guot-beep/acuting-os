#!/usr/bin/env node
/* test-mirror-signout.js — 登出或登入過期時清掉本機明文副本(js/cloud-mirror.js 規則 7)。全部虛構。
 * 兩種最怕的錯:還沒上雲的字被清掉;已經上雲的明文還留著。最後把規則弄壞,同一套檢查必須變紅。
 * 畫面流程在 scripts/validate-save-integrity.js 的 auth-mirror-*。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const SRC = read("js/cloud-mirror.js"), J = JSON.stringify;
const LOCAL = "notes-local", META = "notes-meta", CLOUD = "notes-cloud", SNAP = LOCAL + "-before-cloud";

function world(src) {
  const box = {}; box.window = box; vm.runInNewContext(src, box);
  const disk = new Map(), kv = new Map(), CM = box.AcuTingCloudMirror;
  const storage = { getItem: (k) => (disk.has(k) ? disk.get(k) : null), setItem: (k, v) => disk.set(k, String(v)), removeItem: (k) => disk.delete(k) };
  const cloud = { lost: false, down: false, state: () => ({ kind: "sqlite", authLost: cloud.lost }),
    readKey: (k) => { if (cloud.down) throw new Error("down"); return kv.has(k) ? kv.get(k) : null; },
    writeKey: (k, v) => { if (cloud.lost || cloud.down) throw new Error("401"); kv.set(k, v); } };
  const poison = { signedOut: true, state: () => ({ kind: "sqlite-unavailable" }), readKey() { throw new Error("locked"); }, writeKey() { throw new Error("locked"); } };
  const cfg = { cloudKey: CLOUD, localKey: LOCAL, metaKey: META, storage: () => storage, backend: () => box.AcuTingClinicalBackend || null,
    parse: (raw) => { if (!raw) return { notes: {} }; const p = JSON.parse(raw); if (!p.notes) throw new Error("shape"); return p; },
    serialize: J, toMap: (v) => v.notes, fromMap: (notes) => ({ notes }), stamp: (n) => n && n.at, combine: (c, l) => CM.keepBoth(c, l, { text: "text", stamp: "at" }) };
  const page = () => { const m = CM.makeMirror(cfg); CM.sources.length = 0; CM.sources.push(() => m); return m; };
  box.AcuTingClinicalBackend = cloud;
  return { box, disk, kv, CM, cloud, poison, page, cloudNotes: () => JSON.parse(kv.get(CLOUD) || '{"notes":{}}').notes, plain: () => [...disk.values()].join("\n") };
}
const note = (text, at) => ({ text, at });
/** 已同步兩筆、曾有第一次合併前的備份。 */
function synced(src) {
  const w = world(src); w.disk.set(LOCAL, J({ notes: { a: note("AAA", "1"), b: note("BBB", "1") } })); w.m = w.page(); w.m.load(); return w;
}
const write = (w, m, k, text, at) => { const v = m.load().value; v.notes[k] = note(text, at); return m.commit(v, [k], []); };

function suite(src) {
  const out = [], check = (n, ok, d) => out.push([n, !!ok, d]);
  const guard = (n, f) => { try { f(); } catch (e) { check(n, false, e.message); } };
  guard("登出", () => {
    const w = synced(src);
    check("前提:登入時本機有明文副本和備份", /AAA/.test(w.disk.get(LOCAL)) && /AAA/.test(w.disk.get(SNAP)));
    const r = w.CM.trimAll();
    check("都同步過 → 副本與備份都清掉", !/AAA|BBB/.test(w.plain()) && r.count === 0 && r.unreadable === 0, w.plain());
    check("重新登入 → 抓回來、雲端一筆不少", Object.keys(w.page().load().value.notes).length === 2 && Object.keys(w.cloudNotes()).length === 2);
  });
  guard("待補", () => {
    const w = synced(src); w.cloud.down = true;
    const v = { notes: { a: note("AAA", "1"), b: note("BBB", "1"), c: note("CCC", "2") } }; w.m.commit(v, ["c"], []);
    const r = w.CM.trimAll();
    check("只留沒同步的那一筆,並數得出來", /CCC/.test(w.plain()) && !/AAA|BBB/.test(w.plain()) && r.count === 1, w.plain());
    w.cloud.down = false; w.CM.syncAll();
    check("連上後自動補上雲端,其他筆還在", Object.keys(w.cloudNotes()).sort().join() === "a,b,c" && w.CM.leftAll().count === 0, w.cloudNotes());
  });
  guard("過期還開著", () => {
    const w = synced(src); w.cloud.lost = true; w.CM.trimAll();
    check("過期後照樣看得到,但不寫回明文", w.m.load().value.notes.a.text === "AAA" && !/AAA/.test(w.plain()), w.plain());
    write(w, w.m, "a", "AXX", "2");
    check("過期後改一則:本機只有那一則", /AXX/.test(w.plain()) && !/BBB/.test(w.plain()) && w.CM.leftAll().count === 1, w.plain());
    w.cloud.lost = false; w.CM.syncAll();
    check("登入後補上:就是改後的字,不會兩段都貼", w.cloudNotes().a.text === "AXX", w.cloudNotes().a);
  });
  guard("過期後刪除", () => {
    const w = synced(src); w.cloud.lost = true; w.CM.trimAll();
    const v = w.m.load().value; delete v.notes.a; w.m.commit(v, [], ["a"]);
    check("待刪也算沒同步", w.CM.leftAll().count === 1);
    w.CM.trimAll(); w.cloud.lost = false; w.CM.syncAll();
    check("登入後真的刪掉,不會復活", Object.keys(w.cloudNotes()).join() === "b", w.cloudNotes());
  });
  guard("鎖著開機", () => {
    const w = synced(src); w.CM.trimAll(); w.box.AcuTingClinicalBackend = w.poison; const m = w.page();
    check("認得是登出", w.CM.signedOut() === true && m.load().mode === "cloud-down");
    write(w, m, "a", "新寫的", "2"); w.box.AcuTingClinicalBackend = w.cloud; w.page().load();
    check("看不到舊筆記時寫的字:登入後兩段都留", /AAA/.test(w.cloudNotes().a.text) && /新寫的/.test(w.cloudNotes().a.text), w.cloudNotes().a);
  });
  guard("不該清的", () => {
    const w = world(src); w.box.AcuTingClinicalBackend = w.poison; w.disk.set(LOCAL, J({ notes: { a: note("AAA", "1") } })); w.page();
    check("從沒同步過 → 不清、說有 1 筆", w.CM.trimAll().count === 1 && /AAA/.test(w.plain()));
    const x = synced(src); x.disk.set(LOCAL, "{AAA 壞掉"); const r = x.CM.trimAll();
    check("讀不懂 → 不清、連備份也留、說得出來", r.unreadable === 1 && /AAA 壞掉/.test(x.plain()) && x.disk.has(SNAP), r);
    const y = synced(src); y.cloud.down = true;
    check("只是斷線不算登出", y.CM.signedOut() === false && y.m.load().value.notes.a.text === "AAA" && /AAA/.test(y.disk.get(LOCAL)));
    check("沒有雲端服務也不算", y.CM.signedOut({}) === false);
  });
  return out;
}
let pass = 0, fail = 0;
const say = (n, ok, d) => { if (ok) pass++; else { fail++; console.log(`FAIL ${n}${d !== undefined ? " — " + J(d).slice(0, 300) : ""}`); } };
suite(SRC).forEach((x) => say(...x));
const breaks = {
  "待補也一起清": ["if (Object.prototype.hasOwnProperty.call(m.dirty, k)) keep[k] = map[k];", ""],
  "有待補就全部留著": ["if (Object.prototype.hasOwnProperty.call(m.dirty, k)) keep[k]", "if (Object.keys(m.dirty).length) keep[k]"],
  "備份忘了清": ["storage().removeItem(SNAP);", ""],
  "沒同步過也清": ["      if (!m.synced) return left();\n      let loc;", "      let loc;"],
  "過期後又寫回明文": ["if (signedOut(b)) trim();", ""],
  "過期後存一則就整份寫回": ["if (signedOut(backend())) trim();", ""],
  "忘了是從哪一版改的": ["prev[k] || known[k]", "prev[k]"],
  "待刪不算數": [" + Object.keys(m.deleted).length, unreadable: 0 }", ", unreadable: 0 }"],
  "讀不懂當沒事": ["return { count: left().count, unreadable: 1 };", "return left();"],
};
for (const [name, [a, b]] of Object.entries(breaks)) { if (SRC.split(a).length !== 2) say(`負控「${name}」沒有換到東西`, false); else say(`負控「${name}」要變紅`, suite(SRC.replace(a, () => b)).some(([, ok]) => !ok)); }
/* 接線:每一份鏡像都要登記,不然登出清不到它 */
const makers = fs.readdirSync(path.join(ROOT, "js")).map((f) => "js/" + f).concat("app.js").filter((f) => f.endsWith(".js") && f !== "js/cloud-mirror.js" && /\.makeMirror\(/.test(read(f)));
say("找得到三份鏡像", makers.length === 3, makers);
makers.forEach((f) => say(`${f} 有登記`, /AcuTingCloudMirror\?\.sources\?\.push\(/.test(read(f))));
say("鎖著開機會標 signedOut,還沒設定通行碼不算", /if \(!needsSetup\) global\.AcuTingClinicalBackend\.signedOut = true;/.test(read("js/clinical-sqlite-backend.js")));
console.log(`test-mirror-signout: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
