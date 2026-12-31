#!/usr/bin/env node
/* 被 needlingDepthConflict 硬攔的深度,不准從考試重點、配穴、研究段漏出來;沒有來源的深度也不准由程式補。
 * 跑的是 app.js 的真函式 + 正式 bundle,不是複製品。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const { pointAdapter } = require("./lib/extract-app-functions.js");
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
const view = pointAdapter(src);   // 正式轉換器,不自己拼:少併一個警告欄,被擋的穴就會少算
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
ok(!/withholdDepth/.test("") && ["withholdDepth(point, en ?", "withholdDepth(point, point.combinePointsEn)", "withholdDepth(point, rawText)", "withholdDepth(point, evidenceTextRaw(point))", "withholdDepth(point, point.cautions) || zh", "withholdDepth(point, heroCautionEn(point)) || en"].every((x) => src.includes(x)), "六個出口都接上守門(最後兩個是中英頂端艾灸格的小字;實際渲染在 test-point-danger-render)");
// 方向有衝突時,指示性的「直刺 / perpendicular」不准留在標記前面;警告句裡的要留
{ const S = { acumethodZh: "直刺0.5～1寸", acumethodEn: "Perpendicular insertion 0.5–1.0 cun", cautions: "", dangerLines: ["Rectum anterior — never perpendicular."] };
  const left = (c) => { c.contentMode = "english"; return [c.withholdDepth(S, "Between coccyx and anus; perpendicular 0.5-1.0 cun."), c.withholdDepth(S, "直刺0.5～1寸")]; };
  ok(left(ctx).every((t) => /withheld/.test(t) && !/perpendicular|直刺/i.test(t)), "方向衝突:直刺連同數字一起拿掉");
  ok(/嚴禁直刺/.test(ctx.withholdDepth(S, "嚴禁直刺0.5寸以上")) && /avoid perpendicular/.test(ctx.withholdDepth(S, "avoid perpendicular 0.5 cun")), "警告句的「嚴禁直刺」留著");
  ok(left(load((s) => s.replace('if (conflict === "depth") return held;', "return held;"))).some((t) => /perpendicular|直刺/i.test(t)), "負控:拿掉這條就留下方向");
  // 「直刺或向下斜刺」只拿掉直刺那一半(CV14、BL10);先說了禁止的整句留著;研究描述不改寫
  const cut = (t, c = ctx) => { c.contentMode = "english"; return c.withholdDepth(S, t); };
  ok(/^向下斜刺\[/.test(cut("直刺或向下斜刺0.5-0.8寸")) && /^oblique downward insertion \[/.test(cut("Perpendicular or oblique downward insertion 0.5–0.8 cun")) && /^斜刺\[/.test(cut("斜刺或直刺0.5寸")) && /^Oblique \[/.test(cut("Oblique or perpendicular 0.5 cun")), "「直刺或斜刺」只留斜刺");
  ok(/^Never oblique or perpendicular \[/.test(cut("Never oblique or perpendicular 0.5 cun")) && /先直刺或斜剌缺盆\[/.test(cut("先直刺或斜剌缺盆0.5寸")), "禁止句與研究描述的原話不改寫");
  ok(cut("Insert 0.2 cun perpendicularly then turn downward 0.5–1.0 cun.") === "Insert [depth withheld — source conflict] then turn downward [depth withheld — source conflict]." && /perpendicular/.test(cut("Never insert 0.5 cun perpendicularly")), "方向寫在數字後面也拿掉(CV22);禁止句留著");
  ok(/perpendicularly/.test(cut("Insert 0.2 cun perpendicularly then turn downward", load((s) => s.replace(/, "\(\?<=source conflict[^\n]*\);/, ", \"(?!)\");")))), "負控:拿掉第三道就留下 perpendicularly");
  const NEG = /禁|不可|不宜|不得|避免|忌|勿|\b(?:never|avoid|not?|deep)\b/i, dir = pts.filter((p) => ["self", "angle", "hold"].includes(ctx.needlingDepthConflict(view(p))));
  const residue = (c) => dir.flatMap((p) => ["english", "bilingual"].flatMap((m) => { c.contentMode = m; return ["cautions", "cautions_en", "cautions_zh", "exam_pearl", "exam_pearl_en", "combine_points_zh", "combine_points_en"].filter((k) => c.withholdDepth(view(p), [].concat(p[k] || []).join("\n")).split(/[,，。；;\n]|\.(?=\s|$)/).some((x) => /\[depth withheld|［深度來源衝突/.test(x) && /perpendicular|直刺/i.test(x) && !NEG.test(x))).map((k) => p.code + "/" + m + "/" + k); }));
  ok(dir.length > 0 && residue(ctx).length === 0, `正式資料方向衝突 ${dir.length} 穴(${dir.map((p) => p.code).join(" ")}),殘留直刺指示 ${residue(ctx).length} ${residue(ctx).slice(0, 5).join(" ")}`);
  // 負控用合成句:正式資料的 CV14、BL10 考點句修好之後,拿正式資料當負控會變成抓不到東西
  ok(/直刺/.test(cut("直刺或向下斜刺0.5-0.8寸", load((s) => s.replace("drop(held, perp + or + other)", "held")))), "負控:不處理「直刺或…」就抓得到"); }
// SOL S14-2:針法欄寫明「尚未完成安全核對」→ 沒有數字可比也要攔,考點、研究段的舊深度不准再出來
{ const H = { acumethodZh: "本穴的針刺深度或方向尚未完成安全核對，不提供未核准的操作參數。", acumethodEn: "", cautions: "" }, HE = { acumethodZh: "", acumethodEn: "The needling depth or direction for this point is pending safety verification.", cautions: "" };
  ctx.contentMode = "bilingual";
  ok(ctx.needlingDepthConflict(H) === "hold" && ctx.needlingDepthConflict(HE) === "hold", "待安全核對 → 硬攔(中文或英文任一邊寫明都算)");
  ok(!/0\.8|直刺/.test(ctx.withholdDepth(H, "考點:直刺0.8-1.2寸。")) && /待安全核對/.test(ctx.shortTechnique(H)) && !/來源衝突/.test(ctx.shortTechnique(H)), "待安全核對:舊深度與方向不印,頂端不謊稱來源衝突");
  ok(ctx.needlingDepthConflict({ acumethodZh: "本穴的安全針刺深度與方向尚未完成核對，不提供未核准的操作參數。", acumethodEn: "", cautions: "" }) === "hold" && ctx.needlingDepthConflict({ acumethodZh: "", acumethodEn: "Safe needling depth and direction have not yet been fully verified.", cautions: "" }) === "hold", "SOL S15-1 的寫法也算待安全核對");
  const noHold = load((s) => s.replace('return "hold";', "return null;")); noHold.contentMode = "bilingual";
  ok(/0\.8/.test(noHold.withholdDepth(H, "考點:直刺0.8-1.2寸。")), "負控:拿掉 hold 就漏"); }
// ---- C7-2:中文只給斜/橫刺、英文指示直刺;以及共用出口 AcuTingPointSafety ----
{
  const psSrc = src.match(/\nfunction pointSafetyApi\(\) \{[\s\S]*?\n\}\nglobalThis\.AcuTingPointSafety = pointSafetyApi\(\);\n/); if (!psSrc) throw new Error("app.js 找不到 pointSafetyApi");
  const c = load(); vm.runInContext(psSrc[0].replace(/\nglobalThis[^\n]*/, "") + "\nthis.PS = pointSafetyApi();", c); const PS = c.PS; c.contentMode = "bilingual";
  const byCode = new Map(pts.map((p) => [p.code, p]));
  const T = (zh, en, cautions) => ({ code: "X1", needling: zh, acumethod_zh: zh, acumethod_en: en, cautions: cautions || "" });
  ok(PS.conflict(T("斜刺0.3～0.5寸", "Perpendicular or oblique insertion 0.5 cun in the intercostal space")) === "angle", "胸壁:中文斜刺、英文直刺 → 攔");
  ok(PS.conflict(T("斜刺0.3～0.5寸", "Oblique insertion 0.3–0.5 cun in the intercostal space. CAUTION: deep perpendicular insertion risks pneumothorax.")) === null, "英文的 perpendicular 是警告 → 不攔");
  ok(PS.conflict(T("直刺或斜刺0.3～0.5寸", "Perpendicular insertion 0.3–0.5 cun", "近大血管、動脈")) === null, "中文本來就准直刺 → 不攔");
  ok(PS.conflict(T("橫刺0.3～0.5寸", "Perpendicular insertion 0.3–0.5 cun on the dorsum of the foot")) === null, "四肢穴沒有危險結構字樣 → 不攔(仍是資料問題)");
  // 正式資料:不綁穴位代碼。英文仍指示直刺、中文沒有直刺的危險區穴,每一個都要被攔;資料修好後這裡自然變 0
  const perp = (p) => /perpendicular/i.test(String(p.acumethod_en || "").split(/CAUTION|⚠|Contraindicat/i)[0]) && !/直刺/.test(String(p.needling || "") + String(p.acumethod_zh || "")) && /斜刺|橫刺|平刺|沿皮/.test(String(p.needling || "") + String(p.acumethod_zh || ""))
    && /肺尖|近肺|氣胸|胸壁|肋間|胸骨/.test([].concat(p.cautions || [], p.cautions_zh || [], p.contraindications || []).join(""));
  const hit = pts.filter(perp); ok(hit.every((p) => PS.conflict(p)), `正式資料英文直刺、中文斜橫的胸背穴 ${hit.length} 個全攔:${hit.map((p) => p.code).join(" ")}`);
  // 共用出口:每一穴每一個會提到針刺的欄位都不能漏深度,也不能把「沒資料」說成安全
  const FIELDS = ["acumethod_zh", "acumethod_en", "needling", "cautions_zh", "cautions_en", "exam_pearl", "exam_pearl_en", "combine_points_zh", "combine_points_en", "modern_research_zh", "evidence", "clinical_pearls", "contraindications"];
  const bad = []; let withheld = 0;
  for (const p of pts) for (const mode of ["bilingual", "english"]) { c.contentMode = mode; const k = PS.conflict(p); for (const f of FIELDS) { const r = PS.safeField(p, f); if (r.status === "withheld") withheld++; if (k && (DEPTH_AFTER.test(r.text) || r.status === "as_recorded")) bad.push(p.code + "/" + f); if (!r.text && r.status !== "no_data") bad.push(p.code + "/" + f + "/空"); } }
  ok(withheld > 0 && bad.length === 0, `共用出口:攔下 ${withheld} 欄次,漏出 ${bad.length} ${bad.slice(0, 5).join(" ")}`);
  ok(PS.safeField({ code: "Z" }, "acumethod_en").status === "no_data" && PS.safeField(null, "needling").status === "no_data", "沒資料回 no_data,不回「安全」");
  ok(!Object.values({ a: PS.safeField(byCode.get("ST36"), "acumethod_zh").status }).includes("safe"), "沒偵測到衝突只說 as_recorded");
  // 掃描:js/ 底下其他檔要讀穴位針刺欄位,就得走 AcuTingPointSafety
  const raw = /\.(?:acumethod_(?:zh|en)|acumethod(?:Zh|En)|techniqueNotes)\b/; const off = fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js") && raw.test(fs.readFileSync(path.join(ROOT, "js", f), "utf8")) && !/AcuTingPointSafety/.test(fs.readFileSync(path.join(ROOT, "js", f), "utf8")));
  ok(off.length === 0, `js/ 沒有繞過守門直接讀針刺欄位的檔 ${off.join(" ")}`);
}
// ---- 2026-12-27:「eLotus/AD 對照」跟英文同源,不能拿來替英文作證;注意事項的定位數字不是深度;督脈棘突間也算危險區 ----
{
  const OWN = '.split("\\n").filter((l) => !/【eLotus\\/AD 對照】/.test(l))', noFilter = (s) => { if (!s.includes(OWN)) throw new Error("負控找不到要拿掉的那段"); return s.replace(OWN, '.split("\\n")'); };
  const E = { techniqueNotes: "直刺0.3～0.5寸", acumethodZh: "直刺0.3～0.5寸\n【eLotus/AD 對照】肩胛骨上角處，直刺 0.5-0.8 寸。", acumethodEn: "Perpendicular insertion 0.5–0.8 cun. CAUTION: risks pneumothorax.", cautions: "" };
  ok(ctx.needlingDepthConflict(E) === "depth", "中文 0.3～0.5、對照行與英文 0.5–0.8 → 攔");
  ok(load(noFilter).needlingDepthConflict(E) === null, "負控:對照行沒排除就漏(TE15、GB24、KI27 原本就是這樣漏的)");
  ok(ctx.needlingDepthConflict({ ...E, acumethodZh: "直刺0.3～0.5寸", cautions: "第 3 胸椎旁開1.5寸,防氣胸" }) === "depth", "注意事項的「旁開1.5寸」不算針刺深度");
  ok(ctx.needlingDepthConflict({ ...E, acumethodEn: "Perpendicular insertion 0.3–0.5 cun. CAUTION: risks pneumothorax." }) === null, "英文跟中文主針法一樣深 → 不攔");
  const G = { techniqueNotes: "向上斜刺0.5～1寸", acumethodZh: "向上斜刺0.5～1寸\n【eLotus/AD 對照】直刺 0.5-1.0 寸。", acumethodEn: "Perpendicular insertion 0.5–1.0 cun below spinous process of T7 vertebra.", cautions: "" };
  ok(ctx.needlingDepthConflict(G) === "angle", "督脈胸椎段:中文向上斜刺、英文直刺 → 攔");
  ok(load((s) => s.replace("|spinous process/i", "/i")).needlingDepthConflict(G) === null, "負控:不認棘突就漏");
  // SI15(近肺尖)、GB25(深部為腎臟)原本只落到「提醒」那一級,數字照印
  const mild = { techniqueNotes: "直刺0.3～0.5寸", acumethodZh: "直刺0.3～0.5寸", acumethodEn: "Perpendicular insertion 0.8–1.0 cun." };
  for (const c of ["近肺尖，需斜刺淺刺並避免深刺", "深部為腎臟，不可深刺。", "右側深刺可能傷及腫大的肝臟"]) ok(ctx.needlingDepthConflict({ ...mild, cautions: c }) === "depth", "硬攔:" + c);
  ok(ctx.needlingDepthConflict({ ...mild, cautions: "皮膚破損處避免針刺" }) === "depth-soft", "沒提到臟器 → 只提醒,數字照印");
  // 正式資料,另寫一把尺(不共用上面的函式):提到氣胸的穴,英文深過中文自己的針法行,一穴都不准照印
  const top = (t) => Math.max(-1, ...[...String(t || "").matchAll(/(\d+(?:\.\d+)?)\s*(?:寸|cun)/g)].map((m) => +m[1]));
  const deep = pts.filter((p) => { const zh = [p.needling, p.acumethod_zh].map((v) => String(v || "").split("\n")[0]).join("\n"), en = String(p.acumethod_en || "").split(/CAUTION|⚠|\bbelow\b|\blateral\b|\binferior\b|\bsuperior\b|\bin\b|\bon\b|\bat\b/)[0];
    return top(zh) > 0 && top(en) > top(zh) + 0.05 && /氣胸|pneumothorax/i.test([p.cautions, p.cautions_zh, p.cautions_en, p.contraindications, p.acumethod_en].flat().join("")); });
  const miss = (c) => deep.filter((p) => { const k = c.needlingDepthConflict(view(p)); return !k || k.endsWith("-soft"); }).map((p) => p.code);
  ok(miss(ctx).length === 0, `氣胸穴英文較深 ${deep.length} 個全攔 ${miss(ctx).join(" ")}`);
  ok(deep.length === 0 || miss(load(noFilter)).length > 0, "負控:正式資料拿掉修法就有漏");
}
console.log(fail ? `FAIL test-withheld-depth: ${fail}` : "PASS test-withheld-depth"); process.exit(fail ? 1 : 0);
