#!/usr/bin/env node
/* run-browser-checks.js — 真的執行 Playwright run-code 形式的檢查。
 *
 * 那些檔案的內容只是一個 `async page => {...}`:直接 `node scripts/validate-xxx.js` 會離開碼 0、什麼都沒測。
 * 檔案裡寫死的 127.0.0.1:18441 常被別的對話的預覽占住,而且那可能是別的版本;這支自己開一個空的埠、只服務這個目錄的 dist/,把網址換掉再逐支載入執行,任何一支丟錯就 exit 1,抓到 0 支也 exit 1。
 *
 * 用法:node scripts/build-site.js
 *       PLAYWRIGHT_DIR=<playwright-core 目錄> [CHROMIUM_EXE=<瀏覽器>] node scripts/run-browser-checks.js [檔名片段…]
 *       node scripts/run-browser-checks.js --list     只列出,不需要瀏覽器
 * 需要瀏覽器,不在 validate.yml 裡。/__clinical/ 一律回 404,不碰雲端與真實病例。 */
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const ROOT = path.join(__dirname, ".."), DIST = path.join(ROOT, "dist"), FIXED = /127\.0\.0\.1:18441/g;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

/** 去掉開頭註解後,整個檔案就是一個 `async page => {…}`。 */
function pageFunctionSource(text) {
  const body = text.replace(/^\uFEFF/, "").replace(/^(?:\s+|\/\*[\s\S]*?\*\/|\/\/[^\n]*(?:\n|$))+/, "").replace(/;\s*$/, "");
  return /^async\s*\(?\s*page\s*\)?\s*=>/.test(body) ? body : null;
}
const args = process.argv.slice(2), listOnly = args.includes("--list"), wanted = args.filter((a) => !a.startsWith("--"));
const checks = fs.readdirSync(__dirname).filter((f) => f.endsWith(".js") && (!wanted.length || wanted.some((w) => f.includes(w))))
  .map((f) => ({ f, src: pageFunctionSource(fs.readFileSync(path.join(__dirname, f), "utf8")) })).filter((c) => c.src);
if (!checks.length) { console.error("FAIL 沒有找到任何瀏覽器檢查"); process.exit(1); }
if (listOnly) { checks.forEach((c) => console.log(c.f)); process.exit(0); }
if (!fs.existsSync(path.join(DIST, "index.html"))) { console.error("FAIL 沒有 dist/,先跑 node scripts/build-site.js"); process.exit(1); }

const server = http.createServer((req, res) => {
  let rel; try { rel = decodeURIComponent(req.url.split("?")[0]); } catch (_) { rel = "/__bad"; }
  const file = path.join(DIST, rel === "/" ? "index.html" : rel);
  if (rel.startsWith("/__clinical") || !file.startsWith(DIST + path.sep)) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (err, buf) => { res.writeHead(err ? 404 : 200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" }); res.end(err ? "" : buf); });
});
server.on("error", (e) => { console.error(`FAIL 開不了本機服務(${e.code})`); process.exit(1); });
server.listen(0, "127.0.0.1", async () => {
  let failed = 0, browser;
  try {
    const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
    browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_EXE ? { executablePath: process.env.CHROMIUM_EXE } : {}) });
    for (const { f, src } of checks) {
      const t = Date.now(), context = await browser.newContext();
      try {
        const out = await (0, eval)(`(${src.replace(FIXED, `127.0.0.1:${server.address().port}`)})`)(await context.newPage());
        console.log(`PASS ${f} ${((Date.now() - t) / 1000).toFixed(0)}s ${(JSON.stringify(out) || "").slice(0, 160)}`);
      } catch (e) { failed++; console.log(`FAIL ${f} ${((Date.now() - t) / 1000).toFixed(0)}s\n   ${String((e && e.message) || e).slice(0, 900)}`); }
      await context.close().catch(() => {});
    }
  } catch (e) { failed++; console.error("FAIL 瀏覽器起不來:" + String((e && e.message) || e).slice(0, 300)); }
  if (browser) await browser.close().catch(() => {});
  server.close();
  console.log(failed ? `FAIL — ${failed} / ${checks.length} 支` : `PASS — ${checks.length} 支`);
  process.exit(failed ? 1 : 0);
});
