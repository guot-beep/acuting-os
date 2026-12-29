#!/usr/bin/env node
/* bench-ui.js — 效能基準:同一台機器、同一輪裡交錯量一份或兩份 dist/,給中位數。
 *
 * 為什麼交錯:這台電腦同時開著好幾個視窗,隔十分鐘再量,差的常常是機器不是程式。
 * A、B 兩份輪流量,忙的時候兩邊一起忙;只看同一次執行裡的 A 對 B,不要拿不同次執行的數字相減。
 *
 * 量六件事(Ting 2026-12-29 整改方案 D):首頁載入、搜尋、切換工作區、病例返回、學習進度、衛教渲染。
 * 每一項都先確認畫面真的畫出來(字數或筆數),畫不出來就 FAIL,不把空白頁當成很快。
 * 病例是虛構的,只在分頁記憶體裡;/__clinical/ 一律 404,外部網路全擋。
 *
 * 用法:node scripts/build-site.js
 *       PLAYWRIGHT_DIR=<playwright-core> [CHROMIUM_EXE=<瀏覽器>] node scripts/bench-ui.js [A=dist] [B=另一份 dist] [--rounds 5] [--json 檔名]
 * 需要瀏覽器,不在 validate.yml。這支只量,不設門檻。 */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), zlib = require("zlib");
const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf(name); if (i < 0) return dflt; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const ROUNDS = Number(opt("--rounds", 5)), JSON_OUT = opt("--json", "");
const roots = (argv.length ? argv : ["dist"]).map((p) => path.resolve(p));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
if (!(ROUNDS >= 1) || roots.length > 2) { console.error("用法錯誤:--rounds 要 ≥ 1,最多兩份 dist"); process.exit(2); }
for (const r of roots) if (!fs.existsSync(path.join(r, "index.html"))) { console.error(`FAIL ${r} 沒有 index.html`); process.exit(2); }

