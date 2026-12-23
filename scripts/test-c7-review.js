#!/usr/bin/env node
"use strict";
/** test-c7-review.js — C7 診斷規則的正反例(合成資料)+ 已提交產物的不變式。每條規則至少一個會中、一個不會中。 */
const fs = require("fs"), path = require("path");
const L = require("./audit-c7-lib.js"), P = require("./audit-c7-point-probe.js");
const ROOT = path.resolve(__dirname, ".."), OUT = path.join(ROOT, "data/staging/c7_ingestion_review");
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL " + m); } };
const eq = (a, b, m) => ok(L.same(a, b), `${m}:得到 ${JSON.stringify(a)},要 ${JSON.stringify(b)}`);
const throws = (f, m) => { try { f(); ok(false, m + "(沒有丟錯)"); } catch { ok(true, m); } };

// 概念與語言
eq(["cautions", "cautions_en", "cautionsEn", "field_sources.cautions_zh"].map(L.conceptOf), ["cautions", "cautions", "cautions", "cautions"], "同一概念");
eq([L.conceptOf("needling"), L.conceptOf("acumethod_en"), L.conceptOf("examPearlEn")], ["acumethod", "acumethod", "exam_pearl"], "舊欄名併到同一概念");
ok(L.conceptOf("etiology_zh") !== L.conceptOf("western_pathology_zh"), "不同概念不併");
eq([L.isBilingual("cautions"), L.isBilingual("etiology_en"), L.isBilingual("sources"), L.isBilingual("sign_symptom_ids")], [true, true, false, false], "id 清單與來源不比中英");

// 基準漂移
const fill = { op: "fill", value: "新" }, K = (value) => ({ known: true, value });
eq(L.baselineState(fill, K(undefined), ""), "fresh", "空 → 空 不算漂移");
eq(L.baselineState(fill, K(undefined), "別人先填了"), "stale", "動工後被填 = 過時");
eq(L.baselineState(fill, K(undefined), "新"), "already_on_main", "值已在 main");
eq(L.baselineState({ op: "correct", expect: "乙", value: "丙" }, K("甲"), "乙"), "moved_expect_ok", "作者看過新值");
eq(L.baselineState({ op: "correct", expect: "甲", value: "丙" }, K("甲"), "乙"), "stale", "expect 是舊值 = 過時");
eq(L.baselineState(fill, { known: false }, ""), "base_unknown", "讀不到基準不猜");
eq(L.baselineState({ op: "add_record" }, { known: false }, undefined), "not_applicable", "新卡沒有基準");
eq(L.baselineState({ op: "source_update", value: ["a"] }, K(["a"]), ["a"]), "fresh", "補出處不誤報已在 main");

// 來源
const g = L.sourceGrade;
eq(g({ type: "pubmed", id: "14620301" }), "exact", "PMID"); eq(g({ type: "pubmed", id: "Smith 2003" }), "document", "假 PMID 不算");
eq(g({ type: "guideline", url: "https://www.ccahm.org/", locator: "CNT Manual, 7th Edition" }), "document", "只有書名與首頁");
eq(g({ type: "guideline", locator: "CNT Manual 7th ed., p. 112" }), "page", "有頁碼");
eq(g({ type: "url", url: "https://medlineplus.gov/symptoms.html" }), "document", "通用索引頁"); eq(g({ type: "url", url: "https://medlineplus.gov/druginfo/meds/a697035.html" }), "page", "單一主題頁");
eq(g({ type: "classical_text", locator: "Shanghan Lun Clause 303" }), "page", "條文號"); eq(g({ type: "classical_text", locator: "Huangdi Neijing" }), "document", "只有書名");
eq(g({ type: "rxnorm", id: "703" }), "identity", "藥名編號不支持醫學說法");
eq(g({ type: "who", id: "WHO", locator: "GB4-GB18 surface anatomical location ONLY (not sole evidence for depth)" }), "document", "自述只證明定位");
eq(L.bestGrade([]), "none", "沒有出處"); eq(L.bestGrade([{ type: "textbook", title: "Bates" }, { type: "pubmed", id: "14620301" }]), "exact", "取最好的一條");
const S = [{ type: "textbook", title: "Bates" }], many = (n) => Array.from({ length: n }, (_, i) => ({ record_id: "r" + i, sources: S }));
eq(L.blanketSources(many(10)).size, 1, "10 張同一組出處"); eq(L.blanketSources(many(9)).size, 0, "9 張不算");
eq(L.blanketSources(Array.from({ length: 12 }, () => ({ record_id: "same", sources: S }))).size, 0, "同一張卡 12 條不算");

