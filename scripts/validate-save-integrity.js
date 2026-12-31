#!/usr/bin/env node
/* 存檔完整性:同一個「新增」不管怎麼重送,只會有一筆;打的字重新整理後還在(CLAUDE-STABILITY-01)。
 *   STATE-04 連點、慢網路連點、寫進去但回應丟了、兩個分頁送同一份草稿、別台先寫(409)
 *   STATE-03 打完字立刻重新整理;不靠瀏覽器關閉事件也已經存好
 *   PRIV-02  auth-*:過期、登出、換通行碼、鎖著打字、舊明文、壞密文、拿不到鑰匙、30 天(虛構通行碼)
 *   STAB-02  auth-cover、auth-signout-elsewhere-unsaved、auth-print-window:過期蓋住病例、登出關列印視窗
 *   PRIV-04  headers-enforced:送去別站的請求要被擋;其他每個情境都不准有任何東西被安全標頭誤擋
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
async function site(shared, S, auth) {
  const core = S.memoryCore(S.seed({ todayVisits: false, scheduled: false }));
  const put = core.put, ctl = { delay: 0 };
  core.put = async (...a) => { if (ctl.delay) await new Promise((r) => setTimeout(r, ctl.delay)); return put(...a); };
  shared.core = core;
  if (auth) shared.auth.valid = "v1";
  const { context } = shared, base = auth ? shared.authBase : shared.base, pages = [], dialogs = [], errors = [], consoles = [];
  const open = async (hash = "#ws/cases", how = {}) => {
    const page = await context.newPage(); pages.push(page);
    if (pages.length === 1) { await page.goto(base + "prototypes/clinic-flow/seed.mjs"); await page.evaluate(() => localStorage.clear()); }
    if (auth && !how.locked) await page.goto(base + "prototypes/clinic-flow/seed.mjs").then(() => page.evaluate((t) => localStorage.setItem("acuting-clinical-auth-token", t), shared.auth.valid));
    if (how.noKey) await page.route("**/__clinical/draft-key", (r) => r.abort("connectionrefused"));
    page.on("dialog", (d) => { dialogs.push(`${d.type()} ${d.message()}`); return d.accept(); });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => consoles.push(m.text()));
    await page.goto(base + hash, { waitUntil: "load", timeout: 60000 });
    if (how.plain) return page;
    await page.waitForFunction(() => typeof clinicalCases !== "undefined" && (clinicalCases.length > 0 || document.querySelector("#acuting-passphrase-prompt")), null, { timeout: 60000 });
    if (await page.evaluate(() => typeof AcuTingDraftVault !== "undefined")) await page.evaluate(() => AcuTingDraftVault.idle());
    return page;
  };
  const book = async () => JSON.parse(await core.get(BOOK));
  const titled = async (t) => (await book()).filter((c) => c.caseTitle === t);
  return { auth: shared.auth, notes: async () => (await book()).find((c) => c.id === "demo-new").soapNotes, rawPut: put, ctl, open, book, titled, dialogs, errors, consoles, close: () => Promise.all(pages.map((p) => p.close())) };
}
const newCase = async (page, title) => { await page.evaluate(() => openCaseEditor()); await page.waitForSelector("#caseDialog[open]"); if (title) await page.fill(TITLE, title); };
const reload = async (page) => { await page.reload({ waitUntil: "load" }); await page.waitForFunction(() => typeof clinicalCases !== "undefined" && clinicalCases.length > 0); };
const dump = (page) => page.evaluate(() => Object.entries(localStorage).map((x) => x.join("=")).join("\n"));
const restore = async (page, banner) => { await page.locator(`${banner} button`).first().click({ timeout: 5000 }); };

