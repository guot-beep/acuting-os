#!/usr/bin/env node
/* 登出或登入過期之後,這台裝置還看得到什麼(STAB-02-02 稽核,只量不判過不過)。
 * 頁面是正式的 index.html,病例庫是練習站的記憶體版(虛構病人),不碰雲端。結果與解讀:docs/audits/STAB02_CROSS_TAB_PRIVACY_2026-12-31.md
 * 用法:PLAYWRIGHT_DIR=... CHROMIUM_EXE=... node scripts/audit-signout-leftovers.js [情境名片段]   需要瀏覽器,不在 validate.yml 裡。 */
"use strict";
const path = require("path"), url = require("url");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
const ROOT = path.join(__dirname, ".."), BOOK = "acuting-clinical-cases-v1", TOKEN = "acuting-clinical-auth-token", MARK = /ZZPHI/;
const mod = (f) => import(url.pathToFileURL(path.join(ROOT, "prototypes/clinic-flow", f)).href);

const look = (p) => p.evaluate(() => ({ onScreen: /ZZPHI/.test(document.body.innerText), casesInMemory: typeof clinicalCases === "undefined" ? null : clinicalCases.length }));
const stores = (p) => p.evaluate(async () => ({ localStorage: Object.keys(localStorage).sort(), withPatientText: Object.entries(localStorage).filter((x) => /ZZPHI/.test(x[1])).map((x) => x[0]),
  sessionStorage: Object.keys(sessionStorage), indexedDB: (await indexedDB.databases()).map((x) => x.name), caches: await caches.keys(), serviceWorkers: (await navigator.serviceWorker.getRegistrations()).length, cookie: document.cookie }));
const signOut = async (p) => { await Promise.all([p.waitForEvent("load"), p.click("#acuting-sqlite-badge button")]); await p.waitForSelector("#acuting-passphrase-prompt"); };
const printWindow = async (s, p) => (await Promise.all([s.cx.waitForEvent("page"), p.evaluate(() => avsOpenWindow("<p>ZZPHI SHEET</p>", false))]))[0];

/* 離開病例頁 → 發生某件事 → 按瀏覽器的上一頁。restored = 瀏覽器直接拿回凍結的整頁(連記憶體一起)。 */
const back = (what) => async (s) => {
  const other = what === "signout" ? await s.open() : null, page = await s.open();
  await page.evaluate(() => { window.frozen = 1; });
  await page.goto(s.base + "previsit.html");
  if (what === "signout") await signOut(other); else if (what === "expired") s.auth.valid = "v2";
  await page.goBack({ waitUntil: "commit" }); await page.waitForTimeout(2500);
  return { restored: await page.evaluate(() => !!window.frozen), ...(await look(page)) };
};

