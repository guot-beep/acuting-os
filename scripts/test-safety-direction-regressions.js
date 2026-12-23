#!/usr/bin/env node
/**
 * test-safety-direction-regressions.js — 「安全句寫反」的回歸測試(SOL 2026-12-21 裁決)。
 *
 * 守的是三張卡實際出過的錯,不是整庫關鍵字掃描:
 *   LU1   「嚴禁向外側」(外側才是安全方向);現代針法欄以直刺開頭,而卡片頂端只印第一行
 *   甘草   假性醛固酮「減少」症;無出處的 500 mg / 1 個月
 *   丹參   擴張血管卻「血壓進一步升高」;單味功效列止血、補氣
 *   LR14  第一行印直刺,同卡又寫嚴禁直刺;ST12 考點寫「ST12–ST18 一律斜刺」,把禁針的 ST17 包進去
 *
 * 檢查對象是**畫面會讀到的那一層**(中藥卡 safety_info 優先於記錄頂層),外加不上畫面的舊欄位。
 *
 * 修正稿還沒核准入庫時,正式資料仍是錯的:那時改驗「套上修正稿之後」,並印 PENDING。
 * 判斷「已入庫」看 data/ingest/audit/ 有沒有這一批的落庫紀錄;入庫後就只驗正式資料,寫回舊句會紅。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const clone = (x) => JSON.parse(JSON.stringify(x));
const text = (v) => (v === undefined || v === null ? "" : typeof v === "string" ? v : Object.values(v).map(text).join("\n"));

function setPath(obj, field, value) {
  const keys = field.replace(/\[(\d+)\]/g, ".$1").split(".");
  const last = keys.pop();
  keys.reduce((o, k) => o[k], obj)[last] = clone(value);
}
function overlay(record, items) {
  const r = clone(record);
  for (const it of items) {
    if (it.op === "source_update") continue;
    setPath(r, it.field, it.value);
  }
  return r;
}

/** 跟 js/knowledge.js safetyList 同一個取法:中英各自先看 safety_info,沒有才用記錄頂層。 */
const side = (r, k) => { const s = (r.safety_info || {})[k]; return s && s.length ? { from: "safety_info", list: s } : { from: "top", list: r[k] || [] }; };
const shownList = (r, f) => [...side(r, f + "_zh").list, ...side(r, f + "_en").list];
/** 兩側同層、等長,卡片才會中英配對;不然英文會掉到另一段。 */
const pairing = (r, f) => {
  const z = side(r, f + "_zh"), e = side(r, f + "_en");
  return z.from === e.from && z.list.length === e.list.length ? [] : [`${f}: 畫面上中英配不起來(${z.from} ${z.list.length} / ${e.from} ${e.list.length})`];
};

const pointPairs = (r) => ((r.cautions_zh || []).length === (r.cautions_en || []).length ? [] : ["cautions 中英條數不同"]);

