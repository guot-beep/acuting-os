#!/usr/bin/env node
/* test-exam-negation.js — SOAP 文字的否定句判讀(ARCH-P1-06)。
 *   node scripts/test-exam-negation.js [--module <exam-check.js 路徑>]
 * 48 例走真的知識庫(症狀、檢查建議、紅旗);TRAPS 直接測 isNegated 的兩個方向。
 * 漏掉真症狀比多提示嚴重,所以「必須照樣提示」的例子比「必須當成沒有」多。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const at = process.argv.indexOf("--module");
const EC = require(at > 0 ? path.resolve(process.argv[at + 1]) : path.join(ROOT, "js/exam-check.js"));
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const ctx = { window: {} }; ctx.globalThis = ctx.window; vm.createContext(ctx);
for (const s of [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1].split("?")[0]).filter((s) => s.startsWith("data/generated/knowledge"))) vm.runInContext(fs.readFileSync(path.join(ROOT, s), "utf8"), ctx);
const K = ctx.window.ACUTING_KNOWLEDGE;
const { cases } = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/exam-negation-cases.json"), "utf8"));
let pass = 0; const bad = [];
const done = (id, errs, text) => { if (errs.length) bad.push(`${id} ${errs.join("; ")} ← ${text}`); else pass++; };

const symCount = ((K && K.symptoms && K.symptoms.records) || []).length;
if (cases.length !== 48 || symCount < 50) { console.error(`FAIL 測資或知識庫沒讀到:cases=${cases.length} symptoms=${symCount}`); process.exit(1); }
for (const c of cases) {
  const input = { symIds: c.sym_ids, text: c.text }, errs = [];
  const syms = EC.symIdsFromText(K, c.text).map((x) => x.symId);
  const exams = new Set(EC.suggestExams(K, input).groups.flatMap((g) => g.exams.map((e) => e.id)));
  const rfp = Object.fromEntries(EC.matchPatterns(K, input).map((h) => [h.pattern.id, h.status]));
  for (const x of c.match) if (!syms.includes(x)) errs.push(`漏掉 ${x}`);
  for (const x of c.suppress) if (syms.includes(x)) errs.push(`誤認 ${x}`);
  for (const x of c.exams_include) if (!exams.has(x)) errs.push(`少建議 ${x}`);
  for (const x of c.exams_exclude) if (exams.has(x)) errs.push(`多建議 ${x}`);
  for (const [id, want] of Object.entries(c.rfp)) if ((rfp[id] || "absent") !== want) errs.push(`${id} 要 ${want},得到 ${rfp[id] || "absent"}`);
  done(c.id, errs, c.text);
}

// [原文, 症狀, 要不要提示]
const TRAPS = [
  // 字面有「無/沒/no」,後面卻是真的症狀
  ["無汗、頭痛", "頭痛", true], ["四肢無力、頭痛", "頭痛", true], ["無法入睡、頭痛", "頭痛", true], ["沒胃口、噁心", "噁心", true],
  ["沒精神、頭暈", "頭暈", true], ["沒有改善的頸痛", "頸痛", true], ["沒睡好,頭痛", "頭痛", true], ["無時無刻頭痛", "頭痛", true],
  ["動不動頭痛", "頭痛", true], ["不只頸痛", "頸痛", true], ["外傷:無\n頸痛", "頸痛", true], ["外傷:無,頸痛", "頸痛", true],
  ["no relief from neck pain", "neck pain", true], ["no change in neck pain", "neck pain", true], ["no new neck pain", "neck pain", true],
  ["No appetite, nausea, or vomiting", "vomiting", true], ["denies improvement in neck pain", "neck pain", true], ["not only neck pain", "neck pain", true],
  ["Trauma: no, neck pain", "neck pain", true],
  // 逗號後面換成現在的症狀
  ["否認外傷，頸痛", "頸痛", true], ["否認外傷，頸痛加重", "頸痛", true], ["無外傷、頸痛三天", "頸痛", true], ["No trauma, neck pain", "neck pain", true],
  ["denies trauma, neck pain", "neck pain", true], ["denies trauma, fever, neck pain x 3 days", "neck pain", true], ["denies fever, chills, left calf swelling", "calf swelling", true],
  ["No fever, neck pain when sitting or standing", "neck pain", true], ["無發燒，胸痛，咳嗽", "胸痛", true],
  ["Denies fever, now has cough, vomiting, or neck pain", "neck pain", true], ["無發燒、但有咳嗽、頸痛", "頸痛", true], ["否認發燒、出現胸痛、嘔吐", "嘔吐", true],
  // 雙重否定、還在懷疑、還沒排除
  ["does not deny chest pain", "chest pain", true], ["doesn't deny chest pain", "chest pain", true], ["沒有否認胸痛", "胸痛", true], ["無法否認胸痛", "胸痛", true],
  ["r/o chest pain", "chest pain", true], ["不能排除胸痛", "胸痛", true], ["有無胸痛", "胸痛", true],
  // 家人、過去:只認得清楚的寫法
  ["Family history noncontributory, chest pain", "chest pain", true], ["家族史：無特殊，胸痛三天", "胸痛", true], ["母親表示患童髖痛", "髖痛", true],
  ["History of chest pain, resolved this morning", "chest pain", true], ["三年前胸痛，未痊癒", "胸痛", true], ["三年前頸痛已痊癒，最近又頸痛", "頸痛", true],
  ["chest pain 5 years ago, never fully resolved", "chest pain", true], ["neck pain: no relief", "neck pain", true],
  // 清單前面不是症狀,或清單已經收尾
  ["Denies medication use, headache, vomiting", "headache", true], ["否認用藥、胸痛", "胸痛", true], ["未見好轉、胸痛", "胸痛", true], ["未見效、頭痛", "頭痛", true],
  ["無外傷或發燒，頸痛", "頸痛", true], ["否認外傷或發燒，胸痛", "胸痛", true], ["denies trauma or fever, chest pain", "chest pain", true], ["no trauma and neck pain", "neck pain", true],
  ["no injury/neck pain", "neck pain", true], ["無外傷、頸痛", "頸痛", true], ["不伴發燒、頭痛劇烈", "頭痛", true], ["Without treatment, headache or vomiting", "vomiting", true],
  ["無明顯誘因胸痛", "胸痛", true], ["MI 5 years ago resolved, chest pain", "chest pain", true], ["三年前頸痛已痊癒，胸痛", "胸痛", true],
  ["chest pain (-) yesterday, (+) today", "chest pain", true], ["胸痛陰性心電圖", "胸痛", true], ["FHx: father has MI and chest pain in patient", "chest pain", true],
  // 先否定、後面又出現 → 要抓到後面那次
  ["無頸痛。今日頸痛", "頸痛", true],
  // 真的是「沒有」
  ["無頭痛", "頭痛", false], ["沒頭痛", "頭痛", false], ["不頭痛", "頭痛", false], ["未見水腫、胸痛", "胸痛", false], ["無發燒，噁心，或嘔吐", "嘔吐", false],
  ["無壓痛、腫脹、頸痛", "頸痛", false], ["not vomiting", "vomiting", false], ["No fever, chills, or neck pain", "neck pain", false], ["denies fever, chills, neck pain", "neck pain", false],
  ["denies fever, chills, or left arm weakness", "weakness", false], ["Denies: fever, chills, vomiting", "vomiting", false], ["neck pain: none", "neck pain", false], ["胸痛：無", "胸痛", false],
];
for (const [text, term, want] of TRAPS) { const got = EC.textHits(text, [term]).length > 0; done("TRAP", got === want ? [] : [want ? "漏掉" : "誤認"], `${text} [${term}]`); }

const t0 = process.hrtime.bigint(); EC.textHits("denies fever, ".repeat(400) + "chest pain", ["fever", "chest pain"]);
const ms = Number(process.hrtime.bigint() - t0) / 1e6; done("PERF", ms < 500 ? [] : [`${ms} ms`], "5,600 字長文");

bad.forEach((b) => console.log("FAIL " + b));
console.log(`test-exam-negation: ${pass} PASS / ${bad.length} FAIL(48 例 + ${TRAPS.length} 陷阱 + 效能)`);
process.exit(bad.length ? 1 : 0);
