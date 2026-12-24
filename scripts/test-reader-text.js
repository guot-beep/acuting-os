#!/usr/bin/env node
/* test-reader-text.js — 內部代號、欄位名、路徑換成讀者看得懂的字;網址、數字、不認得的字一個都不准動。 */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const R = require("../js/reader-text.js");
globalThis.window = globalThis;
for (const f of ["core", "ref", "rx", "mm", "dx", "pat"]) require(path.join(ROOT, "data/generated/knowledge_" + f + ".js"));
const names = R.buildIndex(globalThis.ACUTING_KNOWLEDGE), o = { names };
let bad = 0, n = 0;
const is = (got, want, why) => { n++; if (got !== want) { bad++; console.log(`FAIL ${why}\n   得到 ${got}\n   應為 ${want}`); } };
if (names.size < 1500) { console.log(`FAIL — 只索引到 ${names.size} 張卡,是載入壞了`); process.exit(1); }
const P = (s) => R.plain(s, o);
is(P("屬升麻葛根湯（formula.sheng_ma_ge_gen_tang）之誤植"), "屬升麻葛根湯之誤植", "前面已寫卡名,括號整個拿掉");
is(P("from Sheng Ma Ge Gen Tang (formula.sheng_ma_ge_gen_tang) and removed"), "from Sheng Ma Ge Gen Tang and removed", "英文句用拼音對到");
is(P("與 cond.ibd（發炎性腸道疾病）為不同疾病"), "與發炎性腸道疾病為不同疾病", "代號後面寫了名稱,只留名稱");
is(P("學習錨點：formula.gui_pi_tang（歸脾湯）。"), "學習錨點：歸脾湯。", "鑑別表格的錨點");
is(P("單味成分見 herb.hua_shi、herb.gan_cao。"), "單味成分見滑石、甘草。", "沒寫名稱就換成卡名");
is(P("`herb.qing_xiang_zi` 尚未建卡"), "Qing Xiang Zi 尚未建卡", "沒有這張卡:用拼音,不印代號");
is(P("反甘草（十八反，見 cautions_en）；醋制"), "反甘草（十八反，見注意事項）；醋制", "欄位名");
is(P("（alternate name — see formula.ling_jiao_gou_teng_tang)"), "（alternate name — see Ling Jiao Gou Teng Tang)", "英文句裡的方名用拼音");
is(P("攝護腺炎（cond.chronic_prostatitis）為不同疾病"), "攝護腺炎為不同疾病", "卡名帶長括號,前面已寫主名");
is(P("而慢性感染（見 cond.post_covid）為不同階段"), "而慢性感染（見 新冠後症候群）為不同階段".replace("見 ", "見"), "不印「文件情境」註記");
is(P("心脾兩虛 / Heart & Spleen Dual Deficiency / pattern.heart_spleen_deficiency"), "心脾兩虛 / Heart & Spleen Dual Deficiency", "名稱後面不再接代號");
is(P("比照 CONDITION_CARD_TEMPLATE.md §3.3『unassessed』;流程(流程見 docs/research_packs/X_PLAN.md)。"), "比照 病症卡撰寫規範『unassessed』;流程。", "內部規格檔");
is(P("See off_label_en for the critical distinction"), "See off-label use for the critical distinction", "英文句換成英文說法");
is(P("來源:curriculum/conditions/INFERTI.md"), "來源:課件 INFERTI", "課件路徑");
is(R.source("data/clinical_cases/outcome_metrics.json — metric.pain_score（既有，未新增）", o), "療效指標 — " + names.get("metric.pain_score").zh, "來源列:指標名稱,拿掉維護註記");
is(R.source("data/research_staging/sym_seed_research_batch_b_v1.json CR-001 sym.dizziness + CDC stroke guidance", o), "internal research notes + CDC stroke guidance", "來源列:內部研究稿照實說是內部的");
is(R.source("COND_FULLDETAIL_EYESON_02.md:106", o), "內部審查紀錄第 2 批,第 106 行", "審查紀錄檔名");
is(R.source("curriculum/conditions/2.1 Male Infertility - handouts on canvas.md", { names, english: true }), "Course notes 2.1 Male Infertility - handouts on canvas", "檔名裡有空格的課件");
is(P("考綱正本不在本庫（curriculum/board/ 只有四份 NCBAHM 考綱）"), "考綱正本不在本庫（考綱資料夾只有四份 NCBAHM 考綱）", "考綱資料夾");
is(R.source("curriculum/conditions 課程講義 + AcuTing OS 整理", o), "課程講義 + AcuTing OS 整理", "課程講義");
is(R.label("red_flags_zh/en", true), "Red flags", "英文標題首字大寫");
is(R.label("differentiation_zh/en 胃火", false), "鑑別 胃火", "欄位標題");
is(R.label("inquiry_zh/en", true), "Inquiry", "英文標題");
for (const same of ["**粗體記號**留給卡片自己處理", "pattern.liver_fire", "cautions_en", "直刺 0.5–1.0 寸；孕婦禁用。", "見 https://a.org/x_y_z/cond.pcos?file_no=20 說明",
  "some_unknown_token 照舊", "CYP3A4、5-HT2A、e.g. IL-6", "herb.ntin.edu.tw 網站"]) is(P(same), same, "不准動");
// 正本裡的每一段安全文字:換完之後,數字與中文否定字一個都不能少
const K = globalThis.ACUTING_KNOWLEDGE, bits = (s) => (s.replace(/(?:[a-z]+_)+[a-z0-9]+/g, "").match(/\d+(?:\.\d+)?|禁|忌|不|勿|避免|慎/g) || []).join("|");
let seen = 0, changed = 0;
for (const k of ["herbs", "formulas", "pharmDrugs", "conditionCanon", "tdisRegistry", "symptoms", "patternLibrary"]) for (const r of K[k].records) for (const f of Object.keys(r)) {
  if (!/caution|contraindication|red_flag|safety|warning|boxed|interaction|pregnan/i.test(f) || /source|artifact|provenance/i.test(f)) continue;
  for (const v of [].concat(r[f])) { if (typeof v !== "string") continue; seen++; const t = P(v); if (t !== v) { changed++; if (bits(t) !== bits(v)) { bad++; console.log(`FAIL 安全文字少了字 ${r.id}.${f}\n   ${v.slice(0, 200)}\n   ${t.slice(0, 200)}`); } } }
}
if (seen < 5000) { bad++; console.log(`FAIL — 只掃到 ${seen} 段安全文字,是掃描壞了`); }
console.log(`${bad ? "FAIL" : "PASS"} — 對照 ${n} 條;安全文字 ${seen} 段,換過字 ${changed} 段,數字與禁忌字樣少掉 ${bad ? "見上" : 0}`);
process.exit(bad ? 1 : 0);
