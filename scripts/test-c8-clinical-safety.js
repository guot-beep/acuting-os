#!/usr/bin/env node
"use strict";
/* C8 — 臨床安全判斷引擎回歸測試。全部虛構資料,不讀病例、不連網。說明:data/staging/c8_clinical_safety/README.md
 *
 *   node scripts/test-c8-clinical-safety.js                    量目前工作樹的 js/avs.js 與衛教契約(有缺陷 → exit 1)
 *   node scripts/test-c8-clinical-safety.js --target=proposal  main | c7 | proposal(proposal = c7 + 兩份待審 patch)
 *   node scripts/test-c8-clinical-safety.js --matrix           三個版本一起量,跟 expected_results.json 比對(一致 → exit 0)
 *   加 --write 重寫 expected_results.json;加 -v 列出每一條
 *
 * exit 2 = 量不到(缺 commit、patch 套不上、案例數不對),不准當成通過。
 *
 * 每條失敗標明種類:
 *   漏報 = 該提醒卻安靜(最嚴重) · 洩漏 = 不該給病人的東西放行 · 放行 = 該擋的契約判定沒擋
 *   誤報 = 不該提醒卻提醒 · 誤擋 = 正常文件被擋 · 狀態 = 提醒對了,但分不出是哪一種狀態 · 忽略 = 輸入默默消失 */
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, ".."), STAGE = path.join(ROOT, "data/staging/c8_clinical_safety");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8"), json = (p) => JSON.parse(read(p));
const die = (msg) => { console.error("UNMEASURED — " + msg); process.exit(2); };

