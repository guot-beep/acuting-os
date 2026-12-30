/* 延遲渲染的接線閘門(2026-09-07,包 C 審查 H2)
 *
 * 包 C 把五個知識分頁的清單改成「切到該 workspace 才畫第一次」(js/knowledge.js renderWhenWorkspaceOpens)。
 * 這批新造的失效模式是「grid 無聲留白」:樣板留空 → 卻沒有人在 workspace 打開時去畫、或 workspace 名字打錯
 * (router.js 的 WORKSPACES 裡沒有那個名字,hashchange 永遠等不到)。12 支既有驗證器全讀原始碼字串、一支都不開
 * js/knowledge.js,所以全綠也擋不住。這支只做三件事,不需要瀏覽器:
 *   1. 每個「樣板留空」的 grid 容器(id="…Grid"></div> / 交給 renderWhenWorkspaceOpens 的 symptomRecords / condition)
 *      在同一個區塊裡必須有一次 renderWhenWorkspaceOpens("<ws>", …)。
 *   2. 每個 renderWhenWorkspaceOpens 的 <ws> 必須在 js/router.js 的 WORKSPACES 裡,而且 index.html 有 data-workspace="<ws>" 的 section。
 *   3. renderWhenWorkspaceOpens 只能有一份實作(renderDxOnce 那種同機制第二套不准再長回來)。
 * 負控:把任一 <ws> 打錯、把某個空 grid 的 renderWhenWorkspaceOpens 拿掉,這裡要紅。
 * 用法:node scripts/validate-lazy-grid-wiring.js [--self-test]
 */
"use strict";
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");

function check(knowledgeSrc, routerSrc, htmlSrc) {
  const failures = [];
  const wsMatch = routerSrc.match(/const WORKSPACES = \[([^\]]+)\]/);
  const workspaces = wsMatch ? [...wsMatch[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]) : [];
  if (!workspaces.length) failures.push("js/router.js 找不到 WORKSPACES 清單(抽 0 筆一律 FAIL)");
  const htmlWs = new Set([...htmlSrc.matchAll(/data-workspace="([a-z]+)"/g)].map((m) => m[1]));

  // 1. 樣板留空的容器 → 必須有 renderWhenWorkspaceOpens
  const emptyGrids = [...knowledgeSrc.matchAll(/id="([a-zA-Z]+(?:Grid|Records))"><\/div>/g)].map((m) => ({ id: m[1], at: m.index }));
  const lazyCalls = [...knowledgeSrc.matchAll(/renderWhenWorkspaceOpens\("([a-z]+)",\s*([a-zA-Z_$][\w$]*)\)/g)].map((m) => ({ ws: m[1], fn: m[2], at: m.index }));
  if (!emptyGrids.length) failures.push("js/knowledge.js 沒有任何樣板留空的 grid(抽 0 筆一律 FAIL:選擇器過期了?)");
  if (!lazyCalls.length) failures.push("js/knowledge.js 沒有任何 renderWhenWorkspaceOpens(...) 呼叫");
  const WINDOW = 12000;   // 同一個區塊:容器樣板與它的 lazy 呼叫在原始碼裡相距不超過這麼多字元
  for (const g of emptyGrids) {
    // 容器 id 對應的 workspace:formulaGrid → formula、conditionGrid → condition。要對到**同名**的呼叫,
    // 不是「附近有任一個呼叫」—— 拿掉 pharm 那條時,後面 comparison 的呼叫也在視窗內,鬆的判準會漏(自測抓到)。
    const ws = g.id.replace(/(Grid|Records)$/, "");
    const near = lazyCalls.find((c) => c.ws === ws && c.at > g.at && c.at - g.at < WINDOW);
    if (!near) failures.push(`容器 #${g.id} 樣板留空,但後面 ${WINDOW} 字元內沒有 renderWhenWorkspaceOpens("${ws}", …) 去畫它 → 那一頁會無聲留白`);
  }
  // 2. ws 名字必須存在
  for (const c of lazyCalls) {
    if (!workspaces.includes(c.ws)) failures.push(`renderWhenWorkspaceOpens("${c.ws}") 的 workspace 不在 router.js WORKSPACES(${workspaces.join(",")})→ hashchange 永遠等不到`);
    if (!htmlWs.has(c.ws)) failures.push(`renderWhenWorkspaceOpens("${c.ws}") 在 index.html 沒有 data-workspace="${c.ws}" 的 section`);
  }
  // 3. 只准一份實作
  const impls = (knowledgeSrc.match(/function renderWhenWorkspaceOpens\(/g) || []).length;
  if (impls !== 1) failures.push(`renderWhenWorkspaceOpens 實作有 ${impls} 份(要剛好 1 份)`);
  const shadow = knowledgeSrc.match(/dataset\.activeWs !== "[a-z]+"\) return;/g) || [];
  if (shadow.length) failures.push(`還有 ${shadow.length} 處自己寫的 activeWs 判斷(renderDxOnce 型第二套),請改走 renderWhenWorkspaceOpens:${shadow.join(" | ")}`);
  return { failures, emptyGrids: emptyGrids.map((g) => g.id), lazyCalls: lazyCalls.map((c) => `${c.ws}←${c.fn}`), workspaces };
}

