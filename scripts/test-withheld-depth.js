#!/usr/bin/env node
/* 被 needlingDepthConflict 硬攔的深度,不准從考試重點、配穴、研究段漏出來;沒有來源的深度也不准由程式補。
 * 跑的是 app.js 的真函式 + 正式 bundle,不是複製品。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
const fn = (name) => { const m = src.match(new RegExp(`\\nfunction ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n`)); if (!m) throw new Error(`app.js 找不到 ${name}`); return m[0]; };
const load = (mutate = (s) => s) => {
  const ctx = vm.createContext({ contentMode: "bilingual", escapeHtml: (s) => String(s) });
  vm.runInContext(mutate(["needlingDepthConflict", "withholdDepth", "boldMarkers", "examPearlSection", "formatTechniqueNotes", "shortTechnique"].map(fn).join("\n")), ctx);
  return ctx;
};
const g = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data/generated/points_361.js"), "utf8"), Object.assign(g, { globalThis: g, window: g }));
const pts = g.ACUTING_POINTS_361 || [];
const view = (p) => ({ code: p.code, acumethodZh: p.acumethod_zh || "", acumethodEn: p.acumethod_en || "", cautions: Array.isArray(p.cautions) ? p.cautions.join("\n") : p.cautions || "",
  techniqueNotes: typeof p.needling === "string" ? p.needling : "", examPearl: p.exam_pearl, examPearlEn: p.exam_pearl_en });
const DEPTH_AFTER = /(刺|insert|needl|perpendicular|oblique|transverse)[^。；;\n.]*?\d+(?:\.\d+)?\s*(?:[–\-~～至]\s*\d+(?:\.\d+)?)?\s*(?:cun|寸|吋|inch)/i;
const leaks = (ctx) => { let hard = 0; const bad = [];
  for (const p of pts) { const v = view(p), c = ctx.needlingDepthConflict(v); if (!c || c.endsWith("-soft")) continue; hard++;
    for (const mode of ["bilingual", "english"]) { ctx.contentMode = mode;
      if (DEPTH_AFTER.test(ctx.examPearlSection(v).replace(/<[^>]+>/g, "\n"))) bad.push(`${p.code}/${mode}/考試重點`);
      for (const k of ["combine_points_zh", "combine_points_en", "modern_research_zh"]) if (DEPTH_AFTER.test(ctx.withholdDepth(v, p[k]))) bad.push(`${p.code}/${mode}/${k}`); } }
  return { hard, bad }; };
let fail = 0; const ok = (cond, msg) => { if (!cond) fail++; console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); };
ok(pts.length === 361, `讀到 361 穴(實得 ${pts.length})`);
const ctx = load(), real = leaks(ctx);
ok(real.bad.length === 0, `硬衝突 ${real.hard} 穴,漏出深度 ${real.bad.length} 處 ${real.bad.join(" ")}`);
// 合成案例:正式資料修好後 hard 可能變 0,守門本身仍要有東西可驗
const X = { acumethodZh: "斜刺0.3-0.5寸", acumethodEn: "Oblique insertion 0.5–0.8 cun. CAUTION: pneumothorax.", cautions: "" };
ctx.contentMode = "bilingual";
ok(!/0\.5-0\.8/.test(ctx.withholdDepth(X, "旁開1.5寸。斜刺0.5-0.8寸,防氣胸。")) && /旁開1\.5寸/.test(ctx.withholdDepth(X, "旁開1.5寸。斜刺0.5-0.8寸,防氣胸。")), "攔深度、留定位數字");
ok(ctx.withholdDepth({ ...X, acumethodEn: "Oblique insertion 0.3–0.5 cun" }, "斜刺0.3-0.5寸") === "斜刺0.3-0.5寸", "沒有衝突就原文照印");
for (const mode of ["bilingual", "english"]) { ctx.contentMode = mode; ok(!/\d/.test(ctx.shortTechnique({})), `${mode}:沒有資料時頂端不准出現數字`); }
const broken = load((s) => s.replace('if (!raw || !conflict || conflict.endsWith("-soft")) return raw;', "return raw;"));
ok(/0\.5-0\.8/.test(broken.withholdDepth(X, "斜刺0.5-0.8寸")), "負控:拿掉守門就會漏");
ok(!/withholdDepth/.test("") && ["withholdDepth(point, en ?", "withholdDepth(point, point.combinePointsEn)", "withholdDepth(point, rawText)", "withholdDepth(point, evidenceTextRaw(point))"].every((x) => src.includes(x)), "四個出口都接上守門");
console.log(fail ? `FAIL test-withheld-depth: ${fail}` : "PASS test-withheld-depth"); process.exit(fail ? 1 : 0);
