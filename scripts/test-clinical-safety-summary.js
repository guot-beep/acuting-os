#!/usr/bin/env node
/* 安全摘要契約 + SOAP 沿用標記。用真的知識庫跑真的 interaction-check,不自己拼假結果。
 * 用法:node scripts/test-clinical-safety-summary.js */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.join(__dirname, "..");
const S = require("../js/clinical-safety-summary"), IC = require("../js/interaction-check");
const { extractFunctions } = require("./lib/extract-app-functions");
const K = require("./lib/load-knowledge").loadKnowledge();
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
let n = 0; const ok = (name, got, want) => { assert.deepStrictEqual(got, want, name); n++; };
const med = (agentId, status = "current") => ({ id: "x", agentId, nameText: "", status });
const state = (exposures, rx = {}) => S.interactionState(IC.check(K, { exposures, ...rx }));

// ── 四種狀態 ──
const index = IC.buildIndex(K);
assert(index.length > 0, "交互索引是空的(抽 0 筆一律 FAIL)");
const pair = index.find((x) => x.otherKind === "herb");
ok("有記載的配對 → match_found", state([med(pair.drugId)], { herbLinks: [pair.otherId] }).state, "match_found");
ok("沒有用藥 → 沒檢查", state([], { herbLinks: [pair.otherId] }).state, "not_checked");
ok("沒有處方 → 沒檢查", state([med(pair.drugId)]).reason, "nothing_to_compare_with");
ok("用藥沒有連到卡 → 沒檢查", state([med("")], { herbLinks: [pair.otherId] }).state, "not_checked");
ok("模組沒載到 → 沒檢查", S.interactionState(null).reason, "module_unavailable");
{ // 命中的同時另一個藥沒比到:命中照報,但不准說比完了
  const r = state([med(pair.drugId), med("drug.__none__")], { herbLinks: [pair.otherId] });
  ok("命中 + 有藥沒比到 → match_found 且 complete=false", [r.state, r.complete], ["match_found", false]);
  ok("沒比到的藥要點名", r.notCompared.some((x) => x.id === "drug.__none__"), true);
}
{ // 真資料全掃:說「已比對」的,一定真的比過而且沒有缺口
  const seen = {}, herbs = K.herbs.records.filter((h) => h.review_status !== "deprecated").slice(0, 60).map((h) => h.id);
  for (const d of [...new Set(index.map((x) => x.drugId))].slice(0, 25)) for (const h of herbs) {
    const r = IC.check(K, { exposures: [med(d)], herbLinks: [h] }), s = S.interactionState(r);
    seen[s.state] = (seen[s.state] || 0) + 1;
    if (s.state === "checked_no_match") assert(!r.notCompared.length && !r.gaps.A.length && (r.comparedA || r.scopeB.length) && !r.tierA.length && !r.tierB.length, `${d} × ${h} 說比完了,其實沒有`);
    if (r.tierA.length || r.tierB.length) assert.strictEqual(s.state, "match_found", `${d} × ${h} 有命中卻沒報`);
  }
  for (const k of ["match_found", "checked_no_match", "insufficient_data"]) assert(seen[k] > 0, `真資料掃描沒有出現 ${k}:${JSON.stringify(seen)}`);
  n++; console.log("  真資料掃描", JSON.stringify(seen));
}
for (const [k, [zh, en]] of Object.entries(S.STATES)) assert(!/無交互作用|沒有風險|no interaction|no risk/i.test(zh + en), `${k} 的措辭像在保證安全`);
assert(/不代表安全/.test(S.STATES.checked_no_match[0]) && /not mean safe/.test(S.STATES.checked_no_match[1]), "沒命中一定要說不代表安全"); n++;

// ── SOAP 沿用 ──
const at = app.indexOf("const SOAP_CARRY_FORWARD_FIELDS = ["), end = app.indexOf("\n", app.indexOf("const SOAP_CARRY_FORWARD_TEXT_MARKED_FIELDS"));
assert(at > 0 && end > at, "app.js 抽不到沿用欄位清單");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(app.slice(at, end).replace(/^const /gm, "var ") + "\n" + extractFunctions(app, ["soapCarryForwardFields"]), ctx);
const carry = (prev) => JSON.parse(JSON.stringify(ctx.soapCarryForwardFields(prev))), mark = ctx.SOAP_CARRY_FORWARD_MARKER.trim();
const opts = { fields: [...ctx.SOAP_CARRY_FORWARD_FIELDS], marker: mark };
const first = { subjective: "虛構主訴", objective: "", assessment: "虛構評估", plan: "虛構計畫", tcmPattern: "虛構證型", acupointLinks: ["LI4"], followUp: "" };
let v = first; for (let i = 0; i < 4; i++) v = carry(v);
ok("連續沿用四診,標記仍只有一個", v.subjective.split(mark).length - 1, 1);
ok("原文一字不少", v.subjective.replace(mark, "").trim(), "虛構主訴");
ok("上次是空的不加標記", v.objective, "");
const src = S.fieldSources(v, first, opts);
ok("標記還在 → 沿用未確認", src.subjective, "carried_unreviewed");
ok("沒有標記的欄位跟上次一樣 → 只能說跟上次相同", [src.tcmPattern, src.acupointLinks], ["same_as_previous", "same_as_previous"]);
ok("空的就是空的", src.followUp, "empty");
ok("改過的是這次寫的", S.fieldSources({ ...v, subjective: "今天的主訴" }, first, opts).subjective, "this_visit");
ok("第一診沒有上一診可比", S.fieldSources(first, null, opts).tcmPattern, "this_visit");
assert.throws(() => S.fieldSources(v, first, { fields: [], marker: mark })); n++;
console.log(`PASS — ${n} 條`);
