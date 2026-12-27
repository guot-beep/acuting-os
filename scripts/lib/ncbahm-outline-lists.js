/**
 * ncbahm-outline-lists.js — ACPL Appendix A(經外奇穴)與 BIO Appendix A/B/C 的解析(DECISIONS D40 第二期)。
 *
 * 跟 CH 不同:這幾份清單的考綱原文寫「will focus on but may not be exclusively limited to」——
 * 所以標記代表「考綱點名」,沒標**不代表**不考。
 * 條數寫死在 EXPECTED;考綱副本被重抽或改版時數字會不符,呼叫端停手。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
const FILES = {
  ACPL: "curriculum/board/NCBAHM_ACPL_Exam_Content_Outline-w-Bibliography_Jan_2026.md",
  BIO: "curriculum/board/January 2026 BIO Exam Content Outline with Bibliography-2.md",
};
const EXPECTED = { "ACPL Appendix A": 28, "BIO Appendix A": 118, "BIO Appendix B": 41, "BIO Appendix C": 14 };
const read = (exam) => fs.readFileSync(path.join(ROOT, FILES[exam]), "utf8").replace(/\r/g, "");
const FURNITURE = /^(## p\.\d+|\d+|© 2026.*|2026 (BIO|ACPL) Content Outline)$/;
const between = (md, from, to) => { const a = md.lastIndexOf("\n" + from) + 1, b = md.indexOf("\n" + to, a); if (a < 1 || b < 0) throw new Error(`考綱副本找不到「${from}」到「${to}」`); return md.slice(a + from.length, b); };
const lines = (s) => s.split("\n").map((x) => x.trim()).filter((x) => x && !FURNITURE.test(x));

/** PDF 兩欄被抽成同一行,但每個穴名都沒有空格 → 一行剛好兩個詞。不是兩個就停手。 */
function acplAppendixA(md = read("ACPL")) {
  const out = [];
  for (const l of lines(between(md, "Appendix A. Extra Points", "Acupuncture with Point Location Examination Suggested Bibliography"))) {
    if (/^The exam will focus/.test(l)) continue;
    const parts = l.split(/\s+/);
    if (parts.length !== 2) throw new Error(`ACPL Appendix A 這一行不是兩個穴名:「${l}」`);
    out.push(...parts.map((entry) => ({ entry })));
  }
  return out;
}

/** 「Name (ABBR) (e.g., a, b)」→ { entry, names, examples };括號內的縮寫也是名字。 */
function splitEntry(entry) {
  const eg = entry.match(/\(\s*e\.g\.,\s*(.*)\)\s*$/);
  const head = (eg ? entry.slice(0, eg.index) : entry).trim();
  const abbr = [...head.matchAll(/\(([^()]*)\)/g)].map((m) => m[1].trim());
  const names = [head.replace(/\([^()]*\)/g, " ").replace(/\s+/g, " ").trim(), ...abbr];
  return { entry, names, examples: eg ? eg[1].split(/,\s*(?![^()]*\))/).map((x) => x.trim()).filter(Boolean) : [] };
}

function bullets(text) {
  const out = []; let group = null;
  for (const l of lines(text)) {
    if (/^(The exam will focus|below\.)/.test(l)) continue;
    if (l.startsWith("•")) out.push({ group, text: l.slice(1).trim() });
    else if (out.length && (out[out.length - 1].text.match(/\(/g) || []).length > (out[out.length - 1].text.match(/\)/g) || []).length) out[out.length - 1].text += " " + l; // 括號還沒關 = 續行
    else group = l;
  }
  return out.map((b) => ({ group: b.group, ...splitEntry(b.text) }));
}
const bioAppendixA = (md = read("BIO")) => bullets(between(md, "Appendix A. Medical Conditions", "Appendix B. Pharmaceuticals"));
const bioAppendixC = (md = read("BIO")) => bullets(between(md, "Appendix C. Supplements", "Biomedicine Examination Suggested Bibliography"));

/** B 是兩欄藥物類別;跨行的三條(CNS stimulants / NSAIDs)續行縮排接回右欄。 */
function bioAppendixB(md = read("BIO")) {
  const out = []; let right = null;
  for (const raw of between(md, "Appendix B. Pharmaceuticals", "Appendix C. Supplements").split("\n")) {
    if (!raw.trim() || FURNITURE.test(raw.trim()) || /^(The exam will focus|below\.)/.test(raw.trim())) continue;
    const cells = raw.split("•").slice(1).map((x) => x.trim());
    if (cells.length === 2) { const [l, r] = cells; out.push({ entry: l }); right = { entry: r }; out.push(right); continue; }
    if (cells.length === 1) {
      const m = cells[0].match(/^(.*?)\s{3,}(\S.*)$/); // 左欄一條 + 右欄續行
      if (m) { out.push({ entry: m[1] }); right.entry += " " + m[2]; }
      else { const item = { entry: cells[0] }; out.push(item); if (/^\s{10,}•/.test(raw)) right = item; }
    } else right.entry += " " + raw.trim();
  }
  return out;
}
/* 考綱寫法 → 紀錄 id。只收**同一個概念的不同寫法**(單複數、縮寫、口語);
 * 「Thyroid disorders」這種類別名不寫進來 —— 類別涵蓋哪些卡是主題對照(topic_mapped),要人審。 */
