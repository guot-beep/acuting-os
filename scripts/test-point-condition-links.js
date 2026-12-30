#!/usr/bin/env node
/* test-point-condition-links.js — 穴位卡「病症卡有列出本穴」只能列病症卡自己還列著的。
 *
 * 為什麼有這一支(2026-12-24):361.json 的 related_conditions 是從病症卡的 acupoint_protocols 反推、只加不減。
 * 病症卡後來撤掉共用四穴樣板(足三里／合谷／三陰交／中脘)、也不列 20 筆以上的整頁匯入,穴位卡卻照印舊連結 ——
 * 合谷、三陰交因此掛著妊娠劇吐、胎位不正。這裡拿真資料把穴位卡那一段畫出來,逐顆按鈕對回病症卡。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = path.join(__dirname, "..");
const { extractFunctions, extractConsts } = require("./lib/extract-app-functions");
const { loadKnowledge, loadGeneratedGlobal } = require("./lib/load-knowledge");
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), view = fs.readFileSync(path.join(ROOT, "js/knowledge.js"), "utf8");
const K = loadKnowledge(), P = loadGeneratedGlobal("data/generated/points_361.js", "ACUTING_POINTS_361");
let bad = 0, n = 0;
const ok = (c, why) => { n++; if (!c) { bad++; console.log("FAIL " + why); } };
const esc = (s) => String(s == null ? "" : s);
const ctx = { contentMode: "bilingual", escapeHtml: esc, escapeAttribute: esc, ACUTING_KNOWLEDGE: K };
vm.createContext(require("./lib/attach-knowledge-read.js")(ctx)); ctx.globalThis = ctx;
vm.runInContext(extractConsts(app, ["POINT_LINK_DUMP_THRESHOLD"]) + extractFunctions(app, ["conditionListsPoint", "pointLinkSection"]) + "\nglobalThis.T = POINT_LINK_DUMP_THRESHOLD;", ctx);

const dump = /const DUMP_THRESHOLD = (\d+);/.exec(view);
ok(dump && Number(dump[1]) === ctx.T, `兩邊的整頁匯入門檻要相同:病症卡 ${dump && dump[1]},穴位卡 ${ctx.T}`);
const L = (list, code) => ctx.conditionListsPoint({ acupoint_protocols: list }, code);
ok(L([{ code: "LI4" }], "LI4") && L(["LI4"], "LI4"), "物件與字串兩種寫法都要認得");
ok(L([{ code: "BL31,32,33,34" }], "BL33") && !L([{ code: "BL31,32,33,34" }], "BL3"), "合寫的代碼要拆開,BL3 不能誤中");
ok(!L([{ code: "LI14" }], "LI4") && !L([], "LI4") && !L(null, "LI4") && !L([{ code: "LI4" }], ""), "相近代碼、空清單、空代碼都不算");
ok(!L(Array.from({ length: ctx.T }, (_, i) => ({ code: "BL" + (i + 1) })), "BL1") && L(Array.from({ length: ctx.T - 1 }, (_, i) => ({ code: "BL" + (i + 1) })), "BL1"), "剛好到門檻就不列,少一筆就列");

const cond = new Map(K.conditionCanon.records.map((c) => [c.id, c]));
let shown = 0, total = 0;
for (const mode of ["bilingual", "english"]) {
  ctx.contentMode = mode;
  for (const p of P) {
    const ids = (p.related_conditions || []).filter((id) => cond.has(id));
    const html = ctx.pointLinkSection({ code: p.code, relatedConditions: p.related_conditions || [], tcmPatternIds: [], keyConditionsZh: [], keyConditionsEn: [] });
    const chips = [...html.matchAll(/data-kind="condition" data-id="([^"]+)"/g)].map((m) => m[1]);
    total += ids.length; shown += chips.length;
    for (const id of chips) {
      const list = cond.get(id).acupoint_protocols || [];
      ok(list.length && list.length < ctx.T, `${p.code} 印出 ${id},但那張病症卡沒有列出任何穴位`);
    }
    const rest = ids.length - chips.length, said = /(?:另有 (\d+) 張|>(\d+) more links)/.exec(html);
    ok(rest ? said && Number(said[1] || said[2]) === rest : !said, `${p.code} 沒列出的 ${rest} 張要照實寫`);
  }
}
for (const code of ["LI4", "SP6"]) for (const id of ["cond.hyperemesis_gravidarum", "cond.breech_presentation", "cond.ivf_support", "cond.luteal_phase_defect"]) {
  const p = P.find((x) => x.code === code);
  ok((p.related_conditions || []).includes(id), `${code} 的資料已不含 ${id},這條檢查要改寫`);
  ctx.contentMode = "bilingual";
  ok(!ctx.pointLinkSection({ code, relatedConditions: p.related_conditions, tcmPatternIds: [] }).includes(id), `${code} 又把孕期相關的 ${id} 印成關聯病症`);
}
/* 證候標籤:舊代號要換成正式證型、同一個證型只印一次、已判定不登記的匯入樣板不印;英文畫面印英文名 */
let pats = 0, zhLeft = new Set();
for (const mode of ["bilingual", "english"]) {
  ctx.contentMode = mode;
  for (const p of P) {
    const html = ctx.pointLinkSection({ code: p.code, relatedConditions: [], tcmPatternIds: p.tcm_pattern_ids || [] });
    const names = [...html.matchAll(/point-link--pat[^>]*>([^<]+)/g)].map((m) => m[1].trim());
    pats += names.length;
    ok(new Set(names.map((x) => x.replace(/證$/, ""))).size === names.length, `${p.code} 證候重複印:${names.filter((x, i) => names.findIndex((y) => y.replace(/證$/, "") === x.replace(/證$/, "")) !== i).join("、")}`);
    ok(!names.some((x) => /氣血不和|臟腑虛弱/.test(x)), `${p.code} 印出已判定不登記的匯入樣板證候`);
    if (mode === "english") names.filter((x) => /[\u4e00-\u9fff]/.test(x)).forEach((x) => zhLeft.add(x));
  }
}
ok(zhLeft.size <= 1, `英文畫面印出中文證候名:${[...zhLeft].join("、")}`);
/* 經脈頁七張對照表的穴位連結(2026-12-29):七份 formatCell 都把 \s+ 寫成 s+,連結從來沒出現過。真的畫出來,每一條都要指到存在的穴。 */
{
  const extra = loadGeneratedGlobal("data/generated/app_data.js", "ACUTING_APP_DATA").extraPoints || [];
  const codes = new Set([...P, ...extra].map((p) => p.code));
  const tables = [...app.matchAll(/^function (\w+)\([^)]*\) \{\r?\n[\s\S]*?^\}/gm)].filter((m) => m[0].includes("${pointCell(")).map((m) => m[1]);
  ok(tables.length === 7, `用 pointCell 的對照表應有 7 張,抽到 ${tables.length}`);
  ok(!/formatCell/.test(app), "又長出另一份 formatCell,請用 pointCell");
  vm.runInContext(extractFunctions(app, [...tables, "pointCell"]), ctx);
  let links = 0;
  for (const t of tables) {
    const found = [...ctx[t]().matchAll(/href="#point\/([^"]+)"/g)].map((m) => m[1]);
    links += found.length;
    ok(found.length > 0, `${t} 沒有任何穴位連結`);
    ok(found.every((c) => codes.has(c)), `${t} 有死連結:${found.filter((c) => !codes.has(c)).join("、")}`);
  }
  ok(links >= 200, `七張表只有 ${links} 條穴位連結`);
}
if (pats < 1000) { bad++; console.log(`FAIL — 只印出 ${pats} 個證候標籤,是載入壞了`); }
if (total < 2000 || shown < 400) { bad++; console.log(`FAIL — 只掃到 ${total} 條、印出 ${shown} 條,是載入壞了`); }
console.log(`${bad ? "FAIL" : "PASS"} — ${n} 項;361 穴兩種語言共 ${total} 條連結,印出 ${shown} 條,其餘照實寫沒列出;證候標籤 ${pats} 個`);
process.exit(bad ? 1 : 0);
