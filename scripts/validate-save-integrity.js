#!/usr/bin/env node
/* 存檔完整性:同一個「新增」不管怎麼重送,只會有一筆;打的字重新整理後還在(CLAUDE-STABILITY-01)。
 *   STATE-04 連點、慢網路連點、寫進去但回應丟了、兩個分頁送同一份草稿、別台先寫(409)
 *   STATE-03 打完字立刻重新整理;不靠瀏覽器關閉事件也已經存好
 *   SAFE-02  英文模式的穴位頂端格要印出該穴的警告
 * 頁面是正式的 index.html,病例庫是 prototypes/clinic-flow 的記憶體版(虛構病人),不碰雲端。
 * 用法:PLAYWRIGHT_DIR=... CHROMIUM_EXE=... node scripts/validate-save-integrity.js [情境名片段…]
 *       SITE_ROOT=<另一版的目錄> 用同一套測試量另一版。需要瀏覽器,不在 validate.yml 裡
 *       (不用瀏覽器的部分在 scripts/test-save-idempotency.js)。 */
"use strict";
const path = require("path"), url = require("url");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
const ROOT = path.join(__dirname, "..");
const BOOK = "acuting-clinical-cases-v1";
const SAVE = '#caseForm button[type="submit"]', TITLE = '#caseForm [name="caseTitle"]';
const same = (got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}:要 ${JSON.stringify(want)},實得 ${JSON.stringify(got)}`); };

/* 一個伺服器、一個瀏覽器 context:33 MB 的知識檔只載一次。每個情境換一本新的病例庫、清掉 localStorage。 */
async function site(shared, S) {
  const core = S.memoryCore(S.seed({ todayVisits: false, scheduled: false }));
  const put = core.put, ctl = { delay: 0 };
  core.put = async (...a) => { if (ctl.delay) await new Promise((r) => setTimeout(r, ctl.delay)); return put(...a); };
  shared.core = core;
  const { context, base } = shared, pages = [], dialogs = [], errors = [], consoles = [];
  const open = async (hash = "#ws/cases") => {
    const page = await context.newPage(); pages.push(page);
    if (pages.length === 1) { await page.goto(base + "prototypes/clinic-flow/seed.mjs"); await page.evaluate(() => localStorage.clear()); }
    page.on("dialog", (d) => { dialogs.push(`${d.type()} ${d.message()}`); return d.accept(); });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => consoles.push(m.text()));
    await page.goto(base + hash, { waitUntil: "load", timeout: 60000 });
    await page.waitForFunction(() => typeof clinicalCases !== "undefined" && clinicalCases.length > 0, null, { timeout: 60000 });
    return page;
  };
  const book = async () => JSON.parse(await core.get(BOOK));
  const titled = async (t) => (await book()).filter((c) => c.caseTitle === t);
  return { rawPut: put, ctl, open, book, titled, dialogs, errors, consoles, close: () => Promise.all(pages.map((p) => p.close())) };
}
const newCase = async (page, title) => { await page.evaluate(() => openCaseEditor()); await page.waitForSelector("#caseDialog[open]"); if (title) await page.fill(TITLE, title); };
const reload = async (page) => { await page.reload({ waitUntil: "load" }); await page.waitForFunction(() => typeof clinicalCases !== "undefined" && clinicalCases.length > 0); };
const restore = async (page, banner) => { await page.locator(`${banner} button`).first().click({ timeout: 5000 }); };

const SCENARIOS = {
  "case-triple-click": async (s) => {
    const page = await s.open(); await newCase(page, "T3");
    await page.evaluate((q) => { const b = document.querySelector(q); b.click(); b.click(); b.click(); }, SAVE);
    await page.waitForTimeout(200); same((await s.titled("T3")).length, 1, "連點三下的病例數");
    // 存完再開一張新的,是另一次新增,要照常建立
    await newCase(page, "T3b"); await page.click(SAVE); await page.waitForTimeout(200); same((await s.titled("T3b")).length, 1, "接著新增下一筆");
  },
  "soap-triple-click": async (s) => {
    const page = await s.open();
    await page.evaluate(() => { selectedCaseId = "demo-new"; renderClinicalCases(); openSoapEditor(); });
    await page.fill('#soapForm [name="subjective"]', "S3");
    // 就診次數清掉,才不會剛好被「次數重複」擋下而看起來沒事
    await page.fill('#soapForm [name="visitNumber"]', "");
    await page.evaluate(() => { const b = document.querySelector('#soapForm button[type="submit"]'); b.click(); b.click(); b.click(); });
    await page.waitForTimeout(200); same((await s.book()).find((c) => c.id === "demo-new").soapNotes.length, 1, "連點三下的 SOAP 數");
  },
  "slow-network-clicks": async (s) => {
    const page = await s.open(); await newCase(page, "SLOW"); s.ctl.delay = 900;
    await page.locator(SAVE).scrollIntoViewIfNeeded(); const b = await page.locator(SAVE).boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2];
    await Promise.all([0, 1, 2, 3].map((i) => new Promise((r) => setTimeout(r, i * 120)).then(() => page.mouse.click(...at))));
    await page.waitForTimeout(1500); same((await s.titled("SLOW")).length, 1, "慢網路真滑鼠連點四下的病例數");
  },
  "lost-response": async (s) => {
    const page = await s.open(); await newCase(page, "LOST"); let dropped = 0;
    await page.route("**/__clinical/kv/*", async (route) => { if (route.request().method() === "PUT" && !dropped++) { await route.fetch(); return route.abort("connectionreset"); } return route.continue(); });
    await page.click(SAVE); await page.waitForTimeout(400);
    same(dropped > 0, true, "有丟掉回應"); same((await s.titled("LOST")).length, 1, "已寫進去的筆數");
    same(s.dialogs, [], "已經寫進去就不要說沒寫進去"); same(await page.evaluate(() => document.querySelector("#caseDialog").open), false, "視窗要關");
    await newCase(page, "NEXT"); await page.click(SAVE); await page.waitForTimeout(200);
    same([(await s.titled("LOST")).length, (await s.titled("NEXT")).length], [1, 1], "之後照常存檔");
  },
  "never-arrived-retry": async (s) => {
    const page = await s.open(); await newCase(page, "RETRY"); let failed = 0;
    await page.route("**/__clinical/kv/*", (route) => (route.request().method() === "PUT" && !failed++ ? route.abort("connectionrefused") : route.continue()));
    await page.click(SAVE); await page.waitForTimeout(500);
    same([(await s.titled("RETRY")).length, s.dialogs.length, await page.evaluate(() => document.querySelector("#caseDialog").open)], [0, 1, true], "沒送到:0 筆、說一次、視窗留著");
    await page.click(SAVE); await page.waitForTimeout(300); same((await s.titled("RETRY")).length, 1, "重試之後的病例數");
  },
  "two-tabs-same-draft": async (s) => {
    const a = await s.open(); await newCase(a, "TABS"); await a.waitForTimeout(1200);
    const b = await s.open(); await newCase(b); await restore(b, "#caseDraftBanner"); same(await b.inputValue(TITLE), "TABS", "第二個分頁還原到同一份草稿");
    await a.click(SAVE); await a.waitForTimeout(200); same((await s.titled("TABS")).length, 1, "第一個分頁存檔");
    await b.type('#caseForm [name="chiefComplaint"]', "second tab"); await b.waitForTimeout(1200);
    await b.click(SAVE); await b.waitForTimeout(300); same((await s.titled("TABS")).length, 1, "第二個分頁存檔後");
    await reload(b); await newCase(b); await restore(b, "#caseDraftBanner"); await b.click(SAVE); await b.waitForTimeout(300);
    const got = await s.titled("TABS"); same([got.length, got[0].chiefComplaint], [1, "second tab"], "重新載入、還原草稿再存:更新同一筆");
    same(s.dialogs.some((d) => /^confirm .*已經存過/.test(d)), true, "更新已存在的那一筆之前要問");
  },
  "other-device-409": async (s) => {
    const page = await s.open(); await newCase(page, "MINE"); await page.waitForTimeout(1200);
    const list = await s.book(); await s.rawPut(BOOK, JSON.stringify([{ ...list[0], id: "other-device", caseTitle: "OTHER" }, ...list]));
    await page.click(SAVE); await page.waitForTimeout(300);
    same([(await s.titled("MINE")).length, (await s.titled("OTHER")).length, await page.evaluate(() => document.querySelector("#caseDialog").open)], [0, 1, true], "409:零寫入、別台的還在、視窗留著");
    await reload(page); await newCase(page); await restore(page, "#caseDraftBanner"); await page.click(SAVE); await page.waitForTimeout(300);
    same([(await s.titled("MINE")).length, (await s.titled("OTHER")).length], [1, 1], "重新載入後再存:兩邊各一筆");
  },
  "draft-immediate": async (s) => {
    const page = await s.open(); await newCase(page);
    await page.type(TITLE, "KEEP ME");
    // 同一個 tick 內就要在 localStorage 裡:當機、斷電、手機殺掉分頁時沒有任何關閉事件
    same(await page.evaluate((q) => { const el = document.querySelector(q); el.value += "!"; el.dispatchEvent(new Event("input", { bubbles: true })); return (localStorage.getItem("acuting-draft-case-v1") || "").includes("KEEP ME!"); }, TITLE), true, "不靠關閉事件也已經存好");
    await reload(page); await newCase(page); await restore(page, "#caseDraftBanner"); same(await page.inputValue(TITLE), "KEEP ME!", "病例:重新整理後還原");
    await page.click(SAVE); await page.waitForTimeout(200);
    same(await page.evaluate(() => localStorage.getItem("acuting-draft-case-v1")), null, "存好之後不留草稿");
    await page.evaluate(() => { selectedCaseId = "demo-new"; renderClinicalCases(); openSoapEditor(); });
    await page.type('#soapForm [name="subjective"]', "SOAP KEEP"); await reload(page);
    await page.evaluate(() => { selectedCaseId = "demo-new"; renderClinicalCases(); openSoapEditor(); }); await restore(page, "#soapDraftBanner");
    same(await page.inputValue('#soapForm [name="subjective"]'), "SOAP KEEP", "SOAP:重新整理後還原");
  },
  "draft-cost": async (s) => {
    const page = await s.open();
    const ms = await page.evaluate(() => {
      selectedCaseId = "demo-shoulder"; renderClinicalCases(); openSoapEditor(clinicalCases.find((c) => c.id === "demo-shoulder").soapNotes[0]);
      const el = soapForm.elements.subjective; el.value = "x".repeat(3000);
      const fill = {}; for (let i = 0; i < 11; i++) fill["c" + i + ":new"] = { context: "c" + i + ":new", savedAt: "2026-01-01", fields: { subjective: ["y".repeat(6000)] }, base: { subjective: ["y".repeat(6000)] } };
      localStorage.setItem("acuting-draft-soap-v1", JSON.stringify({ drafts: fill }));
      const t = []; for (let i = 0; i < 60; i++) { el.value += "z"; const a = performance.now(); el.dispatchEvent(new Event("input", { bubbles: true })); t.push(performance.now() - a); }
      return t.sort((a, b) => a - b)[57];
    });
    if (ms > 50) throw new Error(`12 份草稿時每打一個字 P95 ${ms.toFixed(1)} ms,要在 50 ms 內`);
    return `P95 ${ms.toFixed(1)} ms/字`;
  },
  "english-point-caution": async (s) => {
    const page = await s.open("#point/GV1");
    const read = (mode) => page.evaluate((m) => {
      contentMode = m; const bad = []; let n = 0;
      for (const p of points) { if (!String(p.cautions || "").trim()) continue; n++; const h = moxaHeroFact(p), t = document.createElement("div"); t.innerHTML = h; const x = t.textContent;
        if (/Based on presentation and contraindications|依體質與病勢判斷|Verify with professional sources|See the moxibustion/.test(x)) bad.push(p.code || p.id); }
      const t = document.createElement("div"); t.innerHTML = moxaHeroFact(points.find((p) => p.code === "GV1")); return { n, bad: bad.length, first: bad.slice(0, 5), gv1: t.textContent };
    }, mode);
    const en = await read("english"), zh = await read("bilingual");
    same(zh.bad, 0, "中文頂端格漏警告"); same(en.bad, 0, `英文頂端格漏警告(${en.n} 穴裡,例 ${en.first})`);
    if (!/rect/i.test(en.gv1)) throw new Error("GV1 英文頂端格沒有直腸警告:" + en.gv1);
    return `${en.n} 穴都有 · GV1:${en.gv1.replace(/\s+/g, " ").slice(0, 110)}`;
  },
};

(async () => {
  const mod = (f) => import(url.pathToFileURL(path.join(ROOT, "prototypes/clinic-flow", f)).href);
  const S = { ...(await mod("server.mjs")), seed: (await mod("seed.mjs")).seed };
  const args = process.argv.slice(2), names = Object.keys(SCENARIOS).filter((n) => !args.length || args.some((a) => n.includes(a)));
  if (!names.length) { console.error("FAIL 沒有這個情境"); process.exit(1); }
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_EXE ? { executablePath: process.env.CHROMIUM_EXE } : {}) });
  const shared = { core: null };
  const via = Object.fromEntries(["revision", "snapshot", "status", "get", "put", "del"].map((k) => [k, (...a) => shared.core[k](...a)]));
  const server = await S.start(0, { core: via, root: process.env.SITE_ROOT || ROOT });
  server.prependListener("request", (req, res) => { if (/^\/(__clinical|$|\?)/.test(req.url)) return; const w = res.writeHead; res.writeHead = (code, h) => w.call(res, code, { ...h, "cache-control": "max-age=600" }); });
  shared.base = `http://localhost:${server.address().port}/`;
  shared.context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let failed = 0;
  const run = async (name) => {
    const s = await site(shared, S), at = Date.now();
    try { const note = await SCENARIOS[name](s); same(s.errors, [], "頁面錯誤"); console.log(`PASS ${name} ${((Date.now() - at) / 1000).toFixed(0)}s${note ? " — " + note : ""}`); }
    catch (e) { failed++; console.log(`FAIL ${name} — ${String(e.message).slice(0, 500)}`); }
    await s.close();
  };
  for (const name of names) await run(name);
  await browser.close(); server.close();
  console.log(failed ? `FAIL — ${failed} / ${names.length}` : `PASS — ${names.length} 個情境`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("FAIL " + e.message); process.exit(1); });
