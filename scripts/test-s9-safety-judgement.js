#!/usr/bin/env node
/* SOL S9(2026-12-30)兩處安全判定只留一份:過敏判讀(結帳 × 診前單)、交互檢查四種狀態(病例頁 × 診前單 × 匯出)。
 * 裁定:docs/research_packs/sol_batches_20261229/SOL_VERDICT_S9.md。文字全部虛構。
 * 用法:node scripts/test-s9-safety-judgement.js [--self-test]   --self-test:逐一弄壞真的原始碼,每一種都要變紅。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, ".."), FILES = ["point-code", "case-search", "avs", "interaction-check", "clinical-safety-summary", "preshift", "clinical-brief-ui", "preshift-export"];
const SRC = Object.fromEntries(FILES.map((f) => [f, fs.readFileSync(path.join(ROOT, "js", f + ".js"), "utf8").replace(/\r\n/g, "\n")]));

function load(src) {
  const box = { console }; box.window = box; box.globalThis = box; vm.createContext(box);
  for (const f of FILES) vm.runInContext(src[f], box, { filename: f + ".js" });
  return box;
}

function run(src) {
  const G = load(src), AVS = G.AcuTingAVS, P = G.AcuTingPreshift, S = G.AcuTingClinicalSafetySummary, IC = G.AcuTingInteractionCheck, X = G.AcuTingPreshiftExport, B = G.AcuTingClinicalBriefUI;
  const bad = []; let n = 0;
  const ok = (name, cond, got) => { n++; if (!cond) bad.push(`${name}${got === undefined ? "" : " → " + JSON.stringify(got).slice(0, 260)}`); };
  if (![AVS, P, S, IC, X, B].every(Boolean)) return { n: 1, bad: ["模組沒有全部載入"] };

  // ── 1. 同一句話放在「目前用藥」:結帳與診前單的分類要一致 ──
  const WANT = { // allergy = 過敏,不算在用;scope = 範圍不明;denied = 否認過敏;conflict = 過敏又在用;use = 用藥
    allergy: ["阿斯匹靈過敏", "aspirin allergy", "阿斯匹靈:過敏", "阿斯匹靈(過敏)", "阿斯匹靈（過敏）", "aspirin: allergy", "aspirin (allergic)", "aspirin - severe allergy", "warfarin allergy", "allergic to warfarin", "Eliquis 過敏", "氯吡格雷(過敏)", "過敏:阿斯匹靈", "過敏：阿斯匹靈", "(過敏)阿斯匹靈", "對阿斯匹靈過敏", "Allergies: penicillin, aspirin (hives)"],
    scope: ["aspirin 81 mg 過敏", "過敏:warfarin 5 mg"],
    denied: ["沒有阿斯匹靈過敏", "no allergy to aspirin"],
    conflict: ["阿斯匹靈過敏，目前仍在服用", "過敏:阿斯匹靈,目前仍在服用", "aspirin allergy but takes aspirin daily"],
    use: ["warfarin", "warfarin 5 mg daily", "過敏:無、阿斯匹靈每日", "Allergies: NKDA; aspirin 81 mg daily"],
  };
  const TAIL = { allergy: /有過敏紀錄，尚未確認目前是否使用/, scope: /過敏紀錄涉及的藥物不明確/, denied: /否認對該藥過敏/ };
  for (const [kind, list] of Object.entries(WANT)) for (const t of list) {
    const lines = AVS.describeSafety(AVS.assessSafety({ kase: { currentMeds: t }, note: {} })), text = lines.map((l) => l.tone + ":" + l.text).join("\n");
    const at = P.attentionItems({ currentMeds: t }, null, null).filter((a) => a.code === "anticoagulant");
    const top = at[0] || {};
    if (kind === "allergy") { ok(`結帳/${t}`, /allergy:.*尚未確認目前是否使用/.test(text) && !/active:|conflict:/.test(text), text); ok(`診前單/${t}`, at.length === 1 && top.level === "maybe" && TAIL.allergy.test(top.label), at); }
    else if (kind === "conflict") { ok(`結帳/${t}`, lines[0].tone === "conflict" && /同時有過敏及目前用藥紀錄/.test(lines[0].text), text); ok(`診前單/${t}`, top.conflict === true && top.level === "flag" && /請在治療決策前優先確認/.test(top.label), at); }
    else if (kind === "use") { ok(`結帳/${t}`, /active:|review:/.test(text) && !/allergy:|conflict:/.test(text), text); ok(`診前單/${t}`, top.level === "mention" && !/過敏/.test(top.label), at); }
    else { ok(`結帳/${t}`, /review:/.test(text) && !/active:|conflict:/.test(text), text); ok(`診前單/${t}`, at.length === 1 && top.level === "maybe" && TAIL[kind].test(top.label), at); }
  }
  // ── 2. 過敏清單管到哪裡(S9-1b) ──
  const states = (t) => AVS.explainSafetyFlags([t]).filter((r) => r.token).map((r) => `${r.term}=${r.state === "allergy" ? "過敏" : r.allergy ? "過敏?" : r.state === "present" ? "用藥" : r.reason}`).join(" ");
  for (const [t, want] of [
    ["過敏:阿斯匹靈、warfarin", "阿斯匹靈=過敏 Warfarin=過敏"], ["allergic to aspirin and warfarin", "Aspirin=過敏 Warfarin=過敏"], ["對阿斯匹靈、warfarin 過敏", "阿斯匹靈=過敏 Warfarin=過敏"],
    ["過敏:阿斯匹靈；目前服用 warfarin", "阿斯匹靈=過敏 Warfarin=用藥"], ["過敏:阿斯匹靈、目前服用 warfarin", "阿斯匹靈=過敏 Warfarin=用藥"], ["過敏:阿斯匹靈、warfarin 每日", "阿斯匹靈=過敏 Warfarin=用藥"], ["過敏:阿斯匹靈；warfarin", "阿斯匹靈=過敏 Warfarin=用藥"], ["Allergic to aspirin. Takes warfarin daily.", "Aspirin=過敏 Warfarin=用藥"],
    ["過敏:阿斯匹靈、warfarin 5 mg", "阿斯匹靈=過敏 Warfarin=過敏?"], ["阿斯匹靈過敏、warfarin", "阿斯匹靈=過敏 Warfarin=過敏?"], ["阿斯匹靈、warfarin 過敏", "阿斯匹靈=過敏? Warfarin=過敏"],
  ]) ok(`清單/${t}`, states(t) === want, states(t));

  // ── 3. 矛盾:過敏欄 × 用藥帳 / 用藥文字 / 現病史,都要在最上面,而且兩項紀錄都留著 ──
  for (const [name, item] of [["用藥帳", { allergies: "aspirin", agentExposures: [{ id: "e1", nameText: "Aspirin 81 mg", status: "current" }] }], ["目前用藥欄", { allergies: "aspirin", currentMeds: "Aspirin 81 mg" }], ["現病史", { allergies: "aspirin", historyPresent: "takes aspirin daily" }]]) {
    const s = P.summarizeCase(Object.assign({ id: "case.fx", soapNotes: [] }, item), { today: "2026-12-30" });
    ok(`矛盾/${name}:診前單第一條`, s.attention[0].conflict === true && s.quick.watch[0].text === s.attention[0].label, s.quick.watch.map((w) => w.text));
    ok(`矛盾/${name}:過敏原文還在`, s.attention.some((a) => a.label === "過敏 aspirin"), s.attention.map((a) => a.label));
    ok(`矛盾/${name}:有英文`, /Important safety alert: Aspirin:/.test(B.cueEn(s.attention[0].label)) && !/[\u4e00-\u9fff]/.test(B.cueEn(s.attention[0].label)), B.cueEn(s.attention[0].label));
  }
  { const at = P.attentionItems({ allergies: "aspirin", currentMeds: "aspirin 81 mg daily; warfarin 5 mg daily" }, null, null);
    ok("矛盾的藥之外,另一個在用的藥照樣提醒", at[0].conflict && at.some((a) => !a.conflict && a.code === "anticoagulant" && /warfarin/i.test(a.snippet || "")), at); }
  { const at = P.attentionItems({ currentMeds: "Plavix allergy but takes Plavix daily; warfarin 5 mg daily" }, null, null);
    ok("同一格裡先寫矛盾的藥,後面在用的藥不准漏", at[0].conflict && at.some((a) => !a.conflict && a.level === "mention" && /warfarin/i.test(a.snippet || "")), at); }
  ok("過敏 A、在用 B 不算矛盾", !P.attentionItems({ allergies: "aspirin", currentMeds: "warfarin 5 mg daily" }, null, null).some((a) => a.conflict));
  // ── 4. 停用、暫停、狀態沒填:要問,不准不出聲(S9-3) ──
  for (const status of ["stopped", "", "unknown"]) { const at = P.attentionItems({ agentExposures: [{ id: "e1", nameText: "warfarin", status }] }, null, null);
    ok(`用藥帳狀態「${status}」→ 請確認最後一次使用時間`, at.length === 1 && at[0].level === "maybe" && /最後一次使用時間/.test(at[0].label), at); }
  const zh = (kase) => AVS.describeSafety(AVS.assessSafety({ kase, note: {} })), en = (kase) => AVS.describeSafety(AVS.assessSafety({ kase, note: {} }), "en");
  ok("用藥全空 → 用藥資料未填寫", zh({}).some((l) => l.tone === "meds" && /用藥資料未填寫/.test(l.text)));
  ok("寫明「無」不算沒填", !zh({ currentMeds: "無" }).some((l) => l.tone === "meds"));
  ok("沒認出來的藥名列出來", zh({ currentMeds: "Fictionalol 5 mg" }).some((l) => /未辨識/.test(l.text) && l.sources.join().includes("Fictionalol")));
  ok("中英文行數與語氣相同", [{}, { currentMeds: "阿斯匹靈過敏，目前仍在服用" }, { allergies: "aspirin" }, { currentMeds: "Fictionalol" }].every((k) => zh(k).map((l) => l.tone).join() === en(k).map((l) => l.tone).join()));

  // ── 5. 交互檢查四種狀態(S9-2),三個畫面同一句 ──
  const K = { pharmDrugs: { records: [{ id: "drug.fx", name_en: "Fictionalol", name_zh: "虛構藥", integrative_clinical_flags: ["fx"], acupuncture_note_zh: "虛構", herb_drug_interactions_graded: [{ with: "herb.hit", effect_zh: "虛構", sources: ["dailymed:x"] }] }, { id: "drug.blank", name_zh: "空白藥" }] },
    herbs: { records: [{ id: "herb.hit", name_zh: "甲", safety_flags: ["h"] }, { id: "herb.miss", name_zh: "乙", safety_flags: ["other"] }] }, formulas: { records: [] }, supplementRecords: { records: [] },
    integrativeFlagCrosswalk: { risk_classes: [{ id: "fx", name_zh: "虛構類", drug_flags: ["fx"], herb_flags: ["h"] }] } };
  const e = (agentId, status = "current", nameText = "") => ({ id: "e." + agentId + nameText, agentId, status, nameText });
  const st = (exposures, herbLinks, medText = "") => { const r = IC.check(K, { exposures, herbLinks, medText }), s = S.interactionState(r); return { s, r, text: S.describeState(s) }; };
  const CASES = [
    ["全部比完、沒有符合", st([e("drug.fx")], ["herb.miss"]), "checked_no_match", true, /不代表安全/],
    ["有符合", st([e("drug.fx")], ["herb.hit"]), "match_found", true, /請查閱內容/],
    ["有符合但還有沒比到的", st([e("drug.fx"), e("", "current", "未連結藥")], ["herb.hit"]), "match_found", false, /仍有部分項目未完成比對/],
    ["只比到一部分", st([e("drug.fx"), e("", "current", "未連結藥")], ["herb.miss"]), "insufficient_data", false, /資料不足/],
    ["清單比完、文字欄還有別的藥", st([e("drug.fx")], ["herb.miss"], "Fictionalol 5 mg daily, Otherol 10 mg"), "insufficient_data", false, /資料不足/],
    ["只打藥名沒連卡", st([e("", "current", "未連結藥")], ["herb.hit"]), "not_checked", false, /尚未連結/],
    ["用藥只有文字", st([], ["herb.hit"], "Otherol 10 mg"), "not_checked", false, /尚未連結/],
    ["狀態沒填", st([e("drug.fx", "")], ["herb.hit"]), "not_checked", false, /用藥狀態不明/],
    ["只有停用的藥", st([e("drug.fx", "stopped")], ["herb.hit"]), "not_checked", false, /最後一次使用時間/],
    ["用藥全空", st([], ["herb.hit"]), "not_checked", false, /用藥資料未填寫/],
    ["寫明沒有用藥", st([], ["herb.hit"], "無"), "not_checked", false, /沒有可供比對的藥物組合/],
    ["沒有處方", st([e("drug.fx")], []), "not_checked", false, /沒有可供比對的藥物組合/],
    ["藥卡什麼都沒標", st([e("drug.blank")], ["herb.hit"]), "not_checked", false, /缺少必要的風險比對資料/],
  ];
  for (const [name, x, state, complete, re] of CASES) {
    ok(`狀態/${name}`, x.s.state === state && x.s.complete === complete && re.test(x.text[0]) && x.text[1] && !/[\u4e00-\u9fff]/.test(x.text[1]), [x.s.state, x.s.complete, x.s.reason, x.text]);
    if (state === "not_checked") ok(`狀態/${name}:不准說比過`, /^沒有檢查/.test(x.text[0]) && /^Not checked/.test(x.text[1]) && !/已比對|已完成/.test(x.text[0]), x.text);
    if (state === "insufficient_data" || (state === "match_found" && !complete)) ok(`狀態/${name}:點名沒比到的`, S.missingText(x.s, x.r).length > 0);
  }
  ok("文字欄跟清單是同一個藥 → 不重複列", IC.medTextItems("虛構藥 5 mg 每日", ["Fictionalol", "虛構藥"]).length === 0 && IC.medTextItems("10 mg, twice daily", []).length === 0, IC.medTextItems("10 mg, twice daily", []));
  ok("模組沒載入 → 沒有檢查", S.interactionState(null).state === "not_checked" && /沒有載入/.test(S.describeState(S.interactionState(null))[0]));
  const all = [...Object.values(S.STATES), ...Object.values(S.REASONS), S.MATCH_INCOMPLETE].flat().join("\n");
  ok("用語不准保證安全", !/無交互作用|可以開方|沒有風險|(?<!不代表)安全[。]|no interaction|no risk|\bis safe\b/i.test(all));

  for (const [status, re] of [["unknown", /^用藥紀錄的狀態不明,/], ["", /^用藥紀錄的狀態不明,/], [null, /^目前用藥沒記錄,/]]) {
    const item = { id: "case.ask", agentExposures: status === null ? [] : [e("drug.fx", status)], soapNotes: [{ id: "s", visitDate: "2026-12-20", herbLinks: ["herb.hit"] }] };
    const ask = P.summarizeCase(item, { today: "2026-12-30", interactionCheck: (it, last) => IC.check(K, { exposures: it.agentExposures, herbLinks: (last && last.herbLinks) || [] }) }).drafts.ask.find((a) => a.kind === "ask_meds");
    ok(`今天要問/狀態「${status}」不准說成沒記錄`, ask && re.test(ask.text) && !/[\u4e00-\u9fff]/.test(B.cueEn(ask.text).split("touch:")[0]), ask);
  }

  // ── 6. 匯出:狀態同一句、矛盾排最前面 ──
  { const item = { id: "case.fx", patientCode: "PT-FX9301", displayCode: "ZQS", caseTitle: "Fictional", chiefComplaint: "Fictional", allergies: "aspirin", currentMeds: "aspirin 81 mg daily", soapNotes: [{ id: "s1", visitDate: "2026-12-01", herbLinks: ["herb.hit"] }] };
    const interactionCheck = (it, last) => IC.check(K, { exposures: it.agentExposures || [], herbLinks: (last && last.herbLinks) || [], medText: it.currentMeds });
    const o = X.build({ date: "2026-12-30", picks: [{ caseId: item.id }], cases: [item], view: (it) => B.build(it, { date: "2026-12-30", before: true, summaryOptions: { today: "2026-12-30", interactionCheck } }, P) });
    const s = o.data.patients[0].safety, want = S.describeState(S.interactionState(interactionCheck(item, item.soapNotes[0])));
    ok("匯出/狀態跟共用契約同一句(中英)", s.interactionNote === want.join(" / ") && o.markdown.includes(want[0]), s.interactionNote);
    ok("匯出/矛盾列在安全第一條", /\*\*安全 Safety\*\*\n- ‼ 重要安全提醒/.test(o.markdown), o.markdown.slice(0, 700));
    ok("匯出/提醒用藥或處方變更要重新比對", /重新比對/.test(o.markdown)); }
  return { n, bad };
}

// ── 弄壞真的原始碼,每一種都要抓到 ──
const BREAK = [
  ["avs", 'const scope = DRUG_TOKENS.has(token) ? allergyScope(clauses, i, m) : null;', "const scope = null;", "拿掉前置過敏判讀"],
  ["avs", "clauses.strong = clauses.map((_, k) => k > 0 && /[;；。\\n]/.test(pieces[2 * k - 1]));", "clauses.strong = clauses.map(() => false);", "分號不再結束過敏清單"],
  ["avs", 'if (j < i && CURRENT_USE.test(between + " " + clause)) return null;', "", "清單吞掉後面在用的藥"],
  ["avs", 'r.reason === "listed_as_current" || ', "", "過敏欄 × 目前用藥欄不算矛盾"],
  ["avs", 'text: "用藥資料未填寫，請確認。"', 'text: ""', "用藥沒填不出聲"],
  ["preshift", "const row = m && E.explainSafetyFlags", "const row = false && E.explainSafetyFlags", "診前單不用共用判讀"],
  ["preshift", "out.unshift(...conflicts", "out.push(...conflicts", "矛盾沒有排最前面"],
  ["preshift", "if (skipConflict) continue;", "if (skipConflict) return null;", "有矛盾就漏掉另一個藥"],
  ["preshift", 'out.push(...later)', "void later", "停用、狀態不明不出聲"],
  ["preshift", 'const lead = arr(icR.unsure).length ?', "const lead = false ?", "狀態不明說成沒記錄"],
  ["clinical-safety-summary", 'if (r.hasDrugCard === false) return out("not_checked", "medication_not_linked", missing);', "", "沒連卡當成別的原因"],
  ["clinical-safety-summary", 's.state === "match_found" && !s.complete ? MATCH_INCOMPLETE : ', "", "有符合時不提還有沒比到的"],
  ["interaction-check", "...unsure, ...medText, ...drugs", "...unsure, ...drugs", "文字欄的藥靜默略過"],
  ["preshift-export", "sf.attention.filter((a) => a.conflict)", "[].filter((a) => a.conflict)", "匯出不列矛盾"],
];
const base = run(SRC);
if (process.argv.includes("--self-test")) {
  let miss = base.bad.length ? ["沒弄壞時就紅"] : [];
  for (const [f, from, to, name] of BREAK) {
    if (SRC[f].split(from).length !== 2) { miss.push(`${name}:原始碼找不到要弄壞的那一段(要更新這支測試)`); continue; }
    let r; try { r = run({ ...SRC, [f]: SRC[f].replace(from, () => to) }); } catch (err) { r = { bad: [err.message] }; }
    if (!r.bad.length) miss.push(`${name}:弄壞了還是綠`); else console.log(`  ✓ ${name} → ${r.bad.length} 條變紅`);
  }
  console.log(miss.length ? "FAIL\n" + miss.join("\n") : `PASS — ${BREAK.length} 種破壞都抓得到`); process.exit(miss.length ? 1 : 0);
}
for (const b of base.bad) console.log("FAIL " + b);
console.log(`${base.bad.length ? "FAIL" : "PASS"} test-s9-safety-judgement:${base.n - base.bad.length}/${base.n}`);
process.exit(base.bad.length ? 1 : 0);
