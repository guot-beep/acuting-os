#!/usr/bin/env node
/* 穴位代碼換算只有一份(js/point-code.js)。
 * 1. 改接前四份清單的每一列都還在,而且換到同一個代碼。
 * 2. 361 穴 × 每種寫法:自動連結、診前單、搜尋三處同一個答案;診前單查得到穴位卡的注意事項。
 * 3. 有歧義、不認得的不猜;病歷原文不動。
 * 4. 別的檔案不准再長出第二份清單。
 * --self-test:故意弄壞,每一種都要變紅。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const points = (() => { const x = {}; x.globalThis = x; vm.createContext(x); vm.runInContext(read("data/generated/points_361.js"), x); return JSON.parse(JSON.stringify(x.ACUTING_POINTS_361)); })();
const FILES = ["js/point-code.js", "js/avs.js", "js/auto-link.js", "js/acu-sets.js", "js/preshift.js", "js/search-core.js"];
/* 2026-12-30 改接前逐字抄下的四份清單(auto-link;preshift 的 CANON、CODE_ALIAS、KEY_ALIAS;search-core)。
 * preshift CODE_ALIAS 把 TB、TE 換成 SJ,方向跟本庫相反,那正是查不到卡的原因,所以這裡記成 TE。 */
const OLD = {
  "auto-link": { LIV: "LR", LV: "LR", UB: "BL", P: "PC", SJ: "TE", TB: "TE", DU: "GV", REN: "CV" },
  "preshift CANON": { P: "PC", LIV: "LR", UB: "BL" },
  "preshift CODE_ALIAS": { LV: "LR", TB: "TE", TE: "TE", DU: "GV", REN: "CV" },
  "preshift KEY_ALIAS": { P: "PC", LIV: "LR", LV: "LR", UB: "BL", SJ: "TE", TB: "TE", DU: "GV", REN: "CV" },
  "search-core": { LIV: "LR", LV: "LR", UB: "BL", P: "PC", SJ: "TE", TB: "TE", TW: "TE", TH: "TE", DU: "GV", REN: "CV", RN: "CV", KD: "KI", KID: "KI" },
};
const OLD_TEXT = "LU|LIV|LI|ST|SP|HT|SI|BL|UB|KI|PC|P|SJ|TE|TB|GB|LR|LV|DU|GV|REN|CV".split("|");

