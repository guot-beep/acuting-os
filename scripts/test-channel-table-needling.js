#!/usr/bin/env node
/* SOL S15-5:經絡總表的高風險穴不印針刺深度,只指回穴位卡;四肢穴照印;禁忌句留著。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "app.js"), "utf8").replace(/\r/g, "");
const s = app.indexOf("function channelTableHighRisk"), e = app.indexOf("function needlingArticle(point)");
if (s < 0 || e < s) { console.error("FAIL 找不到總表規則"); process.exit(1); }
const ctx = { AcuTingPointCode: require(path.join(root, "js/point-code.js")), pointSafetyApi: () => ({ conflict: (p) => p.conflict || null }), points: [] };
vm.createContext(ctx); vm.runInContext(app.slice(s, e), ctx);
const j = JSON.parse(fs.readFileSync(path.join(root, "data/channels/channels_and_charts.json"), "utf8"));
const all = (Array.isArray(j) ? j : Object.values(j)).flatMap((c) => c.points_curriculum || []);
let fail = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fail++; };
const FIG = /\d(?:\.\d+)?\s*(?:寸|cun|inch)/i, held = all.filter((p) => ctx.channelTableDefersNeedling(p.code, null));
ok(all.length > 300 && held.length > 120, `總表 ${all.length} 穴,高風險 ${held.length} 穴`);
const leak = held.filter((p) => [false, true].some((en) => FIG.test(ctx.channelTableNeedling(p, en, null)) || /(?:直刺|斜刺|perpendicular|oblique)[^。.;；]*\d(?:\.\d+)?\s*(?:寸|cun|inch)/i.test(ctx.channelTableNotes(p, en, null))));
ok(!leak.length, "高風險穴中英都不印深度 " + leak.map((p) => p.code).join(" "));
const g = (c) => all.find((p) => p.code === c);
for (const c of ["BL13", "BL23", "DU15", "REN22", "ST12", "GB21"]) ok(ctx.channelTableDefersNeedling(c, null), c + " 指回穴位卡");
ok(/避免深刺致氣胸/.test(ctx.channelTableNeedling(g("BL13"), false, null)), "避開肺的警告留著");
ok(/禁/.test(ctx.channelTableNeedling(g("ST17"), false, null)), "乳中禁針句留著");
ok(FIG.test(ctx.channelTableNeedling(g("ST36"), false, null)), "四肢穴(ST36)照印");
ok(!FIG.test(ctx.channelTableNeedling(g("ST36"), false, { conflict: "hold" })), "穴位卡已攔下的穴,總表也不印");
ok(!/[\u3400-\u9fff]/.test(held.map((p) => ctx.channelTableNeedling(p, true, null)).join("")), "英文畫面不印中文針法");
ok((app.match(/channelTableNeedling\(p, en, channelTableCard/g) || []).length === 1 && (app.match(/channelTableNotes\(p, en, channelTableCard/g) || []).length === 1, "畫面真的走這條規則");
ok(/衝脈/.test(ctx.channelTableNotes(g("ST30"), true, null)) && /Back-Shu/.test(ctx.channelTableNotes(g("BL13"), true, null)), "英文重點只剩標點時改印中文,完整的英文照印");
ok(/p\.nameEn \|\| channelTableCard\(p\.code\)\?\.english/.test(app), "英文穴名缺值時不印 undefined");
ok(!/AcuTingPointSafety|\bconst [A-Z_]{4,}|^const /m.test(app.slice(s, e).replace(/\/\*[\s\S]*?\*\//g, "")), "首頁第一次繪製就會用到:不准依賴晚建立的全域或頂層 const");
console.log(fail ? "FAIL test-channel-table-needling" : "PASS test-channel-table-needling"); process.exit(fail ? 1 : 0);
