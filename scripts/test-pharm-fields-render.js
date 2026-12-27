#!/usr/bin/env node
/* 藥卡每個「中英文字欄位」只要有內容,打開卡片就要印得到。
 * 起因(2026-12-27):P12 新卡 78 張有病人衛教、28 張有劑型、6 張有標籤說明,畫面沒有地方印,入庫了也看不到。
 * 跑 js/knowledge.js 真的 pharmPanels;資料用正式 drugs.json 加上 P12 待審稿(有的話)。負控在最後。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "js/knowledge.js"), "utf8").replace(/\r\n/g, "\n");
const need = (re, what) => { const m = src.match(re); if (!m) throw new Error(`js/knowledge.js 找不到 ${what}`); return m[0]; };
const fn = (name) => need(new RegExp(`\\n  function ${name}\\([\\s\\S]*?\\n  \\}\\n`), name);
const code = need(/\n  const PLACEHOLDER_RES = \[[\s\S]*?\n  \];\n/, "PLACEHOLDER_RES") + need(/\n  const isPlaceholderOnly = [\s\S]*?;\n/, "isPlaceholderOnly")
  + ["isEnglishMode", "modeText", "esc", "usableText", "cleanList", "detailList", "detailPairedList", "detailSection", "pharmPanels"].map(fn).join("\n");
const load = (mutate) => {
  const out = mutate ? mutate(code) : code; if (mutate && out === code) throw new Error("負控沒有改到程式,測試無效");
  const body = { dataset: { contentMode: "bilingual" } }, ctx = vm.createContext({ contentMode: "bilingual", document: { body } }); vm.runInContext(out, ctx);
  return (d, mode) => { ctx.contentMode = body.dataset.contentMode = mode; return JSON.stringify(ctx.pharmPanels(d)); };
};
const flat = (t) => String(t).replace(/\*\*/g, "").replace(/\s+/g, ""); // 原文:不剝標籤,「<35 … >」是內容
const norm = (h) => String(h).replace(/\\n/g, " ").replace(/\\"/g, '"').replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\*\*/g, "").replace(/\s+/g, "");
// 不在詳卡印的欄位要寫理由;沒寫在這裡又沒印,就是紅
const ELSEWHERE = {
  name: "卡片標題", brand_names: "列表卡與搜尋", exam_trap: "列表卡", suffix: "列表卡", subclass: "分類用",
  gap_note: "內部缺口註記", adverse_effect_note: "內部註記", label_format_note: "內部註記", clinical_use_note: "內部備考與取材說明,禁忌與黑框已在自己的欄位印",
  target_note: "只有「沒有單一標的」的說明,作用機轉那段已印",
};
const J = (f) => { const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")); return Array.isArray(j) ? j : j.records || j.items; };
const live = J("data/pharmacology/drugs.json"), stagedFile = "data/staging/package12_atomic/p12_atomic_drugs.patch.json";
const staged = fs.existsSync(path.join(ROOT, stagedFile)) ? J(stagedFile).map((i) => i.record) : [];
const drugs = [...live, ...staged], list = (v) => (Array.isArray(v) ? v : [v]).filter((x) => typeof x === "string" && x.trim().length > 1);
const scan = (show) => {
  const out = []; let seen = 0;
  for (const d of drugs) for (const [mode, sfx] of [["bilingual", "_zh"], ["english", "_en"]]) {
    const html = norm(show(d, mode));
    for (const k of Object.keys(d)) {
      if (!k.endsWith(sfx) || ELSEWHERE[k.slice(0, -3)]) continue;
      for (const t of list(d[k])) { seen++; if (!html.includes(flat(t))) out.push(`${d.id}/${k}`); }
    }
  }
  return { out: [...new Set(out)], seen };
};
let fail = 0; const ok = (c, m) => { if (!c) fail++; console.log(`${c ? "ok  " : "FAIL"} ${m}`); };
const r = scan(load());
const by = {}; r.out.forEach((x) => { const k = x.split("/")[1]; by[k] = (by[k] || 0) + 1; });
ok(live.length > 0 && r.seen > 1000, `讀到 ${live.length} 張正式卡、${staged.length} 張待審卡、${r.seen} 句(太少 = 測試變空跑)`);
ok(r.out.length === 0, `每個文字欄位都印得到;漏 ${r.out.length} ${JSON.stringify(by)} ${r.out.slice(0, 6).join(" ")}`);
const T = { id: "drug.x", patient_education_zh: ["甲乙丙"], patient_education_en: ["Alpha"], formulation_scope_note_zh: "丁戊己", formulation_scope_note_en: "Beta", dosage_forms_and_routes_zh: "庚辛壬", dosage_forms_and_routes_en: "Gamma" };
const show = load();
ok(["甲乙丙", "丁戊己", "庚辛壬"].every((w) => show(T, "bilingual").includes(w)) && ["Alpha", "Beta", "Gamma"].every((w) => show(T, "english").includes(w)), "三個新欄位兩種模式都印");
ok(!/病人衛教|標籤說明|劑型與給藥途徑|Patient education|cited label|Dosage forms/.test(show({ id: "drug.y" }, "bilingual") + show({ id: "drug.y" }, "english")), "沒內容就不印空標題");
ok(!load((s) => s.replace(/pair\(record\.patient_education_zh, record\.patient_education_en\)/, '""'))(T, "bilingual").includes("甲乙丙"), "負控:拿掉那一行,衛教就不見");
console.log(fail ? `FAIL test-pharm-fields-render: ${fail}` : "PASS test-pharm-fields-render"); process.exit(fail ? 1 : 0);