// ---- 規則:回傳問題清單,空的就是過 ----
const RULES = {
  LU1(r) {
    const bad = [];
    const modern = { needling: r.needling, acumethod_zh: r.acumethod_zh };
    for (const [k, v] of Object.entries(modern)) {
      if (/直刺\s*\d/.test(v || "")) bad.push(`${k}: 現代操作欄出現直刺深度`);
      if (!/^建議向外側斜刺/.test(v || "")) bad.push(`${k}: 第一行要是向外側斜刺(卡片頂端只印第一行)`);
      if (/素問|針灸大成|留五呼/.test(v || "")) bad.push(`${k}: 古籍引文不可放在操作欄`);
    }
    if (!/^Oblique/.test(r.acumethod_en || "")) bad.push("acumethod_en: 要以 oblique 開頭");
    if (/perpendicular/i.test((r.acumethod_en || "").split(/CAUTION/)[0])) bad.push("acumethod_en: 指示段出現 perpendicular");
    const zhAll = text([r.cautions, r.cautions_zh, r.contraindications, r.needling, r.acumethod_zh, r.exam_pearl]);
    if (/(嚴禁|不可|切勿|避免|禁止)[^。；\n]{0,4}向外/.test(zhAll)) bad.push("安全方向(向外側)被寫成禁止");
    for (const k of ["cautions", "cautions_zh"]) {
      if (!/避免向內側深刺及垂直深刺/.test(text(r[k])) || !/氣胸/.test(text(r[k]))) bad.push(`${k}: 缺向內側/垂直深刺與氣胸警告`);
    }
    if (!/deep medial or perpendicular/i.test(text(r.cautions_en)) || !/pneumothorax/i.test(text(r.cautions_en))) bad.push("cautions_en: 缺對應警告");
    if ((r.cautions_zh || []).length !== (r.cautions_en || []).length) bad.push("cautions 中英條數不同");
    for (const q of ["刺膺中陷中肺，為喘逆仰息", "針三分，留五呼，灸五壯"]) {
      const hit = (r.classical_refs || []).find((c) => c.excerpt_zh.includes(q));
      if (!hit) bad.push(`古籍引文遺失: ${q}`);
      else if (!/非現代臨床操作指引/.test(hit.note_zh || "") || !hit.note_en) bad.push(`古籍引文沒標「非現代臨床操作指引」: ${q}`);
    }
    return bad;
  },
  LR14(r) {
    const bad = [];
    for (const k of ["needling", "acumethod_zh"]) {
      if (/(^|[^禁])直刺\s*\d/m.test(r[k] || "")) bad.push(`${k}: 出現直刺深度`);
      if (!/^斜刺[^\n]*避免垂直及深刺[^\n]*氣胸/.test(r[k] || "")) bad.push(`${k}: 第一行要是斜刺加警告(卡片頂端只印第一行)`);
    }
    if (!/^Oblique/.test(r.acumethod_en || "") || !/CAUTION: Avoid perpendicular and deep/.test(r.acumethod_en || "")) bad.push("acumethod_en: 要以 oblique 開頭並警告垂直/深刺");
    if (/第8肋間/.test(text([r.clinical_pearls, r.combine_points_zh, r.location_zh]))) bad.push("定位寫成第 8 肋間隙");
    if (!/pneumothorax/i.test(text(r.contraindications_en))) bad.push("contraindications_en: 缺氣胸");
    return bad.concat(pointPairs(r));
  },
  ST12(r) {
    const bad = [];
    for (const k of ["needling", "acumethod_zh"]) if (!/^淺刺，最深[^\n]*肺尖[^\n]*禁深刺/.test(r[k] || "")) bad.push(`${k}: 第一行要有深度上限與肺尖警告`);
    if (!/maximum 0\.3–0\.5/.test(r.acumethod_en || "") || !/subclavian artery/.test(r.acumethod_en || "")) bad.push("acumethod_en: 缺深度上限或避開動脈");
    if (/宜直刺/.test(r.cautions || "")) bad.push("cautions: 禁深刺的句子裡又寫宜直刺");
    for (const k of ["exam_pearl", "examPearl"]) if (/一律/.test(r[k] || "") || !/ST17[^；。]*禁針/.test(r[k] || "")) bad.push(`${k}: 沒把 ST17 列為禁針`);
    for (const k of ["exam_pearl_en", "examPearlEn"]) if (!/ST17 is never needled/.test(r[k] || "")) bad.push(`${k}: 英文缺 ST17 禁針`);
    for (const k of ["evidence", "modern_research_zh"]) if (/斜刺0\.5~0\.8寸/.test(r[k] || "") && !/非操作指引/.test(r[k])) bad.push(`${k}: 超過深度上限的研究操作沒有標示`);
    if (r.evidence !== r.modern_research_zh) bad.push("evidence 與 modern_research_zh 不同字,卡片會印兩次");
    if (!/pneumothorax/i.test(text(r.contraindications_en))) bad.push("contraindications_en: 缺氣胸");
    return bad.concat(pointPairs(r));
  },
  "herb.gan_cao"(r) {
    const bad = [];
    const shown = shownList(r, "cautions");
    const all = text(r);
    if (/醛固酮(減少|缺乏|低下)/.test(all) || /pseudo-?hypoaldosteron/i.test(all)) bad.push("假性醛固酮增多症寫成減少");
    for (const v of [r.cautions, ...shown]) if (/500 ?mg/i.test(v || "")) bad.push("無出處的 500 mg 又出現在安全欄");
    for (const [lang, inc, adi, sens, notHerb] of [["zh", /假性醛固酮增多症/, /不足以建立[^。]*ADI/, /敏感族群/, /不是甘草飲片重量/],
      ["en", /pseudo(hyper)?aldosteronism/i, /ADI\) has not been established/, /Susceptible individuals/, /not a weight of licorice root/]]) {
      const t = shown.filter((s) => (lang === "zh") === /[㐀-鿿]/.test(s)).join("\n");
      for (const re of [inc, adi, sens, notHerb]) if (!re.test(t)) bad.push(`cautions_${lang}: 缺 ${re.source}`);
    }
    return bad.concat(pairing(r, "cautions"));
  },
  "herb.dan_shen"(r) {
    const bad = [];
    const caut = shownList(r, "cautions").join("\n"), contra = shownList(r, "contraindications").join("\n");
    // import_artifacts 是留存原文的地方,不檢查
    const live = text({ ...r, import_artifacts: null, modern_functions_detail_zh: null });
    if (/血壓[^。；\n]{0,6}升高|血壓過高者忌用/.test(live)) bad.push("擴張血管卻寫血壓升高");
    if (/(rais|increas|elevat)\w* blood pressure/i.test(live)) bad.push("英文寫血壓升高");
    if (/止血|補氣/.test(live) || /stop\w* bleeding|tonif\w+ qi/i.test(live)) bad.push("單味功效仍列止血或補氣");
    if (/涼血止血/.test(text(r.modern_functions_detail_zh))) bad.push("功效說明仍寫涼血止血");
    for (const f of ["活血祛瘀", "通經止痛", "清心除煩", "涼血消癰"]) if (!(r.functions_zh || []).includes(f)) bad.push(`核心功效缺 ${f}`);
    if ((r.functions_zh || []).length !== (r.actions_en || []).length) bad.push("functions_zh 與 actions_en 條數不同");
    if (!/孕期應避免使用/.test(contra) || !/Avoid use during pregnancy/.test(contra)) bad.push("畫面上的禁忌區缺孕期警示");
    if (/孕婦[^。；]{0,8}慎用。/.test(text(r.safety_info)) || /caution during pregnancy/i.test(contra)) bad.push("安全層仍把孕期寫成只是慎用");
    if (!/增加低血壓風險/.test(caut) || !/increase the risk of hypotension/.test(caut)) bad.push("缺低血壓警示");
    if (!/warfarin 者應避免併用/.test(caut)) bad.push("缺 warfarin 警示");
    for (const w of ["藥理交互作用", "檢測干擾", "毒性風險"]) if (!caut.includes(w)) bad.push(`digoxin 沒分開寫:${w}`);
    if (!/讀數改變不等於血中真實濃度改變/.test(caut)) bad.push("檢測干擾被當成真實濃度");
    if (/經典古訓/.test(caut)) bad.push("慎用區被古訓佔住");
    return bad.concat(pairing(r, "cautions"), pairing(r, "contraindications"));
  },
};
/** 把當初的錯句放回去,每一個都必須被抓到。 */
const SABOTAGE = {
  LU1: [
    (r) => { r.cautions = "嚴禁向外側或深刺，宜向外斜刺 0.5-0.8 寸，以免傷及肺臟造成氣胸。"; },
    (r) => { r.acumethod_zh = "直刺0.3～0.5寸，局部酸脹\n\n" + r.acumethod_zh; },
    (r) => { r.needling = "直刺0.3～0.5寸，局部酸脹"; },
    (r) => { r.acumethod_en = "Perpendicular insertion 0.3-0.5 cun."; },
    (r) => { r.classical_refs = r.classical_refs.slice(0, 4); },
    (r) => { r.classical_refs.forEach((c) => { delete c.note_zh; }); },
    (r) => { r.cautions_en = r.cautions_en.slice(0, 1); },
  ],
  LR14: [
    (r) => { r.acumethod_zh = "直刺0.3～0.5寸\n" + r.acumethod_zh; },
    (r) => { r.needling = "直刺0.3～0.5寸"; },
    (r) => { r.acumethod_en = "Perpendicular insertion 0.3-0.5 cun."; },
    (r) => { r.clinical_pearls[1] = r.clinical_pearls[1].replace("第6肋", "第8肋"); },
    (r) => { r.combine_points_zh = r.combine_points_zh.replace("第6肋", "第8肋"); },
    (r) => { r.cautions_en = r.cautions_en.slice(0, 1); },
  ],
  ST12: [
    (r) => { r.cautions = "嚴禁直刺過深，宜直刺 0.3-0.5 寸。"; },
    (r) => { r.acumethod_zh = "直刺 0.3-0.5 寸。"; },
    (r) => { r.exam_pearl = "這一段的針法一律 0.3–0.5 吋斜刺。"; },
    (r) => { r.exam_pearl_en = "。 ST12  ST18 「」， 0.3–0.5 。"; },
    (r) => { r.evidence = r.evidence.replace("非操作指引", ""); },
    (r) => { r.modern_research_zh = r.modern_research_zh.replace("非操作指引", ""); },
    (r) => { r.cautions_en = r.cautions_en.slice(0, 1); },
  ],
  "herb.gan_cao": [
    (r) => { r.cautions = "可能產生「假性醛固酮減少症」。"; },
    (r) => { r.cautions_zh[2] = "長期高劑量服用甘草甜素（每日超過 500mg，連續 1 個月）可能產生假性醛固酮增多症。"; },
    (r) => { r.cautions_en[2] = "Prolonged high-dose glycyrrhizin (>500 mg/day for a month) may cause pseudoaldosteronism."; },
    (r) => { r.cautions_en.splice(4, 1); },
  ],
  "herb.dan_shen": [
    (r) => { r.cautions += "\n血壓過高者忌用：丹參擴張血管，血壓過高者使用恐導致血壓進一步升高。"; },
    (r) => { r.functions_zh[1] = "止血"; },
    (r) => { r.actions_en[1] = "Stop Bleeding"; },
    (r) => { r.clinical_use_note += "補氣"; },
    (r) => { r.safety_info.cautions_zh = ["Bastyr 經典古訓：「一味丹參散，功同四物湯」"]; },
    (r) => { r.safety_info.toxicity_zh = "無毒。月經過多及孕婦慎用。"; },
    (r) => { r.contraindications_zh.shift(); },
    (r) => { r.cautions_zh = r.cautions_zh.filter((x) => !/檢測干擾/.test(x)); r.cautions_en = r.cautions_en.filter((x) => !/assay interference/.test(x)); },
  ],
};
const SOL = "sol_safety_20261221", PTS = "point_safety_20261222";
const BATCH = { LU1: [SOL, "lu1"], "herb.gan_cao": [SOL, "herbs"], "herb.dan_shen": [SOL, "herbs"], LR14: [PTS, "lr14_st12"], ST12: [PTS, "lr14_st12"] };