/* 病症頁的卡「捲到才排版」(styles.css)和「直接跳、對準到不動」(app.js landOnLazyCard)是一組:
   只有前者,從搜尋開病症會停在別張卡(2026-12-29 量到偏 8,750px)。這裡真的跑 landOnLazyCard。 */
function checkLanding(css, appSrc) {
  const failures = [];
  const lazy = /\.k-dx-group[^{}]*\.k-card\s*\{[^}]*content-visibility:\s*auto[^}]*\}/.test(css);
  if (!lazy) failures.push("病症頁的卡沒有 content-visibility:auto → 切到病症頁又要先排完 839 張卡");
  else if (!/\.k-dx-group[^{}]*\.k-card\s*\{[^}]*contain-intrinsic-size:\s*auto \d+px/.test(css)) failures.push("沒排版的卡沒有預留高度 → 捲軸會塌掉");
  try {
    const { extractFunctions } = require("./lib/extract-app-functions"), vm = require("vm");
    const code = extractFunctions(appSrc.replace(/\r\n/g, "\n"), ["landOnLazyCard", "goToSectionAndFlashCard"]);
    const run = (moves, stopAt) => {
      const on = {}, queue = [], calls = [];
      let now = 0, i = 0, hash = null;
      const card = { isConnected: true, offsetHeight: 1200, classList: { add() {}, remove() {} }, closest: (q) => (q === ".k-dx-group" ? {} : null),
        scrollIntoView: (o) => { calls.push(o || {}); i++; }, getBoundingClientRect: () => ({ top: i < moves ? i * 100 : 0 }) };
      const window = { innerHeight: 850, addEventListener: (e, h) => { if (e === "hashchange") hash = h; else on[e] = h; }, removeEventListener: (e) => { delete on[e]; } };
      const later = (fn, ms) => queue.push([now + (ms || 0), fn]);
      const ctx = vm.createContext({ window, document: { querySelector: () => card }, performance: { now: () => now }, requestAnimationFrame: (fn) => later(fn, 16), setTimeout: later, goToSection() {} });
      vm.runInContext(code + ';goToSectionAndFlashCard("conditionGraph","cond.x");', ctx);
      hash();
      for (let n = 0; queue.length && n < 5000; n++) { queue.sort((a, b) => a[0] - b[0]); const [t, fn] = queue.shift(); now = Math.max(now, t); fn(); if (stopAt && calls.length === stopAt && on.wheel) on.wheel(); }
      return { calls, listening: Object.keys(on).length };
    };
    const far = run(9);
    if (far.calls.some((o) => o.behavior === "smooth")) failures.push("跳到病症卡用了慢動畫 → 途中的卡補上高度,終點會跑掉");
    if (far.calls.length < 10) failures.push("卡片位置還在動就停止對準");
    if (run(0).calls.length > 12) failures.push("位置早就不動了還一直對準");
    if (far.listening) failures.push("對準結束後還留著監聽器");
    if (run(1e9).calls.length > 400) failures.push("位置一直動時沒有上限");
    if (run(1e9, 3).calls.length !== 3) failures.push("她自己捲動之後還在搶捲動");
  } catch (e) { failures.push("landOnLazyCard 跑不起來:" + e.message); }
  return failures;
}
const readCss = () => fs.readFileSync(path.join(root, "styles.css"), "utf8"), readApp = () => fs.readFileSync(path.join(root, "app.js"), "utf8");

