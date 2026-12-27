#!/usr/bin/env node
/* validate-import-receipt.js — 2026-12-09 Workflow Update「一班只匯入一次」的診後匯入兩件事(js/visit-handoff.js):
 *
 *   S. 同一份交接檔、同一位病人、同一天兩筆以上 → 這幾筆全部擋下(都不匯),其他列照常。
 *      身分用解析之後的:病人編號 / 顯示代號 / 舊編號對到同一位都算;新病人看預覽填的顯示代號;活動義診看流水號。
 *      訊息跟格式閘門 scripts/check-visit-handoff-file.js 對齊(one visit = one item)。
 *   R. Import Receipt acuting-import-receipt-v1:形狀、六種狀態、新病人的永久編號、只含代號不含病歷、純函式、
 *      寫入沒落地就不宣稱 appended、重放後同一個 ref 拿到同一個編號。
 *   W. 接線:app.js 只在病例寫入成功之後產生收據;換一份交接檔才清掉。
 * 全部虛構病例,不讀任何真實資料、不連任何雲端。
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const H = require("../js/visit-handoff.js");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) pass++;
  else { fail++; console.log("FAIL", name, detail !== undefined ? "→ " + JSON.stringify(detail).slice(0, 600) : ""); }
}
const clone = (v) => JSON.parse(JSON.stringify(v));
const deepFreeze = (o) => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
const NOW = "2026-12-09T22:00:00.000Z";
const row = (plan, ref) => plan.rows.find((r) => r.ref === ref);
const dupErr = (r) => r.errors.some((e) => /one visit = one item/.test(e) && /合成一筆/.test(e));

// ── 虛構病例 ───────────────────────────────────────────────────────────
// 病歷文字一律帶 SENTINEL,收據裡出現就是病歷內容漏進去了
const CASES = [
  { id: "case.fx-rc-a", patientCode: "PT-FX9101", displayCode: "ZQX", caseTitle: "SENTINEL fictional title A", chiefComplaint: "SENTINEL fictional cc A",
    soapNotes: [{ id: "soap.fx-rc-a1", visitDate: "2026-12-01", subjective: "SENTINEL fictional S a1" }] },
  { id: "case.fx-rc-b", patientCode: "PT-FX9102", displayCode: "ZQW", formerPatientCodes: ["OLDFXB"], caseTitle: "SENTINEL fictional title B",
    soapNotes: [{ id: "soap.fx-rc-b1", visitDate: "2026-12-08", subjective: "SENTINEL fictional S b1" }] },
  { id: "case.fx-rc-c", patientCode: "PT-FX9103", displayCode: "ZQV", caseTitle: "SENTINEL fictional title C",
    soapNotes: [{ id: H.noteIdFor("2026-12-05_FX-07"), visitDate: "2026-12-05", subjective: "SENTINEL fictional S c1" }] },
];
const note = (date, extra) => Object.assign({ visitDate: date, subjective: `SENTINEL fictional subjective ${date}`, pointsUsed: "Set 1: LI-4 (SENTINEL)",
  referralOrSupervisorQuestion: "Provider: Dr. Fiction" }, extra || {});
const NEWCASE = { caseTitle: "SENTINEL fictional new case", clinicSite: "external", chiefComplaint: "SENTINEL fictional new cc" };
const ITEMS = [
  { ref: "2026-12-08_FX-01", patientCode: "PT-FX9101", note: note("2026-12-08") },                         // appended
  { ref: "2026-12-09_FX-02", patientCode: "PT-FX9102", note: note("2026-12-09") },                         // 同日兩筆(編號)
  { ref: "2026-12-09_FX-03", patientCode: "ZQW", note: note("2026-12-09", { subjective: "SENTINEL second segment" }) },   // 同日兩筆(顯示代號 → 同一位)
  { ref: "2026-12-08_FX-04", patientCode: "PT-FX9102", note: note("2026-12-08") },                         // 系統同日已有 → skipped_same_date
  { ref: "2026-12-08_FX-05", patientCode: "", newCase: NEWCASE, note: note("2026-12-08") },                // 新病人,建立
  { ref: "2026-12-08_FX-06", patientCode: "", newCase: NEWCASE, note: note("2026-12-08") },                // 新病人,沒勾建立
  { ref: "2026-12-05_FX-07", patientCode: "PT-FX9103", note: note("2026-12-05") },                         // 早就匯入過
  { ref: "2026-12-08_FX-08", patientCode: "", newCase: NEWCASE, note: note("2026-12-08") },                // 沒填代號
  { ref: "2026-12-08_FX-09", patientCode: "PT-FX9103", note: note("2026-12-08", { pathomechanism: "SENTINEL AI wrote this" }) },   // 禁帶欄位 → error
  { ref: "2026-12-08_FX-10", patientCode: "ZQV", labels: { caseHighlight: "important" } },                    // 只補標註
];
const CHOICES = { "2026-12-08_FX-05": { code: "QZY", createNew: true }, "2026-12-08_FX-06": { code: "QZT" } };
const SNAP = JSON.stringify(CASES), ISNAP = JSON.stringify(ITEMS);
const mint = (ref, i) => ["PT-FXNEW1", "PT-FXNEW2"][i];

// ── S. 同一份交接檔同一位病人同一天 ─────────────────────────────────────
{
  const p = H.planHandoff(CASES, ITEMS, CHOICES);
  const r2 = row(p, "2026-12-09_FX-02"), r3 = row(p, "2026-12-09_FX-03");
  check("S1 同一位病人同一天兩筆(一筆寫編號、一筆寫顯示代號)→ 兩筆都擋、都不匯", dupErr(r2) && dupErr(r3) && !r2.include && !r3.include, [r2.errors, r3.errors]);
  check("S2 訊息寫出另一筆的 ref,請 Ting 先合併多段錄音", r2.errors.some((e) => e.includes("2026-12-09_FX-03")) && r3.errors.some((e) => e.includes("2026-12-09_FX-02")));
  check("S3 其他列照常(FX-01 照樣匯入、FX-05 新病人照樣建立)", row(p, "2026-12-08_FX-01").include && row(p, "2026-12-08_FX-05").include);
  check("S4 同日重複的兩筆都不在 toApply", !p.toApply.some((r) => /FX-0[23]$/.test(r.ref)));
  const viaFormer = H.planHandoff(CASES, [ITEMS[1], { ref: "x-former", patientCode: "OLDFXB", note: note("2026-12-09") }], {});
  check("S5 舊編號對到同一位 → 也算同一位(兩筆都擋)", viaFormer.rows.every(dupErr), viaFormer.rows.map((r) => r.errors));
  const twoDates = H.planHandoff(CASES, [ITEMS[1], { ref: "x-other-day", patientCode: "ZQW", note: note("2026-12-10") }], {});
  check("S6 同一位病人不同天 → 不擋", twoDates.rows.every((r) => !dupErr(r) && r.include), twoDates.rows.map((r) => r.errors));
  const twoNew = [{ ref: "n1", patientCode: "", newCase: NEWCASE, note: note("2026-12-08") }, { ref: "n2", patientCode: "", newCase: NEWCASE, note: note("2026-12-08") }];
  const pn = H.planHandoff(CASES, twoNew, { n1: { code: "QZY", createNew: true }, n2: { code: "q z y", createNew: true } });
  check("S7 兩筆新病人、預覽填同一個顯示代號、同一天 → 兩筆都擋", pn.rows.every((r) => dupErr(r) && !r.include), pn.rows.map((r) => r.errors));
  check("S8 新病人的訊息告訴她:真的是兩位不同的人,就分兩批匯", pn.rows.every((r) => r.errors.some((e) => /兩位不同的新病人/.test(e))));
  const pnDays = H.planHandoff(CASES, [twoNew[0], { ...twoNew[1], note: note("2026-12-09") }], { n1: { code: "QZY", createNew: true }, n2: { code: "QZY", createNew: true } });
  check("S9 兩筆新病人同代號、不同天 → 不擋(照舊只提醒可能是同一人)", pnDays.rows.every((r) => !dupErr(r) && r.include && /同一人/.test(r.warnings.join())));
  const pNoCode = H.planHandoff(CASES, twoNew, {});
  check("S10 還沒填代號的列(身分不明)不算重複", pNoCode.rows.every((r) => r.status === "needs_code" && !r.errors.length));
  const replayPlus = H.planHandoff(CASES, [ITEMS[6], { ref: "x-again", patientCode: "PT-FX9103", note: note("2026-12-05") }], {});
  check("S11 早就匯入過的那筆 + 同一位同一天又一筆 → 新的那筆擋下", dupErr(row(replayPlus, "x-again")) && !row(replayPlus, "x-again").include);
  const outreach = (ref) => ({ ref, patientCode: "EVT-FX0-01", newCase: { caseTitle: "Fictional outreach", outreachEventId: "evt.fx" }, note: note("2026-12-08") });
  const po = H.planHandoff(CASES, [outreach("o1"), outreach("o2")], {});
  check("S12 活動義診同一個流水號同一天兩筆 → 兩筆都擋", po.rows.every((r) => dupErr(r) && !r.include), po.rows.map((r) => r.errors));
  const p2 = H.planHandoff(CASES, ITEMS, CHOICES);
  const out = H.applyHandoff(CASES, ITEMS, p2, NOW, mint);
  check("S13 寫入後:同日重複的兩筆都沒有進病例", !out.some((c) => (c.soapNotes || []).some((n) => /FX-0[23]$/.test(n.id))));
  check("S14 病例原陣列與交接檔沒被改", JSON.stringify(CASES) === SNAP && JSON.stringify(ITEMS) === ISNAP);

  // 格式閘門與匯入器對齊:同一位同一天兩段錄音各成一筆。閘門的 ref 規則是 <日期>_<PTM-XXXXXX>,所以兩筆的 ref 必然相同,
  // 閘門同時報 duplicate ref 與 one visit = one item;匯入器(parseHandoff 不收重複 ref)這裡用兩個不同 ref 餵同樣內容,也要擋兩筆。
  const seg = (i) => ({ ref: "2026-12-09_PTM-FXA001", patientCode: "PTM-FXA001", display: { label: "ZQX" },
    note: { visitDate: "2026-12-09", subjective: "Fictional segment " + i, pointsUsed: "Set 1: LI-4", referralOrSupervisorQuestion: "Provider: Dr. Fiction" } });
  const gateDoc = { schema: "acuting-visit-handoff-v1", items: [seg(1), seg(2)] };
  const gateFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fx-gate-")), "fx-handoff.json");
  fs.writeFileSync(gateFile, JSON.stringify(gateDoc));
  let gateOut = "", gateCode = 0;
  try { gateOut = execFileSync(process.execPath, [path.join(ROOT, "scripts/check-visit-handoff-file.js"), gateFile], { encoding: "utf8" }); }
  catch (e) { gateOut = String(e.stdout || ""); gateCode = e.status; }
  fs.rmSync(path.dirname(gateFile), { recursive: true, force: true });
  check("S15 格式閘門擋同一位同一天兩筆(exit 1、one visit = one item)", gateCode === 1 && /one visit = one item/.test(gateOut), gateOut.slice(0, 400));
  const imp = H.planHandoff([{ id: "case.fx-gate", patientCode: "PTM-FXA001", soapNotes: [] }],
    [{ ...gateDoc.items[0], ref: "g1" }, { ...gateDoc.items[1], ref: "g2" }], {});
  check("S16 匯入器對同一份內容也擋兩筆,訊息同樣寫 one visit = one item", imp.rows.every(dupErr), imp.rows.map((r) => r.errors));
}

// ── R. Import Receipt ─────────────────────────────────────────────────
const plan = H.planHandoff(CASES, ITEMS, CHOICES);
const after = H.applyHandoff(CASES, ITEMS, plan, NOW, mint);
const receiptInput = { plan, before: CASES, after, file: "C:\\Users\\fx\\private\\2026-12-08 handoff.json", importedAt: NOW };
const rc = H.importReceipt(receiptInput);
const rr = (ref) => rc.rows.find((x) => x.ref === ref);
{
  check("R1 形狀:{ schema, importedAt, file, before, after, rows }", Object.keys(rc).join() === "schema,importedAt,file,before,after,rows" && rc.schema === "acuting-import-receipt-v1", Object.keys(rc));
  check("R2 列的欄位剛好是 ref, status, patientCode, displayCode, caseId, noteId, visitDate, reason",
    rc.rows.every((x) => Object.keys(x).join() === "ref,status,patientCode,displayCode,caseId,noteId,visitDate,reason"));
  const soap = (list) => list.reduce((s, c) => s + (c.soapNotes || []).length, 0);
  check("R3 before / after 的病例數與 SOAP 數", rc.before.cases === 3 && rc.before.soap === 3 && rc.after.cases === 4 && rc.after.soap === soap(after) && rc.after.soap === 5, [rc.before, rc.after]);
  check("R4 每一列一筆、照交接檔順序", rc.rows.map((x) => x.ref).join() === ITEMS.map((x) => x.ref).join());
  check("R5 狀態只有六種", rc.rows.every((x) => H.RECEIPT_STATUSES.includes(x.status)) && H.RECEIPT_STATUSES.length === 6);
  check("R6 六種狀態這份虛構檔都有", H.RECEIPT_STATUSES.every((s) => rc.rows.some((x) => x.status === s)), rc.rows.map((x) => x.status));
  const a = rr("2026-12-08_FX-01");
  check("R7 appended:病人編號、顯示代號、病例、SOAP id", a.status === "appended" && a.patientCode === "PT-FX9101" && a.displayCode === "ZQX" && a.caseId === "case.fx-rc-a"
    && a.noteId === H.noteIdFor("2026-12-08_FX-01") && a.visitDate === "2026-12-08" && a.reason === "", a);
  const n = rr("2026-12-08_FX-05");
  const nc = after.find((c) => c.id === H.caseIdFor("2026-12-08_FX-05"));
  check("R8 new_patient:收據裡有系統剛發的永久編號(跟寫進病例的同一個)", n.status === "new_patient" && n.patientCode === "PT-FXNEW1" && nc && nc.patientCode === n.patientCode
    && n.displayCode === "QZY" && n.caseId === nc.id && n.noteId === H.noteIdFor("2026-12-08_FX-05"), n);
  const s = rr("2026-12-08_FX-04");
  check("R9 skipped_same_date:寫出哪個病例、哪一天;沒有 SOAP id(這一筆沒寫)", s.status === "skipped_same_date" && s.caseId === "case.fx-rc-b" && s.patientCode === "PT-FX9102"
    && s.noteId === "" && /2026-12-08/.test(s.reason), s);
  const ai = rr("2026-12-05_FX-07");
  check("R10 already_imported:指回當初那筆", ai.status === "already_imported" && ai.patientCode === "PT-FX9103" && ai.noteId === H.noteIdFor("2026-12-05_FX-07") && ai.caseId === "case.fx-rc-c", ai);
  const ns = rr("2026-12-08_FX-06"), nc8 = rr("2026-12-08_FX-08");
  check("R11 not_selected:新病人沒勾建立 → 沒有編號,只有預覽填的顯示代號;沒填代號 → 理由寫明", ns.status === "not_selected" && ns.patientCode === "" && ns.displayCode === "QZT"
    && /建立新病人/.test(ns.reason) && nc8.status === "not_selected" && /代號/.test(nc8.reason), [ns, nc8]);
  const e9 = rr("2026-12-08_FX-09"), e2 = rr("2026-12-09_FX-02");
  check("R12 error:理由是系統訊息(欄位名 / 規則),病人編號只填系統裡真的有的", e9.status === "error" && /pathomechanism/.test(e9.reason) && e9.patientCode === "PT-FX9103"
    && e2.status === "error" && /one visit = one item/.test(e2.reason) && e2.noteId === "", [e9, e2]);
  const lb = rr("2026-12-08_FX-10");
  check("R13 只補標註寫入 → appended,沒有 SOAP id,理由寫明", lb.status === "appended" && lb.noteId === "" && /只補標註/.test(lb.reason) && lb.patientCode === "PT-FX9103", lb);
  check("R14 只含代號不含病歷:收據裡沒有任何病歷文字", !/SENTINEL/.test(JSON.stringify(rc)), JSON.stringify(rc).match(/.{40}SENTINEL.{40}/));
  check("R15 file 只留檔名(不帶本機路徑)", rc.file === "2026-12-08 handoff.json" && rc.importedAt === NOW, rc.file);
  check("R16 純函式:不改 plan / before / after", JSON.stringify(CASES) === SNAP);
  const frozen = deepFreeze(clone(receiptInput));
  let frozenOk = true, again;
  try { again = H.importReceipt(frozen); } catch (e) { frozenOk = false; }
  check("R17 輸入 deep-freeze 照樣產生、結果逐字相同", frozenOk && JSON.stringify(again) === JSON.stringify(rc));
  // 寫入沒落地(呼叫端拿錯陣列 / 存檔被回滾):不准宣稱 appended / new_patient
  const notLanded = H.importReceipt({ ...receiptInput, after: CASES });
  check("R18 寫入沒落地 → 那幾列是 error,不宣稱 appended / new_patient",
    notLanded.rows.filter((x) => ["2026-12-08_FX-01", "2026-12-08_FX-05"].includes(x.ref)).every((x) => x.status === "error" && /找不到/.test(x.reason))
      && !notLanded.rows.some((x) => x.status === "new_patient"), notLanded.rows.map((x) => [x.ref, x.status]));
  // 重放同一份:原本寫入的變 already_imported,同一個 ref 拿到同一個編號(私人名冊不會被改寫成別人)
  const replayPlan = H.planHandoff(after, ITEMS, CHOICES);
  const replayAfter = H.applyHandoff(after, ITEMS, replayPlan, NOW, mint);
  const rc2 = H.importReceipt({ plan: replayPlan, before: after, after: replayAfter, file: "x.json", importedAt: NOW });
  const r2 = (ref) => rc2.rows.find((x) => x.ref === ref);
  check("R19 重放:寫過的兩筆變 already_imported,編號跟第一次收據相同",
    r2("2026-12-08_FX-01").status === "already_imported" && r2("2026-12-08_FX-05").status === "already_imported" && r2("2026-12-08_FX-05").patientCode === "PT-FXNEW1"
      && r2("2026-12-08_FX-05").displayCode === "QZY", [r2("2026-12-08_FX-01"), r2("2026-12-08_FX-05")]);
  check("R20 重放零變化:after 的病例數與 SOAP 數跟 before 相同", rc2.before.cases === rc2.after.cases && rc2.before.soap === rc2.after.soap, [rc2.before, rc2.after]);
}

// ── LR. 收據的學習層那一段(2026-12-16;learningReceipt,附在 receipt.learning)────────
{
  const LCASE = [{ id: "case.fx-lr", patientCode: "PT-FX9201", displayCode: "ZQL", caseTitle: "SENTINEL fictional LR",
    soapNotes: [{ id: "soap.fx-lr0", visitDate: "2026-12-01", subjective: "SENTINEL fictional S lr0" }] }];
  const lItem = (ref, items) => ({ ref, patientCode: "PT-FX9201",
    note: { visitDate: "2026-12-10", subjective: "SENTINEL fictional S " + ref }, learning: { items } });
  const ITEMS = [
    { id: "x1", section: "ask.must", source: "ai_learning", en: "SENTINEL fictional question", zh: "SENTINEL 虛構問題" },
    { id: "x2", section: "herb.formula", source: "knowledge_reference", refs: ["formula.fx_missing"], en: "SENTINEL fictional ref" },
  ];
  const items = [lItem("2026-12-10_FX-LR1", clone(ITEMS))];
  const plan = H.planHandoff(LCASE, items, {}, { learningDoc: null, learningError: null, refExists: (id) => id !== "formula.fx_missing" });
  const none = H.learningReceipt({ plan: { learningToApply: [] } });
  check("LR1 這批沒有學習項目 → status none、全是 0", none.status === "none" && none.added === 0 && none.rows.length === 0 && none.error === "", none);
  check("LR2 狀態只有三種", JSON.stringify(H.LEARNING_RECEIPT_STATUSES) === JSON.stringify(["none", "written", "failed"]));
  const applied = H.applyHandoffLearning(null, items, plan);
  const w = H.learningReceipt({ plan, results: applied.results });
  check("LR3 寫入:加了 2 項、查不到的知識卡列出", w.status === "written" && w.added === 2 && w.same === 0 && w.conflicts === 0
    && JSON.stringify(w.gaps) === JSON.stringify(["formula.fx_missing"]) && w.rows.length === 1 && w.rows[0].status === "written", w);
  check("LR4 收據不帶學習內容(SENTINEL 不出現)", !/SENTINEL/.test(JSON.stringify(w)), w);
  const twice = H.applyHandoffLearning(applied.doc, items, plan);
  const w2 = H.learningReceipt({ plan, results: twice.results });
  check("LR5 重放:加 0、已在 2", w2.status === "written" && w2.added === 0 && w2.same === 2, w2);
  const f = H.learningReceipt({ plan, error: "雲端拒絕寫入(HTTP 409)\n第二行細節不進收據" });
  check("LR6 失敗:status failed、每列標 failed、加 0、原因只留第一行", f.status === "failed" && f.added === 0 && f.rows.length === 1
    && f.rows[0].status === "failed" && f.error === "雲端拒絕寫入(HTTP 409)", f);
  const frozen = deepFreeze(clone({ plan, results: applied.results }));
  check("LR7 純函式:輸入凍結也能算,兩次逐字相同", JSON.stringify(H.learningReceipt(frozen)) === JSON.stringify(H.learningReceipt(frozen)));
}

// ── W. 接線(app.js)──────────────────────────────────────────────────
{
  const app = read("app.js");
  const fn = (name) => { const i = app.indexOf(`function ${name}(`); return i < 0 ? "" : app.slice(i, app.indexOf("\n}\n", i) + 3); };
  const apply = fn("applyHandoffFromPanel");
  const ui = {};
  for (const name of ["escapeHtml", "escapeAttribute", "handoffLearningSummary", "handoffReceiptSummary", "handoffCopySummary", "handoffReceiptHtml"]) {
    require("node:vm").runInNewContext(fn(name), ui);
  }
  const receipt = { rows: [{ ref: "SENTINEL", status: "already_imported" }] };
  const panel = learning => ui.handoffReceiptHtml({ ...receipt, learning });
  const copy = learning => ui.handoffCopySummary({ ...receipt, learning });
  const plan = { learningToApply: [{ref:"SENTINEL"}] };
  const written = H.learningReceipt({ plan, results: [
    { added: 2, same: 1, conflicts: ["SENTINEL"], gaps: ["sym.<example>"] },
    { added: 1, same: 0, gaps: ["sym.<example>"] },
  ] });
  const failed = H.learningReceipt({ plan, error: "SENTINEL_ERROR" });
  check("UI1 舊收據不推算學習狀態", !panel().includes("學習層") && !copy().includes("學習層"));
  check("UI2 無需寫入", panel(H.learningReceipt({})).includes("本批無需寫入"));
  check("UI3 統計與保留原內容", ["新增 3 項", "已有 1 項", "衝突 1 項", "保留原內容", "查不到的知識卡 1 張"].every(t => panel(written).includes(t) && copy(written).includes(t)));
  check("UI4 缺卡 ID 跳脫且不進複製摘要", panel(written).includes("sym.&lt;example&gt;") && !/SENTINEL|example/.test(copy(written)));
  check("UI5 學習失敗與病例結果分列", panel(failed).includes('role="alert"') && panel(failed).includes("先前已匯入") && copy(failed).includes("重新匯入") && !/SENTINEL/.test(copy(failed)) && !panel(failed).includes("SENTINEL_ERROR"));
  const replay = H.learningReceipt({ plan, results: [{ added: 0, same: 2 }] });
  check("UI6 重放保留零新增與已有筆數", panel(replay).includes("新增 0 項 · 已有 2 項") && !panel(replay).includes("查看未找到"));
  check("UI7 初次載入或未登入沒有回執", ui.handoffReceiptHtml(null) === "" && ui.handoffReceiptHtml(undefined) === "");
  check("UI8 空批次", ui.handoffCopySummary({rows: []}) === "匯入回執 · 共 0 筆 · 已寫入 0 · 未寫入 0 · 錯誤 0");
  const partial = {rows: [{status: "appended", ref: "PRIVATE_REF", noteId:"PRIVATE_NOTE"}], learning: failed};
  check("UI9 病例成功而學習失敗，摘要不帶識別或失敗原文", ui.handoffReceiptHtml(partial).includes("已新增就診") &&
    ui.handoffCopySummary(partial) === "匯入回執 · 共 1 筆 · 已寫入 1 · 未寫入 0 · 錯誤 0\n學習層未寫入。請重新匯入同一份交接檔補寫。");
  check("UI10 首次只有新增", copy(H.learningReceipt({plan,results:[{added:1}]})).endsWith("新增 1 項 · 已有 0 項 · 衝突 0 項 · 查不到的知識卡 0 張"));
  check("UI11 資料不完整不推估數字", panel({ status: "written" }).includes("統計不完整"));
  check("UI12 非數字不得進複製摘要", !copy({ ...written, added: "SENTINEL" }).includes("SENTINEL"));
  check("W1 收據在 applyHandoffCases 成功之後才產生(失敗就 return,沒有收據)",
    /if \(plan\.toApply\.length && !applyHandoffCases\(H, plan\)\) return;\s*\n[^\n]*\n\s*handoffReceipt = H\.importReceipt\(/.test(apply)
      && apply.indexOf("handoffReceipt = H.importReceipt(") > apply.indexOf("applyHandoffCases(H, plan)"), apply.slice(0, 300));
  check("W2 before 取寫入前那一份(applyHandoffCases 換新陣列,不改舊的)", /const casesBefore = clinicalCases;[\s\S]*applyHandoffCases\(H, plan\)[\s\S]*before: casesBefore, after: clinicalCases/.test(apply));
  check("W3 收據帶交接檔檔名", /file: handoffFileName/.test(apply) && /handoffFileName = file\.name/.test(app));
  check("W4 換一份交接檔才清掉收據(改代號輸入不清)", /handoffFileName = file\.name \|\| "";\s*\n\s*handoffReceipt = null;/.test(app)
    && (app.match(/(?<!let )handoffReceipt = null/g) || []).length === 1);
  check("W5 applyHandoffCases 存檔失敗會回滾、回 false(收據的前提)", /if \(!persistClinicalCases\(\)\) \{\s*clinicalCases = snapshot;[\s\S]*?return false;/.test(fn("applyHandoffCases")));
  check("W6 validate.yml 跑這支", /node scripts\/validate-import-receipt\.js/.test(read(".github/workflows/validate.yml")));
  check("W7 學習層寫進去之後才把 written 段落附到收據", /L\.writeDoc\(out\.doc\);[\s\S]*learning: H\.learningReceipt\(\{ plan, results: out\.results \}\)/.test(apply));
  check("W8 學習層沒寫進去 → 收據標 failed(帶原因)", /catch \(e\) \{[\s\S]*learning: H\.learningReceipt\(\{ plan, error: e\.message \}\)/.test(apply));
  check("W9 這批沒有學習項目 → 收據也有 learning 段落(none)", /else if \(handoffReceipt\) \{[\s\S]*?learning: H\.learningReceipt\(\{ plan \}\)/.test(apply));
}

console.log(`validate-import-receipt: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