const points = read("data/acupoints/361.json");
const herbs = read("data/herbs/herb_canon_shortlist.json").records;
const find = (id) => (points.records || points).find((p) => p.code === id) || herbs.find((h) => h.id === id);
const auditDir = path.join(ROOT, "data/ingest/audit");
// 兩份課件都明寫的深度(上限,寸)與卡片角度。中英兩側第一個深度都要是它;BL41、BL43 課件寫直刺,稿子維持斜刺,待 SOL。
const DEPTH = { BL12: [0.7, "斜刺"], BL16: [0.7, "斜刺"], SP21: [0.5, "橫刺"], PC3: [0.7, "直刺"] };
for (let n = 41; n <= 51; n++) DEPTH["BL" + n] = [0.5, "斜刺"];
const EN_ANGLE = { 斜刺: /^Oblique/, 橫刺: /^Transverse/, 直刺: /^Perpendicular/ };
const firstMax = (t) => { const m = /(\d(?:\.\d+)?)\s*[–~～-]\s*(\d(?:\.\d+)?)/.exec(t || ""); return m ? Number(m[2]) : null; };
for (const [code, [max, angle]] of Object.entries(DEPTH)) {
  BATCH[code] = [PTS, "depth15"];
  RULES[code] = (r) => {
    const bad = [];
    for (const k of ["needling", "acumethod_zh", "acumethod_en"]) if (firstMax(r[k]) !== max) bad.push(`${k}: 第一個深度上限要是課件的 ${max}`);
    if (!String(r.acumethod_zh).split("\n")[0].includes(angle)) bad.push(`acumethod_zh: 第一行角度要是${angle}`);
    if (!(EN_ANGLE[angle].test(r.acumethod_en || "") || (code === "SP21" && EN_ANGLE["斜刺"].test(r.acumethod_en || "")))) bad.push("acumethod_en: 角度與中文不同");
    if (/^(SP21|PC3)$/.test(code)) for (const k of ["exam_pearl", "exam_pearl_en"]) if (firstMax(r[k]) !== max) bad.push(`${k}: 考點深度與課件不同`);
    if (code === "BL45") for (const k of ["combine_points_zh", "clinical_pearls"]) if (/向椎體方向斜刺/.test(JSON.stringify(r[k] || ""))) bad.push(`${k}: 還有「向椎體斜刺 0.5～0.8」的副本`);
    return bad;
  };
  SABOTAGE[code] = [
    (r) => { r.acumethod_en = r.acumethod_en.replace(/\d\.\d–\d\.\d/, "0.5–1.0"); },
    (r) => { r.acumethod_en = (angle === "直刺" ? "Oblique " : "Perpendicular ") + r.acumethod_en; },
  ];
}
// SP21.acumethod_en 由另一份稿子交(同一欄不交兩份)
const ALSO = { SP21: ["needling_direction_20261222", "en_direction_5"] };
const landed = ([pkg, batch]) => fs.existsSync(auditDir) && fs.readdirSync(auditDir).some((f) => f.startsWith(`${pkg}__${batch}__`));

