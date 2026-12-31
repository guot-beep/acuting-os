#!/usr/bin/env node
/* C8 Rev 2 RC 整合驗收:量的是**工作樹裡真的檔案**(js/avs.js、app.js、scripts/generate-avs.js),不是 patch。
 *   1. 命令列產生器印的,跟網站結帳畫面剛打開的那份逐字相同(網站那邊跑 app.js 真的函式)
 *   2. SOL 裁定的狀態在結帳畫面上顯示成什麼
 *   3. 沒有用藥列時,紙本不會讓病人以為做過藥物交互作用審查
 *   4. 舊定稿(用落地前的引擎做的)重印逐字不變、資料不變
 *   5. 退回落地前的版本時,新定稿還讀得到
 * 全部虛構資料。不讀病例、不連網路。用法:node scripts/test-c8-rc-integration.js [-v] */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { execFileSync, spawn } = require("child_process");
const { extractFunctions, extractConsts } = require("./lib/extract-app-functions.js");
const ROOT = path.resolve(__dirname, ".."), BASE = "fb32753bf17eac6f83317e512f225d8d0d5edf9a";   // 落地前的 main
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const die = (m) => { console.error("UNMEASURED — " + m); process.exit(2); };
const old = (f) => { try { return execFileSync("git", ["show", `${BASE}:${f}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 27, stdio: ["ignore", "pipe", "ignore"] }).replace(/\r\n/g, "\n"); } catch { return die(`拿不到 ${BASE.slice(0, 8)}:${f}`); } };
const K = require("./lib/load-knowledge.js").loadKnowledge() || die("知識庫載不進來");
const verbose = process.argv.includes("-v"), out = [];
const check = (id, fn) => { let r; try { r = fn(); } catch (e) { r = "丟例外:" + e.message; } out.push({ id, ok: r === true, note: r === true ? "" : String(r).slice(0, 400) }); };

// app.js 真的函式 + 指定版本的引擎
const site = (avsSrc, appSrc, names) => {
  const alerts = [], box = vm.createContext({ console, alert: (m) => alerts.push(m), ACUTING_KNOWLEDGE: K, contentMode: "bilingual" });
  require("./lib/attach-knowledge-read.js")(box);
  vm.runInContext(avsSrc, box);
  vm.runInContext((/^const avsDrugRecords = /m.test(appSrc) ? extractConsts(appSrc, ["avsDrugRecords"]) : "") + extractFunctions(appSrc, names), box);
  return { box, alerts, AVS: box.AcuTingAVS };
};
const COMMON = ["avsAgentNameOf", "buildAvsDraftFor", "avsRenderChecked", "avsRenderTextChecked", "escapeHtml", "escapeAttribute", "renderAvsMedExclusions"];
const SCREEN = ["modeText", "avsAgentNameEn", "avsCareNameEn", "avsPromptEn", "renderAvsCheckout", "shortCitation"];
const NEW = site(read("js/avs.js"), read("app.js"), [...COMMON, ...SCREEN, "renderAvsSafetyReview", "avsDraftWarningsHtml"]), OLD = site(old("js/avs.js"), old("app.js"), COMMON);

// ---- 虛構病例
const row = (x) => ({ id: "exp.fake", agentId: "", nameText: "", doseText: "", frequencyText: "", status: "current", events: [], ...x });
const mk = (kase, note) => ({ id: "case.fake", patientCode: "FAKE-0001", caseTitle: "虛構", safetyFlags: [], allergies: "", westernConditions: [], easternDiseases: [], agentExposures: [], ...kase,
  soapNotes: [{ id: "n1", visitDate: "2026-12-10", modalitiesPerformed: ["modality.acupuncture"], safetyFlagLinks: [], formulaLinks: [], medicationLinks: [], outcomeMetrics: [], followUp: "內部盤算 QQXX", ...note }] });
const CASES = {
  "什麼都沒有": mk(), "化療中": mk({ safetyFlags: ["化療中"] }), "放療中": mk({ safetyFlags: ["currently receiving radiation therapy"] }), "化療已結束": mk({ safetyFlags: ["chemotherapy completed 2018"] }),
  "no longer on chemo": mk({ safetyFlags: ["no longer on chemo"] }), "尚未化療": mk({ safetyFlags: ["尚未化療"] }), "化療狀態不明": mk({ safetyFlags: ["chemo status unknown"] }), "pain radiating": mk({ safetyFlags: ["pain radiating to left leg"] }),
  "旗標 on warfarin": mk({ safetyFlags: ["on warfarin"] }), "旗標 no warfarin": mk({ safetyFlags: ["no warfarin"] }), "not taking warfarin as prescribed": mk({ safetyFlags: ["not taking warfarin as prescribed"] }),
  "曾用 warfarin": mk({ safetyFlags: ["warfarin stopped 2024"] }), "媽媽吃 warfarin": mk({ safetyFlags: ["patient's mother takes warfarin"] }), "旗標過敏又每天吃": mk({ safetyFlags: ["aspirin allergy but takes it daily"] }),
  "只有過敏": mk({ allergies: "aspirin (hives)" }), "過敏又在用": mk({ allergies: "aspirin", agentExposures: [row({ agentId: "drug.aspirin" })] }),
  "用藥帳使用中": mk({ agentExposures: [row({ agentId: "drug.warfarin", doseText: "5 mg", frequencyText: "每日一次" })] }), "用藥帳需要時用": mk({ agentExposures: [row({ agentId: "drug.aspirin", status: "prn" })] }),
  "用藥帳已停": mk({ agentExposures: [row({ agentId: "drug.warfarin", status: "stopped", stopApprox: "2026-11" })] }), "用藥帳狀態不明": mk({ agentExposures: [row({ agentId: "drug.warfarin", status: "unknown", doseText: "5 mg" })] }),
  "用藥帳只打可邁丁": mk({ agentExposures: [row({ nameText: "可邁丁" })] }), "旗標沒有、用藥帳使用中": mk({ safetyFlags: ["no anticoagulants"], agentExposures: [row({ agentId: "drug.warfarin" })] }),
  "本次開方": mk({}, { formulaLinks: ["formula.jia_wei_xiao_yao_san"] }), "SOAP 西藥欄": mk({}, { medicationLinks: ["drug.warfarin"] }), "名稱解析不到": mk({ agentExposures: [row({ agentId: "herb.not_a_real_card" })] }),
  "追蹤題目": mk({}, { outcomeMetrics: [{ metricId: ((K.outcomeMetrics.records || []).find((r) => r.patient_prompt_zh) || {}).id, value: 3 }] }), "拔罐加推斷療法": mk({}, { modalitiesPerformed: [], modalities: "拔罐、針刺" })
};
const names = Object.keys(CASES), noteOf = (k) => k.soapNotes[0];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "c8rc-")); process.on("exit", () => fs.rmSync(tmp, { recursive: true, force: true }));
const cli = (kase, extra = []) => new Promise((res) => {
  const f = path.join(tmp, `${Math.random().toString(36).slice(2)}.json`), body = JSON.stringify([kase]); fs.writeFileSync(f, body);
  const p = spawn(process.execPath, [path.join(ROOT, "scripts/generate-avs.js"), f, "--case", kase.id, ...extra]); let o = "", e = "";
  p.stdout.setEncoding("utf8").on("data", (d) => { o += d; }); p.stderr.setEncoding("utf8").on("data", (d) => { e += d; });
  p.on("close", (code) => res({ code, html: o.replace(/\r\n/g, "\n").replace(/\n$/, ""), err: e, untouched: fs.readFileSync(f, "utf8") === body }));
});
const pool = async (jobs, n) => { const r = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const j = i++; r[j] = await jobs[j](); } })); return r; };

(async () => {
  const web = Object.fromEntries(names.map((n) => [n, NEW.box.avsRenderChecked(NEW.box.buildAvsDraftFor(CASES[n], noteOf(CASES[n])), CASES[n], noteOf(CASES[n]))]));
  const own = mk({ safetyFlags: ["化療中"] }, { avsSummary: "近況句", avsLifestyle: "作息句", avsDiet: "飲食句", avsExercise: "運動句", avsSafety: "安全句", avsFollowUp: "兩週後回診" });
  const leak = mk({}, { avsLifestyle: "請看 herb.huang_qi" });
  const ran = await pool([...names.map((n) => () => cli(CASES[n])), () => cli(own), () => cli(own, ["--skip", "summary,special,safety,followup"]), () => cli(leak)], 6);
  const C = Object.fromEntries(names.map((n, i) => [n, ran[i]])), [mine, skipped, blocked] = ran.slice(names.length);

  // ---- 1. 命令列 = 網站
  for (const n of names) check(`命令列=網站/${n}`, () => C[n].code === 0 && !!web[n] && C[n].html === web[n] || `code ${C[n].code};長度 ${C[n].html.length} vs ${String(web[n]).length};${C[n].err.slice(0, 160)}`);
  check("命令列/預設不勾的腫瘤段不印,醫師端有說", () => ["化療中", "放療中", "化療狀態不明"].every((n) => !/在這段治療期間/.test(C[n].html) && /沒有印,要在結帳畫面勾選才會印:在這段治療期間/.test(C[n].err)));
  check("命令列/狀態不明的藥不印,劑量沒填印「—」不印「依醫囑」", () => !/<table>/.test(C["用藥帳狀態不明"].html) && Object.values(C).every((c) => !/依醫囑/.test(c.html)) && /—/.test(C["用藥帳需要時用"].html));
  check("命令列/醫師端的話只在 stderr,紙本沒有;內部下次計畫、追蹤題目也沒有", () => { const bad = names.filter((n) => /醫師端|安全確認|不一致|QQXX|這段期間請留意/.test(C[n].html)); return !bad.length && /不一致/.test(C["旗標沒有、用藥帳使用中"].err) && /過敏/.test(C["只有過敏"].err) || bad.join(); });
  check("命令列/寫給病人的欄位都有印,--skip 仍有效,緊急就醫段拿不掉", () => ["近況句", "作息句", "飲食句", "運動句", "安全句", "回診安排:兩週後回診"].every((t) => mine.html.includes(t)) && !/近況句|安全句|兩週後回診/.test(skipped.html) && /作息句/.test(skipped.html) && /什麼情況請盡快與我們聯絡或就醫/.test(skipped.html));
  check("命令列/內部代碼一樣擋下,不輸出", () => blocked.code === 1 && !blocked.html && /SAFETY ABORT/.test(blocked.err));
  check("命令列/不改輸入檔", () => ran.every((r) => r.untouched));

  // ---- 2. 結帳畫面上的安全確認(app.js 真的渲染),對 SOL 裁定
  const tones = (k) => [...NEW.box.renderAvsSafetyReview(k, noteOf(k)).matchAll(/data-avs-safety="(\w+)"/g)].map((m) => m[1]).filter((t) => t !== "meds");   // meds = 用藥沒填 / 沒認出來(SOL S9),另在 test-s9-safety-judgement.js 測
  const ticked = (k, re) => { const a = NEW.box.buildAvsDraftFor(k, noteOf(k)).renderedAdvice.find((x) => re.test(x.text_zh)); return !a ? "沒列" : a.selected ? "已勾" : "未勾"; };
  const BLOOD = /抗凝血或抗血小板/, TUMOR = /在這段治療期間/, screen = [];
  for (const [n, want, re, box] of [["旗標 on warfarin", "active", BLOOD, "已勾"], ["用藥帳使用中", "active", BLOOD, "已勾"], ["用藥帳需要時用", "active", BLOOD, "已勾"], ["用藥帳只打可邁丁", "active", BLOOD, "已勾"], ["SOAP 西藥欄", "active", BLOOD, "已勾"],
    ["用藥帳已停", "review", BLOOD, "未勾"], ["用藥帳狀態不明", "review", BLOOD, "未勾"], ["曾用 warfarin", "review", BLOOD, null], ["not taking warfarin as prescribed", "review", BLOOD, "已勾"], ["旗標沒有、用藥帳使用中", "conflict", BLOOD, "已勾"],
    ["旗標 no warfarin", "cleared", BLOOD, "沒列"], ["媽媽吃 warfarin", "cleared", BLOOD, "沒列"], ["只有過敏", "allergy", BLOOD, "沒列"], ["過敏又在用", "active+conflict", BLOOD, "已勾"], ["旗標過敏又每天吃", "conflict+conflict", BLOOD, "已勾"],
    ["化療中", "active", TUMOR, "未勾"], ["放療中", "active", TUMOR, "未勾"], ["化療狀態不明", "review", TUMOR, "未勾"], ["化療已結束", "review", TUMOR, "沒列"], ["no longer on chemo", "review", TUMOR, "沒列"], ["尚未化療", "review", TUMOR, "沒列"], ["pain radiating", "cleared", TUMOR, "沒列"]]) {
    const t = tones(CASES[n]).sort().join("+"), b = ticked(CASES[n], re); screen.push(`  ${n}:醫師端 ${t};病人紙本 ${b}`);
    check(`SOL 裁定/${n} → ${want}${box ? ";紙本 " + box : ""}`, () => t === want && (!box || b === box) || `${t};${b}`);
  }

  // ---- 3. 沒有用藥列、單獨印中藥注意事項
  const CLAIM = /已(?:經)?(?:完成|做過|確認|審查|審核|比對|檢查|評估)|(?:沒有|無|不會有)(?:發現)?(?:任何)?(?:藥物)?交互作用|可以(?:安全|放心)|安全無虞|no (?:known )?interactions?/i;
  const alone = NEW.box.buildAvsDraftFor(CASES["名稱解析不到"], noteOf(CASES["名稱解析不到"])), aloneHtml = NEW.AVS.renderPatientHtml(alone, {}), aloneText = NEW.AVS.renderPatientText(alone, {});
  check("沒有用藥列/注意事項有印,沒有空的用藥表", () => !alone.medicationInstructionsSnapshot.length && [aloneHtml, aloneText].every((t) => /調理品怎麼吃/.test(t) && /告知開藥的醫師或藥師/.test(t)) && !/<table>/.test(aloneHtml));
  check("沒有用藥列/紙本沒有任何「已審查、沒有交互作用、可以安全使用」的說法", () => ![aloneHtml, aloneText].some((t) => CLAIM.test(t.replace(/<style>[\s\S]*?<\/style>/, ""))));
  check("沒有用藥列/那段文字自己要求個別評估,並叫病人告知醫師或藥師", () => /取代個別的交互作用評估/.test(aloneText) && /不要自行停藥/.test(aloneText));
  check("沒有用藥列/建議庫每一句都沒有上述說法(抓得到反例)", () => CLAIM.test("已完成藥物交互作用審查") && CLAIM.test("沒有藥物交互作用") && !(K.avsAdviceLibrary.records || []).some((r) => r.active !== false && CLAIM.test(r.advice_zh)));
  check("沒有用藥列/醫師端提示可能漏填,並列出解析不到名稱的那一筆", () => /可能|漏填/.test(NEW.box.avsDraftWarningsHtml(alone)) && /解析不到名稱/.test(NEW.box.renderAvsMedExclusions(CASES["名稱解析不到"])));

  // ---- 4. 舊定稿重印
  const plain = (x) => JSON.parse(JSON.stringify(x)), reprint = (S, snap, k) => [S.box.avsRenderChecked(snap, k, noteOf(k)), S.box.avsRenderTextChecked(snap, k, noteOf(k))];
  const history = names.map((n) => { const k = plain(CASES[n]), d = OLD.box.buildAvsDraftFor(k, noteOf(k)); d.renderedAdvice.forEach((a, i) => { if (i % 2) a.selected = true; }); d.clinicianAddedAdvice = [{ category: "herb_caution", text_zh: "飯後半小時服用" }, { category: "special", text_zh: "自訂句" }];
    let s = plain(OLD.AVS.finalizeSnapshot([d], d.id, "2026-12-01T00:00:00Z")); const fix = OLD.AVS.createCorrectionDraft(s, "2026-12-02T00:00:00Z"); if (fix) s = plain(OLD.AVS.finalizeSnapshot(OLD.AVS.upsertDraft(s, fix), fix.id, "2026-12-02T00:00:00Z")); return { n, k, s }; });
  const snaps = history.flatMap((h) => h.s.map((x) => ({ ...h, x })));
  check(`舊定稿/${names.length} 個病例的定稿與被取代版本,HTML 與純文字重印逐字不變`, () => { const bad = snaps.filter(({ x, k }) => { const a = reprint(OLD, x, k), b = reprint(NEW, x, k); return !a[0] || !a[1] || a[0] !== b[0] || a[1] !== b[1]; }); return snaps.length >= names.length * 2 && !bad.length || `${snaps.length} 份,不同 ${bad.length}:${bad.map((b) => b.n).slice(0, 4)}`; });
  check("舊定稿/重印、打開結帳都不改 snapshot,也不補新記號", () => { const was = JSON.stringify(history.map((h) => h.s)); for (const { x, k } of snaps) { reprint(NEW, x, k); NEW.box.renderAvsSafetyReview(k, noteOf(k)); if (x.status === "finalized") NEW.AVS.createCorrectionDraft([x]); } return JSON.stringify(history.map((h) => h.s)) === was && !was.includes("herbCautionStandalone"); });
  check("舊定稿/沒有用藥列的舊定稿,重印仍不印注意事項;從它建的更正版定稿後才印", () => { const h = history.find((x) => x.n === "什麼都沒有"), last = h.s.find((x) => x.status === "finalized"), fix = NEW.AVS.createCorrectionDraft(h.s, "2026-12-23T00:00:00Z"), after = NEW.AVS.finalizeSnapshot(NEW.AVS.upsertDraft(h.s, fix), fix.id, "2026-12-23T00:00:00Z"), v3 = after.find((x) => x.id === fix.id), same = after.find((x) => x.id === last.id); return !/飯後半小時/.test(NEW.AVS.renderPatientHtml(last, {})) && /飯後半小時/.test(NEW.AVS.renderPatientHtml(v3, {})) && NEW.AVS.renderPatientHtml(same, {}) === OLD.AVS.renderPatientHtml(last, {}); });
  check("舊定稿/歷史檢查器仍認得(append-only、不變量)", () => history.every((h) => { const before = { ...noteOf(h.k), avsSnapshots: h.s }, r = NEW.AVS.avsHistoryExtends(before, plain(before)), inv = NEW.AVS.checkAvsInvariants([{ ...h.k, soapNotes: [before] }]); return JSON.stringify(r) === JSON.stringify(OLD.AVS.avsHistoryExtends(before, plain(before))) && JSON.stringify(inv) === JSON.stringify(OLD.AVS.checkAvsInvariants([{ ...h.k, soapNotes: [before] }])); }));
  // 內容不變,但「能不能印」的檢查變嚴、也修了誤擋:把兩個方向都釘住,不藏起來
  const base = snaps.find((x) => x.n === "什麼都沒有" && x.x.status === "finalized"), withText = (t) => ({ ...plain(base.x), clinicianAddedAdvice: [{ category: "special", text_zh: t }] });
  const gate = (S, t, k) => !!S.box.avsRenderChecked(withText(t), { ...base.k, ...k }, noteOf(base.k));
  check("舊定稿/檢查變嚴的已知差異:舊定稿文字裡夾了顯示代號或 ear. 代碼 → 以前會印,現在擋下", () => [["請 ZZQ 按時回診", { displayCode: "ZZQ" }], ["按 ear.shen_men", {}]].every(([t, k]) => gate(OLD, t, k) && !gate(NEW, t, k)));
  check("舊定稿/檢查修正的已知差異:代號是 LI 這種短代號 → 以前每份都擋,現在會印", () => !gate(OLD, "多喝水", { patientCode: "LI" }) && gate(NEW, "多喝水", { patientCode: "LI" }));

  // ---- 5. 退回時的相容
  const fresh = names.map((n) => { const k = plain(CASES[n]), d = NEW.box.buildAvsDraftFor(k, noteOf(k)); return { n, k, s: plain(NEW.AVS.finalizeSnapshot([d], d.id, "2026-12-23T00:00:00Z")) }; });
  check("退回/落地前的程式讀得到新定稿,不變量通過", () => fresh.every((h) => JSON.stringify(OLD.AVS.checkAvsInvariants([{ ...h.k, soapNotes: [{ ...noteOf(h.k), avsSnapshots: h.s }] }])) === JSON.stringify(OLD.AVS.checkAvsInvariants([{ ...h.k, soapNotes: [{ ...noteOf(h.k), avsSnapshots: [] }] }]))));
  const differs = fresh.filter((h) => OLD.AVS.renderPatientHtml(h.s[0], {}) !== NEW.AVS.renderPatientHtml(h.s[0], {})).map((h) => h.n);
  check("退回/新定稿用舊程式重印,只有「單獨印的注意事項」會少掉", () => JSON.stringify(differs) === JSON.stringify(["名稱解析不到"]) || differs.join());

  // 診前單:C8 新增的句子在英文模式也要有英文(她寫的原文照印,不算)
  const pb = vm.createContext({ console }); for (const f of ["js/point-code.js", "js/avs.js", "js/case-search.js", "js/preshift.js", "js/clinical-brief-ui.js"]) vm.runInContext(read(f), pb);
  const cues = (x) => { const P = pb.AcuTingPreshift, k = { id: "case.p", patientCode: "FAKE-0009", safetyFlags: [], agentExposures: [], soapNotes: [], ...x }; return P.attentionItems(k, P.lastNoteOf(k), { drugs: [] }).filter((a) => a.code === "anticoagulant"); };
  const en = (t) => pb.AcuTingClinicalBriefUI.cueEn(t).replace("可邁丁 5 mg", "");
  check("診前單英文/「今天要問」那句也有", () => en("確認:抗凝血 / 抗血小板 Anticoagulant(有過敏紀錄，尚未確認目前是否使用):「aspirin hives」") === 'Confirm: Anticoagulant (allergy documented; current use not confirmed): "aspirin hives"' || en("確認:抗凝血 / 抗血小板 Anticoagulant(有過敏紀錄，尚未確認目前是否使用):「aspirin hives」"));
  for (const [n, x, want] of [["用藥帳只打藥名", { agentExposures: [{ id: "e1", nameText: "可邁丁 5 mg", status: "current" }] }, /^Medicine with bleeding risk/], ["可能是過敏", { pastHistory: "對阿斯匹靈過敏" }, /allergy documented; current use not confirmed/]])
    check(`診前單英文/${n}`, () => { const a = cues(x); if (!a.length) return "沒有警示"; const got = a.map((c) => [en(c.label), en(c.source)]); return got.every(([l, src]) => want.test(l) && src && !/[\u4e00-\u9fff]/.test(l + src)) || JSON.stringify([a.map((c) => [c.label, c.source]), got]); });

  // 縮寫(Ting 2026-12-25):ASA、DOAC、NOAC、LMWH 三個入口都要認得;5-ASA、麻醉分級、ASAP 不能當成阿斯匹靈
  const A = NEW.box.AcuTingDrugAlias, hit = (t) => A.findDrugMentions(t).map((h) => h.term).join(), flags = (t) => NEW.AVS.explainSafetyFlags([t]).map((r) => `${r.token}/${r.state}`).join();
  const typed = (t) => cues({ agentExposures: [row({ nameText: t })] }).filter((c) => /用藥有出血風險/.test(c.label)).length, inText = (t) => cues({ pastHistory: t }).filter((c) => c.code === "anticoagulant").length;
  const offered = (x) => NEW.box.buildAvsDraftFor(x, noteOf(x)).renderedAdvice.some((a) => a.selected && /抗凝血|抗血小板/.test(a.text_zh));
  for (const [t, term, cls] of [["ASA 81 mg", "ASA", "antiplatelet"], ["asa daily", "ASA", "antiplatelet"], ["baby ASA", "ASA", "antiplatelet"], ["服用ASA", "ASA", "antiplatelet"], ["ASA/Plavix", "ASA,Plavix", "antiplatelet"], ["DOACs", "DOAC", "anticoagulant"], ["NOAC", "NOAC", "anticoagulant"], ["LMWH", "LMWH", "anticoagulant"]])
    check(`縮寫/${t}`, () => (hit(t) === term && A.findDrugMentions(t)[0].classes.join() === cls && typed(t) === 1 && inText(t) >= 1 && offered(mk({ agentExposures: [row({ nameText: t })] }))) || JSON.stringify([hit(t), typed(t), inText(t)]));
  for (const t of ["5-ASA", "5‑ASA 800 mg", "5ASA", "5 - ASA", "ASA II", "ASA III", "ASA class 2", "ASA PS 3", "ASA physical status II", "ASA 分級 2", "call ASAP", "NSAIDs", "Asana", "mesalamine (5-ASA)"])
    check(`縮寫/${t} 不是阿斯匹靈`, () => (hit(t) === "" && typed(t) === 0 && inText(t) === 0) || hit(t));
  for (const [t, want] of [["on ASA", "safety.antiplatelet/present"], ["no DOAC", "safety.anticoagulant/absent"], ["ASA allergy", "safety.antiplatelet/allergy"], ["on 5-ASA and ASA", "safety.antiplatelet/present"]])
    check(`縮寫/旗標 ${t}`, () => flags(t) === want || flags(t));
  // 診前單讀 SOAP「西藥」兩格(Ting 2026-12-28):自由文字 westernMeds、藥卡 medicationLinks
  const visit = (date, x) => ({ id: "v" + date, visitDate: date, ...x }), pre = (x, o) => pb.AcuTingPreshift.summarizeCase({ id: "case.p", patientCode: "FAKE-0009", safetyFlags: [], agentExposures: [], soapNotes: [], ...x }, { today: "2026-12-28", ...o });
  const last = (x, more) => ({ soapNotes: [visit("2026-12-20", x)], ...more }), blood = (x) => pre(x).attention.filter((a) => a.code === "anticoagulant").map((a) => `${a.level}/${a.source}`).join("|");
  const CARD = "flag/上次 SOAP 西藥(藥名比對,沒有藥卡旗標,請核對)", MED = (status) => ({ agentExposures: [{ id: "e1", agentId: "drug.warfarin", nameText: "Warfarin", status }] });
  for (const [n, x, want] of [
    ["勾藥卡 warfarin", last({ medicationLinks: ["drug.warfarin"] }), CARD],
    ["舊代號 med.enoxaparin", last({ medicationLinks: ["med.enoxaparin"] }), CARD],
    ["勾不相干的藥", last({ medicationLinks: ["drug.metformin"] }), ""],
    ["只打字 Eliquis", last({ westernMeds: "Eliquis 5 mg BID" }), "mention/上次西藥"],
    ["只打字 可邁丁", last({ westernMeds: "可邁丁 5 mg" }), "mention/上次西藥"],
    ["只打字 ASA", last({ westernMeds: "ASA 81 mg" }), "mention/上次西藥"],
    ["寫沒有在用", last({ westernMeds: "no warfarin" }), "maybe/上次西藥"],
    ["寫過敏", last({ westernMeds: "aspirin allergy" }), "maybe/上次西藥"],
    ["5-ASA 不算", last({ westernMeds: "5-ASA 800 mg" }), ""],
    ["兩格都空", last({ westernMeds: "", medicationLinks: [] }), ""],
    ["用藥帳已有同一個藥 → 只提醒一次", last({ medicationLinks: ["drug.warfarin"] }, MED("current")), "flag/用藥帳(藥名比對,沒有藥卡旗標,請核對)"],
    ["用藥帳寫已停 → 改成確認", last({ medicationLinks: ["drug.warfarin"] }, MED("stopped")), "mention/上次西藥"],
    ["用藥帳狀態不明 → 照樣提醒", last({ medicationLinks: ["drug.warfarin"] }, MED("unknown")), CARD],
    ["較早一診勾的 → 確認", { soapNotes: [visit("2026-12-20", {}), visit("2026-12-01", { medicationLinks: ["drug.warfarin"] })] }, "mention/2026-12-01 西藥"],
    ["較早一診打字的 → 確認", { soapNotes: [visit("2026-12-20", {}), visit("2026-12-01", { westernMeds: "Plavix" })] }, "mention/2026-12-01 西藥"],
    ["較早一診勾的、用藥帳已停 → 請確認最後一次使用時間(SOL S9-3)", { ...MED("stopped"), soapNotes: [visit("2026-12-20", {}), visit("2026-12-01", { medicationLinks: ["drug.warfarin"] })] }, "maybe/用藥帳"],
  ]) check(`西藥欄/${n}`, () => blood(x) === want || blood(x));
  check("西藥欄/其他關鍵字也讀得到(insulin → 糖尿病)", () => pre(last({ westernMeds: "insulin" })).attention.some((a) => a.code === "diabetes" && a.source === "上次西藥"));
  check("西藥欄/交互檢查一起比,病例不改;已停的不送", () => { const seen = [], ic = (k) => { seen.push(k.agentExposures.map((e) => `${e.agentId}:${e.status}`).join()); return null; }, k = last({ medicationLinks: ["drug.metformin", "drug.warfarin"] }, MED("stopped")), before = JSON.stringify(k); pre(k, { interactionCheck: ic }); return (seen[0] === "drug.warfarin:stopped,drug.metformin:current" && JSON.stringify(k) === before) || seen.join("|"); });
  check("西藥欄/藥卡旗標的來源寫 SOAP,同一個藥不重複", () => { const ic = (k) => ({ drugs: k.agentExposures.map((e) => ({ exposureId: e.id, agentId: e.agentId, name: "warfarin", flags: [{ id: "bleeding_risk" }] })) }); const got = pre(last({ medicationLinks: ["drug.warfarin"] }), { interactionCheck: ic }).attention.map((a) => a.source).join("|"); return got === "上次 SOAP 西藥(藥卡旗標)" || got; });
  const briefCard = (x) => { const B = pb.AcuTingClinicalBriefUI, html = B.render(B.build({ id: "case.p", patientCode: "FAKE-0009", ...x }, { date: "2026-12-28", before: true }, pb.AcuTingPreshift), { safetyFirst: true }); return html.slice(html.indexOf("data-cb-medicines")).split("</dd>")[0]; };
  check("西藥欄/診前卡「目前用藥」印得出來,不再說沒有記錄", () => { const h = briefCard(last({ westernMeds: "Synthetic med 5 mg" })); return (h.includes("Synthetic med 5 mg") && h.includes("不是完整清單") && !h.includes("沒有記錄")) || h; });
  check("西藥欄/什麼都沒寫,照舊說沒有記錄", () => briefCard(last({})).includes("沒有記錄,今天要問"));
  check("西藥欄/英文模式的來源也是英文", () => { const got = ["上次 SOAP 西藥(藥卡旗標)", "上次 SOAP 西藥(藥名比對,沒有藥卡旗標,請核對)", "上次西藥文字提到,沒有正式旗標", "2026-12-01 西藥文字提到,沒有正式旗標", "病歷「2026-12-01 醫囑」"].map((s) => pb.AcuTingClinicalBriefUI.cueEn(s)); return got.every((s) => s && !/[\u4e00-\u9fff]/.test(s)) || JSON.stringify(got); });
  // 香港寫法與混寫(Ting 2026-12-28)
  for (const t of ["阿士匹靈", "亞士匹靈", "亚士匹灵", "阿士匹林", "阿斯匹林", "阿司匹靈"])
    check(`香港寫法/${t}`, () => { const h = A.findDrugMentions("服用" + t + " 100 mg"); return (h.length === 1 && h[0].drugIds.join() === "drug.aspirin" && h[0].classes.join() === "antiplatelet" && typed(t) === 1 && inText(t) >= 1 && blood(last({ westernMeds: t })) === "mention/上次西藥" && flags("服用" + t) === "safety.antiplatelet/present" && offered(mk({ agentExposures: [row({ nameText: t })] }))) || JSON.stringify([h, typed(t), inText(t), flags("服用" + t)]); });
  check("香港寫法/過敏不算在用", () => flags("對阿士匹靈過敏") === "safety.antiplatelet/allergy" || flags("對阿士匹靈過敏"));
  check("香港寫法/標準寫法照舊只認一次", () => (hit("阿斯匹靈") === "阿斯匹靈" && hit("阿司匹林") === "阿司匹林") || [hit("阿斯匹靈"), hit("阿司匹林")].join());
  // 結帳讀病例「目前用藥」文字欄(Ting 2026-12-28)
  const read1 = (x) => { const a = NEW.AVS.assessSafety({ kase: x, note: {} }); return [[...a.offer].map((t) => t.replace("safety.", "")).join(), NEW.AVS.describeSafety(a).map((l) => l.tone).filter((t) => t !== "meds").join()].join("/"); };
  const AC1 = "anticoagulant", AP1 = "antiplatelet";
  for (const [t, want] of [["Warfarin 5 mg daily\nMetformin 500 mg", AC1 + "/active"], ["Eliquis", AC1 + "/review"], ["每天服用可邁丁", AC1 + "/active"], ["亞士匹靈 100mg", AP1 + "/review"], ["ASA 81 mg", AP1 + "/review"], ["Metformin, Plavix, fish oil", AP1 + "/review"], ["stopped Plavix last week", AP1 + "/review"],
    ["no warfarin", "/cleared"], ["aspirin allergy", "/allergy"], ["5-ASA 800 mg", "/"], ["Metformin\nLisinopril", "/"], ["none", "/"], ["", "/"], ["norethindrone for heavy bleeding", "/"], ["birth control to prevent pregnancy", "/"]])
    check(`目前用藥欄/${JSON.stringify(t)}`, () => read1({ currentMeds: t }) === want || read1({ currentMeds: t }));
  check("目前用藥欄/用藥帳已停、文字還在用 → 列矛盾", () => read1({ currentMeds: "warfarin 5 mg daily", ...MED("stopped") }) === AC1 + "/conflict" || read1({ currentMeds: "warfarin 5 mg daily", ...MED("stopped") }));
  check("目前用藥欄/旗標寫沒有、文字寫在用 → 列矛盾", () => read1({ currentMeds: "Eliquis 5 mg BID", safetyFlags: ["no anticoagulants"] }) === AC1 + "/conflict" || read1({ currentMeds: "Eliquis 5 mg BID", safetyFlags: ["no anticoagulants"] }));
  check("目前用藥欄/用藥帳也有同一個藥 → 只列一次", () => read1({ currentMeds: "warfarin", ...MED("current") }) === AC1 + "/active" || read1({ currentMeds: "warfarin", ...MED("current") }));
  check("目前用藥欄/提醒預設勾選,原文不印給病人、不進定稿", () => { const k = plain(mk({ currentMeds: "Eliquis 5 mg SECRETWORD" })), d = NEW.box.buildAvsDraftFor(k, noteOf(k)), s = NEW.AVS.finalizeSnapshot([d], d.id, "2026-12-28T00:00:00Z")[0]; return (d.renderedAdvice.some((a) => a.selected && /抗凝血/.test(a.text_zh)) && !JSON.stringify(s).includes("SECRETWORD") && !NEW.AVS.renderPatientHtml(s, {}).includes("SECRETWORD") && s.medicationInstructionsSnapshot.length === 0) || JSON.stringify(s).slice(0, 300); });
  // 結帳讀本次 SOAP「西藥(本次變動)」文字格(Ting 2026-12-28)
  const read2 = (note, kase) => { const a = NEW.AVS.assessSafety({ kase: kase || {}, note }); return [[...a.offer].map((t) => t.replace("safety.", "")).join(), NEW.AVS.describeSafety(a).map((l) => l.tone).filter((t) => t !== "meds").join()].join("/"); };
  for (const [t, want] of [["Eliquis 5 mg twice daily", AC1 + "/active"], ["可邁丁", AC1 + "/review"], ["阿士匹靈 100mg", AP1 + "/review"], ["stopped Plavix last week", AP1 + "/review"], ["start Eliquis next week", AC1 + "/review"],
    ["no warfarin", "/cleared"], ["aspirin allergy", "/allergy"], ["5-ASA", "/"], ["Letrozole CD3-7, progesterone support", "/"], ["", "/"]])
    check(`本次西藥文字/${JSON.stringify(t)}`, () => read2({ westernMeds: t }) === want || read2({ westernMeds: t }));
  check("本次西藥文字/跟勾的藥卡同一個藥 → 只列一次", () => read2({ westernMeds: "warfarin", medicationLinks: ["drug.warfarin"] }) === AC1 + "/active" || read2({ westernMeds: "warfarin", medicationLinks: ["drug.warfarin"] }));
  check("本次西藥文字/這次寫停了、目前用藥欄還寫在用 → 列矛盾", () => { const got = read2({ westernMeds: "stopped warfarin" }, { currentMeds: "warfarin 5 mg daily" }); return got === AC1 + "/conflict" || got; });
  check("本次西藥文字/提醒預設勾選,原文不印給病人、不進定稿", () => { const k = plain(mk({}, { westernMeds: "Eliquis 5 mg SECRETWORD" })), d = NEW.box.buildAvsDraftFor(k, noteOf(k)), s = NEW.AVS.finalizeSnapshot([d], d.id, "2026-12-28T00:00:00Z")[0]; return (d.renderedAdvice.some((a) => a.selected && /抗凝血/.test(a.text_zh)) && !JSON.stringify(s).includes("SECRETWORD") && !NEW.AVS.renderPatientHtml(s, {}).includes("SECRETWORD")) || JSON.stringify(s).slice(0, 300); });
  // 結帳畫面英文模式(Ting 2026-12-29):介面全英文;病人會拿到的字、病歷原文、藥名與題目照原樣
  vm.runInContext((read("app.js").match(/^const (?:AVS_(?:CATEGORY|EVIDENCE_TYPE)_LABELS(?:_EN)? = \{[\s\S]*?\n\};|avsCategoryLabel = .*)$/gm) || []).join("\n").replace(/^const /gm, "var ") + "\nvar avsWorkingDraft = null, SCR = {}; function wireAvsCheckoutEvents() {} function avsCheckoutContext() { return SCR; } var document = { querySelector: () => SCR.body };", NEW.box);
  const coScreen = (k, mode, snaps, draft) => { const n = { ...noteOf(k), avsSnapshots: snaps || [] }; NEW.box.contentMode = mode; NEW.box.SCR = { kase: k, note: n, body: { innerHTML: "" } }; NEW.box.avsWorkingDraft = draft === undefined ? NEW.box.buildAvsDraftFor(k, n) : draft; NEW.box.renderAvsCheckout(); const h = NEW.box.SCR.body.innerHTML; NEW.box.contentMode = "bilingual"; return h; };
  const HAN = /[\u3400-\u9fff]/;
  // 可以留中文的只有:可編輯的病人文字、病歷原文引號內、藥名表格
  const chrome = (h) => h.replace(/<textarea[\s\S]*?<\/textarea>/g, "").replace(/“[^”]*”/g, "").replace(/<td>[^<]*<\/td>/g, "").replace(/<div class="avs-co-why">[\s\S]*?<\/div>/g, "");
  for (const n of names) check(`英文模式/${n}:介面沒有中文`, () => { const h = chrome(coScreen(CASES[n], "english")), i = h.search(HAN); return i < 0 ? h.includes("Safety check") || "沒有畫面" : h.slice(Math.max(0, i - 60), i + 60); });
  check("英文模式/已定稿、歷史版本、更正草稿:介面沒有中文", () => { const k = CASES["用藥帳使用中"], d = plain(NEW.box.buildAvsDraftFor(k, noteOf(k))), l1 = plain(NEW.AVS.finalizeSnapshot([d], d.id, "2026-12-28T00:00:00Z")), c = plain(NEW.AVS.createCorrectionDraft(l1)), l2 = plain(NEW.AVS.finalizeSnapshot([...l1, c], c.id, "2026-12-29T00:00:00Z")); const bad = [coScreen(k, "english", l1, null), coScreen(k, "english", l2, null), coScreen(k, "english", [...l1, c], c)].map(chrome).find((h) => HAN.test(h)); return !bad || bad.slice(Math.max(0, bad.search(HAN) - 80), bad.search(HAN) + 60); });
  check("英文模式/用藥帳只連藥卡:來源只印英文藥名和用量;自己打的中文照引", () => { const s = (k) => NEW.AVS.describeSafety(NEW.AVS.assessSafety({ kase: k, note: {}, drugs: K.pharmDrugs.records }), "en")[0].sources[0]; const a = s(mk({ agentExposures: [row({ agentId: "drug.warfarin", doseText: "5 mg", frequencyText: "每日一次" })] })), b = s(mk({ agentExposures: [row({ agentId: "drug.warfarin", nameText: "可邁丁" })] })); return (a.includes("“Warfarin 5 mg 每日一次”") && b.includes("“可邁丁”")) || a + " | " + b; });
  check("英文模式/代碼表中英一一對應,英文裡沒有中文", () => { const { zh, en } = NEW.AVS.SAFETY_TEXT, bad = []; for (const g of Object.keys(zh)) { if (Object.keys(zh[g]).sort().join() !== Object.keys(en[g]).sort().join()) bad.push(g); for (const [k, v] of Object.entries(en[g])) if (!v || HAN.test(v)) bad.push(k); } return !bad.length || bad.join(); });
  check("英文模式/每個案例的行數、語氣、來源數跟中文相同", () => { const bad = names.filter((n) => { const a = NEW.AVS.assessSafety({ kase: CASES[n], note: noteOf(CASES[n]), drugs: K.pharmDrugs.records }), s = (l) => NEW.AVS.describeSafety(a, l).map((x) => x.tone + x.sources.length).join(); return s("zh") !== s("en"); }); return !bad.length || bad.join(); });
  check("英文模式/不叫人停藥、改藥、調劑量,也不說能不能治療", () => { const bad = Object.values(NEW.AVS.SAFETY_TEXT.en).flatMap((g) => Object.values(g)).filter((t) => /\b(?:stop taking|discontinue|reduce|increase|contraindicat|do not treat|safe to|avoid)/i.test(t)); return !bad.length || bad.join(); });
  check("英文模式/病人紙本跟中文模式逐字相同", () => { const bad = names.filter((n) => { NEW.box.contentMode = "english"; const h = NEW.box.avsRenderChecked(NEW.box.buildAvsDraftFor(CASES[n], noteOf(CASES[n])), CASES[n], noteOf(CASES[n])); NEW.box.contentMode = "bilingual"; return h !== web[n]; }); return !bad.length || bad.join(); });
  // 英文診後摘要(Ting 2026-12-29)
  const N = NEW.AVS, inEn = (d) => plain(N.setDraftLanguage(d, "en")), draftFor = (k) => plain(NEW.box.buildAvsDraftFor(k, noteOf(k))), bothOut = (s) => [N.renderPatientHtml(s, { visitDate: "2026-12-10" }), N.renderPatientText(s, { visitDate: "2026-12-10" })];
  const finOf = (d) => plain(N.finalizeSnapshot([d], d.id, "2026-12-29T00:00:00Z"))[0], count = (h, re) => (h.match(re) || []).length;
  const TYPED = new Set(["用藥帳使用中", "用藥帳只打可邁丁"]);   // 用藥帳上自己打了中文(每日一次、可邁丁):照印,但要提醒
  for (const n of names) check(`英文摘要/${n}`, () => {
    const zh = draftFor(CASES[n]), en = inEn(zh), [zh1] = bothOut(finOf(zh)), [h, x] = bothOut(finOf(en)), warned = N.draftWarnings(en).some((w) => w.code === "chinese_in_english_summary");
    if (TYPED.has(n)) return (HAN.test(h) && warned) || "該提醒沒提醒";
    if (HAN.test(h.replace(/<style>[\s\S]*?<\/style>/, "")) || HAN.test(x)) return "夾中文:" + x.match(/.{0,30}[\u3400-\u9fff].{0,20}/);
    if (warned) return "誤提醒";
    for (const re of [/<li>/g, /<h2>/g, /<tr>/g]) if (count(h, re) !== count(zh1, re)) return "跟中文版的項目數不同 " + re;
    return (h.includes('lang="en"') && !N.checkPatientOutputSafety(h, CASES[n]).length && !N.checkPatientOutputSafety(x, CASES[n]).length) || "輸出檢查沒過";
  });
  check("英文摘要/建議庫每一條的英文都印得出來", () => { const bad = K.avsAdviceLibrary.records.filter((r) => r.active !== false).filter((r) => { const s = { version: 1, language: "en", status: "draft", clinicProfileSnapshot: {}, renderedAdvice: [{ category: r.category, text_zh: r.advice_en }] }; return !r.advice_en || !N.renderPatientText(s, {}).includes(r.advice_en); }); return !bad.length || bad.map((r) => r.id).join(); });
  check("英文摘要/來回換語言,兩邊改過的字、勾選、自己加的句子都還在", () => { const d = draftFor(CASES["用藥帳使用中"]); d.renderedAdvice[0].text_zh = "改過的中文"; d.renderedAdvice[0].selected = false; d.clinicianAddedAdvice = [{ category: "diet", text_zh: "自己加的" }]; const e = inEn(d); if (HAN.test(e.renderedAdvice[0].text_zh) || e.renderedAdvice[0].selected !== false) return "英文列不對"; e.renderedAdvice[0].text_zh = "Edited"; const z = plain(N.setDraftLanguage(e, "zh")), e2 = inEn(z); return z.renderedAdvice[0].text_zh === "改過的中文" && !("language" in z) && z.clinicianAddedAdvice[0].text_zh === "自己加的" && e2.renderedAdvice[0].text_zh === "Edited"; });
  check("英文摘要/定稿不留另一種語言的字;更正版沿用英文、不能直接換", () => { const f1 = finOf(inEn(draftFor(CASES["放療中"]))); if (f1.otherLanguage || f1.language !== "en" || finOf(draftFor(CASES["放療中"])).language) return "定稿欄位不對"; const c = plain(N.createCorrectionDraft([f1])); let threw = false; try { N.setDraftLanguage(c, "zh"); } catch { threw = true; } const l = plain(N.finalizeSnapshot([f1, c], c.id, "2026-12-30T00:00:00Z")), k = { ...CASES["放療中"], soapNotes: [{ ...noteOf(CASES["放療中"]), avsSnapshots: l }] }; return threw && c.language === "en" && bothOut(l[1])[0].includes("corrected version v2") && N.checkAvsInvariants([k]).ok && N.avsHistoryExtends({ avsSnapshots: [f1] }, { avsSnapshots: l }).ok; });
  check("英文摘要/開著舊版網頁重印英文定稿,建議的句子一條都不少", () => { const f1 = finOf(inEn(draftFor(CASES["旗標 on warfarin"]))), h = OLD.AVS.renderPatientHtml(f1, {}); return f1.renderedAdvice.length > 1 && f1.renderedAdvice.every((r) => h.includes(r.text_zh)); });
  check("英文摘要/預設語言:沒寫=中文;偏好英文或上一份是英文=英文;偏好中文優先", () => { const e = finOf(inEn(draftFor(CASES["什麼都沒有"]))), w = (x) => ({ ...CASES["什麼都沒有"], soapNotes: [{ avsSnapshots: [e] }], ...x }); return [N.defaultLanguage(CASES["什麼都沒有"]), N.defaultLanguage({ handoutPreference: { language: "en" } }), N.defaultLanguage(w()), N.defaultLanguage(w({ handoutPreference: { language: "zh-Hant" } }))].join() === "zh,en,en,zh"; });
  check("英文摘要/還沒填的診所資料不印佔位字", () => { const h = bothOut(finOf(inEn(draftFor(CASES["什麼都沒有"])))).join(); return !/clinic name|待填|undefined|null/.test(h); });
  check("英文摘要/回診欄打中文會提醒", () => { const d = inEn(draftFor(CASES["什麼都沒有"])); d.followUpSnapshot = "兩週後回診"; const w = N.draftWarnings(d); return w.length === 1 && w[0].texts.join() === "兩週後回診"; });
  const bad = out.filter((o) => !o.ok);
  for (const o of out) if (!o.ok || verbose) console.log(`${o.ok ? "ok  " : "FAIL"} ${o.id}${o.ok ? "" : " — " + o.note}`);
  if (verbose) console.log("\n結帳畫面\n" + screen.join("\n"));
  if (out.length < 110 || new Set(out.map((o) => o.id)).size !== out.length) die(`條數不對(${out.length})`);
  console.log(`\n${bad.length ? "FAIL" : "PASS"} c8-rc-integration:${out.length - bad.length}/${out.length}(舊定稿 ${snaps.length} 份)`);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => die(e.stack));