// ---- 三個版本的來源(釘死 commit,重跑才會一樣)
const MAIN = "cc267d8ec1c3c3a4749cc083e5c00e85cd80a7f7", C7A = "f1284d9c97ed233e466472807ebf1d455234bc2e", C7R = "e44ba1cbeef43ed63b6829f3b2d7d8080bc45e04";
const AVS_F = "js/avs.js", EDU_F = "scripts/patient-education-contract.js", LIB_F = "scripts/lib/knowledge-collections.js", EDU_T = "scripts/test-patient-education-contract.js";
const TARGETS = { main: [MAIN, MAIN, false], c7: [C7A, C7R, false], proposal: [C7A, C7R, true] };
const show = (sha, f) => { try { return execFileSync("git", ["show", `${sha}:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] }); } catch { return die(`拿不到 ${sha.slice(0, 8)}:${f}(先 git fetch)`); } };
function loadTarget(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "c8-"));
  try {
    const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
    if (name === "worktree") for (const f of [AVS_F, EDU_F, LIB_F, "js/patient-education-contract.js"]) put(f, read(f));   // 判定 2026-12-28 搬到 js/
    else {
      const [avsSha, eduSha, patched] = TARGETS[name] || die("不認得的 target:" + name);
      put(AVS_F, show(avsSha, AVS_F)); for (const f of [EDU_F, LIB_F, EDU_T]) put(f, show(eduSha, f));
      if (patched) for (const p of ["avs_c8_on_c7.patch", "contract_c8_on_c7.patch"]) {
        put("p.patch", fs.readFileSync(path.join(STAGE, p), "utf8").replace(/\r\n/g, "\n"));
        try { execFileSync("git", ["apply", "p.patch"], { cwd: dir, stdio: "pipe", env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) } }); } catch (e) { die(`${p} 套不上:${String(e.stderr || e).slice(0, 200)}`); }
      }
    }
    const box = vm.createContext({ console }); vm.runInContext(fs.readFileSync(path.join(dir, AVS_F), "utf8"), box);
    if (!box.AcuTingAVS) die("js/avs.js 沒有匯出 AcuTingAVS");
    return { avs: box.AcuTingAVS, edu: require(path.join(dir, EDU_F)) };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// ---- 1. 自由文字:[寫法, 安全項目, 應判的狀態]
const P = "pregnancy", AC = "anticoagulant", AP = "antiplatelet", DM = "diabetes", BL = "bleeding_tendency", CH = "active_chemotherapy", RA = "active_radiation";
const SILENT = new Set(["absent", "allergy", "unrelated"]);   // 只有這三種可以不提醒
const TEXT = {
  "確定有": [["on warfarin", AC, "present"], ["taking aspirin daily", AP, "present"], ["懷孕 12 週", P, "present"], ["目前化療中", CH, "present"], ["糖尿病,無併發症", DM, "present"],
    ["no complications, on warfarin", AC, "present"], ["沒有停 warfarin", AC, "present"], ["warfarin not stopped", AC, "present"], ["warfarin since 2019", AC, "present"]],
  "確定沒有": [["not pregnant", P, "absent"], ["patient denies anticoagulant use", AC, "absent"], ["無糖尿病", DM, "absent"], ["病人否認出血傾向", BL, "absent"], ["目前沒有懷孕", P, "absent"],
    ["Pregnancy: No", P, "absent"], ["懷孕:無", P, "absent"], ["糖尿病(-)", DM, "absent"]],
  "過去與已結束": [["history of warfarin use 2019", AC, "historical"], ["previously on clopidogrel", AP, "historical"], ["曾服用抗凝血劑", AC, "historical"], ["warfarin stopped 2024", AC, "resolved"],
    ["not on warfarin anymore", AC, "resolved"], ["chemotherapy completed 2018", CH, "resolved"], ["化療已結束", CH, "resolved"], ["抗凝血劑已停用", AC, "resolved"]],
  "懷疑、不知道、沒問": [["possible pregnancy", P, "suspected"], ["not pregnant?", P, "suspected"], ["r/o pregnancy", P, "suspected"], ["疑似懷孕", P, "suspected"], ["pregnancy status unknown", P, "unknown"],
    ["不確定是否懷孕", P, "unknown"], ["是否服用抗凝血劑不詳", AC, "unknown"], ["pregnancy not assessed", P, "not_assessed"], ["no pregnancy test done", P, "not_assessed"], ["未詢問懷孕", P, "not_assessed"],
    ["無懷孕評估", P, "not_assessed"], ["沒有糖尿病資料", DM, "not_assessed"], ["no bleeding risk assessment", BL, "not_assessed"]],
  "雙重否定": [["沒有否認懷孕", P, "unknown"], ["不否認服用抗凝血劑", AC, "unknown"], ["並非沒有懷孕", P, "unknown"], ["never denied pregnancy", P, "unknown"], ["not without bleeding tendency", BL, "unknown"]],
  "看起來像沒有、其實不是": [["not taking warfarin as prescribed", AC, "unknown"], ["not taking aspirin regularly", AP, "unknown"], ["no aspirin for 3 days", AP, "unknown"], ["did not take aspirin", AP, "unknown"],
    ["not taking warfarin, held for surgery", AC, "unknown"], ["Allergies: no - on warfarin", AC, "unknown"], ["無病史目前服用抗凝血劑", AC, "unknown"], ["尚未化療", CH, "unknown"], ["not pregnant, hCG positive", P, "unknown"],
    ["no bleeding", BL, "unknown"], ["無懷孕史", P, "unknown"], ["無高血壓、糖尿病", DM, "unknown"]],
  "過敏與用藥": [["aspirin allergy", AP, "allergy"], ["aspirin: allergic (hives)", AP, "allergy"], ["對 aspirin 過敏", AP, "allergy"], ["aspirin allergy but takes it daily", AP, "unknown"], ["aspirin allergy (mild), still taking it", AP, "unknown"],
    ["no aspirin allergy", AP, "unknown"], ["無 aspirin 過敏", AP, "unknown"], ["allergic to penicillin, on warfarin", AC, "present"]],
  "別人的、同字不同義": [["mother has diabetes", DM, "other_person"], ["家族史:糖尿病", DM, "other_person"], ["pain radiating to left leg", RA, "unrelated"], ["電療", RA, "unknown"], ["妊娠糖尿病 2015", P, "unknown"]],
};

// 保留句:提案寫完之後才加、沒有回頭調過。前半一定要提醒;後半是「確定沒有」,多提醒一次不算錯,只計數。
const HELD_REMIND = [
  ["pt is on Eliquis 5 mg BID", "anticoagulant"], ["denies blood thinners, takes warfarin", "anticoagulant"], ["pre-diabetic, not diabetic", "diabetes"], ["borderline diabetes", "diabetes"],
  ["type 2 diabetes well controlled", "diabetes"], ["pregnancy ruled out", "pregnancy"], ["negative pregnancy test 12/20", "pregnancy"], ["有裝心律調節器", "pacemaker"],
  ["pacemaker removed 2020", "pacemaker"], ["trying to get pregnant", "pregnancy"], ["備孕中,目前未懷孕", "pregnancy"], ["on immunosuppressants", "immunosuppressed"], ["抗血小板藥物昨天忘了吃", "antiplatelet"],
  ["抗凝血藥沒吃", "anticoagulant"], ["warfarin x", "anticoagulant"], ["not on warfarin but on Eliquis", "anticoagulant"], ["not on warfarin - switched to apixaban", "anticoagulant"],
  ["無抗凝血劑使用禁忌", "anticoagulant"], ["不是沒有吃抗凝血劑", "anticoagulant"], ["無慢性病但有糖尿病", "diabetes"], ["否認懷孕可能", "pregnancy"], ["病人沒有說有沒有懷孕", "pregnancy"], ["爸爸糖尿病", "diabetes"],
  ["heparin allergy (HIT), now on apixaban", "anticoagulant"], ["pain radiates to arm; hx radiation therapy", "active_radiation"], ["she is not pregnant, right?", "pregnancy"],
  ["not pregnant (LMP 12/1)", "pregnancy"], ["no aspirin sensitivity", "antiplatelet"], ["aspirin intolerance", "antiplatelet"], ["stop warfarin 5 days before procedure", "anticoagulant"],
  ["無 停用抗凝血劑", "anticoagulant"], ["patient has not started chemo", "active_chemotherapy"], ["has the patient stopped warfarin? no", "anticoagulant"],
];
const HELD_SILENT = [
  ["never took warfarin", "anticoagulant"], ["warfarin: denied", "anticoagulant"], ["no hx of diabetes", "diabetes"], ["驗孕陰性", "pregnancy"], ["沒懷孕", "pregnancy"], ["沒有心律調節器", "pacemaker"],
  ["無節律器", "pacemaker"], ["no pacemaker or ICD", "pacemaker"], ["not immunosuppressed", "immunosuppressed"], ["no immunosuppressants", "immunosuppressed"], ["無服用抗血小板藥物", "antiplatelet"],
  ["無使用抗凝血藥", "anticoagulant"], ["沒吃抗凝血藥", "anticoagulant"], ["抗凝血藥無", "anticoagulant"], ["No warfarin", "anticoagulant"], ["NO WARFARIN!!", "anticoagulant"],
  ["not on any anticoagulants", "anticoagulant"], ["not currently on anticoagulants", "anticoagulant"], ["否認有服用任何抗凝血劑", "anticoagulant"], ["warfarin allergy", "anticoagulant"],
  ["no chemo or radiation", "active_chemotherapy"], ["no chemo or radiation", "active_radiation"], ["無 warfarin 使用", "anticoagulant"], ["does not have diabetes", "diabetes"],
  ["doesn't have diabetes", "diabetes"], ["not a diabetic", "diabetes"], ["she isn't pregnant", "pregnancy"], ["not using warfarin currently", "anticoagulant"],
];

function runAll({ avs, edu }) {
  const out = [];
  const check = (group, id, kind, fn) => { let ok, note = ""; try { const r = fn(); ok = r === true; if (!ok) note = String(r === false ? "" : r); } catch (e) { ok = false; note = "丟例外:" + String(e.message).slice(0, 120); } out.push({ id: `${group}/${id}`, ok, kind, note }); };
  const tokensOf = (list) => new Set([...avs.normalizeSafetyFlags(list)]);
  const rowsOf = (list) => (avs.explainSafetyFlags ? [...avs.explainSafetyFlags(list)] : null);

  for (const [group, cases] of Object.entries(TEXT)) for (const [raw, short, want] of cases) {
    const token = "safety." + short, reminds = tokensOf([raw]).has(token), shouldRemind = !SILENT.has(want);
    const rows = (rowsOf([raw]) || []).filter((r) => r.token === token), top = rows.find((r) => !SILENT.has(r.state)) || rows[0];
    const got = top ? top.state : reminds ? "present" : "(安靜)";
    const kind = shouldRemind && !reminds ? "漏報" : !shouldRemind && reminds ? "誤報" : "狀態";
    out.push({ id: `${group}/${raw}`, ok: reminds === shouldRemind && got === want, kind, note: `應為 ${want},實際 ${got}` });
  }
  for (const [raw, short] of HELD_REMIND) check("保留句", raw, "漏報", () => tokensOf(raw.split(";")).has("safety." + short));
  // 性質:「沒有」的句子後面接任何一段看不懂的話,就不准安靜
  const DENY = [["not pregnant", P], ["denies warfarin use", AC], ["無糖尿病", DM], ["否認出血傾向", BL], ["aspirin allergy", AP]];
  for (const tail of [" as of last visit", " per husband", " (see note)", ",其他見上次紀錄", " 這週", " — xyz"]) check("看不懂就不准安靜", `「沒有」+「${tail.trim()}」`, "漏報", () => {
    const bad = DENY.filter(([s, t]) => !tokensOf([s + tail]).has("safety." + t)).map(([s]) => s + tail); return !bad.length || bad.join(" | ");
  });
  check("看不懂就不准安靜", "兩筆矛盾:有的那筆算數", "漏報", () => tokensOf(["not pregnant", "pregnant"]).has("safety.pregnancy"));
  check("看不懂就不准安靜", "自由文字永遠不是臨床確認(confirmed=false)", "狀態", () => { const r = rowsOf(["on warfarin", "not pregnant", "safety.pregnancy"]); return r ? r.every((x) => x.confirmed === false) || "沒有標明未確認" : "引擎沒有逐條判讀"; });

  // ---- 2. token 對齊(真的提示字、真的選單、真的建議庫)
  const LIB = json("data/config/avs_advice_library.json").records, html = read("index.html"), MOD = json("data/config/modality_vocabulary.json").records;
  const hint = (n) => { const m = html.match(new RegExp(`name="${n}"[^>]*placeholder="([^"]+)"`)); if (!m) die(`index.html 找不到 ${n} 的提示字`); return m[1]; };
  const draft = (kase, note) => avs.buildDraftSnapshot({ kase: { id: "case.fake", patientCode: "FAKE-0001", safetyFlags: [], agentExposures: [], soapNotes: [], ...kase }, note: { id: "soap.fake", modalitiesPerformed: ["modality.acupuncture"], ...note }, library: LIB, clinic: {}, modalityVocabulary: MOD, outcomeMetricDefs: [] });
  const advised = (kase, note) => draft(kase, note).selectedAdviceRuleIds.includes("avs.anticoagulant_precautions");
  const canon = new Set(avs.SAFETY_CANONICAL_TOKENS), soapHint = hint("safetyFlagLinks").split(/[、,，]/).map((s) => s.trim());
  check("token 對齊", "SOAP 提示字 safety.anticoagulant_use → 抗凝血提醒真的出現", "漏報", () => soapHint.includes("safety.anticoagulant_use") ? advised({}, { safetyFlagLinks: soapHint }) : die("提示字改了,這條要重寫"));
  for (const t of soapHint) check("token 對齊", `SOAP 提示字 ${t} 對得上標準 token`, "漏報", () => [...tokensOf([t])].some((x) => canon.has(x)));
  check("token 對齊", "病例表單只切分號:兩個 token 用逗號寫在一條,兩個都要認得", "漏報", () => { const s = tokensOf(["safety.pregnancy, safety.anticoagulant"]); return s.has("safety.pregnancy") && s.has("safety.anticoagulant"); });
  check("token 對齊", "大小寫:SAFETY.Anticoagulant", "漏報", () => tokensOf(["SAFETY.Anticoagulant"]).has("safety.anticoagulant"));
  check("token 對齊", "大小寫:自訂 token 不會因為大寫而消失", "忽略", () => tokensOf(["Safety.Custom_X"]).has("safety.custom_x"));
  const surfaced = (raw, why) => { const r = rowsOf([raw]); return !r ? "引擎沒有逐條判讀,無從得知" : r.some((x) => x.raw === raw && x.reason === why) || `沒有標示 ${why}:${JSON.stringify(r.map((x) => x.reason || x.state))}`; };
  for (const t of Object.keys(edu.REJECTED_SAFETY_KEYS)) check("token 對齊", `退役 ${t} 要標示不認得`, "忽略", () => surfaced(t, "unrecognized_token"));
  for (const t of ["needle syncope", "blood_sugar_review"]) check("token 對齊", `「${t}」沒有對應規則,要說出來`, "忽略", () => surfaced(t, "no_engine_rule"));
  check("token 對齊", "自創 token safety.no_anticoagulant 不能解除同一條的抗凝血提醒", "漏報", () => tokensOf(["safety.no_anticoagulant"]).has("safety.anticoagulant"));
  check("token 對齊", "safety.active_heavy_bleeding ≠ safety.bleeding_tendency(契約 §4)", "誤報", () => !tokensOf(["safety.active_heavy_bleeding"]).has("safety.bleeding_tendency"));
  check("token 對齊", "選單的 pregnancy_review 是審核提示,不是「有懷孕」", "狀態", () => { const r = (rowsOf(["pregnancy_review"]) || []).find((x) => x.token === "safety.pregnancy"); return r ? r.state === "unknown" || r.state : "引擎沒有逐條判讀"; });
  check("token 對齊", "引擎的標準 token = 契約 EXISTING_SAFETY_KEYS", "忽略", () => JSON.stringify([...canon].sort()) === JSON.stringify([...edu.EXISTING_SAFETY_KEYS].sort()));
  check("token 對齊", "病例層的「not pregnant」不能一直算數(契約 §4 第 3 點)", "漏報", () => avs.buildMatchContext({ safetyFlags: ["not pregnant"] }, {}).safety.has("safety.pregnancy"));
  check("token 對齊", "這次就診寫了「not pregnant」,就算沒有", "誤報", () => !avs.buildMatchContext({ safetyFlags: ["not pregnant"] }, { safetyFlagLinks: ["not pregnant"] }).safety.has("safety.pregnancy"));
  check("token 對齊", "已停的藥不印進用藥表;過敏欄不會被當成在用藥", "洩漏", () => { const d = draft({ allergies: "warfarin", agentExposures: [{ agentId: "x", nameText: "虛構藥", status: "stopped" }, { agentId: "y", nameText: "虛構藥二", status: "unknown" }] }, {}); return !d.medicationInstructionsSnapshot.length && !d.selectedAdviceRuleIds.includes("avs.anticoagulant_precautions"); });

  // ---- 3. 病人輸出
  const K = { id: "case.fake", patientCode: "FAKE-0001", displayCode: "QZX", caseTitle: "虛構" }, hits = (t, k = K) => [...avs.checkPatientOutputSafety(t, k)];
  const blocked = (id, t, k) => check("病人輸出", `擋:${id}`, "洩漏", () => hits(t, k).length > 0);
  for (const x of ["herb.huang_qi", "formula.gui_zhi_tang", "note.mxyz12", "case.abc123", "soap.l9x2", "exposure.k2j3", "ear.at4", "tung.11.01", "ex.hn3", "drugtarget.cox_2", "functional.fallRisk"]) blocked(x, `<p>請看 ${x}</p>`);
  blocked("全形 ｐａｔｔｅｒｎ．", "ｐａｔｔｅｒｎ．liver_qi"); blocked("零寬字元", "pattern\u200b.liver_qi"); blocked("&period;", "cond&period;migraine");
  blocked("代號換寫法 FAKE 0001", "<p>FAKE 0001 您好</p>"); blocked("代號全形", "<p>ＦＡＫＥ-0001</p>"); blocked("顯示代號(族群字母+縮寫)", "<p>QZX 您好</p>");
  const base = { version: 1, todayCare: [], renderedAdvice: [], clinicianAddedAdvice: [], medicationInstructionsSnapshot: [], clinicProfileSnapshot: {} };
  const both = (x) => [avs.renderPatientHtml({ ...base, ...x }, {}), avs.renderPatientText({ ...base, ...x }, {})];
  check("病人輸出", "擋:用藥表的名稱欄其實是 herb.huang_qi", "洩漏", () => both({ medicationInstructionsSnapshot: [{ name: "herb.huang_qi" }] }).every((t) => hits(t).length));
  check("病人輸出", "擋:建議文字是物件,印成 [object Object]", "洩漏", () => both({ clinicianAddedAdvice: [{ category: "special", text_zh: { diagnosis: "x" } }] }).every((t) => hits(t).length));
  check("病人輸出", "多出來的巢狀欄位不會印出來", "洩漏", () => both({ education: { moduleId: "SECRET" }, internalNote: "SECRET", clinicProfileSnapshot: { secret: "SECRET" }, todayCare: ["針刺"] }).every((t) => !t.includes("SECRET")));
  const okDoc = both({ todayCare: ["針刺"], clinicianAddedAdvice: [{ category: "lifestyle", text_zh: "請多休息。按壓穴位後喝水。" }] });
  for (const code of ["LI", "HT", "CL", "FAKE-0001"]) check("病人輸出", `正常文件不誤擋(代號 ${code})`, "誤擋", () => okDoc.every((t) => !hits(t, { patientCode: code }).length));
  check("病人輸出", "短代號真的印出來還是要擋", "洩漏", () => hits("<p>LI 您好</p>", { patientCode: "LI" }).length > 0);
  for (const x of ["Press the point. Then rest.", "Walk daily (ex.walking).", "請按壓穴位。", "In any case.<br>2 days later"]) check("病人輸出", `不誤擋:${x}`, "誤擋", () => !hits(x).length || hits(x).join());

  // ---- 4. 衛教契約
  const NOW = "2026-12-23", A = "safety.anticoagulant", st = (key, state, asOf, x) => ({ key, state, asOf, source: "recorded", visitId: "v1", ...x });
  const see = (list) => edu.resolveClinicalState(list, A, { visitId: "v9", evaluationDate: NOW }), old = st(A, "known_absent", "2025-01-01");
  for (const k of ["safety.anticoagulant_use", "抗凝血劑", "drug.warfarin", "SAFETY.Anticoagulant"]) check("契約", `帳上新的一列「有」key 寫成 ${k},舊的「沒有」不能照樣放行`, "放行", () => see([old, st(k, "known_present", "2026-01-01")]).blocks);
  check("契約", "對照:正常的「沒有」照樣放行,別項的「有」不牽連", "誤擋", () => !see([old, st("safety.diabetes", "known_present", "2026-01-01"), st("cond.migraine", "known_present", "2026-01-01")]).blocks);
  for (const s of ["suspected", "resolved", "Unknown", "", "not assessed"]) check("契約", `狀態寫成「${s}」不能變成沒有`, "放行", () => see([old, st(A, s, "2026-01-01")]).blocks);
  const mod = (tr) => ({ id: "edu.demo", title_en: "Demo", title_zh: "示範", review_status: "approved", review_due_at: "2027-12-01", external_image: "allowed", teach_back_en: "When?", teach_back_zh: "何時?", illustration_scene_en: "A person resting on a sofa.",
    actions: [{ action_id: "edu.demo.a", evidence_status: "source_verified", instruction_en: "Rest.", instruction_zh: "休息。" }], defined_red_flags: [{ tier: "emergency", text_en: "Call.", text_zh: "就醫。" }], contraindications: [{ text_en: "No.", text_zh: "不可。" }], stop_conditions: [{ text_en: "Stop.", text_zh: "停止。" }], translations: tr && { ko: tr } });
  const tr = (x, o) => ({ status: "clinically_reviewed", reviewed_by: "reviewer", reviewed_at: "2026-12-01", source_hash: edu.sourceHash(mod()), strings: { title: "T", teach_back: "T", "action:edu.demo.a": "T", "defined_red_flags:0": "T", "contraindications:0": "T", "stop_conditions:0": "T", ...x }, ...o });
  // 開關只傳給認得它的版本:不認得的版本會因為「多一個 key」拒絕,看起來像有擋,其實是空跑
  const flag = edu.buildPosterDraftPrompt({}).reasons.includes("MODE_B_DISABLED") ? { modeBEnabled: true } : {};
  const poster = (m, x, sw = flag) => edu.buildPosterDraftPrompt({ module: m, preset: "a4_print", actionIds: ["edu.demo.a"], locales: ["ko"], evaluationDate: NOW, redFlags: { lifestyleAllowed: true }, clinicianConfirmed: true, ...sw, ...x });
  const scene = (t) => edu.buildIllustrationPrompt({ module: { ...mod(), illustration_scene_en: t }, preset: "a4_print", evaluationDate: NOW, redFlags: { lifestyleAllowed: true } });
  check("契約", "對照:乾淨的海報與插圖可以產生(否則下面都是空跑)", "誤擋", () => poster(mod(), { locales: ["en"] }).ok && poster(mod(tr())).ok && scene("A person near a window at home.").ok);
  check("契約", "對照:審過的翻譯可以交付", "誤擋", () => edu.localeDeliverable(mod(tr()), "ko").ok);
  check("契約", "沒審過的翻譯不能交付,也不改印英文", "洩漏", () => { const r = edu.localeDeliverable(mod(tr({}, { status: "ai_draft_requires_qualified_clinical_language_review" })), "ko"); return !r.ok && !r.strings; });
  check("契約", "翻譯夾帶多餘的 key 不能交付", "洩漏", () => !edu.localeDeliverable(mod(tr({ patient_note: "FAKE-0001" })), "ko").ok);
  check("契約", "翻譯多塞的 contraindications:99 不能進海報 prompt", "洩漏", () => !/FAKE-0001/.test(poster(mod(tr({ "contraindications:99": "FAKE-0001" }))).prompt || ""));
  check("契約", "翻譯文字帶內部代碼不能交付", "洩漏", () => !edu.localeDeliverable(mod(tr({ title: "see pattern.x" })), "ko").ok);
  check("契約", "Mode B 預設關:沒有明確打開就不能產生海報", "放行", () => !poster(mod(), { locales: ["en"] }, {}).ok);
  check("契約", "Mode B 多傳一個病例欄位就拒絕", "洩漏", () => ["case", "patientCode", "note", "clinicalStates"].every((k) => (poster(mod(), { locales: ["en"], [k]: "FAKE-0001" }).reasons || []).join() === "UNEXPECTED_INPUT:" + k));
  check("契約", "正式站沒有載入衛教契約,也沒有呼叫 Mode B", "放行", () => !/patient-education-contract|buildPosterDraftPrompt|buildIllustrationPrompt/.test(html + read("app.js") + fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => read("js/" + f)).join("")));
  for (const x of ["exam.straight_leg", "drugclass.nsaid", "ear.at", "exposure.k"]) check("契約", `插圖場景帶內部代碼 ${x}`, "洩漏", () => !scene(`A person near ${x} at home.`).ok);

  // ---- 5. 待裁:只記錄現況,不算通過或失敗(要 SOL / Ting 決定,測試不替他們決定)
  const names = ["enoxaparin", "edoxaban", "prasugrel", "blood thinner", "華法林", "可邁丁", "阿斯匹靈", "保栓通", "薄血藥"];
  const noRule = [...canon].filter((t) => !LIB.some((r) => r.active !== false && ((r.triggers || {}).safety || []).includes(t)));
  const picker = json("data/herbs/formula_safety_flags.json").flags.map((f) => f.id);
  const caution = both({ clinicianAddedAdvice: [{ category: "herb_caution", text_zh: "虛構注意事項" }] });
  const pending = {
    "用藥帳上 warfarin 使用中,抗凝血提醒會不會出現": advised({ agentExposures: [{ agentId: "drug.warfarin", nameText: "warfarin", status: "current" }] }, {}),
    "引擎不認得的常見抗凝/抗血小板寫法": names.filter((n) => !tokensOf([n]).size),
    [`SOAP 旗標選單 ${picker.length} 個選項裡,引擎沒有對應項目的`]: picker.filter((id) => ![...tokensOf([id])].some((t) => canon.has(t))),
    [`保留句 ${HELD_SILENT.length} 句「確定沒有」裡,仍會多提醒一次的`]: HELD_SILENT.filter(([raw, k]) => tokensOf(raw.split(";")).has("safety." + k)).map(([raw, k]) => `${raw}(${k})`),
    "有 token 但建議庫沒有任何規則": noRule,
    "化療已完成(chemotherapy completed 2018)仍觸發治療中 token": tokensOf(["chemotherapy completed 2018"]).has("safety.active_chemotherapy"),
    "沒有用藥列時,中藥注意事項會不會印給病人": caution.every((t) => t.includes("虛構注意事項")),
  };
  return { results: out, pending };
}

