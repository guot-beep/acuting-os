#!/usr/bin/env node
/**
 * 沒有通行證的裝置:輸入框關得掉、關掉之後病例仍然唯讀、可以再叫出來(2026-12-23 修 bug)。
 *
 * 知識庫是公開的,只有 /__clinical/* 需要通行證(DECISIONS D33 附記)。也守開頁警告:還沒輸入通行碼不跳,真的讀取錯誤照跳。輸入框原本蓋住整頁又關不掉,
 * 等於把知識卡也鎖住。這支在小型假 DOM 裡跑**真的** js/clinical-store.js + js/clinical-sqlite-backend.js,
 * 假伺服器永遠回 401;不連網、不碰任何真實病例或通行碼。
 *
 * 負控:把原始碼弄壞(拿掉按鈕、Esc、入口、關框時順手解除唯讀…),同一套檢查必須變紅;
 * 而且替換一定要真的換到東西,換不到就算失敗。
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const STORE_SRC = read("js/clinical-store.js"), SRC = read("js/clinical-sqlite-backend.js"), APP_SRC = read("app.js");

// ── 假 DOM:只做這支要用的部分 ─────────────────────────────────────────
function makeDocument(withMeta) {
  const listeners = [];
  class El {
    constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; this.parent = null; this.style = {}; this.on = {}; this.value = ""; this.text = ""; }
    set id(v) { this.attrs.id = v; } get id() { return this.attrs.id || ""; }
    set type(v) { this.attrs.type = v; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    set textContent(v) { this.children = []; this.text = String(v); }
    get textContent() { return this.text + this.children.map((c) => c.textContent).join(""); }
    set innerHTML(html) {
      this.children = []; this.text = "";
      const stack = [this];
      for (const m of html.matchAll(/<(\/?)([a-z0-9]+)((?:\s+[a-z0-9-]+(?:="[^"]*")?)*)\s*>|([^<]+)/g)) {
        if (m[4]) { const t = new El("#text"); t.text = m[4]; stack[stack.length - 1].appendChild(t); continue; }
        if (m[1]) { assert.strictEqual(stack.pop().tag, m[2], "HTML 標籤沒有成對"); continue; }
        const e = new El(m[2]);
        for (const a of m[3].matchAll(/([a-z0-9-]+)(?:="([^"]*)")?/g)) e.attrs[a[1]] = a[2] || "";
        stack[stack.length - 1].appendChild(e);
        if (!["input", "br"].includes(m[2])) stack.push(e);
      }
      assert.strictEqual(stack.length, 1, "HTML 沒有收尾");
    }
    appendChild(c) { c.parent = this; this.children.push(c); return c; }
    insertBefore(c, ref) { c.parent = this; const i = this.children.indexOf(ref); this.children.splice(i < 0 ? this.children.length : i, 0, c); return c; }
    get firstChild() { return this.children[0] || null; }
    remove() { if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; } }
    walk() { return this.children.flatMap((c) => [c, ...c.walk()]); }
    matches(sel) {
      const m = sel.match(/^([a-z0-9]*)(?:#([\w-]+))?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/);
      assert(m, "假 DOM 不認得的選擇器:" + sel);
      return (!m[1] || this.tag === m[1]) && (!m[2] || this.id === m[2]) && (!m[3] || (m[3] in this.attrs && (m[4] === undefined || this.attrs[m[3]] === m[4])));
    }
    querySelectorAll(sel) { return this.walk().filter((e) => e.matches(sel)); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    addEventListener(t, fn) { (this.on[t] = this.on[t] || []).push(fn); }
    fire(t, ev) { (this.on[t] || []).forEach((fn) => fn(ev || { preventDefault() {} })); }
    focus() { doc.activeElement = this; }
  }
  const html = new El("html"), head = new El("head"), body = new El("body"), main = new El("main");
  html.appendChild(head); html.appendChild(body); body.appendChild(main);
  const card = new El("section"); card.id = "detailCard"; card.text = "知識卡"; main.appendChild(card);
  if (withMeta) { const meta = new El("meta"); meta.attrs = { name: "acuting-clinical-backend", content: "d1" }; head.appendChild(meta); }
  const doc = {
    head, body, hidden: false, activeElement: body,
    createElement: (t) => new El(t),
    getElementById: (id) => html.walk().find((e) => e.id === id) || null,
    querySelector: (s) => html.querySelector(s),
    addEventListener: (t, fn) => listeners.push([t, fn]),
    removeEventListener: (t, fn) => { const i = listeners.findIndex((l) => l[0] === t && l[1] === fn); if (i >= 0) listeners.splice(i, 1); },
    emit(t) { listeners.filter((l) => l[0] === t).forEach((l) => l[1]({})); },
    press(key, extra) {
      const ev = { key, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...extra };
      listeners.filter((l) => l[0] === "keydown").forEach((l) => l[1](ev));
      return ev;
    },
  };
  return doc;
}

/* app.js 開機讀病例的那幾段原文(不是仿寫):頂層先呼叫、let 後宣告的順序也照 app.js,TDZ 才會一樣。 */
function appBootSource(app) {
  const fn = (name) => { const m = app.match(new RegExp("^function " + name + "\\([\\s\\S]*?^}$", "m")); assert(m, "app.js 找不到 " + name); return m[0]; };
  const line = (re) => { const m = app.match(re); assert(m, "app.js 找不到 " + re); return m[0]; };
  return ["const normalizeClinicalCase = (c) => c; const CASE_STORAGE_KEY = 'acuting-clinical-cases-v1';",
    line(/^let clinicalCases = loadClinicalCases\(\);$/m), line(/^let clinicalStoreIntegrityError = .*$/m),
    fn("loadClinicalCases"), fn("persistClinicalCases")].join("\n") +
    "\nglobalThis.appBoot = { cases: clinicalCases, lock: () => clinicalStoreIntegrityError, persist: persistClinicalCases };";
}

