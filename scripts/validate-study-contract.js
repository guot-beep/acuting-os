#!/usr/bin/env node
/* 學習資料契約(C7-4):study_point_sets.json 的名單要跟課件一字不差,查詢介面(js/study-scope-query.js)要守住三條規則。
 * 名單不是比「有沒有填」,是重新從課件抽一次表再比 —— 改錯一個代碼就會紅。抽到 0 筆一律 FAIL。 */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert"), vm = require("vm");
const ROOT = path.resolve(__dirname, ".."), J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const Q = require("../js/study-scope-query.js"), P = J("data/exams/study_point_sets.json"), pts = J("data/acupoints/361.json");
let pass = 0, fail = 0;
const t = (n, f) => { try { f(); pass++; console.log("ok   " + n); } catch (e) { fail++; console.log("FAIL " + n + "\n     " + String(e.message).slice(0, 600)); } };
const page = (key) => { const s = P.sources[key]; if (!s) throw new Error("沒有來源 " + key); const parts = fs.readFileSync(path.join(ROOT, s.file), "utf8").replace(/\r\n/g, "\n").split(/^## p\.(\d+)$/m); const i = parts.findIndex((x, k) => k % 2 && Number(x) === s.page); if (i < 0) throw new Error(`${s.file} 沒有 p.${s.page}`); return parts[i + 1]; };
const CH = { lungs: "LU", "large intestine": "LI", stomach: "ST", spleen: "SP", heart: "HT", "small intestine": "SI", bladder: "BL", kidney: "KI", pericardium: "PC", "san jiao": "TE", gallbladder: "GB", liver: "LR" };
const CODE = { lu: "LU", li: "LI", st: "ST", sp: "SP", ht: "HT", si: "SI", s1: "SI", ub: "BL", kd: "KI", k: "KI", pc: "PC", p: "PC", th: "TE", sj: "TE", tb: "TE", gb: "GB", lv: "LR", ren: "CV", du: "GV" };
const codes = (s) => [...s.matchAll(/\b(LU|LI|ST|SP|HT|SI|S1|UB|KD|PC|P|TH|SJ|GB|LV|REN|DU)\s?-?(\d{1,2})(?!\d)/gi)].map((m) => CODE[m[1].toLowerCase()] + Number(m[2]));
const set = (id) => P.sets.find((s) => s.id === id), S = (a) => [...new Set(a)].sort();
const listed = (id, key) => S([...set(id).members, ...set(id).disputed].filter((m) => m.sources.includes(key)).map((m) => m.code));
const between = (text, a, b) => { const i = text.search(a); if (i < 0) throw new Error("課件找不到段落 " + a); const r = text.slice(i), j = b ? r.slice(1).search(b) : -1; return j < 0 ? r : r.slice(0, j + 1); };

t("入穴、出穴:兩份課件的表各 12 經,逐經比對", () => {
  const a = { in: [], out: [] }; for (const [name, c] of Object.entries(CH)) { const m = page("apb14").match(new RegExp(`^${name} (\\d+) (\\d+) (\\d+) (\\d+) (\\d+)$`, "im")); if (!m) throw new Error("AP Point Book 抽不到 " + name); a.in.push(c + m[4]); a.out.push(c + m[5]); }
  const b = { in: [], out: [] }; for (const m of page("wk8ee").matchAll(/^(LU|LI|ST|SP|HT|SI|UB|KD|PC|TH|GB|LV)\s+\1 (\d+)[^\S\n]*(?:\*\([^)]*\))?\s+\1 (\d+)/gm)) { b.in.push(CODE[m[1].toLowerCase()] + m[2]); b.out.push(CODE[m[1].toLowerCase()] + m[3]); }
  assert.strictEqual(b.in.length, 12, "第 8 週課件抽到 " + b.in.length);
  assert.deepStrictEqual(listed("pointset.entry", "apb14"), S(a.in)); assert.deepStrictEqual(listed("pointset.entry", "wk8ee"), S(b.in));
  assert.deepStrictEqual(listed("pointset.exit", "apb14"), S(a.out)); assert.deepStrictEqual(listed("pointset.exit", "wk8ee"), S(b.out));
});
t("四海:兩份課件的名單完全涵蓋,多的少的都列為 disputed", () => {
  const w = page("wk8seas"), names = { sea_qi: /Sea of Qi: (.*)/, sea_blood: /Sea of Blood: (.*)/, sea_grain: /Sea of Water and Grain: (.*)/, sea_marrow: /Sea of Marrow: (.*)/ };
  for (const [k, re] of Object.entries(names)) { const got = S(codes(w.match(re)[1])); assert.ok(got.length > 1); assert.deepStrictEqual(listed("pointset." + k, "wk8seas"), got, k); }
  const a = page("apb15"); assert.deepStrictEqual(S([...listed("pointset.sea_grain", "apb15"), ...listed("pointset.sea_blood", "apb15")]), S(codes(between(a, /^St 30 St 36/m, /SEA OF QI/))));
  assert.deepStrictEqual(S([...listed("pointset.sea_qi", "apb15"), ...listed("pointset.sea_marrow", "apb15")]), S(codes(between(a, /^UB 10 Ren 17/m, null).replace(/(\d)(?=St|DU)/g, "$1 "))));
});
t("天窗穴:兩份課件名單逐一比對", () => {
  assert.deepStrictEqual(listed("pointset.window_sky", "apb16"), S(codes(between(page("apb16"), /^St 9 Severe/m, /^Ghost Points/m)))); assert.deepStrictEqual(listed("pointset.window_sky", "win3"), S(codes(page("win3"))));
});
t("四總穴:每一穴的課件頁上,穴名後面真的寫 Command Point", () => {
  const label = { ST36: "ST-36", LU7: "LU-7", LI4: "LI-4", BL40: "UB 40" };
  for (const m of set("pointset.four_command").members) { const text = page(m.sources[0]), i = text.indexOf(label[m.code]); assert.ok(i >= 0 && /Command Point/i.test(text.slice(i, i + 220)), m.code); }
});
t("每個成員都有出處、代碼都在穴位檔、members 與 disputed 不重疊、有兩份以上清單時 members 要兩份都有", () => {
  const have = new Set(pts.map((p) => p.code)); assert.ok(P.sets.length >= 8);
  for (const s of P.sets) { assert.ok(s.members.length, s.id); const m = new Set(s.members.map((x) => x.code)); for (const x of [...s.members, ...s.disputed]) { assert.ok(have.has(x.code), s.id + " " + x.code); assert.ok(x.sources.length, x.code); x.sources.forEach(page); }
    for (const x of s.disputed) { assert.ok(!m.has(x.code) && x.claim_zh, s.id + " " + x.code); } if (s.id !== "pointset.four_command") for (const x of s.members) assert.ok(x.sources.length >= 2, `${s.id} ${x.code} 只有一份課件`); }
  assert.strictEqual(P.official_blueprint, false);
});

const g = {}; for (const f of ["knowledge_core", "knowledge_ref", "knowledge_dx", "knowledge_pat"]) { const p = path.join(ROOT, "data/generated", f + ".js"); if (fs.existsSync(p)) vm.runInNewContext(fs.readFileSync(p, "utf8"), Object.assign(g, { globalThis: g, window: g })); }
const K = JSON.parse(JSON.stringify(g.ACUTING_KNOWLEDGE || {})); K.patterns = K.patternLibrary;
const q = Q.build(K, pts, { extraPoints: J("data/acupoints/extra_points.json") });
t("用正式產生檔建得起來;有資料的範圍都有題目,沒資料的都說原因,全部標非官方", () => {
  assert.ok(q.domains.length >= 20, "範圍 " + q.domains.length); assert.strictEqual(q.official, false);
  for (const d of q.domains) { assert.ok(d.members.length || d.gaps.length, d.id); assert.ok(d.label && /非學校官方/.test(d.label.zh)); }
  assert.deepStrictEqual(q.domains.filter((d) => d.members.length && d.gaps.length).map((d) => [d.id, d.gaps]), []);
  console.log("     " + q.coverage().map((c) => `${c.title_zh} ${c.items || "缺口"}${c.disputed ? `(課件不一致 ${c.disputed})` : ""}`).join("、"));
});
t("五輸穴 60 穴次、原絡 24+、募俞 24、郄 16、八會 8、八脈交會 8、下合 6", () => {
  const n = (id) => q.studyItems(id).items.length; assert.strictEqual(n("cee.five_shu"), 60); assert.ok(n("cee.yuan_luo") >= 24); assert.ok(n("cee.mu_shu") >= 24);
  assert.strictEqual(n("cee.xi_cleft"), 16); assert.strictEqual(n("cee.influential"), 8); assert.strictEqual(n("cee.confluent"), 8); assert.strictEqual(n("cee.lower_he"), 6); assert.strictEqual(n("cee.command"), 4); assert.strictEqual(n("cee.channels_primary"), 12); assert.strictEqual(n("cee.channels_extra"), 8);
});
t("課件不一致的穴不會被抽去出題,但查得到為什麼", () => {
  const seas = q.studyItems("cee.four_seas"); assert.ok(!seas.items.some((x) => ["GV14", "BL10", "GV17"].includes(x.id))); assert.deepStrictEqual(seas.disputed.map((x) => x.id).sort(), ["BL10", "GV14", "GV17"]);
  const f = q.pointFacts("GV14"); assert.ok(f.disputed[0].claim_zh); assert.deepStrictEqual(f.sets, []);
});
t("學校範圍與國考分開;沒標記回空陣列,不宣稱「不考」;括號舉例要標明", () => {
  const s = q.scopesOf("ST36"); assert.ok(s.school.length >= 4 && s.school.every((x) => x.official === false)); assert.ok(Array.isArray(s.board));
  assert.ok(!JSON.stringify(s.school).includes("ACPL")); assert.deepStrictEqual(q.scopesOf("no.such"), { school: [], board: [] });
});
t("查不到的範圍、穴位組、條件:說查不到,不回看起來正常的空清單", () => {
  assert.strictEqual(q.studyItems("cee.nope").found, false); assert.deepStrictEqual(q.pointsBy({}), []); assert.deepStrictEqual(q.pointsBy({ set: "pointset.nope" }), []); assert.strictEqual(q.pointFacts("ZZ1"), null);
  const broken = Q.build({ schoolExamScope: { domains: [{ id: "cee.x", title_zh: "x", members: { point_sets: ["pointset.nope"], collections: ["symptoms"] } }] } }, pts); assert.strictEqual(broken.studyItems("cee.x").gaps.length, 2);
});
t("組合查詢:陰經土穴 = 太淵太白神門太谿大陵太衝(原穴重疊),用五行、經絡、組別交叉", () => {
  assert.deepStrictEqual(q.pointsBy({ category: "yuan", element: "earth" }).sort(), ["HT7", "KI3", "LR3", "LU9", "PC7", "SP3"]); assert.deepStrictEqual(q.pointsBy({ channel: "LU", category: "luo" }), ["LU7"]); assert.deepStrictEqual(q.pointsBy({ set: "pointset.four_command", channel: "ST" }), ["ST36"]);
});
t("深度:沒接 app 守門就是 unverified;接了有衝突就是 conflict;介面不回任何深度數字", () => {
  assert.strictEqual(q.pointFacts("SI14").depth_status, "unverified"); const w = Q.build(K, pts, { depthConflict: (p) => (p.code === "SI14" ? "direction" : "") });
  assert.strictEqual(w.pointFacts("SI14").depth_status, "conflict"); assert.strictEqual(w.pointFacts("ST36").depth_status, "no_conflict_detected"); for (const p of pts) assert.ok(!/\d\s*(cun|寸)/.test(JSON.stringify({ ...q.pointFacts(p.code), disputed: [] })), p.code);
});
t("SWCS:病症 → 症狀、檢查、紅旗;缺的寫 missing,指不到的寫 unresolved", () => {
  const all = K.conditionCanon.records.filter((c) => c.review_status !== "deprecated").map((c) => q.clinicalChain(c.id)); assert.ok(all.length > 400);
  const full = all.filter((x) => !x.missing.length).length, un = all.flatMap((x) => x.unresolved);
  console.log(`     病症 ${all.length}:四項都接上 ${full};缺症狀 ${all.filter((x) => x.missing.includes("symptoms")).length}、缺理學檢查 ${all.filter((x) => x.missing.includes("exams")).length}、缺紅旗 ${all.filter((x) => x.missing.includes("red_flags")).length};指不到 ${un.length}`);
  assert.deepStrictEqual(un, []); assert.strictEqual(q.clinicalChain("cond.nope").found, false); const e = q.examLinks("exam.kernig_sign"); assert.strictEqual(e.refer, "emergency_referral");
  assert.ok(K.clinicalExams.records.filter((x) => !x.if_positive).every((x) => q.examLinks(x.id).refer === "not_stated"), "沒寫轉診 ≠ 不用轉診");
});
console.log(`${fail ? "FAIL" : "PASS"} study-contract: ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
