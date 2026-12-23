#!/usr/bin/env node
/**
 * build-point-depth-dossier.js — 針刺深度與方向的「全部說法」對照檔,交 SOL 醫學複核用。
 *
 *   node scripts/build-point-depth-dossier.js           寫 data/audits/point_depth_dossier.json
 *   node scripts/build-point-depth-dossier.js --check   重算一次,跟檔案不同就 FAIL(資料或課件改過要重產)
 *
 * 每一穴把卡片上每一個欄位、每一句寫到的深度與方向,跟課件(AP Point Book 的 NEEDLING 行)並列。
 * 只列說法,不判定誰對、不改任何卡片。課件抽不到就寫 null,不拿別的穴頂替。
 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, ".."), OUT = path.join(ROOT, "data/audits/point_depth_dossier.json"), BOOK = "curriculum/acupoints/AP Point Book (1).md";
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const PRE = { "Lu": "LU", "L.I.": "LI", "St": "ST", "Sp": "SP", "H": "HT", "Ht": "HT", "S.I.": "SI", "U.B.": "BL", "K": "KI", "Kid": "KI", "P": "PC", "Per": "PC", "T.B.": "TE", "TB": "TE", "S.J.": "TE", "SJ": "TE", "GB": "GB", "G.B.": "GB", "Liv": "LR", "Ren": "CV", "Du": "GV", "DU": "GV" };
const DIR = [["perpendicular", /直刺|垂直|perpendicular/i], ["oblique", /斜刺|斜向|oblique/i], ["transverse", /橫刺|平刺|沿皮|皮下|transverse|subcutaneous|horizontal/i]];
const NUM = /(\d*\.?\d+)\s*(?:[–\-~～至]|to)\s*(\d*\.?\d+)\s*(cun|寸|吋|inch)|(\d*\.?\d+)\s*(cun|寸|吋|inch)/gi;

/** 一段文字裡的針刺說法。只看提到刺法的子句;「旁開 1.5 寸」是定位,不算。 */
function claims(text) {
  const out = [];
  for (const raw of String(text || "").split(/(?<=[。；;\n])|\.(?=\s|$)/)) {
    const s = raw.trim(); if (!s) continue;
    // 每個方向分開判:前面緊接「嚴禁」或後面接「contraindicated / risks / 有氣胸風險」的是警告,不是指示
    const says = [], bans = []; let at = 1e9;
    for (const [k, re] of DIR) { const i = s.search(re); if (i < 0) continue;
      const before = s.slice(Math.max(0, i - 14), i), after = s.slice(i, i + 70).split(/[,，]/).slice(0, 2).join(",");
      if (/嚴禁|不可|不得|不宜|切勿|禁|避免|避开|avoid|never|not |no $|no deep |caution:? ?(?:deep )?$/i.test(before) || /^[^\d]*?(?:contraindicat|risks?\b|prohibited|有[^,，]{0,6}風險|或深刺有)/i.test(after)) bans.push(k); else { says.push(k); at = Math.min(at, i); } }
    if (!says.length && !bans.length) continue;
    const m = says.length ? [...s.slice(at).matchAll(NUM)][0] : null;
    out.push({ says, bans, min: m ? Number(m[1] || m[4]) : null, max: m ? Number(m[2] || m[4]) : null, warning: !says.length, quote: s.slice(0, 160) });
  }
  return out;
}
function book() {
  const lines = read(BOOK).split("\n"), map = new Map(); let page = null, cur = null;
  lines.forEach((l, i) => {
    const p = l.match(/^## p\.(\d+)/); if (p) { page = Number(p[1]); return; }
    const h = l.match(/^([A-Z][A-Za-z.]*)\s?(\d{1,2})\*?\s+["“]/); if (h) { cur = PRE[h[1]] ? PRE[h[1]] + Number(h[2]) : null; return; }
    const n = l.match(/^NEEDLING:\s*(.*)$/); if (!n || !cur || map.has(cur)) return;
    let t = n[1]; for (let k = i + 1; k < i + 5 && lines[k] && !/^[A-Z][A-Z &/-]{3,}:|^## /.test(lines[k]); k++) t += " " + lines[k].trim();
    map.set(cur, { page, text: t.trim().slice(0, 300) });
  });
  return map;
}
const FIELDS = ["needling", "acumethod_zh", "acumethod_en", "cautions", "cautions_zh", "cautions_en", "contraindications", "danger", "exam_pearl", "exam_pearl_en", "clinical_pearls", "combine_points_zh", "combine_points_en"];
const SOL_REQUESTED = ["SI14", "SP21", "GB22", "GB23", "CV16"];

function build() {
  const g = {}; vm.runInNewContext(read("data/generated/points_361.js"), Object.assign(g, { globalThis: g, window: g })); const pts = g.ACUTING_POINTS_361 || []; if (pts.length !== 361) throw new Error("讀到 " + pts.length + " 穴");
  const src = read("app.js"), m = src.match(/\nfunction needlingDepthConflict\([^)]*\) \{[\s\S]*?\n\}\n/); if (!m) throw new Error("app.js 找不到 needlingDepthConflict"); const guard = new Function(m[0] + "return needlingDepthConflict;")();
  const course = book(); if (course.size < 300) throw new Error(`課件只抽到 ${course.size} 穴的 NEEDLING 行,抽取壞了`);
  const s = (v) => (Array.isArray(v) ? v.filter(Boolean).join("\n") : String(v || ""));
  const rows = [];
  for (const p of pts) {
    const claimsOf = []; for (const f of FIELDS) for (const c of claims(s(p[f]))) claimsOf.push({ field: f, ...c });
    const say = claimsOf.filter((c) => !c.warning), k = course.get(p.code), cc = k ? claims(k.text).filter((c) => !c.warning) : [];
    const flag = guard({ code: p.code, techniqueNotes: s(p.needling), acumethodZh: s(p.acumethod_zh), acumethodEn: s(p.acumethod_en), cautions: s(p.cautions), dangerLines: s(p.danger).split("\n").filter(Boolean) });
    const cardMax = Math.max(-1, ...say.map((c) => c.max || -1)), courseMax = Math.max(-1, ...cc.map((c) => c.max || -1)), maxes = [...new Set(say.map((c) => c.max).filter((x) => x))];
    const cardPerp = say.some((c) => c.says.includes("perpendicular")), coursePerp = cc.some((c) => c.says.includes("perpendicular"));
    const issues = [];
    if (cc.length && cardMax > 0 && courseMax > 0 && cardMax > courseMax + 0.05) issues.push("card_deeper_than_course");
    if (cc.length && cardPerp && !coursePerp) issues.push("card_perpendicular_course_not");
    if (maxes.length > 1 && Math.max(...maxes) - Math.min(...maxes) > 0.05) issues.push("card_fields_disagree_on_depth");
    const zhD = say.filter((c) => /^(needling|acumethod_zh)$/.test(c.field)), enD = say.filter((c) => c.field === "acumethod_en"); if (enD.some((c) => c.says.includes("perpendicular")) && zhD.length && !zhD.some((c) => c.says.includes("perpendicular"))) issues.push("english_perpendicular_chinese_not");
    const text = s(p.cautions) + s(p.cautions_zh) + s(p.contraindications) + s(p.danger) + s(p.acumethod_en), chest = /氣胸|肺|胸壁|肋間|胸骨|心臟|pneumothorax|lung|pleura|intercostal|sternum/i.test(text), vital = /動脈|大血管|眼|延髓|脊髓|肝脾|內臟|artery|orbit|eyeball|medulla|spinal cord|viscera/i.test(text);
    if (!issues.length && !flag && !SOL_REQUESTED.includes(p.code)) continue;
    rows.push({ code: p.code, name_zh: p.name_zh || p.chinese, structure: chest ? "chest" : vital ? "vital" : "none_stated", screen: !flag ? "shown" : flag.endsWith("-soft") ? "shown_with_note" : "withheld", issues, course: k ? { file: BOOK, page: k.page, needling: k.text, claims: cc.map(({ says, min, max }) => ({ says, min, max })) } : null, card_claims: claimsOf, sol_ruling: null });
  }
  const rank = (r) => (SOL_REQUESTED.includes(r.code) ? 0 : 1) * 100 + (r.structure === "chest" ? 0 : r.structure === "vital" ? 10 : 20) + (r.screen === "withheld" ? 5 : 0) + (r.issues.includes("card_perpendicular_course_not") ? 0 : 1);
  rows.sort((a, b) => rank(a) - rank(b));
  const n = (f) => rows.filter(f).length;
  return { contract: "acuting-point-depth-dossier-v1", generated_by: "scripts/build-point-depth-dossier.js", note: "只並列說法,不判定誰對。sol_ruling 由 SOL 原話填;核准前不改針刺指引。課件為抽取文字,用數字前要回看原頁。",
    totals: { points: 361, course_needling_found: course.size, listed: rows.length, chest: n((r) => r.structure === "chest"), withheld_on_screen: n((r) => r.screen === "withheld"), shown_chest_deeper_than_course: n((r) => r.structure === "chest" && r.screen !== "withheld" && r.issues.includes("card_deeper_than_course")), perpendicular_against_course: n((r) => r.issues.includes("card_perpendicular_course_not")), english_perpendicular_chinese_not: n((r) => r.issues.includes("english_perpendicular_chinese_not")) }, points: rows };
}
const fmt = (o) => { const { points, ...h } = o; return JSON.stringify(h, null, 2).replace(/\n}$/, ',\n  "points": [\n') + points.map((r) => "    " + JSON.stringify(r)).join(",\n") + "\n  ]\n}\n"; };
if (require.main === module) {
  const o = build(), text = fmt(o);
  if (process.argv.includes("--check")) {
    const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : { points: [] }, keep = new Map(old.points.map((r) => [r.code, r.sol_ruling]));
    for (const r of o.points) if (keep.has(r.code)) r.sol_ruling = keep.get(r.code);
    const okv = fmt(o) === fmt(old); console.log(okv ? `PASS point-depth-dossier:${o.points.length} 穴` : "FAIL point-depth-dossier 過期:重跑 node scripts/build-point-depth-dossier.js"); process.exit(okv ? 0 : 1);
  }
  fs.writeFileSync(OUT, text); console.log(o.totals);
}
module.exports = { claims, book, build };
