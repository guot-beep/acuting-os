#!/usr/bin/env node
/* 藥卡「分級交互作用」每一列的後果都要印得出來,不能只印藥名。
 * 起因(2026-12-23):12 種藥把後果寫在 interaction_en,畫面只讀 effect_*,phenelzine 只印「SSRIs」。
 * 跑 js/knowledge.js 真的 pharmPanels + 正式 data/pharmacology/drugs.json,不是複製品。負控在最後。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/knowledge.js"), "utf8").replace(/\r\n/g, "\n");
// 這些函式在 IIFE 裡縮排兩格,以「\n  }\n」收尾;找不到就丟錯,不准空跑
const fn = (name) => { const m = src.match(new RegExp(`\\n  function ${name}\\([\\s\\S]*?\\n  \\}\\n`)); if (!m) throw new Error(`js/knowledge.js 找不到 ${name}`); return m[0]; };
const res = src.match(/\n  const PLACEHOLDER_RES = \[[\s\S]*?\n  \];\n/); if (!res) throw new Error("js/knowledge.js 找不到 PLACEHOLDER_RES");
const iso = src.match(/\n  const isPlaceholderOnly = [\s\S]*?;\n/); if (!iso) throw new Error("js/knowledge.js 找不到 isPlaceholderOnly");
const code = res[0] + iso[0] + ["isEnglishMode", "modeText", "esc", "readerText", "usableText", "cleanList", "detailList", "detailPairedList", "detailSection", "pharmPanels"].map(fn).join("\n");
// 2026-12-24:usableText 會先經過 js/reader-text.js(代號換卡名)。用真的那支跑,比對時兩邊一樣換。
const READER = require("../js/reader-text.js");
const load = (mutate) => {
  const out = mutate ? mutate(code) : code; if (mutate && out === code) throw new Error("負控沒有改到程式,測試無效");
  const body = { dataset: { contentMode: "bilingual" } }, ctx = vm.createContext({ contentMode: "bilingual", document: { body }, window: { AcuTingReaderText: READER } }); vm.runInContext(out, ctx);
  return (d, mode) => { ctx.contentMode = body.dataset.contentMode = mode; const p = ctx.pharmPanels(d); return typeof p === "string" ? p : JSON.stringify(p); };
};
const plain = (h) => h.replace(/\\n/g, " ").replace(/\\"/g, '"').replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ");
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pharmacology/drugs.json"), "utf8")), drugs = Array.isArray(raw) ? raw : raw.records || raw.drugs || [];
const FIELDS = ["drug_interactions_graded", "herb_drug_interactions_graded"];
const rows = drugs.flatMap((d) => FIELDS.flatMap((f) => (Array.isArray(d[f]) ? d[f] : []).map((g) => ({ d, f, g }))));
const want = (g, mode) => (mode === "english" ? [g.effect_en, g.interaction_en, g.effect_zh] : [g.effect_zh, g.effect_en, g.interaction_en]).find(Boolean);
const missing = (show) => rows.flatMap(({ d, f, g }) => ["bilingual", "english"].filter((m) => { const w = want(g, m); return !w || !plain(show(d, m)).includes(plain(READER.plain(String(w)))); }).map((m) => `${d.id}/${f}/${m}`));
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log(`${c ? "ok  " : "FAIL"} ${m}`); };
const show = load(), only = rows.filter(({ g }) => !g.effect_zh && !g.effect_en);
ok(rows.length > 0, `讀到分級交互作用 ${rows.length} 列、${new Set(rows.map((r) => r.d.id)).size} 種藥(0 = 欄位改名,測試會變空跑)`);
const miss = missing(show); ok(miss.length === 0, `每一列的後果在兩種模式都印出來,漏 ${miss.length} ${miss.slice(0, 8).join(" ")}`);
const T = (g) => ({ id: "drug.x", drug_interactions_graded: [{ with_label_en: "Drug Y", ...g }] });
ok(/Drug Y — Bad outcome/.test(plain(show(T({ interaction_en: "Bad outcome" }), "english")).replace(/\s+—/, " —")), "只有 interaction_en:印出後果");
ok(/中文後果/.test(show(T({ effect_zh: "中文後果", effect_en: "EN effect", interaction_en: "other" }), "bilingual")) && !/other/.test(show(T({ effect_zh: "中文後果", effect_en: "EN effect", interaction_en: "other" }), "english")), "有 effect_* 時照舊,不多印");
ok(!/Drug Y\s*—/.test(plain(show(T({}), "english"))), "真的沒寫後果:只印藥名,不留一條破折號");
const broken = load((s) => s.replace(/ \|\| g\.interaction_en/g, "")), neg = missing(broken);
ok(!/Bad outcome/.test(broken(T({ interaction_en: "Bad outcome" }), "english")) && neg.length === only.length * 2, `負控:拿掉 interaction_en,後果就不見;正式資料 ${only.length} 列 × 2 種模式全抓得到(抓到 ${neg.length})`);
console.log(fail ? `FAIL test-drug-interaction-render: ${fail}` : "PASS test-drug-interaction-render"); process.exit(fail ? 1 : 0);