function boot(src, { setup = false, reply = null, sabotage = null, english = false } = {}) {
  const doc = makeDocument(true), calls = [], ls = new Map(english ? [[MODE_KEY, "english"]] : []);
  const g = {
    document: doc, console: { error() {}, log() {}, warn() {} }, JSON, Map, Set, Date, Object, Array, String, Number, Error, Promise,
    location: { hostname: "acuting-os.guotingru.workers.dev", reloads: 0, reload() { this.reloads++; } },
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) },
  };
  g.window = g; g.globalThis = g;
  g.XMLHttpRequest = class {
    open(m, p) { this.m = m; this.p = p; } setRequestHeader() {}
    send(body) {
      calls.push(this.m + " " + this.p);
      if (reply) { this.status = reply.status; this.responseText = JSON.stringify(reply.body); return; }
      const right = this.p === "/__clinical/auth" && JSON.parse(body).passphrase === "fake-correct";
      this.status = right ? 200 : 401;
      this.responseText = JSON.stringify(right ? { token: "fake-token" }
        : { service: "acuting-clinical-sqlite", backend: "d1", error: "auth_required", auth_mode: "passphrase", setup_required: setup });
    }
  };
  const alerts = []; g.alert = (m) => alerts.push(String(m));
  if (sabotage) sabotage(g, ls);
  vm.createContext(g);
  vm.runInContext(STORE_SRC, g); vm.runInContext(src, g);
  return { g, doc, calls, ls, alerts };
}

const MODE_KEY = "acuting-content-mode-v1";
const PROMPT = "acuting-passphrase-prompt", BADGE = "acuting-sqlite-badge", BAR = "acuting-clinical-lock-bar";

