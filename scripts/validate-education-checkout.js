#!/usr/bin/env node
/* 結帳時選衛教並列印。頁面是正式的 index.html,用練習站開;虛構病例,在記憶體裡。
 * 用法:PLAYWRIGHT_DIR=... CHROMIUM_EXE=... node scripts/validate-education-checkout.js [截圖資料夾]
 * 需要瀏覽器,不在 validate.yml 裡;不碰雲端與真實病例。 */
"use strict";
const path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
const shots = process.argv[2];
const results = [];
const E = ".avs-co-edu", act = (a, v) => `${E} [data-act="${a}"]${v === undefined ? "" : `[data-value="${v}"]`}`;

async function desk(browser, S, width, mode, run, name) {
  const server = await S.start(0);
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.addInitScript((m) => { window.print = () => {}; localStorage.setItem("acuting-content-mode-v1", m); }, mode);
  const page = await context.newPage(), errors = [], docs = [], alerts = [];
  const ok = (what, pass) => { results.push([`${name} ${what}`, Boolean(pass)]); };
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && /衛教/.test(m.text())) errors.push(m.text()); });
  page.on("dialog", (d) => { if (d.type() === "alert") alerts.push(d.message()); return d.accept(); });
  page.on("popup", async (w) => { await w.waitForLoadState().catch(() => {}); docs.push(await w.content().catch(() => "")); if (shots) require("fs").writeFileSync(path.join(shots, `doc-${name}-${docs.length}.html`), docs[docs.length - 1]); if (shots && docs.length === 1) { try { await w.setViewportSize({ width: 900, height: 1200 }); await w.screenshot({ path: path.join(shots, `print-${name}.png`), fullPage: true }); } catch { /* 視窗已關 */ } } await w.close().catch(() => {}); });
  const t = {
    page, ok, docs, alerts,
    open: async (id) => {
      await page.evaluate(([c]) => { selectedCaseId = c; openAvsCheckout(clinicalCases.find((x) => x.id === c).soapNotes[0].id); }, [id]);
      if (!(await page.locator(`${E} > details[open]`).count())) await page.click(`${E} > details > summary`);
    },
    click: (sel) => page.locator(sel).first().click({ timeout: 20000 }),
    status: () => page.textContent(`${E} [data-edu-status]`),
    draft: () => page.evaluate(() => avsWorkingDraft && avsWorkingDraft.education || null),
    lang: async (a, b = "") => { await page.selectOption(act("primary"), a); if (b) await page.selectOption(act("secondary"), b); },
    print: async () => { const n = docs.length; await page.evaluate(() => (document.querySelector("[data-ps-finalize-print]") || document.querySelector("#avsFinalizeBtn")).click()); for (let i = 0; docs.length === n && i < 60; i++) await page.waitForTimeout(100); return docs[docs.length - 1] || ""; },
    shot: (n) => (shots ? page.screenshot({ path: path.join(shots, `${name}-${n}.png`) }) : null),
    saved: (id) => page.evaluate((c) => clinicalCases.find((x) => x.id === c).soapNotes[0].avsSnapshots || [], id),
  };
  try {
    await page.goto(`http://localhost:${server.address().port}/#ws/preshift`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await page.waitForFunction(() => window.AcuTingPatientEducation && typeof clinicalCases !== "undefined" && clinicalCases.length === 4 && document.querySelector("[data-ps-entry]"), null, { timeout: 90000 });
    await run(t);
    ok("沒有程式錯誤", !errors.length);
    if (errors.length) console.log(name, errors);
  } catch (e) { results.push([`${name} 跑完`, false]); console.log(name, String(e.message).slice(0, 500)); await t.shot("fail"); }
  finally { await context.close(); server.close(); }
}

