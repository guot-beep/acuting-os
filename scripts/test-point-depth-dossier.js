#!/usr/bin/env node
/* 深度對照檔的抽取規則:警告不能算成指示、定位數字不能算成深度、課件抽取要對得上原文。 */
"use strict";
const assert = require("assert"), D = require("./build-point-depth-dossier.js");
let bad = 0; const t = (n, f) => { try { f(); console.log("ok   " + n); } catch (e) { bad++; console.log("FAIL " + n + "\n     " + e.message.slice(0, 300)); } };
const one = (s) => D.claims(s)[0] || null;
t("指示與數字", () => { const c = one("沿肋間隙橫刺0.3～0.5寸。"); assert.deepStrictEqual([c.says, c.min, c.max], [["transverse"], 0.3, 0.5]); assert.strictEqual(one("Obliquely 0.3 - 0.7 cun").max, 0.7); assert.strictEqual(one("Perpendicularly .5 - 1.0 cun").min, 0.5); });
t("警告裡的直刺不是指示", () => { for (const s of ["⚠️ 嚴禁直刺深刺以免刺傷肺臟致氣胸。", "CAUTION: Deep perpendicular insertion risks pneumothorax", "deep perpendicular insertion contraindicated due to pneumothorax risk", "不可直刺"]) { const c = one(s); assert.deepStrictEqual([c.says, c.bans, c.max], [[], ["perpendicular"], null], s); } });
t("同一句又指示又警告:分開記", () => { const c = one("斜刺0.5-0.8寸向脊柱方向，嚴禁直刺深刺以免致氣胸。"); assert.deepStrictEqual([c.says, c.bans, c.max], [["oblique"], ["perpendicular"], 0.8]); });
t("定位數字不算深度", () => { assert.strictEqual(one("第 1 胸椎棘突下旁開 3 寸"), null); assert.strictEqual(one("棘突下旁開 1.5 寸，斜刺 0.5 寸").max, 0.5); });
t("課件抽取:抽到 300 穴以上,五個 SOL 點名的穴與原文一致", () => { const b = D.book(); assert.ok(b.size > 300); for (const [k, page, s] of [["SI14", 139, "Obliquely 0.3 - 0.7 cun"], ["SP21", 110, "Obliquely 0.3 - 0.5 cun"], ["GB22", 281, "Obliquely 0.3 - 0.5 cun"], ["GB23", 281, "Obliquely 0.3 - 0.5 cun"], ["CV16", 334, "Subcutaneously 0.3 - 0.5 cun"]]) { assert.strictEqual(b.get(k).page, page, k); assert.ok(b.get(k).text.startsWith(s), k + " " + b.get(k).text); } });
t("對照檔只列說法:沒有任何一列自己填了裁定", () => { const o = D.build(); assert.ok(o.points.length > 50 && o.points.every((r) => r.sol_ruling === null)); // 這五穴要嘛被守門遮住,要嘛卡上每個指示性的深度都不超過 SOL N1 的裁定(SI14 0.6 寸,其餘 0.5 寸),而且不指示直刺
  for (const [c, lim] of [["SI14", 0.6], ["SP21", 0.5], ["GB22", 0.5], ["GB23", 0.5], ["CV16", 0.5]]) { const r = o.points.find((x) => x.code === c); if (r.screen === "withheld") continue;
    const over = r.card_claims.filter((q) => !q.warning && !/未核准|not an approved|textbook only/.test(q.quote) && (q.max > lim + 0.001 || q.says.includes("perpendicular"))); assert.strictEqual(over.length, 0, c + JSON.stringify(over)); } });
console.log(bad ? `FAIL point-depth-dossier rules: ${bad}` : "PASS point-depth-dossier rules: 6/6"); process.exit(bad ? 1 : 0);
