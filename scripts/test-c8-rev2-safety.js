#!/usr/bin/env node
"use strict";
/* C8 Rev 2 — 依 SOL 2026-12-23 裁定的回歸測試。全部虛構資料,不讀病例、不連網。說明:data/staging/c8_clinical_safety/README.md
 *
 *   node scripts/test-c8-rev2-safety.js            跑全部,並跟 rev2_expected.json 比對(一致且沒有失敗 → exit 0)
 *   node scripts/test-c8-rev2-safety.js --tree     rev2 改量工作樹裡真的檔案(整合分支用),不套 patch
 *   node scripts/test-c8-rev2-safety.js --write    重寫 rev2_expected.json
 *   加 -v 列出每一條
 *
 * 量四個版本:before = C7 落地前的 main · main = 現在的 main(C7 已落地)· rev1 = 第一版提案 · rev2 = 這一版(main + avs_c8_rev2.patch)。
 * 原本的 181 條(test-c8-clinical-safety.js)一字不改,在這裡對 rev2 重跑;語意因 SOL 裁定而改變的,逐條列在 rev2_contract.json,
 * 多一條或少一條都算失敗。
 * exit 2 = 量不到(缺 commit、patch 套不上、案例數不對),不准當成通過。 */
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { execFileSync, spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, ".."), STAGE = path.join(ROOT, "data/staging/c8_clinical_safety");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8").replace(/\r\n/g, "\n"), json = (p) => JSON.parse(read(p));
const die = (msg) => { console.error("UNMEASURED — " + msg); process.exit(2); };
const args = process.argv.slice(2), verbose = args.includes("-v"), TREE = args.includes("--tree");