const SUBJ = '#soapForm [name="subjective"]', SOAP_SAVE = '#soapForm button[type="submit"]', BADGE = "#acuting-sqlite-badge button", PASS = "虛構通行碼練習用一二三";
const newSoap = async (page) => { await page.evaluate(() => { selectedCaseId = "demo-new"; renderClinicalCases(); openSoapEditor(); }); await page.waitForSelector("#soapDialog[open]"); };
const signIn = async (page, reloads) => { await page.fill('#acuting-passphrase-prompt input[type="password"]', PASS); const go = page.click('#acuting-passphrase-prompt button[type="submit"]'); if (reloads) { await Promise.all([page.waitForEvent("load"), go]); await page.waitForFunction(() => clinicalCases.length > 0); await page.evaluate(() => AcuTingDraftVault.idle()); } else await go; };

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
  "headers-enforced": async (s) => {
    const page = await s.open();
    const got = await page.evaluate(async () => {
      const seen = []; document.addEventListener("securitypolicyviolation", (e) => seen.push(e.effectiveDirective));
      const out = { fetch: await fetch("https://example.com/?x=1", { mode: "no-cors" }).then(() => "sent", () => "blocked"), beacon: 0, self: (await fetch("/index.html")).ok };
      navigator.sendBeacon("https://example.com/", "x");
      const add = (tag, attrs) => document.body.append(Object.assign(document.createElement(tag), attrs));
      add("img", { src: "https://example.com/a.png" }); add("script", { src: "https://example.com/a.js" }); add("iframe", { src: "https://example.com/" });
      const f = document.createElement("form"); f.action = "https://example.com/"; f.method = "post"; document.body.append(f); f.submit();
      await new Promise((r) => setTimeout(r, 400));
      out.seen = [...new Set(seen)].sort(); out.connects = seen.filter((x) => x === "connect-src").length; delete out.beacon; return out;
    });
    same(got, { fetch: "blocked", self: true, seen: ["connect-src", "form-action", "frame-src", "img-src", "script-src-elem"], connects: 2 }, "送到別站的六種方式都要擋");
    s.consoles.length = 0;                       // 上面是故意的;下面這些不准被擋
    const pre = await s.open("previsit.html", { plain: true }); same(await pre.locator("#previsitForm").count(), 1, "診前問卷打得開");
    const made = page.context().waitForEvent("page"); await page.evaluate(() => { avsOpenWindow('<style>p{color:rgb(1,2,3)}</style><p id="x">列印</p>', false); });
    const print = await made; same(await print.evaluate(() => getComputedStyle(document.querySelector("#x")).color), "rgb(1, 2, 3)", "列印頁的樣式");
    await print.close();
    same(await page.evaluate(() => new Promise((ok) => { const i = new Image(); i.onload = () => ok("ok"); i.onerror = () => ok("blocked"); const c = document.createElement("canvas"); c.width = c.height = 2; c.toBlob((b) => { i.src = URL.createObjectURL(b); }); })), "ok", "自己選的圖片(blob)");
  },
  "draft-immediate": async (s) => {
    const page = await s.open(); await newCase(page);
    await page.type(TITLE, "KEEP ME");
    // 不等關閉事件:當機、斷電、手機殺掉分頁時什麼事件都沒有。加密要幾毫秒,上限 50(PRIV-02)
    const wrote = await page.evaluate(async (q) => { const el = document.querySelector(q), k = "acuting-draft-vault-v1", was = localStorage.getItem(k); el.value += "!"; const t = performance.now(); el.dispatchEvent(new Event("input", { bubbles: true })); while (localStorage.getItem(k) === was && performance.now() - t < 1000) await new Promise((r) => setTimeout(r, 1)); return performance.now() - t; }, TITLE);
    if (wrote > 50) throw new Error(`打完字 ${wrote.toFixed(0)} ms 才寫進去,要在 50 ms 內`);
    same(/KEEP ME/.test(await dump(page)), false, "磁碟上不能是明文");
    await reload(page); await newCase(page); await restore(page, "#caseDraftBanner"); same(await page.inputValue(TITLE), "KEEP ME!", "病例:重新整理後還原");
    await page.click(SAVE); await page.waitForTimeout(200);
    same(await page.evaluate(() => localStorage.getItem("acuting-draft-vault-v1")), null, "存好之後不留草稿");
    await page.evaluate(() => { selectedCaseId = "demo-new"; renderClinicalCases(); openSoapEditor(); });
    await page.type('#soapForm [name="subjective"]', "SOAP KEEP"); await reload(page);
    await page.evaluate(() => { selectedCaseId = "demo-new"; renderClinicalCases(); openSoapEditor(); }); await restore(page, "#soapDraftBanner");
    same(await page.inputValue('#soapForm [name="subjective"]'), "SOAP KEEP", "SOAP:重新整理後還原");
  },
  "draft-cost": async (s) => {
    const page = await s.open();
    const ms = await page.evaluate(async () => {
      selectedCaseId = "demo-shoulder"; renderClinicalCases(); openSoapEditor(clinicalCases.find((c) => c.id === "demo-shoulder").soapNotes[0]);
      const el = soapForm.elements.subjective; el.value = "x".repeat(3000);
      for (let i = 0; i < 11; i++) await AcuTingDraftVault.put("acuting-draft-soap-v1", { context: "c" + i + ":new", savedAt: "2026-01-01", fields: { subjective: ["y".repeat(6000)] }, base: { subjective: ["y".repeat(6000)] } });
      const t = []; for (let i = 0; i < 60; i++) { el.value += "z"; const a = performance.now(); el.dispatchEvent(new Event("input", { bubbles: true })); await AcuTingDraftVault.idle(); t.push(performance.now() - a); }
      return t.sort((a, b) => a - b)[57];
    });
    if (ms > 50) throw new Error(`12 份草稿時每打一個字 P95 ${ms.toFixed(1)} ms,要在 50 ms 內`);
    return `P95 ${ms.toFixed(1)} ms/字`;
  },
  "auth-expired-in-place": async (s) => {
    const page = await s.open(); await newSoap(page); await page.type(SUBJ, "EXPIRED TEXT"); await page.evaluate(() => { window.sameLoad = 1; });
    s.auth.valid = "v2"; await page.click(SOAP_SAVE); await page.waitForSelector("[data-auth-bar]");
    same([(await s.notes()).length, s.dialogs.length, /登入過期/.test(s.dialogs[0])], [0, 1, true], "過期:零寫入、說一次、說的是登入過期");
    same(/EXPIRED/.test(await dump(page)), false, "磁碟上沒有明文");
    await page.click("[data-auth-bar] button"); await signIn(page); await page.waitForSelector("[data-auth-bar]", { state: "detached" });
    same([await page.evaluate(() => window.sameLoad), await page.inputValue(SUBJ)], [1, "EXPIRED TEXT"], "沒有重新載入,字還在");
    await page.click(SOAP_SAVE); await page.waitForTimeout(300); same((await s.notes()).map((n) => n.subjective), ["EXPIRED TEXT"], "接著存:一筆");
  },
  /* STAB-02 G1:過期後病例蓋起來,登入後原樣掀開。innerText 不含看不見的字,所以量的是「讀不讀得到」。 */
  "auth-cover": async (s) => {
    const page = await s.open(), names = (await s.book()).flatMap((c) => [c.patientCode, c.caseTitle]).filter((x) => x && x.length > 5);
    const seen = async () => { const t = await page.evaluate(() => document.body.innerText); return names.filter((n) => t.includes(n)); };
    const go = async (ws) => { await page.evaluate((w) => { location.hash = "#ws/" + w; }, ws); await page.waitForTimeout(300); };
    if (!(await seen()).length) throw new Error("沒過期時應該看得到病例");
    await page.evaluate(() => { const c = clinicalCases[0]; document.querySelector("#homeSearch").value = c.caseTitle; renderGlobalResults(c.caseTitle); });
    await go("home"); const at = await page.evaluate(() => [...document.querySelectorAll('.gr-item[data-kind="case"]')].filter((e) => e.checkVisibility({ checkVisibilityCSS: true })).length); if (!at) throw new Error("沒過期時首頁應該搜得到病例");
    await go("cases"); await newSoap(page); await page.type(SUBJ, "HALF A SENT"); await page.evaluate(() => { window.sameLoad = 1; });
    s.auth.valid = "v2"; await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));   // 切回這一頁就查,不等 10 秒
    same([await page.locator("[data-auth-bar]").count(), await page.locator(SUBJ).isVisible(), await seen()], [1, false, []], "開著表單:只剩登入那一條");
    if (process.env.SHOT_DIR) for (const width of [1280, 390]) { await page.setViewportSize({ width, height: 844 }); await page.screenshot({ path: path.join(process.env.SHOT_DIR, `cover-form-${width}.png`) }); }
    await page.evaluate(() => document.querySelector("#soapDialog").close());
    for (const ws of ["cases", "patients", "preshift", "herbinv", "outreach", "journal", "learn"]) { await go(ws); same([await page.locator("#acuting-expired-cover button").isVisible(), await page.evaluate(() => document.querySelector("main").innerText.trim())], [true, ""], ws + ":整頁蓋住"); }
    await page.evaluate(() => openCaseEditor()); await page.waitForSelector("#caseDialog [data-auth-bar] button"); same(await page.locator(TITLE).isVisible(), false, "蓋著時才開的表單:有登入那一條"); await page.evaluate(() => document.querySelector("#caseDialog").close());
    await go("home"); same([await page.locator("#acuting-expired-cover").isVisible(), await page.locator('.gr-item[data-kind="case"]').first().isVisible(), await page.locator(".home-tile--backup").isVisible(), await page.locator("#homeSearch").isVisible()], [false, false, false, true], "首頁照常,病例那幾格藏起來");
    await go("cases"); await page.evaluate(() => scrollTo(0, 0));
    if (process.env.SHOT_DIR) for (const width of [1280, 390]) { await page.setViewportSize({ width, height: 844 }); await page.screenshot({ path: path.join(process.env.SHOT_DIR, `cover-page-${width}.png`) }); }
    await page.setViewportSize({ width: 1280, height: 900 }); await page.evaluate(() => { document.querySelector("#soapDialog").showModal(); document.querySelector("#soapForm [name=subjective]").focus(); });
    await page.locator("#soapDialog [data-auth-bar] button").click(); await signIn(page);
    await page.waitForSelector("#acuting-expired-cover", { state: "detached" });
    same([await page.evaluate(() => window.sameLoad), await page.inputValue(SUBJ), await page.locator(SUBJ).isVisible()], [1, "HALF A SENT", true], "登入後掀開:沒重新載入,字還在");
    await page.type(SUBJ, "ENCE"); await page.click(SOAP_SAVE); await page.waitForTimeout(300); same((await s.notes()).length, 1, "接著存得進去");
    if (!(await seen()).length) throw new Error("登入後病例要回來");
  },
  /* STAB-02 G3:別的分頁登出,這一頁有沒備份成功的字:蓋起來、給輸入通行碼,不叫她重新整理。 */
  "auth-signout-elsewhere-unsaved": async (s) => {
    const a = await s.open(), b = await s.open("#ws/cases", { noKey: true }); await newCase(b, "NOT BACKED UP"); await b.waitForTimeout(200);
    await b.evaluate(() => { window.sameLoad = 1; });
    await Promise.all([a.waitForEvent("load"), a.click(BADGE)]); await b.waitForSelector("#caseDialog [data-auth-bar]");
    same([await b.locator(TITLE).isVisible(), /重新整理頁面/.test(await b.locator("#acuting-sqlite-badge").innerText()), await b.locator(BADGE).innerText()], [false, false, "輸入通行碼"], "蓋起來,徽章給輸入通行碼");
    same(await b.locator("#caseDraftBanner.draft-banner-error").isVisible(), true, "沒備份的警告還看得到");
    await b.unroute("**/__clinical/draft-key"); await b.click("[data-auth-bar] button"); await signIn(b); await b.waitForSelector("[data-auth-bar]", { state: "detached" });
    same([await b.evaluate(() => window.sameLoad), await b.inputValue(TITLE)], [1, "NOT BACKED UP"], "就地登入,字還在");
    await b.click(SAVE); await b.waitForTimeout(300); same((await s.titled("NOT BACKED UP")).length, 1, "存得進去");
  },
  /* STAB-02 G2:登出時列印視窗一起關,原本那一頁重新載入過也一樣。過期不關(可能正在印)。 */
  "auth-print-window": async (s) => {
    const page = await s.open(), pop = async () => (await Promise.all([page.waitForEvent("popup"), page.evaluate(() => avsOpenWindow("<!doctype html><title>x</title><p>SHEET</p>", false))]))[0];
    const first = await pop(); await reload(page); const second = await pop(); same([first.isClosed(), second.isClosed()], [false, false], "登入時開著");
    await Promise.all([page.waitForEvent("load"), page.click(BADGE)]); await page.waitForTimeout(500); same([first.isClosed(), second.isClosed()], [true, true], "登出:兩個都關");
  },
  "auth-signout-keep": async (s) => {
    const page = await s.open(), other = await s.open(); await newSoap(page); await page.type(SUBJ, "KEPT TEXT"); await page.waitForTimeout(100);
    await page.evaluate(() => { document.querySelector("#soapDialog").close(); }); await page.click(BADGE); await page.waitForSelector(".draft-signout");
    same(await page.locator(".draft-signout button").count(), 3, "三個選擇");
    await Promise.all([page.waitForEvent("load"), other.waitForEvent("load"), page.locator(".draft-signout button").nth(1).click()]);
    await page.waitForSelector("#acuting-passphrase-prompt"); await other.waitForSelector("#acuting-passphrase-prompt");
    same([/KEPT TEXT/.test(await dump(page)), await page.evaluate(() => localStorage.getItem("acuting-clinical-auth-token")), await page.evaluate(() => clinicalCases.length), await page.evaluate(() => document.documentElement.outerHTML.includes("KEPT TEXT"))], [false, null, 0, false], "登出:沒有明文、沒有通行證、沒有病例");
    s.auth.valid = "v9";   // 順便換過通行碼
    await signIn(page, true); await newSoap(page); await restore(page, "#soapDraftBanner"); same(await page.inputValue(SUBJ), "KEPT TEXT", "換過通行碼、重新登入後還原");
  },
  "auth-signout-discard": async (s) => {
    const page = await s.open(); await newSoap(page); await page.type(SUBJ, "GONE TEXT"); await page.waitForTimeout(100);
    await page.evaluate(() => { document.querySelector("#soapDialog").close(); }); await page.click(BADGE); await page.locator(".draft-signout button").nth(0).click();
    await page.waitForSelector("#acuting-draft-notice"); same(await page.locator("#acuting-draft-notice li").count(), 1, "回去存:列出那一份");
    await page.locator("#acuting-draft-notice li button").first().click(); await page.waitForSelector("#soapDialog[open]"); await page.evaluate(() => { document.querySelector("#soapDialog").close(); });
    await page.click(BADGE); await Promise.all([page.waitForEvent("load"), page.locator(".draft-signout button").nth(2).click()]);
    same([s.dialogs.length, await page.evaluate(() => localStorage.getItem("acuting-draft-vault-v1"))], [1, null], "丟掉:再問一次才刪");
  },
  "auth-locked-typing": async (s) => {
    const page = await s.open("#ws/cases", { locked: true }); await page.locator("#acuting-passphrase-prompt [data-dismiss]").click();
    await page.evaluate(() => localStorage.setItem("acuting-draft-soap-v1", JSON.stringify({ drafts: { "demo-new:new": { context: "demo-new:new", savedAt: new Date().toISOString(), fields: { subjective: ["LEGACY PLAIN"] } } } })));
    await newCase(page); await page.type(TITLE, "LOCKED TYPING"); await page.waitForTimeout(150);
    same([await page.locator("#caseDraftBanner.draft-banner-error").count(), /LOCKED TYPING/.test(await dump(page))], [1, false], "鎖著打字:說沒有備份、不寫明文");
    await page.evaluate(() => { document.querySelector("#caseDialog").close(); }); await page.locator("#acuting-sqlite-badge button").click(); await signIn(page, true);
    same(/LOCKED TYPING|LEGACY PLAIN/.test(await dump(page)), false, "登入後:舊明文也改成密文");
    await newCase(page); await restore(page, "#caseDraftBanner"); same(await page.inputValue(TITLE), "LOCKED TYPING", "鎖著時打的字還原得回來"); await page.evaluate(() => { document.querySelector("#caseDialog").close(); });
    await newSoap(page); await restore(page, "#soapDraftBanner"); same(await page.inputValue(SUBJ), "LEGACY PLAIN", "舊明文草稿還原得回來");
  },
  "auth-no-key": async (s) => {
    const page = await s.open("#ws/cases", { noKey: true }); await newCase(page); await page.type(TITLE, "NO KEY"); await page.waitForTimeout(150);
    same([await page.locator("#caseDraftBanner.draft-banner-error").count(), /NO KEY/.test(await dump(page))], [1, false], "拿不到鑰匙:說沒有備份、不寫明文");
    await page.unroute("**/__clinical/draft-key"); await page.waitForTimeout(5200); await page.type(TITLE, "!"); await page.waitForTimeout(200);
    same([await page.locator("#caseDraftBanner.draft-banner-error").count(), await page.evaluate(() => AcuTingDraftVault.report().unsaved)], [0, 0], "連上之後補寫,警告收掉");
  },
  /* STAB-P1-01:拿鑰匙剛失敗(5 秒內)就地登入。不靠下一次打字:草稿要自己補寫、警告要自己收掉。 */
  "auth-relogin-within-5s": async (s) => {
    const ERR = ".draft-banner-error:not([data-auth-bar])", state = (page) => page.evaluate(() => { const r = AcuTingDraftVault.report(); return [r.open, r.unsaved]; });
    for (const [box, field, saveBtn, start] of [["#soapDialog", SUBJ, SOAP_SAVE, newSoap], ["#caseDialog", TITLE, SAVE, newCase]]) {
      const page = await s.open("#ws/cases", { noKey: true }); await start(page); let failedAt = 0;
      page.on("requestfailed", (r) => { if (/draft-key/.test(r.url())) failedAt = Date.now(); });
      await page.waitForTimeout(5200); await page.type(field, "RELOGIN TEXT"); await page.waitForSelector(`${box} ${ERR}`);
      s.auth.valid += "x"; await page.click(saveBtn); await page.waitForSelector(`${box} [data-auth-bar]`);
      await page.unroute("**/__clinical/draft-key");
      await page.evaluate((pass) => {   // 在頁面裡直接按:工具等按鈕「穩定」要好幾秒,會超過 5 秒
        document.querySelector("[data-auth-bar] button").click(); document.querySelector('#acuting-passphrase-prompt input[type="password"]').value = pass; document.querySelector('#acuting-passphrase-prompt button[type="submit"]').click();
      }, PASS);
      await page.waitForSelector("[data-auth-bar]", { state: "detached" });
      const gap = Date.now() - failedAt; if (!failedAt || gap >= 5000) throw new Error(`沒測到冷卻期內(${gap} ms)`);
      await page.waitForTimeout(400);
      same([await state(page), await page.locator(`${box} ${ERR}`).count(), await page.inputValue(field)], [[true, 0], 0, "RELOGIN TEXT"], `${box} 就地登入後:庫開了、沒有待補、警告收掉、字還在`);
      same(/RELOGIN TEXT/.test(await dump(page)), false, "磁碟上沒有明文");
      await reload(page); await page.evaluate(() => AcuTingDraftVault.idle()); await start(page); await restore(page, box.replace("Dialog", "DraftBanner"));
      same(await page.inputValue(field), "RELOGIN TEXT", `${box} 重新整理後還原得回來`);
    }
  },
  /* 斷線自己恢復(沒有重新登入):背景補寫成功,警告也要收掉。 */
  "auth-key-back-clears-warning": async (s) => {
    const ERR = "#soapDraftBanner.draft-banner-error", page = await s.open("#ws/cases", { noKey: true }); await newSoap(page); await page.type(SUBJ, "BACK ONLINE"); await page.waitForSelector(ERR);
    await page.evaluate(() => AcuTingDraftVault.retry()); same(await page.locator(ERR).count(), 1, "還拿不到鑰匙:警告留著");
    await page.unroute("**/__clinical/draft-key"); await page.waitForTimeout(5200); await page.evaluate(() => AcuTingDraftVault.retry());
    same([await page.locator(ERR).count(), await page.evaluate(() => AcuTingDraftVault.report().unsaved)], [0, 0], "補寫成功:不用再打字,警告收掉");
  },
  "auth-mirror-signout": async (s) => {
    const page = await s.open(), cloudNotes = () => page.evaluate(() => AcuTingNotes.allNotes().map((n) => n.text).sort());
    await page.evaluate(() => { AcuTingNotes.setNote("point", "ST36", "SYNCED NOTE", "ST36"); AcuTingKnowledgeGaps.list(); logKnowledgeGap("symptomLinks", "SYNCED GAP"); });
    same(/SYNCED NOTE/.test(await dump(page)) && /SYNCED GAP/.test(await dump(page)), true, "登入時本機有副本");
    await Promise.all([page.waitForEvent("load"), page.click(BADGE)]); await page.waitForSelector("#acuting-passphrase-prompt");
    same([/SYNCED/.test(await dump(page)), s.dialogs.some((x) => /還沒存到雲端/.test(x))], [false, false], "登出:明文清掉,沒有待補就不多說");
    await page.locator("#acuting-passphrase-prompt [data-dismiss]").click();
    same(await page.evaluate(() => { const b = document.createElement("div"); b.innerHTML = AcuTingNotes.panel("point", "ST36", "ST36"); return /看不到雲端筆記/.test(b.textContent) && !/尚未記錄/.test(b.textContent); }), true, "鎖著:說看不到,不說沒有");
    same(await page.evaluate(() => { const s = AcuTingNotes.transferSummary(); return [s.mode, s.signedOut]; }), ["cloud-down", true], "首頁知道是登出");
    await page.evaluate(() => { AcuTingNotes.setNote("point", "LI4", "WRITTEN LOCKED", "LI4"); document.dispatchEvent(new CustomEvent("acuting:note-saved")); });
    same(/有 1 筆筆記或學習紀錄還沒存到雲端/.test(await page.locator("#acuting-draft-notice").innerText()), true, "鎖著寫的:說有 1 筆");
    if (process.env.SHOT_DIR) for (const width of [1280, 390]) { await page.setViewportSize({ width, height: 844 }); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: path.join(process.env.SHOT_DIR, `mirror-${width}.png`) }); }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator(BADGE).click(); await signIn(page, true); await page.waitForTimeout(200);
    same([await cloudNotes(), await page.locator("#acuting-draft-notice").count()], [["SYNCED NOTE", "WRITTEN LOCKED"], 0], "登入後:舊的抓回來、新的補上去、提醒消失");
    same(await page.evaluate(() => /WRITTEN LOCKED/.test(AcuTingClinicalBackend.readKey("acuting-my-notes-v1"))), true, "真的在雲端");
  },
  "auth-mirror-expired": async (s) => {
    const page = await s.open(); await page.evaluate(() => { AcuTingNotes.setNote("point", "ST36", "BEFORE EXPIRY", "ST36"); AcuTingNotes.setNote("point", "PC6", "OTHER NOTE", "PC6"); });
    s.auth.valid = "v2"; await page.evaluate(() => AcuTingNotes.setNote("point", "ST36", "EDITED AFTER", "ST36"));
    const disk = await dump(page); same([/EDITED AFTER/.test(disk), /BEFORE EXPIRY|OTHER NOTE/.test(disk)], [true, false], "過期時存的那一則留著,其他清掉");
    same(await page.evaluate(() => AcuTingNotes.noteFor("point", "PC6").text), "OTHER NOTE", "開著的頁面照樣看得到");
    await page.evaluate(() => AcuTingClinicalBackend.signIn()); await signIn(page); await page.waitForTimeout(300);
    same(await page.evaluate(() => { const n = JSON.parse(AcuTingClinicalBackend.readKey("acuting-my-notes-v1")).notes; return [n["point:ST36"].text, n["point:PC6"].text, AcuTingCloudMirror.leftAll().count]; }), ["EDITED AFTER", "OTHER NOTE", 0], "就地登入後自動補上");
  },
  "auth-oldbook": async (s) => {
    const page = await s.open(), K = "acuting-clinical-cases-v1", cloud = await s.book(), at = (sel) => page.locator(`dialog.old-casebook ${sel}`), local = () => page.evaluate((k) => localStorage.getItem(k), K);
    const start = async (book) => { await page.evaluate(([k, v]) => { localStorage.setItem(k, v); localStorage.setItem("acuting-clinical-active", "v1"); }, [K, JSON.stringify(book)]); await reload(page); await page.waitForSelector("#acuting-old-casebook"); await page.locator("#acuting-old-casebook button").first().click(); await page.waitForSelector("dialog.old-casebook[open]"); };
    const changed = structuredClone(cloud); changed[0].chiefComplaint = "ONLY ON DEVICE";
    await start([...changed, { ...cloud[0], id: "gone-1", caseTitle: "LOST CASE" }]);
    const words = await at("").first().evaluate((x) => x.textContent); same([/LOST CASE/.test(words), /ONLY ON DEVICE/.test(words), await at(".danger").isDisabled()], [true, true, true], "列出雲端沒有的;沒勾不能清");
    for (const width of [1440, 768, 390]) { await page.setViewportSize({ width, height: 844 }); const over = await page.evaluate(() => { const b = document.querySelector("dialog.old-casebook"); return b.scrollWidth - b.clientWidth; }); if (over > 0) throw new Error(`${width}px 溢出 ${over}px`); if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, `oldbook-${width}.png`) }); }
    await page.setViewportSize({ width: 1280, height: 900 });
    const [file] = await Promise.all([page.waitForEvent("download"), at("button").filter({ hasText: "下載這 1 筆" }).click()]); const got = JSON.parse(require("fs").readFileSync(await file.path(), "utf8")); same([got.schema_version, got.cases.map((c) => c.id)], [1, ["gone-1"]], "下載的可以用匯入合併");
    await at(".old-ack input").check();
    await s.rawPut(K, JSON.stringify(cloud.map((c, i) => (i ? c : { ...c, chiefComplaint: "CHANGED MEANWHILE" })))); await at(".danger").click();
    same([(await local()) !== null, /什麼都沒清/.test(await at("").first().evaluate((x) => x.textContent))], [true, true], "看完之後雲端變了:不清,重新比");
    await at("button").filter({ hasText: "先不要" }).click(); same((await local()) !== null, true, "先不要:留著");
    s.auth.valid = "v2"; await page.locator("#acuting-old-casebook button").first().click(); same([await at(".danger").count(), (await local()) !== null], [0, true], "登入過期:不給清"); s.auth.valid = "v1"; await at("button").click();
    const now = await s.book(); await start(now); same([await at(".old-ack").count(), await at(".danger").isEnabled()], [0, true], "全部都在雲端:不用勾"); await at(".danger").click();
    same([await local(), await page.evaluate(() => localStorage.getItem("acuting-clinical-active")), await s.book(), /已清除/.test(await at("").first().evaluate((x) => x.textContent))], [null, null, now, true], "清掉本機、雲端一字不動");
    await reload(page); same(await page.locator("#acuting-old-casebook").count(), 0, "清完不再提醒");
  },
  "auth-old-and-broken": async (s) => {
    const page = await s.open(); const put = (ctx, days) => page.evaluate(([c, n]) => AcuTingDraftVault.put("acuting-draft-case-v1", { context: c, savedAt: new Date(Date.now() - n * 864e5).toISOString(), fields: { caseTitle: ["OLD " + c] } }), [ctx, days]);
    await put("fresh", 1); await put("old", 40); await put("new", 25); await put("broken", 2);
    await page.evaluate(() => { const k = "acuting-draft-vault-v1", v = JSON.parse(localStorage.getItem(k)); v.items[0].ct = "AAAA" + v.items[0].ct.slice(4); localStorage.setItem(k, JSON.stringify(v)); });
    await reload(page); await page.waitForSelector("#acuting-draft-notice"); const items = page.locator("#acuting-draft-notice li");
    same([await items.count(), await page.evaluate(() => JSON.parse(localStorage.getItem("acuting-draft-vault-v1")).items.length)], [3, 4], "列出快到期、過期、打不開;一份都沒自動刪");
    for (const width of [1440, 768, 390]) { await page.setViewportSize({ width, height: 844 }); const over = await page.evaluate(() => { const b = document.querySelector("#acuting-draft-notice"); return b.scrollWidth - b.clientWidth; }); if (over > 0) throw new Error(`提醒在 ${width}px 溢出 ${over}px`); if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, `draft-notice-${width}.png`) }); }
    await items.nth(0).getByText("再留").click(); same(await items.count(), 2, "再留 30 天:收掉");
    await items.filter({ hasText: "打不開" }).getByText("刪掉").click(); same([await items.count(), s.dialogs.length, await page.evaluate(() => JSON.parse(localStorage.getItem("acuting-draft-vault-v1")).items.length)], [1, 1, 3], "刪掉要問");
    await page.setViewportSize({ width: 1280, height: 900 });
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
  /* auth-*:同一支 handler、通行碼模式。valid 是現在有效的通行證,改掉它 = 過期或換過通行碼。 */
  shared.auth = { valid: "v1" };
  const passphraseAuth = { verifyToken: async (t) => (t === shared.auth.valid ? { ok: true } : { ok: false, reason: t ? "expired" : "no_token" }), setupRequired: async () => false,
    login: async (p) => (p === PASS ? { ok: true, token: shared.auth.valid, expires: Date.now() / 1000 + 9e5 } : { ok: false, fails: 1 }) };
  const locked = await S.start(0, { core: via, root: process.env.SITE_ROOT || ROOT, handler: { devBypass: false, passphraseAuth } });
  shared.authBase = `http://localhost:${locked.address().port}/`;
  for (const one of [server, locked]) one.prependListener("request", (req, res) => { if (/^\/(__clinical|$|\?)/.test(req.url)) return; const w = res.writeHead; res.writeHead = (code, h) => w.call(res, code, { ...h, "cache-control": "max-age=600" }); });
  shared.base = `http://localhost:${server.address().port}/`;
  shared.context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  let failed = 0;
  const run = async (name) => {
    const s = await site(shared, S, name.startsWith("auth-")), at = Date.now();
    try { const note = await SCENARIOS[name](s); same(s.errors, [], "頁面錯誤"); same(s.consoles.filter((c) => /Content.Security.Policy/i.test(c)), [], "被安全標頭誤擋"); console.log(`PASS ${name} ${((Date.now() - at) / 1000).toFixed(0)}s${note ? " — " + note : ""}`); }
    catch (e) { failed++; console.log(`FAIL ${name} — ${String(e.message).slice(0, 500)}`); }
    await s.close();
  };
  for (const name of names) await run(name);
  await browser.close(); server.close(); locked.close();
  console.log(failed ? `FAIL — ${failed} / ${names.length}` : `PASS — ${names.length} 個情境`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("FAIL " + e.message); process.exit(1); });