let fail = 0, checks = 0;
const finalOf = {};
for (const id of Object.keys(RULES)) {
  const live = find(id);
  let target = live, mode = "正式資料";
  if (!landed(BATCH[id])) {
    const patch = read(`data/staging/${BATCH[id].join("/")}.patch.json`);
    target = overlay(live, patch.items.filter((x) => x.record_id === id));
    mode = `PENDING:正式資料尚有 ${RULES[id](live).length} 個問題,驗的是修正稿套上後的結果`;
  }
  if (ALSO[id] && !landed(ALSO[id])) target = overlay(target, read(`data/staging/${ALSO[id].join("/")}.patch.json`).items.filter((x) => x.record_id === id));
  finalOf[id] = target;
  const bad = RULES[id](target);
  checks++;
  if (bad.length) { fail++; console.error(`FAIL ${id} (${mode})\n  - ${bad.join("\n  - ")}`); } else console.log(`ok   ${id} (${mode})`);
  SABOTAGE[id].forEach((mutate, i) => {
    checks++;
    const r = clone(target);
    mutate(r);
    if (RULES[id](r).length <= bad.length) { fail++; console.error(`FAIL ${id} 破壞測試 #${i + 1} 沒被抓到`); }
  });
}
// ---- 顯示端:真的跑 app.js 的兩個函式。來源衝突的穴位,頂端那一格不准印出進針數字 ----
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
const grab = (name) => { const m = app.match(new RegExp(`\\nfunction ${name}\\(point\\) \\{[\\s\\S]*?\\n\\}\\n`)); if (!m) throw new Error(`app.js 找不到 ${name}`); return m[0]; };
const tile = (src, mode) => new Function("contentMode", "formatTechniqueNotes", src + "; return { shortTechnique, needlingDepthConflict };")(mode, () => "");
const src = grab("shortTechnique") + grab("needlingDepthConflict");
const view = (p) => ({ acumethodZh: p.acumethod_zh, acumethodEn: p.acumethod_en, cautions: p.cautions, techniqueNotes: p.needling || "", needling: p.needling });
const bothBad = { acumethod_zh: "直刺0.3～0.5寸", acumethod_en: "Oblique 0.5 cun. CAUTION: pneumothorax", cautions: "嚴禁直刺深刺以免氣胸。" };
const okPoint = { acumethod_zh: "斜刺 0.3～0.5 寸。", acumethod_en: "Oblique 0.3–0.5 cun.", cautions: "" };
for (const mode of ["bilingual", "english"]) {
  const f = tile(src, mode);
  checks += 2;
  if (/\d/.test(f.shortTechnique(view(bothBad)))) { fail++; console.error(`FAIL 頂端格(${mode}):來源衝突仍印出數字`); }
  if (!/0\.3/.test(f.shortTechnique(view(okPoint)))) { fail++; console.error(`FAIL 頂端格(${mode}):沒有衝突的穴位也被藏掉`); }
}
// 修正稿套上後,這 17 穴的來源衝突要真的解除,頂端才會恢復數字
for (const code of [...Object.keys(DEPTH), "LR14", "ST12"]) {
  checks++;
  const c = tile(src, "bilingual").needlingDepthConflict(view(finalOf[code]));
  if (c) { fail++; console.error(`FAIL ${code}: 修正後仍被判為來源衝突(${c})`); }
}
const conflicts = (points.records || points).filter((p) => { const c = tile(src, "bilingual").needlingDepthConflict(view(p)); return c && !c.endsWith("-soft"); });
console.log(`     來源衝突、不顯示進針數字的穴位 ${conflicts.length}:${conflicts.map((p) => p.code).join(" ")}`);
console.log(`${fail ? "FAIL" : "PASS"} safety-direction-regressions: ${checks - fail}/${checks}`);
process.exit(fail ? 1 : 0);