function runAll(src, app = APP_SRC) {
  const done = [];
  const check = (name, fn) => { try { fn(); } catch (e) { e.message = name + " —— " + e.message; throw e; } done.push(name); };
  const throws = (fn) => { let t = null; try { fn(); } catch (e) { t = e; } return t; };
  const locked = (w) => {                          // 關框前後都要成立的同一把尺
    const B = w.g.AcuTingClinicalBackend, S = w.g.AcuTingClinicalStore;
    assert.strictEqual(B.state().kind, "sqlite-unavailable", "backend 不是毒丸了");
    for (const m of ["read", "write", "readKey", "writeKey", "removeKey"]) assert(throws(() => B[m]("k", "v")), "毒丸的 " + m + " 沒有拋錯");
    assert(throws(() => S.load()), "store.load() 沒有拋錯(會變成一本空簿子)");
    assert(throws(() => S.save([{ id: "case.fake", patientCode: "TEST-A", soapNotes: [] }])), "store.save() 沒有拋錯");
    assert.strictEqual(w.ls.size, 0, "有東西寫進 localStorage");
    assert.deepStrictEqual(w.calls.filter((c) => /^(PUT|DELETE)/.test(c)), [], "有寫入請求送出去");
  };
  for (const setup of [false, true]) {
    const label = setup ? "[第一次設定框] " : "[輸入框] ", title = setup ? /設定病例通行碼/ : /輸入病例通行碼/;
    const prompt = (w) => w.doc.getElementById(PROMPT);
    const up = () => { const w = boot(src, { setup }); assert(prompt(w), "框沒有出現"); assert(title.test(prompt(w).textContent), "跳錯框"); return w; };

    check(label + "有「先看知識庫」按鈕,按下去框就不見、底下的卡還在", () => {
      const w = up(); locked(w);
      const btn = prompt(w).querySelectorAll("button").find((b) => b.textContent === "先看知識庫");
      assert(btn, "沒有「先看知識庫」按鈕");
      assert.strictEqual(btn.getAttribute("type"), "button", "不是 type=button,按了會送出表單");
      btn.fire("click");
      assert(!prompt(w), "按了沒有關掉"); assert(w.doc.getElementById("detailCard"), "知識卡不見了");
      locked(w);
    });
    check(label + "Esc 效果相同,而且只吃掉關框的那一次", () => {
      const w = up();
      const ev = w.doc.press("Escape");
      assert(!prompt(w), "Esc 沒有關掉"); assert(ev.prevented && ev.stopped, "Esc 會漏給底下的選單");
      const next = w.doc.press("Escape");
      assert(!next.prevented && !next.stopped, "框關掉以後還在攔 Esc");
      locked(w);
    });
    check(label + "輸入法取消選字的 Esc、其他按鍵都不關框", () => {
      const w = up();
      w.doc.press("Escape", { isComposing: true }); w.doc.press("Escape", { keyCode: 229 }); w.doc.press("Enter"); w.doc.press("a");
      assert(prompt(w), "不該關卻關了");
    });
    check(label + "關掉之後,徽章與橫條都能再叫出同一種框,一次只有一個", () => {
      const w = up(); w.doc.press("Escape");
      for (const id of [BADGE, BAR]) {
        const host = w.doc.getElementById(id); assert(host, id + " 不在");
        assert(/病例.*(鎖著|還沒設定)/.test(host.textContent) && /通行碼/.test(host.textContent), id + " 沒說清楚:" + host.textContent);
        const b = host.querySelector("button"); assert(b, id + " 沒有按鈕");
        b.focus(); b.fire("click"); b.fire("click");
        assert.strictEqual(w.doc.body.querySelectorAll("#" + PROMPT).length, 1, id + " 沒有叫出(剛好一個)框");
        assert(title.test(prompt(w).textContent), id + " 叫出錯的框");
        w.doc.press("Escape"); assert(!prompt(w)); assert.strictEqual(w.doc.activeElement, b, "焦點沒有回到按鈕");
      }
      locked(w);
    });
    check(label + "打到一半關掉,重新叫出來是空的", () => {
      const w = up(); prompt(w).querySelectorAll("input").forEach((i) => { i.value = "half"; });
      w.doc.press("Escape"); w.doc.getElementById(BADGE).querySelector("button").fire("click");
      assert(prompt(w).querySelectorAll("input").every((i) => i.value === ""), "留著打到一半的字");
    });
  }
  // ── 語言(2026-12-25):英文模式的框、徽章、橫條、錯誤訊息都不准夾中文;切換語言時徽章與橫條跟著換 ──
  const HAN = /[\u3400-\u9fff]/;
  const words = (el) => [el, ...el.walk()].map((e) => e.text + (e.attrs.placeholder || "")).join(" ");
  for (const setup of [false, true]) check((setup ? "[第一次設定框] " : "[輸入框] ") + "英文模式整框是英文,切回中文時徽章與橫條跟著換", () => {
    const w = boot(src, { setup, english: true }), p = w.doc.getElementById(PROMPT);
    assert(/case passcode/.test(p.textContent), "框不是英文"); assert(!HAN.test(words(p)), "框裡還有中文:" + words(p));
    const form = p.querySelector("form"), err = p.querySelector("[data-err]"), inputs = p.querySelectorAll("input");
    form.fire("submit"); assert(err.textContent && !HAN.test(err.textContent), "空送出的訊息:" + err.textContent);
    inputs.forEach((i) => { i.value = "fake-wrong"; }); form.fire("submit"); assert(err.textContent && !HAN.test(words(p)), "打錯的訊息:" + words(p));
    w.doc.press("Escape");
    const hosts = [BADGE, BAR].map((id) => w.doc.getElementById(id));
    hosts.forEach((h) => assert(/locked|No passcode/.test(words(h)) && !HAN.test(words(h)), "入口不是英文:" + words(h)));
    w.ls.set(MODE_KEY, "bilingual"); w.doc.emit("acuting:content-mode");
    hosts.forEach((h) => assert(/病例/.test(words(h)) && !/Enter|Set a/.test(words(h)), "切回中文沒有跟著換:" + words(h)));
  });
  check("送出仍照舊:錯的留在框裡、對的才存通行證並重新載入", () => {
    const w = boot(src), p = w.doc.getElementById(PROMPT), input = p.querySelector("input"), form = p.querySelector("form");
    input.value = "fake-wrong"; form.fire("submit");
    assert(/通行碼不對/.test(p.textContent)); assert.strictEqual(w.ls.size, 0); assert.strictEqual(w.g.location.reloads, 0);
    input.value = "fake-correct"; form.fire("submit");
    assert.strictEqual(w.ls.get("acuting-clinical-auth-token"), "fake-token"); assert.strictEqual(w.g.location.reloads, 1); assert.strictEqual(input.value, "");
  });
  check("橫條的頁面清單在 router 與 index.html 都存在,且每一頁都有顯示規則", () => {
    const w = boot(src), list = w.g.AcuTingClinicalSqliteBackend.CLINICAL_WORKSPACES;
    const router = read("js/router.js").match(/const WORKSPACES = \[([^\]]+)\]/)[1], page = read("index.html");
    const css = w.doc.head.querySelectorAll("style").map((s) => s.textContent).join("");
    for (const need of ["cases", "patients", "preshift", "herbinv", "outreach", "journal"]) assert(list.includes(need), "少了 " + need);
    for (const ws of list) {
      assert(router.includes(`"${ws}"`) && page.includes(`data-workspace="${ws}"`), "沒有這一頁:" + ws);
      assert(css.includes(`body[data-active-ws="${ws}"] #${BAR}`), "沒有顯示規則:" + ws);
    }
    for (const ws of ["acu", "herb", "formula", "home"]) assert(!css.includes(`"${ws}"`), "知識頁不該有橫條:" + ws);
  });
  // ── 開頁的瀏覽器警告:只有「還沒輸入通行碼、而且框真的在畫面上」才不跳 ──
  const appBoot = (w) => { vm.runInContext(appBootSource(app), w.g); return w.g.appBoot; };
  const lockedApp = (w, a) => {                    // 不管跳不跳警告,app 這一側都要鎖著
    assert.strictEqual(a.cases.length, 0); assert(a.lock(), "app 的唯讀鎖沒有上"); assert.strictEqual(a.lock(), w.g.__acutingBootIntegrityError);
    const n = w.alerts.length, before = JSON.stringify([...w.ls]);
    assert.strictEqual(a.persist(), false, "存檔沒有被擋"); assert.strictEqual(w.alerts.length, n + 1, "存檔被擋卻沒有說");
    assert.strictEqual(JSON.stringify([...w.ls]), before, "有東西寫進 localStorage");
  };
  for (const setup of [false, true]) check((setup ? "[第一次設定框] " : "[輸入框] ") + "開頁不跳「完整性錯誤」警告,但病例照樣鎖著、存檔照樣被擋", () => {
    const w = boot(src, { setup }), a = appBoot(w);
    assert(w.doc.getElementById(PROMPT), "框不在"); assert.deepStrictEqual(w.alerts, [], "還是跳了警告");
    lockedApp(w, a); locked(w);
  });
  const LOUD = [
    ["通行碼框畫不出來", { sabotage: (g) => { const ap = g.document.body.appendChild; g.document.body.appendChild = function (c) { if (c.id === PROMPT) throw new Error("壞了"); return ap.call(this, c); }; } }],
    ["病例服務設定不全(503)", { reply: { status: 503, body: { service: "acuting-clinical-sqlite", error: "misconfigured" } } }],
    ["Access 擋下(401,不是通行碼模式)", { reply: { status: 401, body: { service: "acuting-clinical-sqlite", error: "auth_required" } } }],
    ["連接器那支檔沒有載入", { noBackend: true }],
    ["框在畫面上,但撞到的是別的讀取錯誤", { after: (g) => { g.AcuTingClinicalStore.load = () => { throw new Error("別的錯誤"); }; } }],
    ["本機病例資料壞掉", { reply: { status: 404, body: {} }, sabotage: (g, ls) => { g.document.head.children = []; g.location.hostname = "example.test"; ls.set("acuting-clinical-cases-v1", "{壞掉"); } }],
  ];
  for (const [name, o] of LOUD) check("真的有問題照樣跳警告:" + name, () => {
    const w = boot(o.noBackend ? "" : src, o); if (o.after) o.after(w.g);
    const a = appBoot(w);
    assert.strictEqual(w.alerts.length, 1, "應該剛好跳一次,實際 " + w.alerts.length); assert(/完整性錯誤/.test(w.alerts[0]));
    lockedApp(w, a);
  });
  return done;
}