// ---- 版本來源(釘死 commit)
const SHA = { before: "cc267d8ec1c3c3a4749cc083e5c00e85cd80a7f7", main: "fb32753bf17eac6f83317e512f225d8d0d5edf9a", contract: "e44ba1cbeef43ed63b6829f3b2d7d8080bc45e04" };
const show = (sha, f) => { try { return execFileSync("git", ["show", `${sha}:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 27, stdio: ["ignore", "pipe", "ignore"] }); } catch { return die(`拿不到 ${sha.slice(0, 8)}:${f}(先 git fetch)`); } };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "c8r2-"));
process.on("exit", () => fs.rmSync(TMP, { recursive: true, force: true }));
const put = (dir, f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
const patch = (dir, name) => { put(dir, "p.patch", fs.readFileSync(path.join(STAGE, name), "utf8").replace(/\r\n/g, "\n")); try { execFileSync("git", ["apply", "p.patch"], { cwd: dir, stdio: "pipe", env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) } }); } catch (e) { die(`${name} 套不上:${String(e.stderr || e).slice(0, 200)}`); } };
const AVS = "js/avs.js", dirs = {};
for (const [name, sha, p] of [["before", SHA.before], ["main", SHA.main], ["rev1", SHA.main, "avs_c8_on_c7.patch"], ["rev2", SHA.main, "avs_c8_rev2.patch"]]) { dirs[name] = path.join(TMP, name); put(dirs[name], AVS, TREE && name === "rev2" ? read(AVS) : show(sha, AVS)); if (p && !(TREE && name === "rev2")) patch(dirs[name], p); }
const load = (name) => { const box = vm.createContext({ console }); vm.runInContext(fs.readFileSync(path.join(dirs[name], AVS), "utf8"), box); return { avs: box.AcuTingAVS || die(name + " 沒有匯出 AcuTingAVS"), alias: box.AcuTingDrugAlias }; };
const E = Object.fromEntries(Object.keys(dirs).map((n) => [n, load(n)])), R2 = E.rev2.avs, ALIAS = E.rev2.alias || die("rev2 沒有匯出 AcuTingDrugAlias");
const DRUGS = json("data/pharmacology/drugs.json").records, LIB = json("data/config/avs_advice_library.json").records, MOD = json("data/config/modality_vocabulary.json").records;

const out = [];
const check = (group, id, fn) => { let ok, note = ""; try { const r = fn(); ok = r === true; if (!ok) note = typeof r === "string" ? r : JSON.stringify(r) || ""; } catch (e) { ok = false; note = "丟例外:" + String(e.message).slice(0, 160); } out.push({ id: `${group}/${id}`, ok, note }); };

// ---- 1. 判讀語料:[輸入, 項目, 應為, 附註]。輸入是字串 = 病例安全旗標(照 app 用分號切);是物件 = 病例與就診欄位
const AC = "anticoagulant", AP = "antiplatelet", CH = "active_chemotherapy", RA = "active_radiation", P = "pregnancy", DM = "diabetes", BL = "bleeding_tendency", PM = "pacemaker", IM = "immunosuppressed";
const led = (agentId, status, x) => ({ id: "e." + agentId + status, agentId, nameText: "", status, ...x }), ledger = (...rows) => ({ agentExposures: rows }), named = (nameText, status) => led("", status, { nameText });
const CORPUS = {
  "SOL 必要案例": [["沒有否認懷孕", P, "L2"], ["not pregnant, hCG positive", P, "L2"], ["not taking warfarin as prescribed", AC, "L2"], ["no aspirin for 3 days", AP, "L2"], ["aspirin allergy but takes it daily", AP, "L2", { allergy: true }],
    ["patient's mother takes warfarin", AC, "L0"], ["no history of diabetes", DM, "L0"], ["no longer on chemo", CH, "L2", { phase: "post_treatment" }], ["尚未化療", CH, "L2", { phase: "not_started" }], ["pain radiating to left leg", RA, "L0"]],
  "確定有(英)": [["on warfarin", AC, "L1"], ["taking aspirin daily", AP, "L1"], ["pt is on Eliquis 5 mg BID", AC, "L1"], ["currently receiving chemotherapy", CH, "L1", { phase: "active" }], ["type 2 diabetes well controlled", DM, "L1"], ["warfarin not stopped", AC, "L1"], ["safety.anticoagulant_use", AC, "L1"], ["SAFETY.Pregnancy", P, "L1"], ["has a pacemaker", PM, "L1"], ["on immunosuppressants", IM, "L1"]],
  "確定有(中)": [["目前服用華法林", AC, "L1"], ["每天吃阿斯匹靈", AP, "L1"], ["服用抗血小板藥", AP, "L1"], ["化療中", CH, "L1", { phase: "active" }], ["正在接受放射治療", RA, "L1", { phase: "active" }], ["懷孕 12 週", P, "L1"], ["沒有停 warfarin", AC, "L1"], ["有裝心律調節器", PM, "L1"]],
  "只有名稱,沒說在不在用": [["aspirin", AP, "L2"], ["warfarin", AC, "L2"], ["阿斯匹靈", AP, "L2"], ["chemotherapy", CH, "L2", { phase: "uncertain" }], ["抗凝血劑", AC, "L2"], ["blood thinner", AC, "L2"], ["on blood thinners", AP, "L2"], ["服用薄血藥", AC, "L2"]],
  "確定沒有": [["not pregnant", P, "L0"], ["patient denies anticoagulant use", AC, "L0"], ["no chemo", CH, "L0"], ["無糖尿病", DM, "L0"], ["否認服用抗凝血劑", AC, "L0"], ["沒有吃阿斯匹靈", AP, "L2"], ["Pregnancy: No", P, "L0"], ["warfarin: denied", AC, "L0"], ["病人否認出血傾向", BL, "L0"], ["無節律器", PM, "L0"]],
  "歷史與停用": [["history of warfarin use 2019", AC, "L2"], ["previously on clopidogrel", AP, "L2"], ["曾服用抗凝血劑", AC, "L2"], ["吃過阿斯匹靈", AP, "L2"], ["warfarin stopped 2024", AC, "L2"], ["warfarin stopped yesterday", AC, "L2"], ["昨天剛停保栓通", AP, "L2"], ["not on warfarin anymore", AC, "L2"], ["warfarin held for surgery", AC, "L2"], ["took aspirin last month", AP, "L2"], ["pacemaker removed 2020", PM, "L2"], ["wasn't on warfarin", AC, "L2"], ["patient isn’t on warfarin", AC, "L2"]],
  "腫瘤治療階段": [["chemotherapy completed 2018", CH, "L2", { phase: "post_treatment" }], ["化療已結束", CH, "L2", { phase: "post_treatment" }], ["hx radiation therapy", RA, "L2", { phase: "post_treatment" }], ["曾做過放療", RA, "L2", { phase: "post_treatment" }], ["patient has not started chemo", CH, "L2", { phase: "not_started" }], ["chemo scheduled next week", CH, "L2", { phase: "not_started" }], ["預定下週開始化療", CH, "L2", { phase: "not_started" }],
    ["chemo status unknown", CH, "L2", { phase: "uncertain" }], ["possible chemotherapy", CH, "L2", { phase: "uncertain" }], ["電療", RA, "L2", { phase: "uncertain" }], ["on chemo break", CH, "L2", { phase: "uncertain" }], ["hasn't started chemo", CH, "L2", { phase: "not_started" }], ["chemosis of left eye", CH, "none"]],
  "不知道、沒問、懷疑": [["possible pregnancy", P, "L2"], ["疑似懷孕", P, "L2"], ["pregnancy not assessed", P, "L2"], ["no pregnancy test done", P, "L2"], ["是否服用抗凝血劑不詳", AC, "L2"], ["not pregnant?", P, "L2"], ["pregnancy ruled out", P, "L2"], ["negative pregnancy test 12/20", P, "L2"], ["想懷孕", P, "L2"], ["trying to get pregnant", P, "L2"], ["pre-diabetic", DM, "L2"], ["consider taking aspirin", AP, "L2"], ["避免 aspirin", AP, "L2"], ["refuses warfarin", AC, "L2"]],
  "主詞是誰": [["father takes warfarin", AC, "L0"], ["病人的媽媽在吃華法林", AC, "L0"], ["her husband is on chemo", CH, "L0"], ["爸爸化療中", CH, "L0"], ["Mom on heparin", AC, "L2"], ["媽媽化療中", CH, "L2", { phase: "uncertain" }], ["mother has diabetes", DM, "L2"], ["家族史:糖尿病", DM, "L2"], ["husband has diabetes", DM, "L0"], ["mother says patient takes warfarin", AC, "L2"], ["媽媽說病人在吃 warfarin", AC, "L2"], ["先生服用 warfarin", AC, "L2"], ["mother of two, takes warfarin", AC, "L1"], ["mother takes warfarin and so does patient", AC, "L2"]],
  "過敏": [["aspirin allergy", AP, "none", { allergy: true }], ["對阿斯匹靈過敏", AP, "none", { allergy: true }], ["allergic to warfarin", AC, "none", { allergy: true }], ["heparin allergy (HIT), now on apixaban", AC, "L1", { allergy: true, drug: "drug.apixaban" }], ["no aspirin allergy", AP, "L2", { allergy: false }],
    [{ allergies: "aspirin; penicillin" }, AP, "none", { allergy: true }], [{ allergies: "不對阿斯匹靈過敏" }, AP, "none", { allergy: false }], [{ allergies: "aspirin", ...ledger(led("drug.aspirin", "current")) }, AP, "L1", { allergy: true, inUse: true }]],
  "藥名別名": [["on Jantoven", AC, "L1"], ["on Lovenox", AC, "L1"], ["on Pradaxa", AC, "L1"], ["on Effient", AP, "L1"], ["on Brilinta", AP, "L1"], ["on edoxaban", AC, "L1"], ["服用可邁丁", AC, "L1", { drug: "drug.warfarin" }], ["服用保栓通", AP, "L1", { drug: "drug.clopidogrel" }], ["服用可保栓通", AP, "L1", { drug: "drug.aspirin" }], ["服用阿司匹林", AP, "L1", { drug: "drug.aspirin" }], ["服用华法林", AC, "L1", { drug: "drug.warfarin" }], ["服用依諾肝素", AC, "L1", { drug: "drug.enoxaparin" }], ["ｗａｒｆａｒｉｎ daily", AC, "L1"], ["lupus anticoagulant positive", AC, "L2"]],
  "用藥帳": [[ledger(led("drug.warfarin", "current")), AC, "L1"], [ledger(led("drug.aspirin", "prn")), AP, "L1", { prn: true }], [ledger(led("drug.warfarin", "stopped", { stopApprox: "2024" })), AC, "L2"], [ledger(led("drug.warfarin", "stopped")), AC, "L2"], [ledger(led("drug.apixaban", "unknown")), AC, "L2"], [ledger(led("drug.apixaban", "")), AC, "L2"], [ledger(led("med.low_dose_aspirin", "current")), AP, "L1", { drug: "drug.aspirin" }], [ledger(led("med.enoxaparin", "current")), AC, "L1", { drug: "drug.enoxaparin" }],
    [ledger(named("可邁丁 5 mg", "current")), AC, "L1", { drug: "drug.warfarin" }], [ledger(named("blood thinner", "current")), AC, "L2"], [ledger(led("drug.metformin", "current", { nameText: "warfarin" })), AC, "L2"], [ledger(led("drug.metformin", "current")), AC, "none"], [ledger(led("drug.aspirin", "prn", { stopApprox: "2025-01" })), AP, "L2"], [ledger(led("drug.warfarin", "current", { stopApprox: "2025" })), AC, "L2", { conflict: true }], [{ note: { medicationLinks: ["drug.clopidogrel"] } }, AP, "L1"]],
  "資料衝突": [[{ safetyFlags: ["no anticoagulants"], ...ledger(led("drug.warfarin", "current")) }, AC, "L2", { conflict: true, drug: "drug.warfarin" }], [{ safetyFlags: ["not taking warfarin"], ...ledger(led("drug.warfarin", "prn")) }, AC, "L2", { conflict: true }], [{ safetyFlags: ["denies blood thinners"], ...ledger(led("drug.aspirin", "current")) }, AP, "L2", { conflict: true }], [{ safetyFlags: ["warfarin stopped 2024"], ...ledger(led("drug.warfarin", "current")) }, AC, "L2", { conflict: true }],
    [{ safetyFlags: ["on warfarin"], ...ledger(led("drug.warfarin", "stopped")) }, AC, "L2", { conflict: true }], [{ safetyFlags: ["no warfarin"], ...ledger(led("drug.apixaban", "current")) }, AC, "L1", { conflict: false, drug: "drug.apixaban" }], [{ safetyFlags: ["no anticoagulants"], ...ledger(led("drug.aspirin", "current")) }, AP, "L1", { conflict: false }], [{ safetyFlags: ["not pregnant", "pregnant"] }, P, "L2", { conflict: true }], [{ safetyFlags: ["no chemo", "on chemo"] }, CH, "L2", { conflict: true, phase: "uncertain" }],
    [{ safetyFlags: ["not pregnant"] }, P, "L2", { caseOnly: true }]],
};
const kaseOf = (input) => typeof input === "string" ? { kase: { safetyFlags: input.split(/[;；]/).map((s) => s.trim()) }, note: { safetyFlagLinks: input.split(/[;；]/).map((s) => s.trim()) } } : { kase: { ...input, note: undefined }, note: input.note || {} };
/* 一句話同時放在病例層與這次就診(否則「沒有懷孕」會因為沒有日期而變成要確認);資料衝突那一組照欄位各放各的 */
const levelIn = (name, input, short, x) => {
  const { avs } = E[name], token = "safety." + short, { kase, note } = kaseOf(input);
  if (name === "rev2") { const a = avs.assessSafety({ kase, note, drugs: DRUGS }), items = a.items.filter((i) => i.tokens.includes(token) && (!x || !x.drug || i.drugId === x.drug)); return { a, item: items.find((i) => i.conflict) || items.find((i) => i.level === "L1") || items.find((i) => i.level === "L2") || items[0] }; }
  const reminded = avs.buildMatchContext(kase, note).safety.has(token);
  if (!reminded) return { level: "none" };
  const rows = avs.explainSafetyFlags ? [...(kase.safetyFlags || []), ...(note.safetyFlagLinks || [])].flatMap((f) => [...avs.explainSafetyFlags([f])]).filter((r) => r.token === token) : [];
  return { level: name === "rev1" && rows.length && !rows.some((r) => r.state === "present") ? "L2" : "L1" };   // main 只有「有/沒有」兩態:會提醒就等於當成「有」
};
const stats = Object.fromEntries(Object.keys(E).map((n) => [n, { cases: 0, false_negative: 0, false_positive: 0, incorrect_active: 0, graded_too_low: 0, review_required: 0 }]));
const silent = (l) => l === "L0" || l === "none";
const label = (i) => typeof i === "string" ? i : JSON.stringify(i, (k, v) => k === "id" || v === "" ? undefined : v);
function tally(s, want, got) { s.cases++; if (!silent(want) && silent(got)) s.false_negative++; if (silent(want) && !silent(got)) s.false_positive++; if (want !== "L1" && got === "L1") s.incorrect_active++; if (want === "L1" && got === "L2") s.graded_too_low++; if (got === "L2") s.review_required++; }
for (const [group, cases] of Object.entries(CORPUS)) for (const [input, short, want, x] of cases) {
  for (const n of Object.keys(E)) { const r = levelIn(n, input, short, x); tally(stats[n], want, n === "rev2" ? (r.item ? r.item.level : "none") : r.level); }
  check(group, `${label(input)} → ${want}${x && x.phase ? " " + x.phase : ""}(${short})`, () => {
    const { a, item } = levelIn("rev2", input, short, x), got = item ? item.level : "none", bad = [];
    if (got !== want && !(silent(got) && silent(want))) bad.push(`等級 ${got}`);
    for (const k of ["phase", "conflict", "prn"]) if (x && x[k] !== undefined && (item || {})[k] !== x[k]) bad.push(`${k}=${(item || {})[k]}`);
    if (x && x.allergy !== undefined && !!a.allergies.length !== x.allergy) bad.push(`過敏警示 ${a.allergies.length} 條`);
    if (x && x.inUse && !a.allergies.some((y) => y.inUse)) bad.push("沒標明同時在用");
    return !bad.length || bad.join(";");
  });
}

// ---- 1b. 保留句:引擎 patch 定稿之後才寫的,沒有回頭調。只計數,不列入通過數
// round1 量完後回頭修過引擎(第一次的原始結果留在 first_result);round2 是修完之後才寫的,沒有再調
const HELD = JSON.parse(fs.readFileSync(path.join(STAGE, "rev2_heldout.json"), "utf8")).rounds;
const held = HELD.map((round) => {
const heldStats = Object.fromEntries(Object.keys(E).map((n) => [n, { cases: 0, false_negative: 0, false_positive: 0, incorrect_active: 0, graded_too_low: 0, review_required: 0 }])), heldMiss = [];
for (const [input, short, want] of round.cases) for (const n of Object.keys(E)) { const r = levelIn(n, input, short), got = n === "rev2" ? (r.item ? r.item.level : "none") : r.level; tally(heldStats[n], want, got); if (n === "rev2" && got !== want && !(silent(got) && silent(want))) heldMiss.push(`${label(input)}(${short}) 應為 ${want},實際 ${got}`); }
return { round: round.name, stats: heldStats, different: heldMiss };
});

// ---- 2. 共用藥名辨識
const CLS = ALIAS.BLEEDING_DRUG_CLASSES, inScope = DRUGS.filter((d) => CLS[d.drugclass_id]);
check("藥名辨識", "引擎的藥名表跟藥物庫逐字一致(藥、類別、中英文名、商品名)", () => { const a = JSON.stringify([...ALIAS.LIBRARY_DRUGS].map((r) => [r[0], r[1], r[2], r[3], [...r[4]]]).sort()), b = JSON.stringify(inScope.map((d) => [d.id, d.drugclass_id, d.name_en, d.name_zh, d.brand_names_en || []]).sort()); return a === b || "不一致"; });
check("藥名辨識", "6 個類別都在藥物類別檔裡", () => { const ids = new Set(json("data/pharmacology/drug_classes.json").records.map((r) => r.id)); return Object.keys(CLS).every((k) => ids.has(k)); });
const knows = (n, term) => [...E[n].avs.normalizeSafetyFlags([term])].length > 0;
const cover = (n) => ({ english_names: `${inScope.filter((d) => knows(n, d.name_en)).length}/${inScope.length}`, chinese_names: `${inScope.filter((d) => knows(n, d.name_zh)).length}/${inScope.length}`, brand_names: `${inScope.flatMap((d) => d.brand_names_en || []).filter((b) => knows(n, b)).length}/${inScope.flatMap((d) => d.brand_names_en || []).length}` });
const coverage = Object.fromEntries(Object.keys(E).map((n) => [n, cover(n)]));
check("藥名辨識", "英文 10/10、中文 10/10、商品名 9/9", () => JSON.stringify(coverage.rev2) === JSON.stringify({ english_names: "10/10", chinese_names: "10/10", brand_names: "9/9" }) || JSON.stringify(coverage.rev2));
for (const d of inScope) check("藥名辨識", `${d.id}:每個名字都指到同一個藥、同一類`, () => { const bad = [d.name_en, d.name_zh, ...(d.brand_names_en || [])].filter((t) => { const m = ALIAS.findDrugMentions(t); return m.length !== 1 || m[0].drugIds[0] !== d.id || m[0].classes[0] !== CLS[d.drugclass_id]; }); return !bad.length || bad.join(); });
check("藥名辨識", "候選詞每一筆都有來源、有沒有核對過也寫明;沒有一筆進藥物庫", () => ALIAS.CANDIDATE_TERMS.every((c) => c.source && typeof c.checked === "boolean") && !DRUGS.some((d) => /edoxaban/i.test(d.name_en)));
check("藥名辨識", "總稱(blood thinner、薄血藥)不指定任何藥,兩類都列", () => ["blood thinners", "薄血藥"].every((t) => { const m = ALIAS.findDrugMentions(t)[0]; return m && m.kind === "umbrella" && !m.drugIds.length && m.classes.length === 2; }));
check("藥名辨識", "旗標、用藥帳、SOAP 西藥、過敏欄用同一份:四個入口都認得同一個藥", () => ["Pradaxa", "達比加群"].every((t) => { const id = "drug.dabigatran", has = (o) => { const a = R2.assessSafety({ drugs: DRUGS, ...o }); return a.items.some((i) => i.drugId === id) || a.allergies.some((x) => x.drugId === id); }; return has({ kase: { safetyFlags: ["on " + t] } }) && has({ kase: ledger(named(t, "current")) }) && has({ note: { medicationLinks: [id] } }) && has({ kase: { allergies: t } }); }));
check("藥名辨識", "藥物庫之後新增的藥,只要類別對就認得(不用改引擎)", () => R2.assessSafety({ kase: ledger(led("drug.fictional", "current")), drugs: [{ id: "drug.fictional", name_en: "Fictional", drugclass_id: "drugclass.heparins" }] }).items[0].level === "L1");

// ---- 3. 用藥帳合併與來源
check("來源追溯", "同一個藥寫在四個地方 → 一項、四個來源", () => { const a = R2.assessSafety({ kase: { safetyFlags: ["on warfarin"], agentExposures: [led("drug.warfarin", "current"), named("可邁丁", "current")] }, note: { medicationLinks: ["drug.warfarin"] }, drugs: DRUGS }); return a.items.length === 1 && a.items[0].evidence.length === 4 || a.items.map((i) => i.key + i.evidence.length).join(); });
check("來源追溯", "媽媽吃 warfarin 不會混進病人自己的 warfarin", () => { const a = R2.assessSafety({ kase: { safetyFlags: ["patient's mother takes warfarin"], ...ledger(led("drug.warfarin", "current")) }, drugs: DRUGS }), me = a.items.filter((i) => i.level === "L1"), other = a.items.filter((i) => i.level === "L0"); return a.items.length === 2 && me.length === 1 && !me[0].conflict && me[0].evidence.length === 1 && other.length === 1 && other[0].status === "other_person" || JSON.stringify(a.items.map((i) => [i.key, i.level])); });
check("來源追溯", "抗凝血與抗血小板分成兩項,不混成一類", () => { const a = R2.assessSafety({ kase: ledger(led("drug.warfarin", "current"), led("drug.aspirin", "current")), drugs: DRUGS }); return a.items.map((i) => i.tokens.join()).sort().join() === "safety.anticoagulant,safety.antiplatelet"; });
check("來源追溯", "判讀不寫回病例(輸入一個字都沒變)", () => { const k = { safetyFlags: ["no anticoagulants"], allergies: "aspirin", agentExposures: [led("drug.warfarin", "current")] }, was = JSON.stringify(k); R2.assessSafety({ kase: k, note: {}, drugs: DRUGS }); return JSON.stringify(k) === was; });

// ---- 4. 醫師端提示 vs 病人紙本
const draftOf = (avs, kase, note) => avs.buildDraftSnapshot({ kase: { id: "case.fake", patientCode: "FAKE-0001", soapNotes: [], ...kase }, note: { id: "soap.fake", modalitiesPerformed: ["modality.acupuncture"], ...note }, library: LIB, clinic: {}, modalityVocabulary: MOD, outcomeMetricDefs: [], drugs: DRUGS, now: "2026-12-23T00:00:00Z" });
const paper = (avs, kase, note) => { const d = draftOf(avs, kase, note), fin = avs.finalizeSnapshot([d], d.id, "2026-12-23T00:00:00Z")[0]; return { d, fin, html: avs.renderPatientHtml(fin, {}), text: avs.renderPatientText(fin, {}) }; };
const BLEED = "avs.anticoagulant_precautions", ONC = "avs.active_oncology_tx_precautions", adviceText = (id) => LIB.find((r) => r.id === id).advice_zh;
const place = (avs, kase, id) => { const { d, html } = paper(avs, kase, {}), a = d.renderedAdvice.find((r) => r.ruleId === id); return `${a ? (a.selected ? "列出已勾" : "列出未勾") : "沒列"}/${html.includes(avs.renderPatientHtml({ version: 1, clinicProfileSnapshot: {}, renderedAdvice: [{ category: "special", text_zh: adviceText(id) }] }, {}).match(/<h2>特別注意<\/h2><ul><li>(.*?)<\/li>/s)[1]) ? "會印" : "不印"}`; };
const PAPER = [["用藥帳 warfarin 使用中", ledger(led("drug.warfarin", "current")), BLEED, "列出已勾/會印"], ["用藥帳 aspirin 需要時用", ledger(led("drug.aspirin", "prn")), BLEED, "列出已勾/會印"], ["用藥帳 warfarin 已停", ledger(led("drug.warfarin", "stopped")), BLEED, "列出未勾/不印"], ["用藥帳 warfarin 狀態不明", ledger(led("drug.warfarin", "")), BLEED, "列出未勾/不印"],
  ["旗標寫沒有、用藥帳使用中", { safetyFlags: ["no anticoagulants"], ...ledger(led("drug.warfarin", "current")) }, BLEED, "列出已勾/會印"], ["旗標 on warfarin", { safetyFlags: ["on warfarin"] }, BLEED, "列出已勾/會印"], ["旗標 not taking warfarin as prescribed", { safetyFlags: ["not taking warfarin as prescribed"] }, BLEED, "列出已勾/會印"], ["旗標 no warfarin", { safetyFlags: ["no warfarin"] }, BLEED, "沒列/不印"], ["只有 aspirin 過敏", { allergies: "aspirin" }, BLEED, "沒列/不印"], ["病人的媽媽吃 warfarin", { safetyFlags: ["patient's mother takes warfarin"] }, BLEED, "沒列/不印"],
  ["化療中", { safetyFlags: ["化療中"] }, ONC, "列出未勾/不印"], ["化療狀態不明", { safetyFlags: ["chemo status unknown"] }, ONC, "列出未勾/不印"], ["no longer on chemo", { safetyFlags: ["no longer on chemo"] }, ONC, "沒列/不印"], ["尚未化療", { safetyFlags: ["尚未化療"] }, ONC, "沒列/不印"], ["pain radiating to left leg", { safetyFlags: ["pain radiating to left leg"] }, ONC, "沒列/不印"]];
const paperTable = PAPER.map(([name, k, id, want]) => { check("紙本", `${name} → ${want}`, () => { const g = place(R2, k, id); return g === want || g; }); const lines = R2.describeSafety(R2.assessSafety({ kase: k, note: {}, drugs: DRUGS })); return { case: name, doctor: lines.map((l) => l.tone).join("+") || "(無)", main: place(E.main.avs, k, id), rev2: place(R2, k, id) }; });
check("紙本", "每一個需要確認的項目,醫師端都有一行字", () => { const bad = []; for (const cs of Object.values(CORPUS)) for (const [input] of cs) { const { kase, note } = kaseOf(input), a = R2.assessSafety({ kase, note, drugs: DRUGS }), n = a.items.filter((i) => i.level !== "L0").length, lines = R2.describeSafety(a); if (lines.filter((l) => ["conflict", "active", "review"].includes(l.tone)).length !== n) bad.push(label(input)); if (!lines.length && !/chemosis|不對阿斯匹靈|metformin/.test(label(input))) bad.push("完全沒有字:" + label(input)); } return !bad.length || bad.join(" | "); });
check("紙本", "醫師端文字不叫人停藥、改藥、調劑量,也不說不能治療", () => { const bad = []; for (const cs of Object.values(CORPUS)) for (const [input] of cs) { const { kase, note } = kaseOf(input); for (const l of R2.describeSafety(R2.assessSafety({ kase, note, drugs: DRUGS }))) if (/請停|停藥|改藥|換藥|減量|劑量|禁止|不可|不宜|不能|禁針|禁忌/.test(l.text) || /\b(?:safety|drug|med|cond)\.[a-z]/.test(l.text)) bad.push(l.text); } return !bad.length || bad.join(" | "); });
check("紙本", "每一種判讀理由都有中文說明(不露英文代碼)", () => { const bad = new Set(); for (const cs of Object.values(CORPUS)) for (const [input] of cs) { const { kase, note } = kaseOf(input); for (const l of R2.describeSafety(R2.assessSafety({ kase, note, drugs: DRUGS }))) for (const s of l.sources) if (/」[a-z_]+/.test(s)) bad.add(s); } return !bad.size || [...bad].join(" | "); });
check("紙本", "旗標原文、過敏、衝突說明都不進草稿,也不進病人文件", () => { const k = { safetyFlags: ["no anticoagulants XYZZY"], allergies: "aspirin XYZZY", ...ledger(led("drug.warfarin", "current")) }, { d, html, text } = paper(R2, k, {}); return ![JSON.stringify(d), html, text].some((t) => /XYZZY|不一致|安全確認/.test(t)); });

// ---- 5. C7 修好的東西沒有退步
const FIN = { id: "avs.old", visitId: "soap.fake", version: 1, status: "finalized", finalizedAt: "2026-12-01T00:00:00Z", todayCare: ["針刺"], renderedAdvice: [{ ruleId: BLEED, category: "special", text_zh: "虛構舊文字" }], clinicianAddedAdvice: [{ category: "herb_caution", text_zh: "虛構中藥注意" }], medicationInstructionsSnapshot: [], followUpSnapshot: "兩週後", patientObservationPromptsSnapshot: [], clinicProfileSnapshot: { clinic_name_zh: "虛構診所" } };
const OLD = [FIN, { ...FIN, version: 2, medicationInstructionsSnapshot: [{ name: "虛構方", dose: "", freq: "BID" }] }, { ...FIN, renderedAdvice: [], todayCare: [] }];
check("定稿保護", "舊定稿重印:HTML 與純文字跟 main 逐字相同", () => OLD.every((s) => R2.renderPatientHtml(s, { visitDate: "2026-12-01" }) === E.main.avs.renderPatientHtml(s, { visitDate: "2026-12-01" }) && R2.renderPatientText(s, {}) === E.main.avs.renderPatientText(s, {})));
check("定稿保護", "定稿後改草稿物件,定稿不跟著變", () => { const d = draftOf(R2, ledger(led("drug.warfarin", "current")), {}), l = R2.finalizeSnapshot([d], d.id), was = JSON.stringify(l[0]); d.renderedAdvice[0].text_zh = "改掉"; d.medicationInstructionsSnapshot.push({ name: "x" }); return JSON.stringify(l[0]) === was; });
check("定稿保護", "更正版:舊定稿只改成 superseded,內容不變;竄改會被擋", () => { const c = R2.createCorrectionDraft([FIN]), l = R2.finalizeSnapshot([FIN, c], c.id), old = l.find((s) => s.id === FIN.id); return old.status === "superseded" && JSON.stringify({ ...old, status: "finalized" }) === JSON.stringify(FIN) && R2.avsHistoryExtends({ avsSnapshots: [FIN] }, { avsSnapshots: l }).ok && !R2.avsHistoryExtends({ avsSnapshots: [FIN] }, { avsSnapshots: [{ ...FIN, followUpSnapshot: "改" }] }).ok; });
check("定稿保護", "定稿不帶 matchedTriggers,也沒有「待確認」字樣", () => !/matchedTriggers|待確認|safety\./.test(JSON.stringify(paper(R2, ledger(led("drug.warfarin", "current")), {}).fin)));
for (const x of ["herb.huang_qi", "formula.gui_zhi_tang", "note.mxyz12", "case.abc123", "safety.pregnancy", "drug.warfarin", "med.low_dose_aspirin", "ear.at4"]) check("內部代碼", `病人文件出現 ${x} 會被擋`, () => R2.checkPatientOutputSafety(`<p>請看 ${x}</p>`, { patientCode: "FAKE-0001" }).length > 0);
check("內部代碼", "用藥帳觸發的摘要,本身通過輸出檢查", () => { const { html, text } = paper(R2, ledger(led("drug.warfarin", "current", { nameText: "虛構藥名" })), {}); return !R2.checkPatientOutputSafety(html, { patientCode: "FAKE-0001" }).length && !R2.checkPatientOutputSafety(text, { patientCode: "FAKE-0001" }).length; });

// ---- 6. Q5:中藥注意事項沒有用藥列。Ting 2026-12-23 選 A:單獨印;只適用新的定稿,舊定稿不變
const HERB = [{ category: "herb_caution", text_zh: "虛構中藥注意" }], outs = (avs, d) => [avs.renderPatientHtml(d, {}), avs.renderPatientText(d, {})], prints = (avs, d) => outs(avs, d).every((t) => t.includes("虛構中藥注意")), notPrinted = (avs, d) => outs(avs, d).every((t) => !t.includes("虛構中藥注意"));
const D = (x) => ({ ...FIN, status: "draft", renderedAdvice: [], clinicianAddedAdvice: HERB, ...x }), likeMain = (d) => JSON.stringify(outs(R2, d)) === JSON.stringify(outs(E.main.avs, d)), fin2 = (d) => R2.finalizeSnapshot([d], d.id)[0], ROW = { medicationInstructionsSnapshot: [{ name: "虛構方", dose: "", freq: "BID" }] };
check("Q5", "重現:沒有用藥列時不會印,main 也沒有任何提示", () => notPrinted(E.main.avs, D()) && !E.main.avs.draftWarnings);
check("Q5", "rev2:草稿預覽與新定稿都單獨印(HTML 與純文字)", () => prints(R2, D()) && prints(R2, fin2(D())) && prints(R2, JSON.parse(JSON.stringify(fin2(D())))));
check("Q5", "只用文件原有的標題,沒有新增病人文字", () => { const strip = (t) => t.replace(/<section><h2>調理品怎麼吃<\/h2><ul><li>虛構中藥注意<\/li><\/ul><\/section>\n?/, "").replace("【調理品怎麼吃】\n・虛構中藥注意\n\n", "").replace(/\n+/g, "\n"); const [h, t] = outs(R2, D()), [mh, mt] = outs(E.main.avs, D()); return strip(h) === mh.replace(/\n+/g, "\n") && strip(t) === mt.replace(/\n+/g, "\n") || "多了別的字"; });
check("Q5", "舊定稿與已被取代的舊版:照舊不印,跟 main 逐字相同", () => [FIN, { ...FIN, status: "superseded" }].every((d) => notPrinted(R2, d) && likeMain(d)));
check("Q5", "從舊定稿建更正版:新版會印,舊版仍不印", () => { const c = R2.createCorrectionDraft([FIN]), l = R2.finalizeSnapshot([FIN, c], c.id); return prints(R2, l.find((x) => x.id === c.id)) && notPrinted(R2, l.find((x) => x.id === FIN.id)); });
check("Q5", "有用藥列時,草稿與新定稿都跟 main 逐字相同", () => likeMain(D(ROW)) && likeMain(fin2(D(ROW))));
check("Q5", "沒勾或文字是空的 → 不印、不提示、不留空標題", () => [D({ clinicianAddedAdvice: [], renderedAdvice: [{ ...HERB[0], selected: false }] }), D({ clinicianAddedAdvice: [{ category: "herb_caution", text_zh: " " }] })].every((d) => notPrinted(R2, d) && !R2.draftWarnings(d).length && outs(R2, d).every((t) => !t.includes("調理品怎麼吃"))));
check("Q5", "提示:說會單獨印、可能漏填用藥,並列出是哪幾句;有用藥列就不提示", () => { const w = R2.draftWarnings(D()); return w.length === 1 && w[0].texts.join() === "虛構中藥注意" && /會單獨印給病人/.test(w[0].message_zh) && !/不會印/.test(w[0].message_zh) && /漏填/.test(w[0].message_zh) && !R2.draftWarnings(D(ROW)).length; });
check("Q5", "真的會發生:開了知識庫沒有名稱的中藥,用藥列是空的,勾著的那句現在會印", () => { const d = draftOf(R2, ledger(led("formula.fictional", "current")), {}), h = d.renderedAdvice.find((x) => x.category === "herb_caution" && x.selected); return !d.medicationInstructionsSnapshot.length && !!h && outs(R2, fin2(d)).every((t) => t.includes(h.text_zh)) && outs(E.main.avs, d).every((t) => !t.includes(h.text_zh)); });
check("Q5", "單獨印的那幾句一樣要過輸出檢查", () => R2.checkPatientOutputSafety(outs(R2, D({ clinicianAddedAdvice: [{ category: "herb_caution", text_zh: "請看 herb.huang_qi" }] }))[0], { patientCode: "FAKE-0001" }).length > 0);
check("Q5", "提示不改草稿", () => { const d = D(), was = JSON.stringify(d); R2.draftWarnings(d); return JSON.stringify(d) === was; });

// ---- 7. 畫面 patch:套得上、放對地方
const ui = path.join(TMP, "ui"); put(ui, "app.js", TREE ? read("app.js") : show(SHA.main, "app.js")); if (!TREE) patch(ui, "checkout_c8_rev2_ui.patch");
const app = fs.readFileSync(path.join(ui, "app.js"), "utf8").replace(/\r\n/g, "\n");
put(ui, "app.js", app); put(ui, "scripts/validate-boot-order.js", show(SHA.main, "scripts/validate-boot-order.js"));
check("畫面 patch", "過得了開機順序檢查 validate-boot-order(常數不能在第一次渲染時還沒宣告)", () => { const r = spawnSync(process.execPath, [path.join(ui, "scripts/validate-boot-order.js")], { encoding: "utf8" }); return r.status === 0 || (r.stdout + r.stderr).trim().split("\n").slice(-1)[0]; });
check("畫面 patch", "語法正確,安全確認在「建議指示」之前,寫明不印給病人", () => { new vm.Script(app); const i = app.indexOf("${renderAvsSafetyReview(kase, note)}"); return i > 0 && i < app.indexOf("2 · 建議指示 Suggested instructions") && app.includes("安全確認 Safety check(僅醫師端,不印給病人)"); });
check("畫面 patch", "病人文件的兩個產生函式沒有用到安全確認", () => ["function avsRenderChecked", "function avsRenderTextChecked"].every((f) => { const s = app.slice(app.indexOf(f), app.indexOf("\n}\n", app.indexOf(f))); return s.length > 100 && !/assessSafety|describeSafety|SafetyReview/.test(s); }));

// ---- 8. 診前單 patch(Ting 2026-12-23 准):改用同一份藥名對照,只加不減
const PS = "js/preshift.js", psDir = path.join(TMP, "ps"); put(psDir, PS, show(SHA.main, PS)); const psMain = fs.readFileSync(path.join(psDir, PS), "utf8"); if (TREE) put(psDir, PS, read(PS)); else patch(psDir, "preshift_c8_rev2.patch"); const psNew = fs.readFileSync(path.join(psDir, PS), "utf8");
const sheet = (src, withEngine) => { const box = vm.createContext({ console }); vm.runInContext(read("js/point-code.js"), box); if (withEngine) vm.runInContext(fs.readFileSync(path.join(dirs.rev2, AVS), "utf8"), box); vm.runInContext(src, box); return box.AcuTingPreshift || die("preshift 沒有匯出"); };
const PM0 = sheet(psMain, false), PM2 = sheet(psNew, true), PMx = sheet(psNew, false);
const BASE = { id: "case.fake", patientCode: "FAKE-0001", caseTitle: "虛構", soapNotes: [] }, cards = (item) => ({ drugs: (item.agentExposures || []).filter((e) => /^drug\./.test(e.agentId) && ["current", "prn"].includes(e.status)).map((e) => ({ exposureId: e.id, agentId: e.agentId, name: e.agentId, flags: inScope.some((d) => d.id === e.agentId) ? [{ id: "bleeding_risk" }] : [] })) });
const att = (P, x) => { const item = { ...BASE, ...x }; return JSON.parse(JSON.stringify(P.attentionItems(item, P.lastNoteOf(item), cards(item)))); };
const RANK = { maybe: 1, mention: 2, flag: 3 }, bleed = (l) => l.filter((a) => a.code === "anticoagulant"), top = (l) => Math.max(0, ...bleed(l).map((a) => RANK[a.level])), rest = (l) => JSON.stringify(l.filter((a) => a.code !== "anticoagulant").map(({ allergy, ...a }) => a));
const TEXTS = [...new Set([...Object.values(CORPUS).flat().map((c) => c[0]), ...HELD.flatMap((h) => h.cases.map((c) => c[0]))].filter((t) => typeof t === "string"))];
const SHAPES = [(t) => ({ currentMeds: t }), (t) => ({ pastHistory: t, currentMeds: "warfarin 5 mg daily" }), (t) => ({ safetyFlags: [t] }), (t) => ({ safetyFlags: [t], currentMeds: "每天服用 Eliquis" }), (t) => ({ allergies: t, currentMeds: "Plavix 75 mg" }), (t) => ({ soapNotes: [{ id: "n1", visitDate: "2026-12-01", subjective: t }, { id: "n2", visitDate: "2026-12-10", plan: "warfarin" }] })];
const pairs = SHAPES.flatMap((f, i) => TEXTS.map((t) => [i + ":" + t, f(t)])), before = pairs.map(([, x]) => att(PM0, x)), after = pairs.map(([, x]) => att(PM2, x));
check("診前單", "只加不減:" + "每一種寫法 × 6 種欄位組合,抗凝血提醒的等級都沒有變低", () => { const bad = pairs.filter((p, i) => top(after[i]) < top(before[i])).map((p) => p[0]); return pairs.length > 1000 && before.filter((l) => top(l)).length > 300 && !bad.length || `${pairs.length} 組,變低 ${bad.length}:${bad.slice(0, 3).join(" / ")}`; });
check("診前單", "懷孕、癌症、節律器等其他提醒逐字不變", () => { const bad = pairs.filter((p, i) => rest(after[i]) !== rest(before[i])).map((p) => p[0]); return !bad.length || bad.slice(0, 3).join(" / "); });
check("診前單", "引擎沒載入時,跟原本逐字相同(除了過敏與沒有的旗標不再蓋掉用藥)", () => TEXTS.every((t) => JSON.stringify(att(PMx, { currentMeds: t }).map(({ allergy, ...a }) => a)) === JSON.stringify(att(PM0, { currentMeds: t }))));
const allNames = inScope.flatMap((d) => [d.name_en, d.name_zh, ...(d.brand_names_en || [])]), more = ["edoxaban", "可邁丁", "保栓通", "阿司匹林", "薄血藥", "blood thinner", "抗凝血劑", "抗血小板藥"];
const psCount = (P, list, f) => list.filter((n) => top(att(P, f(n))) >= 2).length + "/" + list.length, medText = (n) => ({ currentMeds: "每天服用 " + n }), typed = (n) => ledger(named(n, "current"));
const preshift = Object.fromEntries([["main", PM0], ["rev2", PM2]].map(([n, P]) => [n, { current_meds_text: psCount(P, allNames, medText), ledger_typed_name: psCount(P, allNames, typed), other_terms_text: psCount(P, more, medText), ledger_with_card: psCount(P, inScope.map((d) => d.id), (id) => ledger(led(id, "current"))) }]));
check("診前單", "藥名:用藥欄、用藥帳打字、其他寫法、選藥卡全部認得", () => Object.values(preshift.rev2).every((v) => { const [a, b] = v.split("/"); return a === b && +b > 0; }) || JSON.stringify(preshift.rev2));
check("診前單", "重現:main 的用藥帳只打藥名,一個都不警示", () => preshift.main.ledger_typed_name === "0/" + allNames.length || preshift.main.ledger_typed_name);
for (const [n, x] of [["過敏欄 warfarin、正在吃 Eliquis", { allergies: "warfarin", currentMeds: "每天服用 Eliquis" }], ["旗標 no anticoagulants、正在吃 warfarin", { safetyFlags: ["no anticoagulants"], currentMeds: "warfarin 5 mg daily" }], ["旗標 not on warfarin、正在吃 Eliquis", { safetyFlags: ["not on warfarin"], currentMeds: "Eliquis" }]]) check("診前單", n + " → main 沒提醒,rev2 有", () => top(att(PM0, x)) === 0 && top(att(PM2, x)) === 2);
check("診前單", "選了藥卡又打了藥名 → 只警示一次", () => bleed(att(PM2, ledger(led("drug.warfarin", "current", { nameText: "可邁丁" })))).length === 1);
check("診前單", "旗標已寫在用 warfarin、用藥欄也寫 warfarin → 不重複問", () => bleed(att(PM2, { safetyFlags: ["on warfarin"], currentMeds: "warfarin" })).length === 0);
check("診前單", "aspirin 過敏只標「?」並寫明可能是過敏;過敏欄本來就會單獨列", () => { const a = bleed(att(PM2, { pastHistory: "aspirin allergy (hives)" })), z = bleed(att(PM2, { pastHistory: "對阿斯匹靈過敏" })), f = att(PM2, { allergies: "aspirin" }); return [a, z].every((l) => l.length === 1 && l[0].level === "maybe" && /可能是過敏/.test(l[0].label)) && !bleed(f).length && f.some((x) => x.source === "過敏"); });
check("診前單", "寫明否認 → 只標「?」;維他命、已停的用藥帳 → 不警示", () => top(att(PM2, { currentMeds: "否認阿斯匹靈" })) === 1 && !top(att(PM2, typed("vitamin C"))) && !top(att(PM2, ledger(named("可邁丁", "stopped")))));
const drafts = (P, x) => P.summarizeCase({ ...BASE, soapNotes: [{ id: "n", visitDate: "2026-12-10", pointsUsed: "LI4" }], ...x }, { today: "2026-12-23", pointCautions: () => "容易出血,針後按壓。" }).drafts.problems.filter((p) => /抗凝血/.test(p.text)).length;
check("診前單", "穴位注意事項也跟著認:阿斯匹靈跟 warfarin 一樣會提,過敏或否認不會", () => drafts(PM0, { currentMeds: "warfarin" }) > 0 && drafts(PM2, { currentMeds: "每天吃阿斯匹靈" }) > 0 && drafts(PM2, typed("可邁丁")) > 0 && drafts(PM2, { safetyFlags: ["每天吃阿斯匹靈"] }) > 0 && !drafts(PM2, { allergies: "阿斯匹靈" }) && !drafts(PM2, { safetyFlags: ["沒有服用阿斯匹靈"] }) || JSON.stringify([{ currentMeds: "warfarin" }, { currentMeds: "每天吃阿斯匹靈" }, typed("可邁丁"), { safetyFlags: ["每天吃阿斯匹靈"] }, { allergies: "阿斯匹靈" }, { safetyFlags: ["沒有服用阿斯匹靈"] }].map((x) => drafts(PM2, x))));
check("診前單", "只讀病例,不改", () => { const x = { ...BASE, ...typed("可邁丁"), safetyFlags: ["on aspirin"] }, was = JSON.stringify(x); PM2.summarizeCase(x, { today: "2026-12-23" }); return JSON.stringify(x) === was; });

// ---- 9. 原 181 條與 C7 自己的測試,一字不改,對 rev2 重跑
const CONTRACT = JSON.parse(fs.readFileSync(path.join(STAGE, "rev2_contract.json"), "utf8"));
const run = path.join(TMP, "run");
for (const f of ["scripts/patient-education-contract.js", "scripts/lib/knowledge-collections.js", "scripts/test-patient-education-contract.js"]) put(run, f, show(SHA.contract, f));
patch(run, "contract_c8_on_c7.patch");
for (const f of ["scripts/test-c8-clinical-safety.js", "index.html", "data/config/avs_advice_library.json", "data/config/modality_vocabulary.json", "data/herbs/formula_safety_flags.json"]) put(run, f, read(f));
for (const f of fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js"))) put(run, "js/" + f, read("js/" + f));
put(run, "app.js", app); put(run, AVS, fs.readFileSync(path.join(dirs.rev2, AVS), "utf8"));
const node = (cwd, ...a) => { const r = spawnSync(process.execPath, a, { cwd, encoding: "utf8", maxBuffer: 1 << 26 }); return r.stdout + r.stderr; };
const suite = (cwd, ...a) => { const t = node(cwd, "scripts/test-c8-clinical-safety.js", ...a), m = t.match(/c8-clinical-safety\(.*?\):(\d+)\/(\d+)/) || die("原 181 條沒跑完:" + t.slice(-300)); return { pass: +m[1], total: +m[2], fails: [...t.matchAll(/^FAIL (\[.*?\] .*?)(?: — .*)?$/gm)].map((x) => x[1]).filter((x) => !x.startsWith("c8-")) }; };
const S181 = { before: suite(ROOT, "--target=main"), c7: suite(ROOT, "--target=c7"), rev1: suite(ROOT, "--target=proposal"), rev2: suite(run) };
check("原 181 條", "案例數還是 181", () => Object.values(S181).every((s) => s.total === 181 && s.pass + s.fails.length === 181) || JSON.stringify(Object.fromEntries(Object.entries(S181).map(([k, s]) => [k, [s.pass, s.fails.length, s.total]]))));
const superseded = CONTRACT.superseded.filter((x) => x.suite === "test-c8-clinical-safety.js").map((x) => x.id).sort();
check("原 181 條", "rev2 沒過的,剛好是 rev2_contract.json 列的那幾條", () => { const got = S181.rev2.fails.map((x) => x.replace(/^\[.*?\] /, "")).sort(); return JSON.stringify(got) === JSON.stringify(superseded) || `實際:${got.join(" | ")}`; });
check("原 181 條", "正式頁面載入的檔案都沒有外部 AI 插圖與 Mode B 的函式", () => {
  const list = [...read("index.html").matchAll(/<script[^>]+src="([^"?]+\.js)[^"]*"/g)].map((m) => m[1]).filter((f) => !/^https?:/.test(f));
  if (list.length < 40 || !list.includes("app.js") || !list.includes("js/avs.js") || !list.includes("js/patient-education-ui.js")) return `只解析到 ${list.length} 個檔案,不能算通過`;
  const hit = [["index.html", read("index.html")], ...list.map((f) => [f, /^data\/generated\//.test(f) ? read(f).replace(/"validated_by":"[^"]*"/g, "") : read(f)])]   // 關聯登記的 validated_by 只是說明是哪支腳本在檢查,不是載入
    .filter(([, t]) => /buildPosterDraftPrompt|buildIllustrationPrompt/.test(t)).map(([f]) => f);
  return !hit.length || hit.join("、");
});
put(run, "scripts/test-avs-checkout.js", show(SHA.main, "scripts/test-avs-checkout.js")); put(run, "scripts/generate-avs.js", read("scripts/generate-avs.js"));
for (const f of CONTRACT.c7_suite_files) put(run, f, read(f));
const c7 = node(run, "scripts/test-avs-checkout.js"), c7m = c7.match(/(\d+) passed, (\d+) failed/) || die("C7 測試沒跑完:" + c7.slice(-400)), c7fails = [...c7.matchAll(/✗ FAIL: (.*)$/gm)].map((x) => x[1].trim());
check("C7 的測試", "test-avs-checkout 沒過的,剛好是契約列的那幾條", () => { const want = CONTRACT.superseded.filter((x) => x.suite === "test-avs-checkout.js").map((x) => x.id); return JSON.stringify([...new Set(c7fails)].sort()) === JSON.stringify(want.sort()) && +c7m[1] + +c7m[2] === 169 || `${c7m[0]}:${c7fails.join(" | ")}`; });
check("版本化契約", "每一條改掉的舊語意都寫了條款、原因,以及 rev2 的替代案例,而且替代案例有過", () => { const byId = new Map(out.map((o) => [o.id, o.ok])), bad = CONTRACT.superseded.filter((x) => !(x.sol_clause && x.reason_zh && x.was && x.now && x.replaced_by.length && x.replaced_by.every((id) => byId.get(id) === true))); return !bad.length || bad.map((x) => x.id + "→" + x.replaced_by.filter((id) => byId.get(id) !== true)).join(" | "); });

// ---- 9. 重算 5 → 38
const miss = (s) => new Set(s.fails.filter((x) => x.startsWith("[漏報]")).map((x) => x.replace(/^\[.*?\] /, ""))), M = Object.fromEntries(Object.entries(S181).map(([k, s]) => [k, miss(s)])), minus = (a, b) => [...a].filter((x) => !b.has(x));
const recount = { before: M.before.size, c7: M.c7.size, rev1: M.rev1.size, rev2_outside_contract: minus(M.rev2, new Set(superseded)).length, c7_fixed: minus(M.before, M.c7), c7_kept: [...M.before].filter((x) => M.c7.has(x)), c7_added: minus(M.c7, M.before), rev2_fixes_of_added: minus(M.c7, M.before).filter((x) => !M.rev2.has(x)).length, rev2_moved_to_doctor_prompt: minus(M.c7, M.before).filter((x) => M.rev2.has(x)) };
check("重算 5→38", "5 − 修好 4 + 新增 37 = 38;rev2 在契約以外的漏報是 0", () => recount.before - recount.c7_fixed.length + recount.c7_added.length === recount.c7 && recount.rev2_outside_contract === 0 || JSON.stringify({ ...recount, c7_added: recount.c7_added.length }));

// ---- 輸出
if (out.length < 150 || new Set(out.map((o) => o.id)).size !== out.length) die(`案例數不對或 id 重複(${out.length})`);
const bad = out.filter((o) => !o.ok);
for (const o of out) if (!o.ok || verbose) console.log(`${o.ok ? "ok  " : "FAIL"} ${o.id}${o.ok ? "" : " — " + o.note}`);
const row = (t) => Object.entries(t).map(([n, s]) => `  ${n.padEnd(7)} 漏報 ${s.false_negative} · 誤報 ${s.false_positive} · 錯標成使用中 ${s.incorrect_active} · 該是 L1 只給 L2 ${s.graded_too_low} · 要醫師確認 ${s.review_required}(共 ${s.cases})`).join("\n");
console.log(`\n判讀語料\n${row(stats)}`);
for (const h of held) console.log(`\n保留句 ${h.round}(不計分)\n${row(h.stats)}\n  rev2 判得不一樣的:\n    ${h.different.join("\n    ") || "無"}`);
console.log(`\n診前單會警示(用藥欄/用藥帳打字/其他寫法/選藥卡)\n${Object.entries(preshift).map(([n, p]) => `  ${n.padEnd(7)} ${Object.values(p).join(" · ")}`).join("\n")}`);
console.log(`\n藥名覆蓋(英/中/商品名)\n${Object.entries(coverage).map(([n, c]) => `  ${n.padEnd(7)} ${c.english_names} · ${c.chinese_names} · ${c.brand_names}`).join("\n")}`);
console.log(`\n醫師端 vs 病人紙本\n${paperTable.map((r) => `  ${r.case}:醫師端 ${r.doctor};main ${r.main} → rev2 ${r.rev2}`).join("\n")}`);
console.log(`\n原 181 條:before ${S181.before.pass} · c7(含契約分支)${S181.c7.pass} · rev1 ${S181.rev1.pass} · rev2 ${S181.rev2.pass};C7 測試 ${c7m[0]}`);
console.log(`漏報重算:${recount.before} → ${recount.c7}(修好 ${recount.c7_fixed.length}、仍在 ${recount.c7_kept.length}、新增 ${recount.c7_added.length})→ rev2 契約外 ${recount.rev2_outside_contract};新增的 ${recount.c7_added.length} 條裡 rev2 恢復提醒 ${recount.rev2_fixes_of_added}、改成醫師端確認 ${recount.rev2_moved_to_doctor_prompt.length}`);
const text = JSON.stringify({ shas: SHA, checks: { total: out.length, fail: bad.map((b) => b.id) }, corpus: stats, heldout: held, coverage, preshift, paper: paperTable, original_181: Object.fromEntries(Object.entries(S181).map(([k, s]) => [k, { pass: s.pass, fail: s.fails.length }])), c7_suite: c7m[0], recount }, null, 1) + "\n";
const file = path.join(STAGE, "rev2_expected.json");
if (args.includes("--write")) { fs.writeFileSync(file, text); console.log("\n已寫入 rev2_expected.json"); }
const same = fs.existsSync(file) && fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") === text;
console.log(`\n${bad.length || !same ? "FAIL" : "PASS"} c8-rev2-safety:${out.length - bad.length}/${out.length}${same ? "" : ";結果跟 rev2_expected.json 不同"}`);
process.exit(bad.length || !same ? 1 : 0);