const serve = (root) => new Promise((ok) => {
  const s = http.createServer((req, res) => {
    let rel; try { rel = decodeURIComponent(req.url.split("?")[0]); } catch (_) { rel = "/__bad"; }
    const file = path.join(root, rel === "/" ? "index.html" : rel);
    if (rel.startsWith("/__clinical") || !file.startsWith(root + path.sep)) { res.writeHead(404); return res.end(); }
    fs.readFile(file, (err, buf) => { res.writeHead(err ? 404 : 200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" }); res.end(err ? "" : buf); });
  }).listen(0, "127.0.0.1", () => ok(s));
});

/* 首頁會下載的東西:index.html 直接引用的本地 js/css。gzip 只是估計(線上用什麼壓縮由 Cloudflare 決定)。 */
function payload(root) {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const refs = [...html.matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="((?!https?:)[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  let raw = 0, gz = 0, code = 0;
  for (const r of new Set(refs)) { const b = fs.readFileSync(path.join(root, r)); raw += b.length; gz += zlib.gzipSync(b, { level: 6 }).length; if (!r.startsWith("data/")) code += b.length; }
  return { files: new Set(refs).size, rawMB: +(raw / 1048576).toFixed(2), gzipMB: +(gz / 1048576).toFixed(2), codeMB: +(code / 1048576).toFixed(2) };
}

// 打字情境:每一個前綴都是一次真的重畫(畫面上的 110ms debounce 不算在內)。
const TYPED = ["太衝", "失眠", "桂枝湯", "huang qi", "blood def", "warfarin", "zzzz"];
const WORKSPACES = ["acu", "channels", "formula", "herb", "pharm", "symptom", "condition", "comparison", "cases", "learn", "quality"];

async function measure(browser, base) {
  const out = {};
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  try {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    page.on("dialog", (d) => d.dismiss());
    await page.route("**/*", (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
    await page.goto(base + "#ws/home", { waitUntil: "load" });
    Object.assign(out, await page.evaluate(() => {
      const n = performance.getEntriesByType("navigation")[0];
      return { "首頁 DOMContentLoaded": n.domContentLoadedEventEnd, "首頁 load": n.loadEventEnd };
    }));
    await page.waitForTimeout(300);

    const search = await page.evaluate((words) => {
      const box = document.querySelector("#globalResults"), all = []; let first = 0, rows = 0;
      for (const w of words) for (let i = 1; i <= w.length; i++) {
        const t = performance.now(); renderGlobalResults(w.slice(0, i)); const ms = performance.now() - t;
        if (!all.length) first = ms;
        all.push(ms); rows += box.querySelectorAll(".gr-item").length;
      }
      clearGlobalResults();
      const s = all.slice(1).sort((a, b) => a - b);
      return { first, med: s[Math.floor(s.length / 2)], p95: s[Math.floor(s.length * 0.95)], rows, n: all.length };
    }, TYPED);
    if (search.rows < 50) throw new Error(`搜尋只畫出 ${search.rows} 列,量到的不是真的搜尋`);
    out["搜尋 第一個字"] = search.first; out["搜尋 每個字(中位)"] = search.med; out["搜尋 每個字(p95)"] = search.p95;

    // 換 hash → 路由跑完 → 強制排版。用 rAF 會多算最多一格(16.7ms),所以量到 layout 為止。
    const go = (hash) => page.evaluate(async (h) => {
      const t = performance.now();
      await new Promise((ok) => { addEventListener("hashchange", () => setTimeout(ok, 0), { once: true }); location.hash = h; });
      void document.body.offsetHeight;
      const ms = performance.now() - t, ws = document.body.dataset.activeWs;   // 先停錶,再讀畫面文字確認有畫出來
      const shown = [...document.querySelectorAll(`section[data-workspace="${ws}"]`)].filter((e) => !e.hidden).map((e) => e.innerText.length).reduce((a, b) => a + b, 0);
      return { ms, ws, shown };
    }, hash);
    let sum = 0, worst = 0;
    for (const w of WORKSPACES) {
      const r = await go("#ws/" + w);
      if (r.ws !== w || r.shown < 20) throw new Error(`工作區 ${w} 沒畫出來(${r.ws}, ${r.shown} 字)`);
      sum += r.ms; worst = Math.max(worst, r.ms); out["  → " + w] = r.ms;
    }
    out["切換工作區(平均)"] = sum / WORKSPACES.length; out["切換工作區(最慢)"] = worst;

    await go("#ws/home");
    const study = await go("#ws/study");
    if (study.shown < 200) throw new Error(`學習中心只有 ${study.shown} 字`);
    out["學習進度"] = study.ms;

    // 病例 → 看一張穴位卡 → 上一頁。30 位虛構病人、每位 4 診。
    await page.evaluate(() => {
      clinicalCases = Array.from({ length: 30 }, (_, i) => normalizeClinicalCase({
        id: `bench-${i}`, patientCode: `FX-BENCH-${i}`, caseTitle: `Synthetic ${i}`, chiefComplaint: "Synthetic complaint", historyPresent: "Synthetic history",
        soapNotes: Array.from({ length: 4 }, (_, v) => ({ id: `bench-${i}-${v}`, visitNumber: v + 1, visitDate: `2026-11-0${v + 1}`, subjective: "Synthetic", pointsUsed: "LI-4 / 合谷 (L)\nST-36 (B)" })),
      }));
      selectedCaseId = "bench-3";
    });
    await go("#ws/cases");
    await page.evaluate(() => renderClinicalCases());
    await go("#point/LI4");
    const back = await page.evaluate(async () => {
      const t = performance.now();
      await new Promise((ok) => { addEventListener("hashchange", () => setTimeout(ok, 0), { once: true }); history.back(); });
      void document.body.offsetHeight;
      const ms = performance.now() - t;
      return { ms, ws: document.body.dataset.activeWs, text: document.querySelector("#caseWorkspace").innerText.includes("Synthetic 3") };
    });
    if (back.ws !== "cases" || !back.text) throw new Error(`病例返回沒回到原病例(${back.ws})`);
    out["病例返回"] = back.ms;

    const edu = await page.evaluate(EDU);
    if (edu.shown < 100) throw new Error(`衛教只畫出 ${edu.shown} 字`);
    out["衛教渲染"] = edu.ms;
    if (errors.length) throw new Error("頁面錯誤:" + errors.join(" | "));
  } finally { await ctx.close().catch(() => {}); }
  return out;
}
/* 衛教:虛構就診、警訊已逐項問過都沒有 → 每一個主題各選一次、畫一次。 */
const EDU = `(() => {
  const C = AcuTingEducationContract, UI = AcuTingPatientEducation, modules = ACUTING_PATIENT_EDUCATION.modules;
  const box = document.createElement("div"); document.body.append(box);
  const t = performance.now(); let shown = Infinity;
  for (const m of modules) {
    const model = UI.createModel({ contract: C, modules: [m], layout: "a4", cases: [{ id: "bench", title: ["", ""], visitId: "bench", visitDate: localDateISO(), soap: { symptomLinks: m.trigger_refs }, clinicalStates: [], functionalStatus: {}, handoutPreference: {}, redFlagScreen: { status: "done", flags: [] }, redFlagOptions: [] }] });
    model.dispatch("module", { value: m.id });
    box.innerHTML = UI.render(model.view()); void box.offsetHeight;
    shown = Math.min(shown, box.innerText.length);
  }
  const ms = performance.now() - t; box.remove();
  return { ms, shown: modules.length ? shown : 0 };
})()`;

(async () => {
  const servers = [], samples = roots.map(() => []); let browser;
  try {
    const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_EXE ? { executablePath: process.env.CHROMIUM_EXE } : {}) });
    for (const r of roots) servers.push(await serve(r));
    for (let i = 0; i < ROUNDS + 1; i++) for (let k = 0; k < roots.length; k++) {
      const which = i % 2 ? roots.length - 1 - k : k;              // ABBA,抵銷先後順序
      const m = await measure(browser, `http://127.0.0.1:${servers[which].address().port}/`);
      if (i) samples[which].push(m);                               // 第 0 輪暖機,不計
    }
    const med = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
    const names = Object.keys(samples[0][0]);
    const table = names.map((n) => ({ name: n, sides: samples.map((s) => { const v = s.map((x) => x[n]); return { median: +med(v).toFixed(2), min: +Math.min(...v).toFixed(2), max: +Math.max(...v).toFixed(2) }; }) }));
    const sizes = roots.map(payload);
    roots.forEach((r, i) => console.log(`${"AB"[i]} = ${r}\n    首頁引用 ${sizes[i].files} 檔,原始 ${sizes[i].rawMB} MB(其中程式與樣式 ${sizes[i].codeMB} MB),gzip 約 ${sizes[i].gzipMB} MB`));
    console.log(`\n${ROUNDS} 輪中位數(ms),括號是最小–最大`);
    for (const t of table) console.log(`  ${t.name}\t${t.sides.map((s, i) => `${"AB"[i]} ${s.median} (${s.min}–${s.max})`).join("\t")}${t.sides[1] ? `\tB/A ${(t.sides[1].median / t.sides[0].median).toFixed(2)}` : ""}`);
    if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ rounds: ROUNDS, sizes, table }, null, 2) + "\n");
  } catch (e) { console.error("FAIL " + String((e && e.stack) || e).slice(0, 900)); process.exitCode = 1; }
  if (browser) await browser.close().catch(() => {});
  servers.forEach((s) => { s.close(); s.closeAllConnections(); });
})();
