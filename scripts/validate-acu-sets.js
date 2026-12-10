#!/usr/bin/env node
/* validate-acu-sets.js — 針灸分組解析器(js/acu-sets.js;D39,docs/CLINICAL_RECORD_CONTRACT.md §4)的真值表。
 *
 * 驗收(Standard v2 §9「Acupuncture sets」):所有原文、分組、留針時間、側別、看不懂的寫法都保留;解析不改輸入。
 * 全部虛構寫法;穴位代號用一個小的虛構索引,走 js/auto-link.js 同一套對照。 */
"use strict";
const S = require("../js/acu-sets.js");
const A = require("../js/auto-link.js");

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; return; }
  fail++; console.log(`FAIL ${name}${detail ? " — " + detail : ""}`);
}
const idx = A.buildPointIndex([
  { code: "LI4", nameZh: "合谷", pinyin: "he gu" }, { code: "LI15", nameZh: "肩髃", pinyin: "jian yu" },
  { code: "SI11", nameZh: "天宗", pinyin: "tian zong" }, { code: "ST36", nameZh: "足三里", pinyin: "zu san li" },
  { code: "SP9", nameZh: "陰陵泉", pinyin: "yin ling quan" }, { code: "GB20", nameZh: "風池", pinyin: "feng chi" },
  { code: "T22.05", nameZh: "靈骨", pinyin: "ling gu" }, { code: "EX-UE9", nameZh: "八邪", pinyin: "ba xie" }
]);
const O = { index: idx, autoLink: A };
const flat = (p) => p.sets.flatMap((s) => s.items);