const ALIASES = {
  "ACPL Appendix A": {
    Luozhen: { ids: ["ex.ue8"], basis: "落枕穴 = 外勞宮(卡名「外勞宮（落枕穴）」)" },
    Bitong: { ids: ["ex.hn8"], basis: "鼻通 M-HN-14 = 上迎香 EX-HN8(卡上 evidence 已記載課件與 AD 稱 Bitong)" },
    "Shiqizhuixue/Shiqizhuixia": { ids: ["ex.b8"], basis: "十七椎穴/十七椎下 = 十七椎" },
    Bailao: { ids: ["ex.hn15"], basis: "百勞 = 頸百勞" },
    Baichongwo: { ids: ["ex.le3"], basis: "百蟲窩;卡上拼音誤植為 Baizhongwo,待修" },
  },
  "BIO Appendix A": {
    Aneurysm: ["cond.aneurysm", "卡名帶限定語"],
    "premature ventricular contraction": ["cond.premature_ventricular_contractions", "單複數"],
    "peripheral vascular disease": ["cond.peripheral_arterial_disease", "周邊血管病,考綱歸在動脈粥狀硬化下 = 周邊動脈疾病"],
    hypertension: ["cond.hypertension", "高血壓卡名帶限定語"],
    "Valvular disease": ["cond.valvular_heart_disease", "同義"],
    acne: ["cond.acne", "卡名帶限定語"], eczema: ["cond.eczema", "卡名帶限定語"], alopecia: ["cond.alopecia", "卡名帶限定語"],
    "Cushing’s": ["cond.cushing_syndrome", "口語簡稱"], "Addison’s": ["cond.addison_disease", "口語簡稱"],
    "Diabetes Type 1": ["cond.type_1_diabetes", "語序"], "Diabetes Type 2": ["cond.t2dm", "語序"],
    Obesity: ["cond.obesity", "卡名帶限定語"],
    "Diverticular diseases": ["cond.diverticular_disease", "單複數"], diverticulosis: ["cond.diverticular_disease", "同一張卡涵蓋"], diverticulitis: ["cond.diverticular_disease", "同一張卡涵蓋"],
    "Gastrointestinal polyps": ["cond.colonic_polyp", "庫內唯一腸胃息肉卡"],
    "Peptic ulcer": ["cond.peptic_ulcer", "卡名帶限定語"], "H. pylori": ["cond.h_pylori_infection", "同義"],
    cholecystitis: ["cond.acute_cholecystitis", "庫內唯一膽囊炎卡"],
    polycythemia: ["cond.polycythemia_vera", "庫內唯一紅血球增多卡"], "sickle cell": ["cond.sickle_cell_disease", "簡稱"],
    Tuberculosis: ["cond.tuberculosis_disease", "同義"],
    "bi-polar disorder": ["cond.bipolar_disorder", "連字號"], autism: ["cond.autism_spectrum_disorder", "簡稱"], alcohol: ["cond.alcohol_use", "物質使用障礙之酒精"],
    "meniscal injuries": ["cond.meniscus_injury", "單複數"], "disc herniation": ["cond.lumbar_disc_herniation", "庫內唯一椎間盤突出卡"], TMJD: ["cond.tmd", "縮寫變體"],
    "Concussion and traumatic brain injury": ["cond.concussion_mtbi", "同義"],
    "cauda equina": ["cond.cauda_equina_syndrome", "簡稱"], cluster: ["cond.cluster_headache", "Headaches 之例"], tension: ["cond.tension_headache", "Headaches 之例"],
    "Peripheral neuropathies": ["cond.peripheral_neuropathy", "單複數"], "Post-herpetic neuralgia": ["cond.postherpetic_neuralgia", "連字號"],
    Radiculopathies: ["cond.radiculopathy", "單複數"], "Guillain-Barre": ["cond.guillain_barre_syndrome", "簡稱"], "restless leg syndrome": ["cond.restless_legs", "單複數"],
    "polycystic ovarian syndrome (PCOS)": ["cond.pcos", "同義"], fibroids: ["cond.uterine_fibroids", "簡稱"],
    "chronic fatigue": ["cond.chronic_fatigue", "同義"], "sleep apnea": ["cond.sleep_apnea", "卡名帶限定語"],
    "pelvic floor prolapse": ["cond.pelvic_organ_prolapse", "同義"], "post-viral illness": null,
    // 2026-12-23 第二期補對:卡存在、名字不同。類別名只對到「明確屬於該類」的卡;
    // 範圍不確定的(tachycardia、strep、Foodborne illness、STI)寧可不對,沒標記 ≠ 不考(見 exhaustive_note)。
    Gastritis: ["cond.chronic_gastritis", "庫內唯一胃炎卡(慢性)"],
    Hepatitis: { ids: ["cond.viral_hepatitis", "cond.chronic_hepatitis_b", "cond.chronic_hepatitis_c", "cond.autoimmune_hepatitis"], basis: "肝炎各型卡" },
    Pancreatitis: { ids: ["cond.acute_pancreatitis", "cond.chronic_pancreatitis"], basis: "急性/慢性胰臟炎卡" },
    Stroke: { ids: ["cond.acute_ischemic_stroke", "cond.stroke_rehab"], basis: "急性缺血性中風卡 + 中風復健卡" },
    Vertigo: ["cond.dizziness_vertigo", "卡名帶「頭暈」"],
    Addictions: ["cond.substance_use_disorder", "成癮 = 物質使用障礙"],
    "Anxiety disorders": { ids: ["cond.anxiety", "cond.social_anxiety_disorder", "cond.separation_anxiety_disorder"], basis: "考綱類別名;庫內焦慮症各卡" },
    Incontinence: { ids: ["cond.stress_urinary_incontinence", "cond.urge_urinary_incontinence", "cond.mixed_urinary_incontinence"], basis: "考綱類別名;壓力性/急迫性/混合性尿失禁卡" },
    "Parathyroid disorders": { ids: ["cond.hyperparathyroidism", "cond.hypoparathyroidism"], basis: "考綱類別名;副甲狀腺亢進/低下卡" },
    "Pituitary disorders": { ids: ["cond.prolactinoma", "cond.acromegaly"], basis: "考綱類別名;垂體腫瘤所致的兩張卡" },
    "Bone density disorders": ["cond.osteoporosis", "庫內唯一骨密度卡"],
    "Intestinal/biliary obstruction": ["cond.bowel_obstruction", "腸阻塞卡;膽道阻塞無卡"],
    "Food sensitivity/allergies": ["cond.food_sensitivity", "卡名只寫前半"],
    "anorexia nervosa": ["cond.eating_disorder", "同一張卡涵蓋"], "bulimia nervosa": ["cond.eating_disorder", "同一張卡涵蓋"],
    nicotine: ["cond.smoking_cessation", "尼古丁使用障礙 = 戒菸卡"],
    "fungal infections": { ids: ["cond.tinea_corporis", "cond.tinea_pedis", "cond.tinea_cruris", "cond.tinea_capitis", "cond.onychomycosis"], basis: "皮膚真菌感染各卡(考綱列在 Contagious skin conditions 下)" },
    candidiasis: ["cond.vulvovaginal_candidiasis", "庫內唯一念珠菌卡(非皮膚)"],
    bronchitis: { ids: ["cond.acute_bronchitis", "cond.chronic_bronchitis"], basis: "急性/慢性支氣管炎卡" },
    sinusitis: { ids: ["cond.chronic_sinusitis", "cond.acute_bacterial_sinusitis"], basis: "慢性/急性細菌性鼻竇炎卡" },
    dysmenorrhea: { ids: ["cond.primary_dysmenorrhea", "cond.secondary_dysmenorrhea"], basis: "原發性/續發性痛經卡" },
    "low sperm count": ["cond.male_infertility", "男性不孕卡涵蓋精子數少"],
    nausea: ["sym.nausea", "考綱列在癌症治療副作用下;庫內是症狀卡「噁心」"],
    Dysuria: ["sym.dysuria", "考綱列的是症狀,庫內是症狀卡「尿痛」"], "painful urination": ["sym.dysuria", "Dysuria 的白話;症狀卡別名同字"],
    retention: ["cond.urinary_retention", "考綱列在 Dysuria 下 = 尿滯留"],
    postpartum: { ids: ["cond.postpartum_depression", "cond.postpartum_hemorrhage", "cond.postpartum_hypolactation"], basis: "產後各卡(考綱列在 Perinatal support 下)" },
  },
  "BIO Appendix C": {
    turmeric: ["supp.curcumin", "薑黃萃取"], "fish oils": ["supp.omega_3", "魚油 = EPA/DHA 來源"],
    A: ["supp.vitamin_a", "Vitamins 之例"], D: ["supp.vitamin_d3", "Vitamins 之例"], E: ["supp.vitamin_e", "Vitamins 之例"], K: ["supp.vitamin_k", "Vitamins 之例"], "B1-B12": ["supp.b_complex", "Vitamins 之例"],
  },
};
for (const t of Object.values(ALIASES)) for (const k of Object.keys(t)) { if (!t[k]) delete t[k]; else if (Array.isArray(t[k])) t[k] = { ids: [t[k][0]], basis: t[k][1] }; }

/** 完全相等的比對鍵:小寫、去所有格與標點。不做模糊比對。 */
const nameKey = (x) => String(x || "").toLowerCase().replace(/[’']s\b/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();

module.exports = { ALIASES, nameKey, FILES, EXPECTED, acplAppendixA, bioAppendixA, bioAppendixB, bioAppendixC, splitEntry };
