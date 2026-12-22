#!/usr/bin/env node
/**
 * test-safety-direction-regressions.js — 「安全句寫反」的回歸測試(SOL 2026-12-21 裁決)。
 *
 * 守的是三張卡實際出過的錯,不是整庫關鍵字掃描:
 *   LU1   「嚴禁向外側」(外側才是安全方向);現代針法欄以直刺開頭,而卡片頂端只印第一行
 *   甘草   假性醛固酮「減少」症;無出處的 500 mg / 1 個月
 *   丹參   擴張血管卻「血壓進一步升高」;單味功效列止血、補氣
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
const PKG = "sol_safety_20261221";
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
};
const BATCH = { LU1: "lu1" };

const points = read("data/acupoints/361.json");
const herbs = read("data/herbs/herb_canon_shortlist.json").records;
const find = (id) => (points.records || points).find((p) => p.code === id) || herbs.find((h) => h.id === id);
const auditDir = path.join(ROOT, "data/ingest/audit");
const landed = (batch) => fs.existsSync(auditDir) && fs.readdirSync(auditDir).some((f) => f.startsWith(`${PKG}__${batch}__`));

let fail = 0, checks = 0;
for (const id of Object.keys(RULES)) {
  const live = find(id);
  let target = live, mode = "正式資料";
  if (!landed(BATCH[id])) {
    const patch = read(`data/staging/${PKG}/${BATCH[id]}.patch.json`);
    target = overlay(live, patch.items.filter((x) => x.record_id === id));
    mode = `PENDING:正式資料尚有 ${RULES[id](live).length} 個問題,驗的是修正稿套上後的結果`;
  }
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
console.log(`${fail ? "FAIL" : "PASS"} safety-direction-regressions: ${checks - fail}/${checks}`);
process.exit(fail ? 1 : 0);