// 1. 新格式:兩組、分鐘、側別、董氏、奇穴代號對不到、阿是穴描述
{
  const t = "Set 1: 15 mins\nLI-15 / 肩髃 (L)\nSI-11 / 天宗\nM-UE-48 / 肩前\nSet 2: 20 mins\nST-36 / 足三里 (B)\n22.05 / 靈骨 (R)\nAshi points / 阿是穴 (R upper trapezius)";
  const p = S.parse(t, O);
  check("新格式:兩組", p.counts.sets === 2 && p.grouped, JSON.stringify(p.counts));
  check("新格式:分鐘", p.sets[0].minutes === 15 && p.sets[1].minutes === 20);
  check("新格式:項目數", p.counts.items === 6, String(p.counts.items));
  check("新格式:經穴代號", p.sets[0].items[0].code === "LI15" && p.sets[0].items[0].mapped);
  check("新格式:側別 L / 空 / B / R", p.sets[0].items[0].side === "L" && p.sets[0].items[1].side === "" && p.sets[1].items[0].side === "B" && p.sets[1].items[1].side === "R");
  check("新格式:董氏", p.sets[1].items[1].code === "T22.05" && p.sets[1].items[1].system === "tung");
  const mue = p.sets[0].items[2];
  check("對不到卡的奇穴照樣回傳原文", !mue.mapped && mue.raw === "M-UE-48 / 肩前" && mue.system === "extra" && mue.nameZh === "肩前");
  const ashi = p.sets[1].items[2];
  check("阿是穴:不推成穴位、括號備註不是側別", !ashi.mapped && ashi.system === "ashi" && ashi.side === "" && ashi.raw.includes("upper trapezius"));
  check("分鐘數不是穴位", !flat(p).some((i) => /\bmins?\b/i.test(i.raw)));
  check("中文名", p.sets[1].items[0].nameZh === "足三里");
}
// 2. 舊格式標題
{
  const p = S.parse("Set 1 (15 min):\nLI4\nSet 2 — 20 minutes:\nGB20\nSet 3 — Duration not documented:\nST36", O);
  check("舊標題:分鐘(括號 / 破折號)", p.sets[0].minutes === 15 && p.sets[1].minutes === 20, JSON.stringify(p.sets.map((s) => s.minutes)));
  check("舊標題:未記載時間", p.sets[2].minutes === null && p.sets[2].minutesNote === "not_documented");
  check("舊標題:每組一穴", p.sets.every((s) => s.items.length === 1));
}
// 3. 沒分組的逗號清單
{
  const p = S.parse("LI4 合谷、ST36 足三里、22.05 靈骨、M-UE-48 肩前", O);
  check("清單:一個未分組", !p.grouped && p.sets.length === 1 && p.sets[0].index === 0);
  check("清單:切成四項", p.counts.items === 4, String(p.counts.items));
  check("清單:三項連到代號", p.counts.mapped === 3, String(p.counts.mapped));
}
// 4. 手法欄的分組寫法(【…】前綴、一行多組、中文分鐘)
{
  const p = S.parse("【原記錄·分組】第1組 15 分:LI4、LI15;第2組 15 分:ST36、SP9;第3組 10 分:22.05、EX-UE9", O);
  check("中文分組:三組", p.counts.sets === 3, JSON.stringify(p.counts));
  check("中文分組:分鐘", p.sets.map((s) => s.minutes).join(",") === "15,15,10", p.sets.map((s) => s.minutes).join(","));
  check("中文分組:每組兩穴且都連得到", p.sets.every((s) => s.items.length === 2) && p.counts.unmapped === 0, JSON.stringify(p.counts));
  check("中文分組:前綴不變成項目", !flat(p).some((i) => /原記錄/.test(i.raw)));
}
// 5. 散文不切
{
  const line = "Two Ashi points in a V-shaped configuration near the neck, without electrical stimulation.";
  const p = S.parse("Set 1: 15 mins\n" + line + "\nHua Tuo Jia Ji C4–C7, bilaterally.", O);
  check("散文:整行一項", p.sets[0].items.length === 2 && p.sets[0].items[0].raw === line, JSON.stringify(p.sets[0].items.map((i) => i.raw)));
  check("散文:bilaterally → B", p.sets[0].items[1].side === "B");
  check("散文:不連代號", p.counts.mapped === 0);
}
// 6. 耳穴、影像、頭皮
{
  const p = S.parse("Set 1: 10 mins\nAuricular Shenmen\nHand facial images\nMotor Center", O);
  check("分類:耳 / 影像 / 頭皮", p.sets[0].items.map((i) => i.system).join(",") === "ear,image,scalp", p.sets[0].items.map((i) => i.system).join(","));
  check("分類:全部 mapped:false", p.counts.unmapped === 3);
}
// 7. 空值、不改輸入、沒給索引也能分組
{
  check("空字串", S.parse("").sets.length === 0 && S.parse(null).counts.items === 0);
  const t = "Set 1: 15 mins\nLI-4 / 合谷 (L)";
  const copy = t.slice();
  const p = S.parse(t);
  check("不改輸入", t === copy);
  check("沒給索引:照樣分組、不連代號", p.counts.sets === 1 && p.counts.mapped === 0 && p.sets[0].items[0].side === "L");
  check("同樣輸入同樣輸出", JSON.stringify(S.parse(t, O)) === JSON.stringify(S.parse(t, O)));
}
// 8. 往返:每一行非標題原文都出現在某個項目的 raw 裡(沒有文字被吃掉)
{
  const t = "Set 1: 15 mins\nLI-15 / 肩髃 (L)\nAuricular liver, heart, spleen\nSet 2: 15 mins\nLI4 合谷、ST36 足三里\nDai Mai, three needles around the waist.";
  const p = S.parse(t, O);
  const raws = flat(p).map((i) => i.raw).join("\n");
  const lost = t.split("\n").filter((l) => !/^Set\s*\d/.test(l)).flatMap((l) => l.split(/[、]/)).filter((frag) => !raws.includes(frag.trim()));
  check("往返:沒有原文被吃掉", lost.length === 0, JSON.stringify(lost));
  check("往返:耳穴三個器官名不拆", p.sets[0].items.length === 2, JSON.stringify(p.sets[0].items.map((i) => i.raw)));
  const canon = S.toCanonical(p);
  check("標準格式:組頭", /^Set 1: 15 mins$/m.test(canon) && /^Set 2: 15 mins$/m.test(canon));
  check("標準格式:再解析一次組數項目數相同", (() => { const q = S.parse(canon, O); return q.counts.sets === p.counts.sets && q.counts.items === p.counts.items; })());
}

// 9. 舊資料的實際寫法(虛構版本)
{
  const p = S.parse("Set 1: SI3, SI4, Ling Gu, Da Bai；Set 2: GB20, Dai Mai, three needles around the waist.", O);
  check("同一行的；Set 2 拆成第二組", p.counts.sets === 2, JSON.stringify(p.counts));
  check("代號混拼音的清單要切開", p.sets[0].items.length === 4, JSON.stringify(p.sets[0].items.map((i) => i.raw)));
  check("有散文的那行整行不切", p.sets[1].items.length === 1, JSON.stringify(p.sets[1].items.map((i) => i.raw)));
  const q = S.parse("老師指導:LI4、ST36 雙邊。我加:SP9\nObserved by student at this visit: GB20, GB21", O);
  check("教學 / 觀察的出處標記不拆散", q.counts.items === 2 && /^老師指導/.test(q.sets[0].items[0].raw) && /^Observed by/.test(q.sets[0].items[1].raw), JSON.stringify(q.sets[0].items.map((i) => i.raw)));
  const r = S.parse("合谷、足三里、三陰交", O);
  check("純中文穴名清單照樣切", r.counts.items === 3);
}

console.log(`validate-acu-sets: ${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