// 畫面
const code = L.stripComments('x.cautions_en; pair(r,"etiology"); // ghost_field\n/* ghost_two */ const u="https://a.b/c"; y.after_url; const k="tcm.zang_fu";');
eq(["cautions_en", "etiology_zh", "ghost_field", "ghost_two", "after_url", "zang_fu"].map((f) => L.rendererState(code, f)), ["named", "stem_only", "not_found", "not_found", "named", "not_found"], "畫面讀取(註解與病例欄名不算)");
eq(L.rendererState(code, "drugtarget_ids", "q.drugtarget_ids"), "other_file", "別支 js 代讀不算缺");
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), probe = P.makeProbe(app), base = { code: "SP6", cautions_en: ["x"] };
eq(P.fieldSlots(probe, base, "cautions_en"), { zh: false, en: true }, "真函式:cautions_en 印在英文"); eq(P.fieldSlots(probe, base, "cautions_zh"), { zh: true, en: false }, "真函式:cautions_zh 印在中文");
eq(P.hiddenDanger(probe, [{ code: "SP6", danger: [], cautions_en: ["x"] }]).length, 0, "danger 空的不算");
const fixed = app.replace(/if \(genericEn && genericEn !== perPointEn\) enParts\.push\(genericEn\);/, "$& enParts.push(point.cautions);");
ok(fixed !== app, "負控的替換點還在"); eq(P.hiddenDanger(P.makeProbe(fixed), [{ code: "SP6", danger: ["Deep artery"], cautions_en: ["x"] }]).length, 0, "英文模式有印就不該報");
eq(P.hiddenDanger(P.makeProbe(fixed.replace(" enParts.push(point.cautions);", "")), [{ code: "SP6", danger: ["Deep artery"], cautions_en: ["x"] }]).length, 1, "英文模式沒印就要報");
throws(() => P.makeProbe("function other() {\n}\n"), "app.js 改名要丟錯,不能靜默");

// 別條分支
eq(L.overlapState(fill, undefined, "別的", undefined), "different_proposal", "分支寫了不同內容"); eq(L.overlapState(fill, undefined, "新", undefined), "same_proposal", "分支寫了一樣的");
eq(L.overlapState(fill, "甲", "甲", "乙"), null, "分支沒動"); eq(L.overlapState(fill, "甲", "乙", "乙"), null, "分支的值已落地");

// 對照
let d = L.diffValue(["甲", "乙"], ["甲", "乙", "丙"]); eq([d.kind, d.unchanged, d.added, d.removed], ["append", 2, ["丙"], []], "加一條");
d = L.diffValue(["甲", "乙"], ["甲"]); eq([d.kind, d.removed], ["rewrite", ["乙"]], "少一條一定要列出來");
eq(L.diffValue("不可深刺。", "不可深刺").kind, "cosmetic", "只差標點"); eq(L.diffValue("可深刺。", "不可深刺。").kind, "rewrite", "差一個不字不是標點"); eq(L.diffValue("深 0.5 寸", "深 5 寸").kind !== "none", true, "0.5 → 5 要顯示");
eq(L.diffValue(undefined, "a").kind, "new", "原本空"); eq(L.diffValue(["a", "b"], ["b", "a"]).kind, "reorder_or_shape", "只換順序"); eq(L.diffValue(["a", "a"], ["a"]).removed, ["a"], "重複條目少一個也算");
eq(L.bilingualGap("斜刺 0.3 寸", "oblique 0.3 cun"), [], "單位換寫法不報"); ok(L.bilingualGap("0.3 寸", "0.8 cun").length === 1, "深度不同要報");
ok(L.bilingualGap(["a", "b"], ["a"]).length === 1, "條數不同要報"); eq(L.bilingualGap("有", ""), ["只有中文"], "單邊");