const passed = runAll(SRC);
passed.forEach((n) => console.log("PASS", n));

// ── 負控 ────────────────────────────────────────────────────────────────
const MUTANTS = [
  ["兩個框都拿掉「先看知識庫」按鈕", (s) => s.split("      dismissButton() +\n").join("")],
  ["按鈕還在但按了沒反應", (s) => s.replace('.addEventListener("click", close);', '.addEventListener("dblclick", close);')],
  ["Esc 沒接上", (s) => s.replace('d.addEventListener("keydown", onKey, true);', "")],
  ["關框後沒拆掉 Esc 監聽", (s) => s.replace('d.removeEventListener("keydown", onKey, true);', "")],
  ["輸入法的 Esc 也關框", (s) => s.replace("if (ev.isComposing || ev.keyCode === 229) return;", "")],
  ["關框時換成一本空的、寫得進去的簿子(store.save 變成放行)", (s) => s.replace("      unmountPrompt(wrap);                                 //", "      global.AcuTingClinicalStore.setBackend({ read: () => null, write() {}, readKey: () => null, writeKey() {}, removeKey() {} }); wrap.remove(); //")],
  ["關框時把 backend 換成可寫的", (s) => s.replace("      unmountPrompt(wrap);                                 //", "      global.AcuTingClinicalBackend = makeBackend(xhrTransport); wrap.remove(); //")],
  ["沒有再叫出來的入口", (s) => s.replace("renderLockEntry(needsSetup, openPrompt);", "")],
  ["徽章只有字、按了沒反應", (s) => s.replace('b.addEventListener("click", open);', "")],
  ["橫條漏掉病例頁", (s) => s.replace('CLINICAL_WORKSPACES = ["cases", ', "CLINICAL_WORKSPACES = [")],
  ["語言設定沒讀(永遠中文)", (s) => s.replace('=== "english" ? en : zh', '=== "english" ? zh : zh')],
  ["切換語言時入口不重寫", (s) => s.replace('d.addEventListener("acuting:content-mode"', 'd.addEventListener("never"')],
  ["設定狀態跳成登入框", (s) => s.replace("(needsSetup ? renderSetupPrompt : renderPassphrasePrompt)", "(renderPassphrasePrompt)")],
];
const APP_MUTANTS = [
  ["app.js 又無條件跳警告", (s) => s.replace("if (!promptFor || !e.message.includes(promptFor)) alert(", "alert(")],
  ["app.js 永遠不跳警告", (s) => s.replace("if (!promptFor || !e.message.includes(promptFor)) alert(", "if (false) alert(")],
  ["框在就什麼錯都不跳(沒比對訊息)", (s) => s.replace("!promptFor || !e.message.includes(promptFor)", "!promptFor")],
  ["不跳警告時連唯讀鎖也沒上", (s) => s.replace("      markBootIntegrityError(e.message);\n      // 只是還沒輸入通行碼", "      // 只是還沒輸入通行碼")],
];
MUTANTS.push(
  ["框沒跳出來也說跳了", (s) => s.replace("            renderLockEntry(needsSetup, openPrompt);", "            global.AcuTingClinicalBackend.passphrasePromptFor = res.why;\n            renderLockEntry(needsSetup, openPrompt);")],
  ["框跳了卻沒告訴 app.js", (s) => s.replace("global.AcuTingClinicalBackend.passphrasePromptFor = res.why;", "")],
  ["每一種毒丸都說是在等通行碼", (s) => s.replace("      const poison = poisonBackend(msg);\n", "      const poison = poisonBackend(msg); poison.passphrasePromptFor = msg;\n")]);
let bad = 0;
const RUNS = [...MUTANTS.map((m) => [...m, SRC, (b) => runAll(b)]), ...APP_MUTANTS.map((m) => [...m, APP_SRC, (b) => runAll(SRC, b)])];
for (const [name, mutate, original, run] of RUNS) {
  const broken = mutate(original);
  if (broken === original) { bad++; console.log("FAIL 負控沒有換到任何東西:" + name); continue; }
  let caught = null;
  try { run(broken); } catch (e) { caught = e; }
  if (!caught) { bad++; console.log("FAIL 負控沒被抓到:" + name); }
  else console.log("PASS 負控變紅:" + name + " ← " + caught.message.split("\n")[0]);
}
console.log(`\n${passed.length} 條檢查通過,負控 ${RUNS.length - bad}/${RUNS.length} 變紅`);
process.exit(bad ? 1 : 0);