if (process.argv.includes("--self-test")) {
  const k = fs.readFileSync(path.join(root, "js/knowledge.js"), "utf8");
  const r = fs.readFileSync(path.join(root, "js/router.js"), "utf8");
  const h = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const cases = [
    ["原樣要綠", check(k, r, h).failures.length === 0],
    ["ws 打錯要紅", check(k.replace('renderWhenWorkspaceOpens("herb"', 'renderWhenWorkspaceOpens("herbs"'), r, h).failures.some((f) => /"herbs"/.test(f))],
    ["拿掉某個空 grid 的 lazy 呼叫要紅", check(k.split("\n").filter((line) => !/renderWhenWorkspaceOpens\("pharm"/.test(line)).join("\n"), r, h).failures.some((f) => /#pharmGrid/.test(f))],
    ["第二套 activeWs 判斷長回來要紅", check(k + '\n  if (document.body.dataset.activeWs !== "condition") return;\n', r, h).failures.some((f) => /第二套/.test(f))],
    ["router 沒有 WORKSPACES 要紅", check(k, "", h).failures.length > 0],
    ["病症卡:原樣要綠", checkLanding(readCss(), readApp()).length === 0],
    ["病症卡:拿掉延後排版要紅", checkLanding(readCss().replace(/content-visibility: auto;/g, ""), readApp()).some((f) => /839/.test(f))],
    ["病症卡:改回慢動畫要紅", checkLanding(readCss(), readApp().replace('if (card.closest(".k-dx-group")) landOnLazyCard(card);\n', "if (false) {}\n").replace('if (card.closest(".k-dx-group")) landOnLazyCard(card);\r\n', "if (false) {}\r\n")).some((f) => /慢動畫/.test(f))],
    ["病症卡:她捲動還搶要紅", checkLanding(readCss(), readApp().replace("if (stopped || !card.isConnected)", "if (!card.isConnected)")).some((f) => /搶捲動/.test(f))]
  ];
  let bad = 0;
  for (const [label, ok] of cases) { console.log(`  ${ok ? "✓" : "✗"} ${label}`); if (!ok) bad++; }
  console.log(bad ? `\nFAIL — self-test ${bad} 條` : `\nPASS — self-test ${cases.length} 條`);
  process.exit(bad ? 1 : 0);
}

const result = check(
  fs.readFileSync(path.join(root, "js/knowledge.js"), "utf8"),
  fs.readFileSync(path.join(root, "js/router.js"), "utf8"),
  fs.readFileSync(path.join(root, "index.html"), "utf8")
);
result.failures.push(...checkLanding(readCss(), readApp()));
console.log(`延遲渲染接線:空樣板容器 ${result.emptyGrids.length}(${result.emptyGrids.join(", ")})· lazy 呼叫 ${result.lazyCalls.length}(${result.lazyCalls.join(", ")})· router workspaces ${result.workspaces.length}`);
for (const f of result.failures) console.log(`  ✗ ${f}`);
console.log(result.failures.length ? `\nFAIL — ${result.failures.length} 條` : "\nPASS — 每個留空的 grid 都有人在 workspace 打開時去畫,workspace 名字都存在,實作只有一份。");
process.exit(result.failures.length ? 1 : 0);