function run(breaks) {
  const bad = []; let n = 0;
  const ok = (name, pass, got) => { n++; if (!pass) bad.push(name + (got === undefined ? "" : " → " + JSON.stringify(got).slice(0, 160))); };
  const x = { console }; x.globalThis = x; x.window = x; vm.createContext(x);
  const src = {};
  for (const f of FILES) { src[f] = read(f); for (const [bf, a, b] of breaks || []) if (bf === f) { if (!src[f].includes(a)) throw new Error("弄壞的錨點不見了:" + a); src[f] = src[f].replace(a, () => b); } }
  try { for (const f of FILES) vm.runInContext(src[f], x, { filename: f }); } catch (e) { return { n: 1, bad: ["載入失敗 " + e.message] }; }
  const C = x.AcuTingPointCode, A = x.AcuTingAutoLink, P = x.AcuTingPreshift, S = x.AcuTingSearch || x.AcuTingSearchCore, SETS = x.AcuTingAcuSets;
  if (!C || !A || !P || !S || !SETS) throw new Error("有模組沒載到");
  for (const [name, map] of Object.entries(OLD)) for (const [from, to] of Object.entries(map)) ok(`${name} 的 ${from}`, C.join(from, 3) === to + 3, C.join(from, 3));
  const text = C.TEXT_PREFIX.split("|");
  ok("病歷文字認得的字首跟改接前一樣", OLD_TEXT.slice().sort().join() === text.slice().sort().join(), text);

  ok("361 穴都讀到", points.length === 361, points.length);
  const idx = A.buildPointIndex(points.map((p) => ({ code: p.code, nameZh: p.chinese, pinyin: p.pinyin })));
  const byCode = new Map(points.map((p) => [p.code, p]));
  for (const p of points) {
    const [, ch, num] = /^([A-Z]+)(\d+)$/.exec(p.code);
    for (const pre of [ch, ...Object.keys(C.LEGACY).filter((k) => C.LEGACY[k].to === ch)]) {
      const inText = text.includes(pre), low = pre[0] + pre.slice(1).toLowerCase();
      for (const w of [pre + num, `${pre}-${num}`, `${low} ${num}`, ...(num.length < 2 ? [`${pre}0${num}`] : [])]) {
        ok(`搜尋 ${w}`, S.pointCode(w) === p.code, S.pointCode(w));
        const link = A.linkPoints(w, idx), pre1 = P.pointCodesOf({ pointsUsed: w });
        ok(`自動連結 ${w}`, inText ? link.codes.join() === p.code : !link.codes.length && link.unmatched.length === 1, link);
        ok(`診前單 ${w}`, inText ? pre1.length === 1 && pre1[0].code === p.code && pre1[0].raw === w : !pre1.length, pre1);
        const linked = P.pointCodesOf({ acupointLinks: [w] });
        ok(`診前單的穴位連結 ${w}`, linked.length === 1 && linked[0].code === p.code && linked[0].raw === w, linked);
      }
    }
  }
  // 診前單真的查到那張卡的注意事項(改接前 TB5、LI04 查不到,也沒有說)
  const caution = (written, card) => { const asked = []; P.summarizeCase({ id: "c.x", soapNotes: [{ id: "n", visitDate: "2026-01-02", pointsUsed: written }] }, { today: "2026-12-30", pointCautions: (c) => { asked.push(c); return byCode.has(c) && c === card ? "虛構注意事項:針刺過深可能造成氣胸。" : ""; } }).drafts.problems.forEach((q) => asked.push(q.text)); return asked.some((t) => /虛構注意事項/.test(t)); };
  for (const [w, card] of [["TB5", "TE5"], ["SJ 5", "TE5"], ["LI04", "LI4"], ["Liv 3", "LR3"], ["LV-3", "LR3"], ["Du 20", "GV20"], ["Ren 17", "CV17"], ["UB 13", "BL13"], ["P6", "PC6"]]) ok(`注意事項 ${w}`, caution(w, card));

  for (const w of ["K1", "H7", "B12", "T5", "XX3", "LI", "LI4 LV3", "take LI-4", "LI0", "LI-499", "", null]) ok(`不猜 ${w}`, C.canonical(w) === "" && C.describe(w).kind === "unknown", C.describe(w));
  for (const w of ["TH5 vertebra", "Th1 cells", "RN 2 on duty", "kid 10 years old", "STRESS3"]) ok(`句子裡不連 ${w}`, !A.linkPoints(w, idx).codes.length && !P.pointCodesOf({ pointsUsed: w }).length);
  for (const [w, k] of [["LI4", "standard"], ["li-4", "format"], ["LI 04", "format"], ["UB 40", "legacy"], ["Liv3", "legacy"]]) { const d = C.describe(w); ok(`分類 ${w}`, d.kind === k && d.input === w, d); }
  ok("同一個穴兩種寫法只列一次,留第一個原文", P.pointCodesOf({ acupointLinks: ["LR3"], pointsUsed: "LV-3, SJ5, TE5" }).map((p) => p.raw + "=" + p.code).join() === "LR3=LR3,SJ5=TE5");
  const note = Object.freeze({ pointsUsed: "Liv 3, UB 40", acupointLinks: Object.freeze(["LV3"]) }), before = JSON.stringify(note);
  P.pointCodesOf(note); A.linkPoints(note.pointsUsed, idx); ok("病歷原文不變", JSON.stringify(note) === before);

  // 病例頁「用穴」的連結:切成一個一個詞之後才換
  for (const [w, c] of [["SJ5", "TE5"], ["LV-3", "LR3"], ["LI04", "LI4"], ["TH5", ""], ["KID3", ""], ["K1", ""], ["太陽", ""]]) ok(`病例頁連結 ${w}`, C.canonicalInText(w) === c, C.canonicalInText(w));
  ok("病例頁連結走共用換算", /index\.get\(window\.AcuTingPointCode\.canonicalInText\(term\)\)/.test(read("app.js")));

  // 不准再長第二份:其他程式檔裡同一行出現三個以上「舊字首 → 正式代碼」
  const files = fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js") && f !== "point-code.js").map((f) => "js/" + f).concat("app.js");
  ok("掃到的程式檔數合理", files.length > 40, files.length);
  for (const f of files) for (const line of (src[f] || read(f)).split("\n")) if ((line.match(/\b(?:LIV|LV|UB|P|SJ|TB|DU|REN)["']?\s*:\s*["'](?:LR|BL|PC|TE|SJ|GV|CV)["']/g) || []).length >= 3 || /\bUB\|KI\b/.test(line)) ok(`${f} 又有一份代碼清單`, false, line.trim().slice(0, 90));
  const order = [...read("index.html").matchAll(/<script defer src="(js\/[^"]+)"/g)].map((m) => m[1]);
  for (const f of ["js/auto-link.js", "js/acu-sets.js", "js/preshift.js", "js/search-core.js"]) ok(`index.html:point-code 排在 ${f} 前`, order.includes("js/point-code.js") && order.indexOf("js/point-code.js") < order.indexOf(f));
  return { n, bad };
}

if (process.argv.includes("--self-test")) {
  const pc = "js/point-code.js";
  const cases = [
    ["三焦別名指錯", [[pc, 'TB: { to: "TE"', 'TB: { to: "SJ"']]], ["少一個別名", [[pc, 'LV: { to: "LR", text: true }, ', ""]]],
    ["TH 在病歷文字裡也連", [[pc, 'TH: { to: "TE", text: false }', 'TH: { to: "TE", text: true }']]], ["補 0 沒去掉", [[pc, "return to && Number.isInteger(n) && n > 0 ? to + n", "return to ? to + number"]]],
    ["收單一字母 K", [[pc, 'KD: { to: "KI", text: false }', 'KD: { to: "KI", text: false }, K: { to: "KI", text: false }']]],
    ["診前單又長出自己的清單", [["js/preshift.js", "  function pointCodesOf(note) {", '  const X = { LV: "LR", TB: "SJ", DU: "GV" };\n  function pointCodesOf(note) {']]],
    ["診前單不換代碼", [["js/preshift.js", "code: POINT.join(m[1], m[2]) || m[0]", "code: m[0]"]]], ["原文被換掉", [["js/preshift.js", "out.push({ raw, code: k })", "out.push({ raw: k, code: k })"]]],
  ];
  let miss = 0; for (const [name, b] of cases) { const r = run(b); console.log(`${r.bad.length ? "✓ 抓到" : "✗ 沒抓到"} ${name}(紅 ${r.bad.length})`); if (!r.bad.length) miss++; }
  console.log(miss ? `FAIL self-test ${miss} 種沒抓到` : `PASS self-test ${cases.length}/${cases.length}`); process.exit(miss ? 1 : 0);
}
const r = run(); r.bad.slice(0, 20).forEach((b) => console.log("✗ " + b)); console.log(`${r.bad.length ? "FAIL" : "PASS"} test-point-code ${r.n - r.bad.length}/${r.n}`); process.exit(r.bad.length ? 1 : 0);