eq(L.editNotes("直刺0.8-1.2寸", "斜刺 0.5 寸(已修正原「直刺 0.8-1.2 寸」)。").length, 1, "改稿說明印進正文"); eq(L.editNotes("", "Oblique 0.5 cun (corrected from perpendicular 1.2 cun).").length, 1, "英文改稿說明");
eq(L.editNotes("", "原因不明;可矯正原發性低血壓。").length, 0, "一般句子不誤報"); eq(L.editNotes("甲(已修正原乙)。", "甲(已修正原乙)。").length, 0, "庫裡原本就有的不算這次的");

// 單位、阻塞原因、批次
const row = (o) => ({ item_id: "i", package_id: "p1", record_id: "SP6", field: "cautions_en", op: "fill", state: "needs_approval", content_sha: "s", awaiting: ["architecture", "ting"], baseline: "fresh", source_grade: "exact", renderer: "named", overlaps: [], ...o });
let us = L.buildUnits([row(), row({ item_id: "j", field: "cautions_zh", package_id: "p2", content_sha: "t" }), row({ item_id: "k", record_id: "SP9" })]);
eq(us.length, 2, "同卡同概念併成一個"); eq(us[0].rows.map((r) => [r.item_id, r.package_id, r.content_sha]), [["i", "p1", "s"], ["j", "p2", "t"]], "併了之後出處與版本都在");
const bl = (...rows) => L.unitBlockers({ unit_id: "u", rows: rows.map(row) }), SOL = ["architecture", "ting", "sol", "clinical_safety"];
eq(bl({}), ["ting_approval"], "一般內容"); eq(bl({ awaiting: SOL }), ["clinical_safety_review", "ting_approval"], "安全內容 SOL 在 Ting 前");
eq(bl({ awaiting: SOL, source_grade: "document" })[0], "source_not_locatable", "安全內容只有書名"); eq(bl({ source_grade: "document" }), ["ting_approval"], "非安全內容不因書名退回");
eq(bl({ awaiting: ["architecture"], op: "source_update" }), ["architecture_only"], "只補出處"); eq(bl({ renderer: "not_found" })[0], "renderer_missing", "畫面沒讀"); eq(bl({ renderer: "other_file" }), ["ting_approval"], "別支 js 有讀不擋");
eq(bl({ baseline: "stale" })[0], "stale_baseline", "過時"); eq(bl({ overlaps: [{ branch: "b", state: "different_proposal" }] })[0], "other_branch_differs", "別條分支不同"); eq(bl({ overlaps: [{ branch: "b", state: "same_proposal" }] }), ["ting_approval"], "別條分支相同不擋");
eq(bl({ state: "superseded" }), ["superseded"], "全被取代"); eq(bl({ state: "superseded" }, {}), ["ting_approval"], "一條被取代、一條還活著 → 照活的算"); eq(bl({ state: "returned" }, {})[0], "returned", "一半退件先補");
eq(bl({ baseline: "already_on_main" }), ["already_on_main"], "已落地");
eq(bl({ awaiting: SOL, edit_notes: ["x"] })[0], "edit_note_in_content", "改稿說明先退回"); eq(bl({ edit_notes: [] }), ["ting_approval"], "沒有改稿說明");
const two = bl({ package_id: "p17", state: "returned" }, { package_id: "safety", awaiting: SOL }); ok(L.primaryOf(two) === "clinical_safety_review" && two.includes("returned"), "別包退件不連累好的那一包,但要列出來");
eq(L.primaryOf(bl({ package_id: "p17", awaiting: SOL, source_grade: "document" }, { package_id: "safety", awaiting: SOL })), "clinical_safety_review", "別包缺頁碼不連累");
eq(L.primaryOf(bl({ package_id: "a", state: "returned" }, { package_id: "b", state: "returned" })), "returned", "兩包都退件還是退件"); eq(L.primaryOf(bl({ package_id: "a", state: "returned" }, { package_id: "b", op: "source_update", awaiting: ["architecture"] })), "returned", "只補出處的包不能蓋過退件");
const ws = bl({ wrong_slot: true, awaiting: SOL }); ok(ws.includes("renderer_wrong_slot") && L.primaryOf(ws) === "clinical_safety_review", "印錯格要標,但不擋 SOL 先審");
throws(() => bl({ awaiting: [] , state: "ready" }), "沒有阻塞原因的狀態要丟錯");
const U = (record_id, n, o = {}) => Array.from({ length: n }, (_, i) => ({ record_id, concept: "c" + i, ...o }));
let bs = L.makeBatches([...U("A", 20), ...U("B", 15), ...U("C", 10)], "X"); eq(bs.map((b) => b.units.length), [20, 25], "同一張卡不拆");
throws(() => L.makeBatches(U("A", 31), "X"), "一張卡超過 30 要丟錯"); eq(L.makeBatches([], "X"), [], "空的不造假批次");
eq([{ record_id: "B", concept: "x", tier: 3 }, { record_id: "A", concept: "x", tier: 9 }, { record_id: "C", concept: "x", tier: 3, c6_p0: true }, { record_id: "D", concept: "x", tier: 1 }].map((u) => ({ c6_p0: false, ...u })).sort(L.compareUnits).map((u) => u.record_id), ["D", "C", "B", "A"], "先風險、再 C6 P0");