const SCENARIOS = {
  "signout-two-tabs": async (s) => {
    const a = await s.open(), b = await s.open(), signedIn = await stores(a);
    await signOut(a); await b.waitForSelector("#acuting-passphrase-prompt");
    return { signedIn, thisTab: await look(a), otherTab: await look(b), after: await stores(a) };
  },
  "signout-other-tab-unsaved": async (s) => {
    const a = await s.open();
    await s.cx.route("**/__clinical/draft-key", (r) => r.abort());          // 拿不到鑰匙 = 草稿備份不了
    const b = await s.open(); await b.evaluate(() => openCaseEditor()); await b.fill('#caseForm [name="caseTitle"]', "ZZPHI UNSAVED"); await b.waitForTimeout(400);
    await signOut(a); await b.waitForTimeout(1200);
    return { typed: await b.inputValue('#caseForm [name="caseTitle"]'), ...(await look(b)), toldExpired: await b.locator("[data-auth-bar]").count(), disk: (await stores(b)).withPatientText };
  },
  "signout-print-window": async (s) => { const a = await s.open(), w = await printWindow(s, a); await signOut(a); await a.waitForTimeout(400); return { closed: w.isClosed(), stillShows: w.isClosed() ? null : await w.evaluate(() => /ZZPHI/.test(document.body.innerText)) }; },
  "signout-previsit-tab": async (s) => { const a = await s.open(), v = await s.cx.newPage(); await v.goto(s.base + "previsit.html"); const box = v.locator("input[type=text],textarea").first(); await box.fill("ZZPHI TYPED"); await signOut(a); await a.waitForTimeout(400); return { stillShows: MARK.test(await box.inputValue()) }; },
  "signout-old-token": async (s) => { const a = await s.open(); await signOut(a); return { statusWithOldToken: await a.evaluate(async (k) => (await fetch("/__clinical/kv/" + k, { headers: { "X-AcuTing-Auth": "v1" } })).status, BOOK), statusWithout: await a.evaluate(async (k) => (await fetch("/__clinical/kv/" + k)).status, BOOK) }; },
  "expired-open-tab": async (s) => {
    const a = await s.open(); s.auth.valid = "v2";
    await a.waitForFunction(() => AcuTingClinicalBackend.state().authLost, null, { timeout: 25000 }); await a.waitForTimeout(400);
    const after = await look(a); await a.reload(); await a.waitForSelector("#acuting-passphrase-prompt");
    return { after, reloaded: await look(a) };
  },
  "back-after-signout": back("signout"),
  "back-after-expiry": back("expired"),
};

(async () => {
  const M = await mod("server.mjs"), { seed } = await mod("seed.mjs"), auth = { valid: "v1" };
  const names = Object.keys(SCENARIOS).filter((n) => !process.argv[2] || n.includes(process.argv[2]));
  if (!names.length) throw new Error("沒有這個情境");
  const core = M.memoryCore(seed({ todayVisits: false, scheduled: false })), book = JSON.parse(await core.get(BOOK));
  Object.assign(book[0], { caseTitle: "ZZPHI CASE", chiefComplaint: "ZZPHI COMPLAINT" }); await core.put(BOOK, JSON.stringify(book));
  const passphraseAuth = { verifyToken: async (t) => (t === auth.valid ? { ok: true } : { ok: false, reason: t ? "expired" : "no_token" }), setupRequired: async () => false, login: async () => ({ ok: false, fails: 1 }) };
  const server = await M.start(0, { core, root: ROOT, handler: { devBypass: false, passphraseAuth } }), base = `http://localhost:${server.address().port}/`;
  // 練習站的頁面是 no-store,瀏覽器就不會凍結上一頁;正式站不是,照正式站的值量。
  server.prependListener("request", (q, r) => { if (q.url.startsWith("/__clinical")) return; const w = r.writeHead; r.writeHead = (c, h) => w.call(r, c, { ...h, "cache-control": "public, max-age=0, must-revalidate" }); });
  const browser = await chromium.launch({ headless: true, ignoreDefaultArgs: ["--disable-back-forward-cache"], ...(process.env.CHROMIUM_EXE ? { executablePath: process.env.CHROMIUM_EXE } : {}) });
  let failed = 0;
  for (const name of names) {
    auth.valid = "v1";
    const cx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), consoles = [];
    const open = async () => {
      const p = await cx.newPage(); p.on("console", (m) => consoles.push(m.text())); p.on("dialog", (d) => d.accept());
      await p.goto(base + "previsit.html"); await p.evaluate((k) => localStorage.setItem(k, "v1"), TOKEN);
      await p.goto(base + "#ws/cases", { waitUntil: "load", timeout: 60000 });
      await p.waitForFunction(() => typeof clinicalCases !== "undefined" && clinicalCases.length > 0 && /ZZPHI/.test(document.body.innerText)); await p.waitForTimeout(500);
      return p;
    };
    try { console.log(name, JSON.stringify({ ...(await SCENARIOS[name]({ cx, open, base, auth })), consoleWithPatientText: consoles.filter((x) => MARK.test(x)).length })); }
    catch (e) { failed++; console.log(`${name} 沒量到 — ${e.message.slice(0, 300)}`); }
    await cx.close();
  }
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
