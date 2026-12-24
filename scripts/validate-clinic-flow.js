#!/usr/bin/env node
/* 同一班四位虛構病人,把「現在的流程」跟「精簡流程原型」各走一遍:排班 → 看四位 → 匯入 → 結帳。
 * 數點擊、換頁、確認視窗,並查安全沒有變少:四位都真的定稿、列印內容照樣過自檢、取消確認就什麼都不發生。
 * 用法:PLAYWRIGHT_DIR=... CHROMIUM_EXE=... node scripts/validate-clinic-flow.js [out.json]
 * 需要瀏覽器,不在 validate.yml 裡;不碰雲端與真實病例(prototypes/clinic-flow/server.mjs 的記憶體病例庫)。 */
"use strict";
const path = require("path"), fs = require("fs");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
const ROOT = path.join(__dirname, "..");
const problems = [];
const need = (ok, what) => { if (!ok) problems.push(what); };
// 系統視窗裡的點擊程式點不到,照實際要按幾下加上去(兩種流程一樣):選檔 2、系統列印 1、關列印頁 1。
const SYSTEM = { file: 2, print: 2 };

async function shift(browser, S, short, width, cancelFirst = false) {
  const server = await S.server.start(0, { todayVisits: false, scheduled: false });
  const base = `http://localhost:${server.address().port}/${short ? "?flow=short" : ""}`;
  const context = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
  await context.addInitScript(() => { window.print = () => {}; });
  const page = await context.newPage();
  const n = { clicks: 0, system: 0, confirms: 0, jumps: 0, prints: 0 }, part = {}, errors = [];
  let answer = true, last = "";
  page.on("dialog", (d) => { if (d.type() === "confirm") n.confirms++; else errors.push("alert " + d.message().slice(0, 80)); return answer ? d.accept() : d.dismiss(); });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("popup", async (w) => { n.prints++; last = await w.content().catch(() => ""); await w.close().catch(() => {}); });
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) n.jumps++; });
  const click = async (sel) => { const at = page.locator(sel).filter({ visible: true }).first(); await at.click({ timeout: 20000 }); n.clicks++; await page.waitForTimeout(60); };
  const printed = async (count) => { for (let t = 0; n.prints < count && t < 200; t++) await page.waitForTimeout(100); };
  const openWorkspace = async (hash) => { await click("#fabMenu"); await page.waitForTimeout(400); await click(`.workspace-nav a[href="${hash}"]`); await page.waitForFunction((h) => location.hash === h, hash, { timeout: 5000 }); await page.waitForTimeout(150); };
  // 手機沒有班表清單:下一位用 ›,跳著選要開下拉再點(2 下)。
  const choose = async (id) => {
    const at = page.locator(`[data-ps-select="${id}"]`).filter({ visible: true }).first();
    if (await at.count()) { await at.click({ timeout: 20000 }); n.clicks++; } else { await page.selectOption("#psPatientSelect", id, { timeout: 20000 }); n.clicks += 2; }
    await page.waitForTimeout(60);
  };
  const mark = (name) => { const seen = Object.values(part).reduce((a, x) => a + x, 0); part[name] = n.clicks + n.system - seen; };
  try {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('.home-start[href="#ws/preshift"]', { timeout: 60000 });
    n.jumps = 0;
    // 1 排班
    await click('.home-start[href="#ws/preshift"]');
    if (!short) { await click(".ps-manage > summary"); await click(".ps-import > summary"); }
    await click("#psImpText");
    await page.evaluate((text) => { const a = document.querySelector("#psImpText"); a.value = text; a.dispatchEvent(new Event("input", { bubbles: true })); a.dispatchEvent(new Event("paste", { bubbles: true })); }, S.seed.pasteText());
    await page.waitForTimeout(100);
    if (!short) await click("#psImpPreview");
    await click("#psImpApply");
    mark("schedule");
    // 2 看四位
    const rosterIds = await page.evaluate(() => [...new Set([...document.querySelectorAll("[data-ps-entry]")].map((x) => x.dataset.psEntry))]);
    need(rosterIds.length === 4, `排班後要有 4 位,實得 ${rosterIds.length}`);
    for (const id of rosterIds.slice(1)) await choose(id);
    mark("read");
    // 3 匯入四診
    const items = S.seed.cases().map((c, i) => ({ ref: `r${i + 1}`, patientCode: c.patientCode, note: Object.fromEntries(Object.entries(c.soapNotes[0]).filter(([k]) => k !== "id" && k !== "visitNumber")) }));
    const file = { name: "practice-handoff.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ schema: "acuting-visit-handoff-v1", items })) };
    if (short) { const chooser = page.waitForEvent("filechooser"); await click("[data-flow-import]"); await (await chooser).setFiles(file); }
    else { await openWorkspace("#ws/cases"); await click("#caseMoreMenu > summary"); const chooser = page.waitForEvent("filechooser"); await click("label:has(#importHandoffFile)"); await (await chooser).setFiles(file); }
    n.system += SYSTEM.file;
    await page.waitForSelector("[data-ho-backup]", { timeout: 20000 });
    await click("[data-ho-backup]"); await click("[data-ho-apply]:not([disabled])");
    await page.waitForFunction(() => clinicalCases.every((c) => c.soapNotes.some((v) => v.visitDate === localDateISO())), null, { timeout: 20000 });
    mark("import");
    // 病歷卡:醫囑、下次追問、留針、針數都要印;用穴的 Set 分行要留著;SJ 寫法要連得到卡
    if (!short) {
      const soap = await page.evaluate(() => { selectedCaseId = "demo-shoulder"; renderClinicalCases(); const el = document.querySelector("#soap-demo-shoulder-2"); for (let d = el; d; d = d.parentElement) if (d.matches("details")) d.open = true; return { text: el.innerText, links: [...el.querySelectorAll(".note-term-link")].map((a) => a.getAttribute("href")) }; });
      for (const t of ["Pendulum exercise twice daily", "Ask about INR date", "35 min"]) need(soap.text.includes(t), "病歷卡沒印:" + t);
      need(/SJ5 R\s*\n\s*Set 2/.test(soap.text), "用穴的分組換行不見了"); need(soap.links.includes("#point/TE5"), "SJ5 沒有連到 TE5 卡");
    }
    // 4 每位打勾 + 結帳
    for (const [i, id] of rosterIds.entries()) {
      const caseId = S.seed.cases()[i].id;
      if (short) { if (i === 0) await openWorkspace("#ws/preshift"); }
      else await openWorkspace("#ws/preshift");
      await choose(id);
      const card = `[data-ps-entry="${id}"]`;
      if (short) {
        const before = page.url();
        await click(`${card} [data-ps-edit-visit] + [data-flow]`);
        if (cancelFirst && i === 0) {
          answer = false; await page.click("#avsFinalizeBtn + [data-flow]"); answer = true;
          const state = await page.evaluate((a) => ({ done: document.querySelector(`${a} [data-ps-done]`).checked, final: clinicalCases.find((c) => c.id === selectedCaseId).soapNotes.some((v) => (v.avsSnapshots || []).some((s) => s.status === "finalized")) }), card);
          need(!state.done && !state.final && n.prints === 0, "按取消之後不能定稿、打勾或列印:" + JSON.stringify(state));
        }
        await click("#avsFinalizeBtn + [data-flow]");
        await printed(i + 1); n.system += SYSTEM.print;
        await click("#closeAvsCheckout");
        need(page.url() === before, "精簡流程結帳後要留在診前單");
        if (cancelFirst) break;
      } else {
        await click(`${card} .ps-check span`);
        await click(`${card} [data-ps-open]`);
        await page.waitForTimeout(150);
        const visit = await page.evaluate((c) => clinicalCases.find((x) => x.id === c).soapNotes.find((v) => v.visitDate === localDateISO()).id, caseId);
        const pay = page.locator(`[data-checkout-soap="${visit}"]`);
        if (!await pay.filter({ visible: true }).count()) { await page.locator(`#soap-${visit} summary, details:has([data-checkout-soap="${visit}"]) > summary`).filter({ visible: true }).last().click(); n.clicks++; }
        await click(`[data-checkout-soap="${visit}"]`);
        await click("#avsFinalizeBtn"); await click("#avsCheckoutBody [data-avs-print]");
        await printed(i + 1); n.system += SYSTEM.print;
        await click("#closeAvsCheckout");
      }
    }
    mark("checkout");
    const end = await page.evaluate(() => ({ finals: clinicalCases.filter((c) => c.soapNotes.some((v) => (v.avsSnapshots || []).some((s) => s.status === "finalized"))).length,
      done: Object.values(JSON.parse(AcuTingClinicalBackend.readKey("acuting-preshift-v1")).days)[0].entries.filter((e) => e.done).length, overflow: document.documentElement.scrollWidth > innerWidth }));
    const expect = cancelFirst ? 1 : 4;
    need(end.finals === expect && end.done === expect && n.prints === expect, `定稿 / 打勾 / 列印都要 ${expect}:${JSON.stringify({ ...end, prints: n.prints })}`);
    need(!end.overflow, `${width} 寬畫面橫向溢出`);
    need(/呼吸困難|911|就醫/.test(last), "列印內容要有就醫警訊");
    need(!/drug\.|modality\.|formula\./.test(last), "列印內容不能有內部代號");
  } catch (e) { problems.push(`${short ? "short" : "now"} ${width}: ${e.message.replace(/\u001b\[\d+m/g, "").split("\n").slice(0, 14).join(" | ")}`); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${short ? "short" : "now"}-${width}.png` }); }
  finally { await context.close(); server.close(); }
  need(!errors.length, `畫面錯誤:${errors.slice(0, 3)}`);
  return { flow: short ? "short" : "now", width, clicks: n.clicks + n.system, inPage: n.clicks, confirms: n.confirms, pageJumps: n.jumps, prints: n.prints, part };
}

(async () => {
  const url = (f) => require("url").pathToFileURL(path.join(ROOT, "prototypes/clinic-flow", f)).href;
  const S = { server: await import(url("server.mjs")), seed: await import(url("seed.mjs")) };
  need(!fs.readFileSync(path.join(ROOT, "index.html"), "utf8").includes("clinic-flow"), "正式的 index.html 不可以載入原型");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXE || undefined });
  try {
    const rows = await Promise.all([[false, 1280], [true, 1280], [false, 390], [true, 390], [true, 1280, true]].map((a) => shift(browser, S, ...a)));
    rows.slice(0, 4).forEach((r) => console.log(JSON.stringify(r)));
    if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(rows.slice(0, 4), null, 1));
  } finally { await browser.close(); }
  problems.forEach((p) => console.log("FAIL", p));
  console.log(problems.length ? `FAIL validate-clinic-flow: ${problems.length}` : "PASS validate-clinic-flow");
  process.exit(problems.length ? 1 : 0);
})();
