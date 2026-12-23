// 併版前比對兩個工作樹的每一張卡:左邊畫面上的安全文字,右邊是不是都還在(C10,2026-12-23)。
// 逐文字節點比,不是整張卡黏起來切句。涵蓋穴位、方劑、中藥、西藥、病症/中醫病名/證型,雙語與英文模式。
// 英文模式把中文換成英文也會列出來,要人看;雙語模式應該是 0。
// 用法:PLAYWRIGHT_DIR=... node scripts/compare-card-text.js <舊工作樹> <新工作樹>
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
let pw;
try { pw = require(process.env.PLAYWRIGHT_DIR || "playwright"); }
catch (_) { console.error("NOT_TESTED:找不到 playwright。設 PLAYWRIGHT_DIR=<node_modules/playwright 的路徑>。"); process.exit(2); }
const launch = () => pw.chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXE || undefined });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const serve = (root) => new Promise((ok, no) => {
  const base = path.resolve(root);
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split("?")[0]), f = path.join(base, u === "/" ? "index.html" : u);
    if (!f.startsWith(base + path.sep) || u.includes("/__clinical") || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": (TYPES[path.extname(f)] || "application/octet-stream") + ";charset=utf-8", "cache-control": "no-store" });
    fs.createReadStream(f).pipe(r);
  });
  s.on("error", no); s.listen(0, "127.0.0.1", () => ok(s));
});
// 只准連自己開的本機站;病例 API 與所有外部網址一律擋掉。
const guard = (p, port) => { p.on("dialog", (d) => d.dismiss()); return p.route("**/*", (r) => { const u = r.request().url(); return u.startsWith("http://127.0.0.1:" + port + "/") && !u.includes("/__clinical/") ? r.continue() : r.abort(); }); };
const SAFE = /禁|慎|忌|警|危險|紅旗|孕|不可|毒性|出血|⚠|contraindic|caution|warning|avoid|danger|red flag|pregnan|never|interact|toxic/i;
const squash = (s) => s.replace(/[\s\u0001]+/g, "");
async function dump(browser, root) {
  const s = await serve(root), port = s.address().port;
  const run = async (mode) => {
    const p = await browser.newPage(); await guard(p, port);
    await p.goto("http://127.0.0.1:" + port + "/#ws/home", { waitUntil: "load" });
    await p.evaluate((m) => setContentMode(m), mode);
    const cards = await p.evaluate(() => {
      const nodes = (n) => { const a = []; if (n) { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const v = w.currentNode.nodeValue.replace(/\s+/g, " ").trim(); if (v) a.push(v); } } return a; };
      window.__nodes = nodes; const o = {}, K = ACUTING_KNOWLEDGE;
      for (const x of points) { renderDetail(x); o["point:" + (x.id || x.code)] = nodes(detailCard); }
      for (const [k, rows] of [["formula", K.formulas.records], ["herb", K.herbs.records], ["pharm", K.pharmDrugs.records]]) for (const r of rows) {
        const host = document.getElementById("knowledgeDetailContent"); if (host) host.innerHTML = "";
        ACUTING_KNOWLEDGE_API.openDetail(k, r.id); o[k + ":" + r.id] = nodes(document.getElementById("knowledgeDetailContent")); }
      document.querySelectorAll("dialog[open]").forEach((d) => d.close()); return o;
    });
    await p.evaluate(() => { location.hash = "ws/condition"; });
    await p.waitForFunction(() => document.querySelectorAll("#conditionGrid [data-record-id]").length > 100, null, { timeout: 60000 });
    Object.assign(cards, await p.evaluate(() => { const o = {}; document.querySelectorAll("#conditionGrid article[data-record-id]").forEach((n) => { o["dx:" + n.dataset.recordId] = __nodes(n); }); return o; }));
    await p.close(); return cards;
  };
  const [bilingual, english] = await Promise.all([run("bilingual"), run("english")]); s.close(); return { bilingual, english };
}
(async () => {
  const [, , oldRoot, newRoot] = process.argv;
  if (!oldRoot || !newRoot) { console.error("用法:compare-card-text.js <舊工作樹> <新工作樹>"); process.exit(2); }
  const b = await launch(), [A, B] = await Promise.all([dump(b, oldRoot), dump(b, newRoot)]); await b.close();
  let bilingualLost = 0;
  for (const mode of ["bilingual", "english"]) {
    const sum = {};
    for (const id of Object.keys(A[mode])) {
      const t = id.split(":")[0], r = (sum[t] = sum[t] || { cards: 0, safety: 0, gone: [] }), now = squash((B[mode][id] || []).join("")); r.cards++;
      for (const n of A[mode][id]) if (n.length > 7 && SAFE.test(n)) { r.safety++; if (!now.includes(squash(n))) r.gone.push(id + " | " + n.slice(0, 90)); }
    }
    if (!Object.values(sum).some((r) => r.safety)) { console.error("抽到 0 筆安全文字 —— 是腳本壞了,不是沒有差異"); process.exit(1); }
    for (const [t, r] of Object.entries(sum)) { console.log(mode + "\t" + t + "\t卡 " + r.cards + "\t安全文字 " + r.safety + "\t不見 " + r.gone.length); r.gone.slice(0, 20).forEach((g) => console.log("    " + g)); if (mode === "bilingual") bilingualLost += r.gone.length; }
  }
  process.exit(bilingualLost ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
