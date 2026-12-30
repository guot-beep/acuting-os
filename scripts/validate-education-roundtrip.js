#!/usr/bin/env node
/* 衛教四個病例欄位(D41)在真的頁面上走一遍:每一條會存檔的路,走完都要一字不差。
 * 只用虛構病人;病例庫在記憶體(prototypes/clinic-flow/server.mjs)。要瀏覽器,不在 validate.yml。
 * 用法:PLAYWRIGHT_DIR=... CHROMIUM_EXE=... [OLD_ROOT=舊版網頁資料夾] node scripts/validate-education-roundtrip.js */
"use strict";
const path = require("path"), fs = require("fs"), url = require("url");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
const ROOT = path.join(__dirname, "..");
const D = "2026-12-24", V = "soap.demo";
const row = (key, state) => ({ key, state, asOf: D, visitId: V, source: "recorded", confirmedBy: "虛構醫師", reason: "虛構" });
const FILLED = {
  clinicalStates: [row("safety.pregnancy", "unknown"), row("safety.bleeding_tendency", "known_present")],
  functionalStatus: { mobilitySupport: "assisted", visionFormat: "large_print", handDexterity: "unknown", fallRisk: "present", thermalSensation: [{ site: "foot_left", state: "impaired", asOf: D }] },
  handoutPreference: { language: "zh-Hant", interpreterNeeded: "unknown" },
  foodPreference: { rules: ["halal"], cuisines: ["taiwanese"] },
};
const FIELDS = Object.keys(FILLED), WANT = JSON.stringify(FILLED);
const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " — " + String(detail).slice(0, 300)}`); };

(async () => {
  const mod = (f) => import(url.pathToFileURL(path.join(ROOT, "prototypes/clinic-flow", f)).href);
  const { start, memoryCore } = await mod("server.mjs"), { seed, cases } = await mod("seed.mjs");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXE || undefined });
  const servers = [];
  const open = async (core, root) => {
    const server = await start(0, { core, root }); servers.push(server);
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }), page = await context.newPage();
    page.said = []; page.answer = true;
    page.on("dialog", (d) => { page.said.push(d.message()); return page.answer ? d.accept() : d.dismiss(); });
    page.on("pageerror", (e) => page.said.push("ERROR " + e.message));
    page.on("popup", (w) => w.close().catch(() => {}));
    await page.goto(`http://localhost:${server.address().port}/#ws/cases`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof clinicalCases !== "undefined" && clinicalCases.length > 0, null, { timeout: 60000 });
    return page;
  };
  const stored = async (core) => { const { keys } = await core.snapshot(); const hit = Object.values(keys).map((v) => { try { return JSON.parse(v); } catch { return null; } }).find((v) => Array.isArray(v) ? v[0]?.soapNotes : Array.isArray(v?.cases)); return Array.isArray(hit) ? hit : hit.cases; };
  const four = (c) => JSON.stringify(Object.fromEntries(FIELDS.map((f) => [f, c?.[f]])));
  const kept = async (name, core) => { const c = (await stored(core)).find((x) => x.id === "demo-shoulder"); check(name, four(c) === WANT, four(c)); return c; };
  const importFile = async (page, data) => { page.said.length = 0; await page.setInputFiles("#importCasesFile", { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(typeof data === "string" ? data : JSON.stringify(data)) }); await page.waitForTimeout(700); };
  try {
    const core = memoryCore(seed({ todayVisits: false })), before = await stored(core), rev = await core.revision();
    const page = await open(core); await page.waitForTimeout(1500);
    check("只是打開網站,不會改寫病例庫", await core.revision() === rev && JSON.stringify(await stored(core)) === JSON.stringify(before), await core.revision());

    await page.evaluate((f) => { clinicalCases = clinicalCases.map((c) => c.id === "demo-shoulder" ? normalizeClinicalCase({ ...c, ...f }) : c); selectedCaseId = "demo-shoulder"; persistClinicalCases(); render(); }, FILLED);
    await kept("存進病例庫", core);
    const others = (await stored(core)).filter((c) => c.id !== "demo-shoulder");
    // 存檔會補上空欄位(main 也是);要查的是原本有的每一個值,一路往下比
    const gone = (a, b, at) => a && typeof a === "object" ? (Array.isArray(a) && a.length !== b?.length ? [at] : Object.keys(a).flatMap((k) => gone(a[k], b?.[k], at + "." + k))) : a === b ? [] : [at];
    const lost = others.flatMap((c) => gone(before.find((x) => x.id === c.id), c, c.id));
    check("其他病人原有的每一個值都沒有變", !lost.length, lost);
    check("其他病人的新欄位是空的(沒問過),沒有被猜成任何答案", others.every((c) => (c.clinicalStates || []).length === 0 && Object.values(c.functionalStatus || {}).every((v) => !v.length) && !c.handoutPreference?.language));

    await page.evaluate(() => { openCaseEditor(clinicalCases.find((c) => c.id === "demo-shoulder")); caseForm.elements.caseTitle.value = "Right shoulder pain edited"; caseForm.requestSubmit(); }); await page.waitForTimeout(400);
    const edited = await kept("編輯病例表單後存檔", core); check("　表單真的有存(標題變了)", edited.caseTitle === "Right shoulder pain edited", edited.caseTitle);

    let visits = edited.soapNotes.length;
    await page.evaluate(() => { selectedCaseId = "demo-shoulder"; openSoapEditor(); soapForm.elements.visitDate.value = localDateISO(); soapForm.elements.subjective.value = "Fictional visit"; soapForm.requestSubmit(); document.querySelector("[data-carry-confirm]")?.click(); }); await page.waitForTimeout(500);
    const soap = await kept("新增一診 SOAP", core); check("　真的多了一診", soap.soapNotes.length === visits + 1, `${visits} → ${soap.soapNotes.length}`);

    const noteId = soap.soapNotes.find((n) => n.subjective === "Fictional visit")?.id;
    await page.evaluate((id) => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); selectedCaseId = "demo-shoulder"; openAvsCheckout(id); document.querySelector("#avsFinalizeBtn").click(); }, noteId); await page.waitForTimeout(400);
    const avs = await kept("結帳定稿", core); check("　真的定稿了", avs.soapNotes.some((n) => (n.avsSnapshots || []).some((s) => s.status === "finalized")));
    await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));

    const doc = { schema: "acuting-visit-handoff-v1", items: [{ ref: "r1", patientCode: avs.patientCode, note: { visitDate: "2026-12-20", subjective: "Imported fictional visit" } }] };
    await page.setInputFiles("#importHandoffFile", { name: "handoff.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(doc)) });
    await page.locator("[data-ho-backup]").click(); await page.locator("[data-ho-apply]:not([disabled])").click(); await page.waitForTimeout(600);
    const handed = await kept("匯入就診交接", core); check("　交接真的進去了", handed.soapNotes.some((n) => n.subjective === "Imported fictional visit"), page.said);

    const waiting = page.waitForEvent("download"); await page.evaluate(() => document.querySelector("#exportCasesBtn").click());
    const backup = fs.readFileSync(await (await waiting).path(), "utf8"), exported = JSON.parse(backup);
    check("匯出的備份檔", four(exported.cases.find((c) => c.id === "demo-shoulder")) === WANT);

    const empty = memoryCore(seed({ todayVisits: false })), fresh = await open(empty);
    fresh.answer = true; const base = await stored(empty);
    await fresh.evaluate(() => { clinicalCases = clinicalCases.filter((c) => c.id !== "demo-shoulder"); persistClinicalCases(); }); await importFile(fresh, backup);
    await kept("備份在另一本病例庫合併匯入", empty);
    await fresh.evaluate(() => { let n = 0; window.confirm = () => n++ > 0; }); await importFile(fresh, backup);
    await kept("備份完整還原(整包覆蓋)", empty); check("　還原後病人數不變", (await stored(empty)).length === base.length);

    const strip = (d, change) => { const x = JSON.parse(d); x.cases = x.cases.map((c) => c.id === "demo-shoulder" ? change({ ...c }) : c); return x; };
    await importFile(page, strip(backup, (c) => { for (const f of FIELDS) delete c[f]; c.caseTitle = "OLD BACKUP"; return c; }));
    await kept("合併一份加欄位之前的舊備份:四個欄位還在", core); console.log("     畫面說:", JSON.stringify(page.said.at(-1) || "(沒有訊息)").slice(0, 160));
    await importFile(page, strip(backup, (c) => { c.clinicalStates = c.clinicalStates.slice(0, 1); return c; }));
    await kept("合併一份帳本被截短的備份:擋下", core); check("　有說為什麼", /truncated|截/.test(page.said.join()), page.said);
    await importFile(page, strip(backup, (c) => { c.functionalStatus = { mobilitySupport: "", visionFormat: "", handDexterity: "", fallRisk: "", thermalSensation: [] }; return c; }));
    await kept("合併一份「功能狀態還沒填」的備份:不把填過的洗掉", core);

    const again = await open(core); check("換一台裝置重新打開", four(await again.evaluate(() => clinicalCases.find((c) => c.id === "demo-shoulder"))) === WANT);
    check("過程沒有程式錯誤", ![page, fresh, again].some((p) => p.said.some((m) => m.startsWith("ERROR"))), page.said);

    if (process.env.OLD_ROOT) {
      const old = await open(core, path.resolve(process.env.OLD_ROOT)); old.said.length = 0;
      await old.evaluate(() => { openCaseEditor(clinicalCases.find((c) => c.id === "demo-headache")); caseForm.elements.caseTitle.value = "Edited in old page"; caseForm.requestSubmit(); }); await old.waitForTimeout(600);
      await kept("舊版網頁還開著,改了另一位病人並存檔:四個欄位還在", core);
      check("　舊版網頁有被擋下,並請她重新載入", old.said.some((m) => /拒絕寫入[\s\S]*已備份[\s\S]*重新載入/.test(m)), old.said);
      check("　她剛改的內容有備份", Object.values((await core.snapshot()).keys).some((v) => v.includes("Edited in old page")));
    } else console.log("skip 新舊版同時開著(沒有給 OLD_ROOT)");
  } catch (e) { check("跑到一半停下", false, e.message); }
  finally { await browser.close(); servers.forEach((s) => { s.close(); s.closeAllConnections?.(); }); }
  const bad = results.filter((x) => !x).length;
  console.log(bad ? `FAIL education-roundtrip: ${bad}/${results.length}` : `PASS education-roundtrip: ${results.length}/${results.length}`); process.exit(bad ? 1 : 0);
})();