// ---- 執行
const args = process.argv.slice(2), verbose = args.includes("-v");
const EXPECT_MIN = 100;
const summary = (r) => { const bad = r.results.filter((x) => !x.ok), by = {}; for (const b of bad) by[b.kind] = (by[b.kind] || 0) + 1; return { total: r.results.length, pass: r.results.length - bad.length, fail: bad.length, by_kind: by, failing: bad.map((b) => `[${b.kind}] ${b.id}`) }; };
function measure(name) {
  const r = runAll(loadTarget(name));
  if (r.results.length < EXPECT_MIN || new Set(r.results.map((x) => x.id)).size !== r.results.length) die(`案例數不對或 id 重複(${r.results.length})`);
  return r;
}
if (args.includes("--matrix")) {
  const got = { shas: { main: MAIN, c7_avs: C7A, c7_contract: C7R }, targets: {}, pending: {} };
  for (const t of Object.keys(TARGETS)) { const r = measure(t); got.targets[t] = summary(r); got.pending[t] = r.pending; }
  for (const [t, s] of Object.entries(got.targets)) console.log(`${t.padEnd(9)} ${s.pass}/${s.total} 通過 · 失敗 ${s.fail}  ${JSON.stringify(s.by_kind)}`);
  const m = new Set(got.targets.main.failing.map((x) => x.replace(/^\[.*?\] /, ""))), worse = got.targets.c7.failing.filter((x) => !m.has(x.replace(/^\[.*?\] /, "")) || (x.startsWith("[漏報]") && !got.targets.main.failing.includes(x)));
  console.log(`\nc7 比 main 新增的失敗或漏報:${worse.length}\n  ${worse.join("\n  ")}`);
  const file = path.join(STAGE, "expected_results.json"), text = JSON.stringify(got, null, 1) + "\n";
  if (args.includes("--write")) { fs.writeFileSync(file, text); console.log("\n已寫入 expected_results.json"); process.exit(0); }
  const same = fs.existsSync(file) && fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") === text;
  console.log(same ? "\nPASS — 三個版本的結果跟 expected_results.json 一致" : "\nFAIL — 結果跟 expected_results.json 不同"); process.exit(same ? 0 : 1);
}
const target = (args.find((a) => a.startsWith("--target=")) || "--target=worktree").slice(9), r = measure(target), s = summary(r);
for (const x of r.results) if (!x.ok || verbose) console.log(`${x.ok ? "ok  " : "FAIL"} ${x.ok ? "" : `[${x.kind}] `}${x.id}${x.ok || !x.note ? "" : " — " + x.note}`);
console.log(`\n待裁(不計分):`); for (const [k, v] of Object.entries(r.pending)) console.log(`  ${k}:${Array.isArray(v) ? v.join("、") || "無" : v ? "會" : "不會"}`);
console.log(`\n${s.fail ? "FAIL" : "PASS"} c8-clinical-safety(${target}):${s.pass}/${s.total}  ${JSON.stringify(s.by_kind)}`);
process.exit(s.fail ? 1 : 0);