async function headache(t) {
  const { page, ok } = t;
  await t.open("demo-headache");
  ok("打開時不印、不預選", /不印/.test(await t.status()) && !(await t.draft()));
  ok("警訊沒問完看不到建議", !(await page.locator(act("select")).count()) && !(await page.locator(act("module")).count()));
  ok("列出警訊", await page.locator(act("flag")).count() >= 5);
  await t.shot("1-ask");
  await t.click(act("screenNone"));
  await t.click(act("module", "edu.headache_migraine"));
  await t.click(act("select", "edu.headache_migraine.trigger_diary"));
  ok("冷敷要先問冷熱感覺", await page.locator(act("select", "edu.headache_migraine.cool_compress")).isDisabled());
  ok("語言沒選不印", /還沒選完/.test(await t.status()) && !(await t.draft()));
  await t.lang("zh-Hant", "en");
  ok("選完會印", /會一起印/.test(await t.status()));
  const rec = await t.draft();
  ok("草稿記下主題、條目、語言", rec && rec.moduleId === "edu.headache_migraine" && rec.actionIds.length === 1 && rec.locales.join() === "zh-Hant,en" && rec.layout === "a4");
  await t.shot("2-ready");
  await page.locator("#avsAddCustomBtn").click(); await page.locator("[data-avs-custom-remove]").click();
  ok("改別的欄位不會弄丟選擇", (await t.draft())?.moduleId === "edu.headache_migraine" && /會一起印/.test(await t.status()));
  await page.locator("#avsRegenBtn").click();
  ok("重新產生也不會弄丟", (await t.draft())?.moduleId === "edu.headache_migraine");
  const doc = await t.print();
  ok("診後摘要與講義一起出來", /診後照護指示/.test(doc) && /data-handout/.test(doc) && /當天看不到醫生，請去急診/.test(doc) && /If you cannot see a doctor that day/.test(doc));
  ok("「上面」的急診警訊真的在上面", doc.indexOf('class="pe-tier pe-tier--emergency') > 0 && doc.indexOf('class="pe-tier pe-tier--emergency') < doc.indexOf('class="pe-safety"'));
  ok("講義從新的一頁開始", /break-before:\s*page/.test(doc));
  ok("病人文件沒有內部代碼", !/edu\.|cond\.|rf\./.test(doc.replace(/<style>[\s\S]*?<\/style>/g, "")));
  const snap = (await t.saved("demo-headache")).find((s) => s.status === "finalized");
  ok("定稿存了同一份紀錄", snap && JSON.stringify(snap.education) === JSON.stringify(rec));
  ok("定稿後畫面寫著附了講義", /偏頭痛|頭痛/.test(await page.textContent("p.avs-co-edu")));
  await page.locator(`[data-avs-print="${snap.id}"]`).first().click(); await page.waitForTimeout(700);
  const body = (d) => d.slice(d.indexOf("data-handout"), d.lastIndexOf("</div>"));
  ok("重印一字不差", t.docs.length === 2 && body(t.docs[1]) === body(doc));
  const text = await page.evaluate((id) => { const { kase, note } = avsCheckoutContext(); return avsRenderTextChecked(note.avsSnapshots.find((s) => s.id === id), kase, note); }, snap.id);
  ok("複製文字也有講義", /■ /.test(text) && /【立即就醫】/.test(text) && /Get emergency help now/.test(text));
  const changed = await page.evaluate((id) => { const { kase, note } = avsCheckoutContext(), s = structuredClone(note.avsSnapshots.find((x) => x.id === id)); s.education.moduleHash = "old"; return avsRenderChecked(s, kase, note); }, snap.id);
  ok("內容改過版就不重印,而且說明原因", !/data-handout/.test(changed) && t.alerts.some((a) => /改過版/.test(a)));
}
async function back(t) {
  const { page, ok } = t;
  await t.open("demo-new");
  await t.click(act("screenNone")); await t.click(act("module", "edu.low_back_pain"));
  ok("兩條都要先問", await page.locator(`${act("select")}:disabled`).count() === 2);
  await t.click(`${act("answer", "impaired")}[data-key="functional.thermalSensation"]`);
  ok("冷熱感覺減退,熱敷仍擋著", await page.locator(act("select", "edu.low_back_pain.superficial_heat")).isDisabled());
  await t.click(`${act("answer", "intact")}[data-key="functional.thermalSensation"]`);
  await t.click(act("select", "edu.low_back_pain.superficial_heat")); await t.lang("en");
  await t.click(`${E} button[data-act="layout"][data-value="large"]`);
  ok("選完會印", (await t.draft())?.layout === "large");
  await t.shot("2-ready");
  await t.click(`${act("answer", "impaired")}[data-key="functional.thermalSensation"]`);
  ok("改成減退,講義當場拿掉", !(await t.draft()) && /還沒選完|不印/.test(await t.status()));
  await t.click(`${act("answer", "intact")}[data-key="functional.thermalSensation"]`);
  ok("改回正常,又會印", Boolean(await t.draft()));
  const flag = page.locator(act("flag")).filter({ hasText: /急/ }).first();
  await (await flag.count() ? flag : page.locator(act("flag")).first()).click();
  ok("有警訊,整塊收起、草稿拿掉", !(await t.draft()) && !(await page.locator(act("select")).count()) && await page.locator(`${E} .pe-stop`).count() === 1);
  await t.shot("3-stop");
  const doc = await t.print();
  ok("有警訊時診後摘要照印、沒有講義", /診後照護指示/.test(doc) && !/data-handout/.test(doc));
}
async function manual(t) {
  const { page, ok } = t;
  await t.open("demo-insomnia");
  ok("沒有對應主題會說明", /沒有連到衛教主題/.test(await page.textContent(E)) && !(await page.locator(act("screenNone")).count()));
  await page.selectOption("[data-edu-pick]", "edu.dysmenorrhea");
  ok("自己挑的也要先問警訊", await page.locator(act("screenNone")).count() === 1 && !(await page.locator(act("select")).count()) && !(await t.draft()));
  await t.click(act("flag", "other"));
  ok("沒列出的警訊也擋", !(await page.locator(act("select")).count()));
  await t.click(act("flag", "other"));
  ok("取消警訊不等於問過了沒有", !(await page.locator(act("select")).count()));
  await t.click(act("screenNone"));
  await t.click(act("select", "edu.dysmenorrhea.gentle_exercise")); await t.lang("zh-Hant");
  ok("選完會印", Boolean(await t.draft()));
  const links = await page.evaluate(() => JSON.stringify([clinicalCases.find((c) => c.id === "demo-insomnia").soapNotes[0].symptomLinks, clinicalCases.find((c) => c.id === "demo-insomnia").soapNotes[0].westernConditionLinks]));
  ok("自己挑的不寫進病歷診斷", links === "[[],[]]");
  await page.locator("#avsSaveDraftBtn").click();
  await page.waitForTimeout(600); await page.reload({ waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => window.AcuTingPatientEducation && clinicalCases.length === 4, null, { timeout: 90000 });
  await t.open("demo-insomnia");
  ok("重新整理後要重新確認,不會靜靜地印", !(await t.draft()) && /請重新確認/.test(await page.textContent(E)));
  const doc = await t.print();
  ok("沒再選就只印診後摘要", /診後照護指示/.test(doc) && !/data-handout/.test(doc));
}
async function guards(t) {
  const { page, ok } = t;
  await page.evaluate(() => { window.ACUTING_PATIENT_EDUCATION.modules.find((m) => m.id === "edu.headache_migraine").review_due_at = "2026-01-01"; });
  await t.open("demo-headache");
  ok("過了複審日:不列、不能挑,而且說明", !(await page.locator(act("screenNone")).count()) && !(await page.locator('[data-edu-pick] option[value="edu.headache_migraine"]').count()) && await page.locator("[data-edu-pick] option").count() >= 3 && /過了複審日/.test(await page.textContent(E)));
  await page.evaluate(() => { document.querySelector("#avsCheckoutDialog").close(); window.ACUTING_KNOWLEDGE.redFlagRegistry.records = []; selectedCaseId = "demo-new"; openAvsCheckout(clinicalCases.find((x) => x.id === "demo-new").soapNotes[0].id); });
  ok("警訊清單沒載到就不開衛教", /警訊清單沒有載入/.test(await page.textContent(E)) && !(await page.locator(`${E} button, ${E} select`).count()) && !(await t.draft()));
  const doc = await t.print();
  ok("這時診後摘要照印", /診後照護指示/.test(doc) && !/data-handout/.test(doc));
}
async function english(t) {
  const { page, ok } = t;
  await t.open("demo-headache");
  await t.click(act("screenNone")); await t.click(act("module", "edu.headache_migraine")); await t.click(act("select", "edu.headache_migraine.trigger_diary")); await t.lang("en");
  const left = await page.evaluate(() => { const e = document.querySelector(".avs-co-edu").cloneNode(true); e.querySelectorAll("option,script").forEach((x) => x.remove()); return (e.textContent.replace(/日本語|简体中文|繁體中文/g, "").match(/[㐀-鿿]+/g) || []); });
  ok("英文畫面沒有中文", !left.length); if (left.length) console.log(left.slice(0, 10));
  ok("沒有橫向捲動", await page.evaluate(() => { const d = document.querySelector("#avsCheckoutDialog"); return d.scrollWidth <= d.clientWidth + 1; }));
  const small = await page.evaluate(() => [...document.querySelectorAll(".avs-co-edu button, .avs-co-edu select, .avs-co-edu > details > summary")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).length);
  ok("按鈕夠大", small === 0);
  await page.locator(act("select")).first().scrollIntoViewIfNeeded(); await t.shot("2-ready");
}
/* 整個結帳視窗的英文:草稿、確認視窗、定稿、更正。中文只准出現在會原樣印給病人的格子(建議文字、用藥名稱)。 */
async function wholeEnglish(t) {
  const { page, ok } = t;
  const left = () => page.evaluate(() => { const e = document.querySelector("#avsCheckoutDialog").cloneNode(true); e.querySelectorAll("textarea, .avs-co-med-table td, .avs-co-sources a, [data-edu-app] option").forEach((x) => x.remove());
    const attrs = [...e.querySelectorAll("[placeholder],[title],[aria-label]")].map((x) => [x.placeholder, x.title, x.getAttribute("aria-label")].join(" ")).join(" "); return ((e.textContent + " " + attrs).match(/.{0,20}[一-鿿]+.{0,10}/g) || []); });
  const clean = async (what) => { const l = await left(); ok(what + "沒有中文", !l.length); if (l.length) console.log(what, l.slice(0, 12)); };
  const said = []; page.on("dialog", (d) => said.push(d.message()));
  await page.evaluate(() => { const c = clinicalCases.find((x) => x.id === "demo-shoulder"), n = c.soapNotes[0], row = (x) => ({ id: "e" + Math.random(), agentId: "", nameText: "", doseText: "", frequencyText: "", events: [], ...x });
    c.safetyFlags = ["no anticoagulants", "something nobody has a rule for"]; c.allergies = "aspirin"; n.modalitiesPerformed = []; n.modalities = "cupping"; n.outcomeMetrics = [{ metricId: "metric.pain_score", value: 4 }];
    c.agentExposures = [row({ agentId: "drug.warfarin", status: "current" }), row({ nameText: "Test herb", status: "unknown" }), row({ agentId: "herb.not_real", status: "current" })]; });
  await t.open("demo-shoulder");
  await clean("草稿");
  const text = await page.textContent("#avsCheckoutBody");
  ok("安全確認是英文,而且抗凝血的矛盾還在", /Conflicting records.{0,4}Warfarin \(anticoagulant\)/.test(text) && /Aspirin.*allergy on record/.test(text) && /No matching rule/.test(text));
  ok("說明病人文件印中文", /patient document prints in Chinese/.test(text));
  ok("療法與觀察題用英文", /Cupping/.test(text) && /inferred from free text/.test(text));
  const zhCount = await page.evaluate(() => { const { kase, note } = avsCheckoutContext(); return [AcuTingAVS.describeSafety(AcuTingAVS.assessSafety({ kase, note, drugs: avsDrugRecords() })).length, document.querySelectorAll("[data-avs-safety]").length]; });
  ok("安全確認一條不少", zhCount[0] > 2 && zhCount[0] === zhCount[1]);
  ok("沒有橫向捲動", await page.evaluate(() => { const d = document.querySelector("#avsCheckoutDialog"); return d.scrollWidth <= d.clientWidth + 1; }));
  await page.evaluate(() => { document.querySelector("#avsSafetyReview").scrollIntoView(); }); await t.shot("1-top");
  await page.locator("[data-avs-followup]").scrollIntoViewIfNeeded(); await t.shot("2-lower");
  await page.locator("#avsAddCustomBtn").click(); await clean("加自訂指示");
  await page.locator("[data-avs-why]").first().click(); await clean("打開為什麼");
  await page.locator("[data-avs-custom-remove]").click(); await page.locator("#avsRegenBtn").click();
  await page.locator("#avsSaveDraftBtn").click(); await clean("存草稿後");
  const doc = await t.print();
  ok("病人文件仍是中文、一樣印得出來", /診後照護指示/.test(doc) && /拔罐/.test(doc) && !/Cupping|Conflicting/.test(doc));
  await clean("定稿後"); await t.shot("3-final");
  await page.locator("#avsCorrectionBtn").click(); await clean("更正草稿"); await page.locator("#avsDiscardBtn, #avsSaveDraftBtn").first().click();
  ok("確認視窗都是英文", said.length >= 3 && !said.some((m) => /[一-鿿]/.test(m))); if (said.some((m) => /[一-鿿]/.test(m))) console.log(said);
}
(async () => {
  const S = await import("../prototypes/clinic-flow/server.mjs");
  const browser = await chromium.launch(process.env.CHROMIUM_EXE ? { executablePath: process.env.CHROMIUM_EXE } : {});
  try {
    const only = (process.env.ONLY || "").split(",").filter(Boolean);   // 電腦忙的時候可以分批
    const flows = [[1280, "bilingual", headache, "headache"], [390, "bilingual", back, "back-phone"], [1280, "bilingual", manual, "manual"], [390, "english", english, "english-phone"], [1280, "bilingual", guards, "guards"], [1280, "english", wholeEnglish, "whole-english"], [390, "english", wholeEnglish, "whole-english-phone"]].filter((x) => !only.length || only.includes(x[3]));
    await Promise.all([0, 1].map(async () => { while (flows.length) { const [w, m, run, n] = flows.shift(); await desk(browser, S, w, m, run, n); } }));
  } finally { await browser.close(); }
  const bad = results.filter((r) => !r[1]);
  bad.forEach((r) => console.log("FAIL", r[0]));
  console.log(`${bad.length || !results.length ? "FAIL" : "PASS"} education-checkout: ${results.length - bad.length}/${results.length}`);
  process.exit(bad.length || !results.length ? 1 : 0);
})();