// 已提交的產物
const J = (f) => JSON.parse(fs.readFileSync(path.join(OUT, f), "utf8")), D = J("diagnostics.json"), RU = J("review_units.json"), BT = J("batches.json"), pins = J("pins.json");
const its = RU.units.flatMap((u) => u.items); ok(its.length > 0 && its.length === D.totals.rows, `每一條都在(${its.length}/${D.totals.rows})`); ok(new Set(its.map((x) => x[0])).size === its.length, "沒有一條被算兩次");
ok(RU.units.length > 0 && RU.units.length === D.totals.units, "單位數一致"); ok(RU.units.every((u) => u.blockers.length && u.owner), "每個單位都有原因與負責人");
ok(BT.batches.length > 0 && BT.batches.every((b) => b.units <= 30), "每批 ≤30"); eq(BT.batches.reduce((n, b) => n + b.units, 0), D.totals.units_to_review, "批次總和 = 待處理單位");
ok(D.rules.renderer_wrong_slot.rows > 0 && D.rules.other_branches.scanned > 0 && pins.patches.length > 0, "抽取不是 0 筆");
ok(!its.some((x) => /^(ready|approved)$/.test(x[3])), "產物裡沒有任何已核准狀態"); ok(D.production_authorization === "NOT_GRANTED", "沒有授權上線");
const src = ["audit-c7-build.js", "audit-c7-lib.js", "audit-c7-point-probe.js"].map((f) => fs.readFileSync(path.join(__dirname, f), "utf8")).join("\n");
ok(!/data\/ingest\/approvals|applyPatch|clinical_cases/.test(src), "工具不碰核准檔、入庫、病例"); eq((src.match(/writeFileSync\(/g) || []).length, 1, "只有一處寫檔(staging)");
console.log(`${fail ? "FAIL" : "PASS"} test-c7-review: ${pass} 通過 / ${fail} 失敗`); process.exitCode = fail ? 1 : 0;
