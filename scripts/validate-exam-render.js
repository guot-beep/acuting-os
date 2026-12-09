#!/usr/bin/env node
/**
 * validate-exam-render.js — 西醫檢查 / 紅旗組合 / 轉診決定的渲染真值表(D38 第 1 期,設計 §7)。
 *
 * 資料閘門(validate-exam-standard / validate-red-flag-patterns)只看得到資料;這支看**畫面**:
 *   - 用真的知識庫 bundle(index.html 載入的 knowledge 片)、真的 js/exam-check.js、真的 app.js 函式(grab 出來跑)
 *   - 陽性 + 有來源的 if_positive → 轉診區塊出現分級與來源連結;拿掉來源 → 變「轉診條件未查證」(突變測試)
 *   - 紅旗組合:症狀卡命中 / 文字命中 / 否定詞不命中 / 只符合一半 → 確認問題;「孩子」不會讓成人病歷命中兒童組合
 *   - 診前單「本次要問」:上次陽性沒有轉診決定 → 問「轉了嗎」;有決定 → 不問
 *   - 接線:index.html 的位置與 script 順序、openSoapEditor / 存檔 / 草稿 / 監聽 / 病歷卡都真的呼叫
 *   - 畫面上任何地方不准出現「確診」
 * 全部是虛構情境,沒有任何病人資料。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) pass++;
  else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 500) : ""}`); }
}

// ── 真的知識庫 ──
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const shards = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1].split("?")[0]).filter((s) => s.startsWith("data/generated/knowledge"));
const kctx = { window: {} }; kctx.globalThis = kctx.window; vm.createContext(kctx);
for (const s of shards) vm.runInContext(fs.readFileSync(path.join(ROOT, s), "utf8"), kctx);
const K = kctx.window.ACUTING_KNOWLEDGE;
const recs = (k) => (K && K[k] && K[k].records) || [];
check("bundle 裡有 clinicalExams 與 redFlagPatterns", recs("clinicalExams").length > 0 && recs("redFlagPatterns").length > 0, { exams: recs("clinicalExams").length, rfp: recs("redFlagPatterns").length });
check("bundle 的檢查卡數 = 資料檔的卡數(不重塑、不漏)", recs("clinicalExams").length === JSON.parse(fs.readFileSync(path.join(ROOT, "data/exams/clinical_exams.json"), "utf8")).records.length);

const EC = require(path.join(ROOT, "js/exam-check.js"));
const P = require(path.join(ROOT, "js/preshift.js"));

// ── 引擎真值表 ──
const sug0 = EC.suggestExams(K, {});
check("建議:沒有症狀 → 沒有觸發", sug0.triggerCount === 0 && sug0.groups.length === 0);
const sugKnee = EC.suggestExams(K, { symIds: ["sym.knee_pain"] });
const meniscus = sugKnee.groups.find((g) => g.condId === "cond.meniscus_injury");
check("建議:膝痛症狀卡 → 半月板損傷 → McMurray", !!meniscus && meniscus.exams.some((e) => e.id === "exam.mcmurray"), sugKnee.groups.map((g) => g.condId));
const sugKneeText = EC.suggestExams(K, { text: "右膝蓋痛兩週" });
check("建議:S 文字寫「膝蓋痛」(症狀卡別名)→ 標「文字提到」", sugKneeText.groups.some((g) => g.condId === "cond.meniscus_injury" && g.via.some((v) => v.via === "text")));
check("建議:「沒有膝痛」不觸發(否定詞)", EC.suggestExams(K, { text: "沒有膝痛" }).groups.length === 0);

const rf = (input) => EC.matchPatterns(K, input);
const pe = (hits) => hits.find((h) => h.pattern.id === "rfp.pleuritic_chest_pain_with_leg_swelling");
check("紅旗:胸痛 + 腿腫症狀卡 → PE/DVT 完整命中", (pe(rf({ symIds: ["sym.chest_pain", "sym.leg_swelling"] })) || {}).status === "full");
check("紅旗:文字「深吸氣胸痛,左小腿腫」→ 完整命中", (pe(rf({ text: "深吸氣胸痛,左小腿腫" })) || {}).status === "full");
const neg = pe(rf({ text: "無胸痛,左小腿腫" }));
check("紅旗:「無胸痛」被否定 → 只符合一半,要問胸痛", neg && neg.status === "partial" && neg.groups.find((g) => g.key === "chest").matched === false, neg && neg.groups);
check("紅旗:英文 denies chest pain 也算否定", (pe(rf({ text: "denies chest pain; calf swelling L" })) || {}).status === "partial");
check("紅旗:成人求子病歷「想要孩子,髖痛,發燒」→ 不命中兒童髖部組合", !rf({ text: "想要孩子,髖痛,發燒" }).some((h) => h.pattern.id === "rfp.child_hip_pain_with_fever"));
check("紅旗:「患童髖痛,發燒」→ 兒童化膿性關節炎組合完整命中", rf({ text: "患童髖痛,發燒 38.6" }).some((h) => h.pattern.id === "rfp.child_hip_pain_with_fever" && h.status === "full"));
check("紅旗:「國中生 膝痛 走路一拐一拐」→ SCFE 組合完整命中(urgent)", rf({ text: "國中生 膝痛 走路一拐一拐" }).some((h) => h.pattern.id === "rfp.adolescent_hip_or_knee_pain_with_limp" && h.status === "full" && h.pattern.tier === "urgent_referral"));
check("紅旗:成人膝痛 + 跛行(沒寫是孩子)→ 不出 SCFE(年齡組不提示一半)", !rf({ symIds: ["sym.knee_pain"], text: "膝痛,走路跛" }).some((h) => h.pattern.id === "rfp.adolescent_hip_or_knee_pain_with_limp"));
const neck = (t) => rf({ text: t }).find((h) => h.pattern.id === "rfp.neck_pain_after_head_or_neck_injury");
check("紅旗:「車禍後頸痛」→ 完整命中", (neck("上週車禍後頸痛") || {}).status === "full");
check("紅旗:只寫「車禍」→ 只符合一半,問頸痛", (neck("上週車禍,右肩痠") || {}).status === "partial");
check("紅旗:只寫「頸痛」→ 不出現(外傷才提示)", !neck("頸痛三年"));
check("紅旗:英文 fall asleep 不算外傷", !neck("hard to fall asleep, stiff neck"));
const order = rf({ symIds: ["sym.chest_pain", "sym.leg_swelling"], text: "上週車禍" });
check("紅旗:完整命中排在一半命中前面", order.length >= 2 && order[0].status === "full");

const items = EC.referralItems(K, { examFindings: [
  { examId: "exam.mcmurray", result: "positive", side: "R" },
  { examId: "exam.straight_leg_raise", result: "positive" },
  { examId: "exam.homan_sign", result: "positive" },
  { examId: "exam.__retired__", result: "positive" },
  { examId: "exam.kernig_sign", result: "negative" },
  { examId: "", nameText: "手寫檢查", result: "positive" },
], patternHits: rf({ symIds: ["sym.chest_pain", "sym.leg_swelling"] }) });
const it = (id) => items.find((x) => x.id === id);
check("轉診依據:陰性不列", !it("exam.kernig_sign"));
check("轉診依據:McMurray 陽性 → 常規轉介 + 來源", it("exam.mcmurray") && it("exam.mcmurray").tier === "routine_referral" && it("exam.mcmurray").sources.length === 2);
check("轉診依據:SLR 陽性(卡上沒寫怎麼辦)→ 未查證", it("exam.straight_leg_raise") && it("exam.straight_leg_raise").unverified === true);
check("轉診依據:Homan 陽性 → 有來源寫的下一步、分級留空", it("exam.homan_sign") && it("exam.homan_sign").tier === null && !it("exam.homan_sign").unverified && /Wells/.test(it("exam.homan_sign").text));
check("轉診依據:查不到的檢查 id → 明說找不到", it("exam.__retired__") && /找不到/.test(it("exam.__retired__").text));
check("轉診依據:手寫檢查陽性 → 未查證", items.some((x) => x.name === "手寫檢查" && x.unverified));
check("轉診依據:PE/DVT 完整命中 → 急診轉介", it("rfp.pleuritic_chest_pain_with_leg_swelling") && it("rfp.pleuritic_chest_pain_with_leg_swelling").tier === "emergency_referral");

const q1 = EC.previsitQuestions(K, { examFindings: [{ examId: "exam.mcmurray", result: "positive", side: "R" }], referralDecision: { status: "" } });
check("診前單:上次 McMurray 陽性、沒有決定 → 問「轉了嗎」", q1.some((q) => /McMurray/.test(q.text) && /轉了嗎/.test(q.text)), q1);
const q2 = EC.previsitQuestions(K, { examFindings: [{ examId: "exam.mcmurray", result: "positive" }], referralDecision: { status: "referred" } });
check("診前單:已轉診 → 不再問", !q2.some((q) => q.kind === "exam_positive_undecided"));
const q3 = EC.previsitQuestions(K, { examFindings: [], referralDecision: { status: "not_now", reasonText: "虛構:等影像" } });
check("診前單:上次暫不轉 → 提醒再評估(附原因)", q3.some((q) => q.kind === "referral_not_now" && /虛構:等影像/.test(q.text)));
const q4 = EC.previsitQuestions(K, { subjective: "上週車禍,右肩痠", symptomLinks: [] });
check("診前單:紅旗只符合一半 → 「確認:…」", q4.some((q) => q.kind === "rfp_partial" && /頸痛/.test(q.text)), q4);

// 診前單真的把它放進「本次要問」
const fakeCase = { id: "case_fixture", soapNotes: [{ id: "n1", visitDate: "2026-11-20", examFindings: [{ examId: "exam.mcmurray", result: "positive", side: "R" }], referralDecision: { status: "" } }] };
const sum = P.summarizeCase(fakeCase, { today: "2026-11-30", examQuestions: (last) => EC.previsitQuestions(K, last) });
check("診前單 summarizeCase:examQuestions 的問題排在「本次要問」最前面", sum && sum.drafts.ask.length && /轉了嗎/.test(sum.drafts.ask[0].text), sum && sum.drafts.ask);
const sumNo = P.summarizeCase(fakeCase, { today: "2026-11-30" });
check("診前單 summarizeCase:沒給 examQuestions(模組沒載入)→ 不出現、不假裝比對過", !sumNo.drafts.ask.some((a) => /轉了嗎/.test(a.text)));

// ── 渲染(真的 app.js 函式) ──
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
function grab(name) {
  const start = app.indexOf("function " + name + "(");
  if (start < 0) throw new Error(`app.js 裡找不到 function ${name} —— 測試必須跟著更新,不能默默跳過`);
  let depth = 0;
  for (let j = app.indexOf(") {", start) + 2; j < app.length; j++) {
    if (app[j] === "{") depth++;
    else if (app[j] === "}") { depth--; if (depth === 0) return app.slice(start, j + 1); }
  }
  throw new Error(`function ${name} 括號沒有收斂`);
}
const missingConst = (app.match(/const SOAP_EXAM_MISSING_HTML = `[^`]*`;/) || [""])[0];
check("app.js:模組沒載入時的字串存在且說「未載入」", /未載入/.test(missingConst));
const FNS = ["escapeHtml", "escapeAttribute", "soapExamCtx", "soapExamSourceLinks", "soapExamHowtoHtml", "soapExamRowHtml", "soapRedFlagHtml", "soapExamSuggestHtml", "soapReferralBasisHtml", "renderSoapExamView"];
function sandbox(knowledge, withModule = true) {
  const sb = { window: {}, console };
  sb.globalThis = sb;
  sb.ACUTING_KNOWLEDGE = knowledge;
  if (withModule) sb.window.AcuTingExamCheck = EC;
  vm.createContext(sb);
  vm.runInContext([missingConst, ...FNS.map(grab)].join("\n"), sb);
  return sb;
}
const S = sandbox(K);
const ctx = S.soapExamCtx();
check("soapExamCtx:模組與知識庫都在 → 有 ctx", !!ctx);
check("soapExamCtx:模組沒載入 → null(畫面走「未載入」)", sandbox(K, false).soapExamCtx() === null);

const allOut = [];
const out = (s) => { allOut.push(s); return s; };
const peFull = out(S.soapRedFlagHtml(rf({ symIds: ["sym.chest_pain", "sym.leg_swelling"] }), ctx));
check("紅旗框:完整命中 → 🚩 + 急診轉介 + 處置原文 + 來源連結 + 「不是診斷」", /🚩/.test(peFull) && /急診轉介/.test(peFull) && /911/.test(peFull) && /href="https:\/\/medlineplus\.gov/.test(peFull) && /不是診斷/.test(peFull));
check("紅旗框:要想到的病名從病症卡讀(不是印 id)", /肺栓塞|Pulmonary/.test(peFull) && !/cond\.pulmonary_embolism/.test(peFull), peFull.slice(0, 600));
const pePart = out(S.soapRedFlagHtml(rf({ text: "無胸痛,左小腿腫" }), ctx));
check("紅旗框:只符合一半 → 「確認:」+ 要問的話,沒有 🚩", /確認:/.test(pePart) && /深呼吸/.test(pePart) && !/🚩/.test(pePart));
const viaText = out(S.soapRedFlagHtml(rf({ text: "上週車禍後頸痛" }), ctx));
check("紅旗框:文字命中 → 標「文字提到」並附原句", /文字提到「[^」]*車禍/.test(viaText));
const scfe = out(S.soapRedFlagHtml(rf({ text: "國中生 膝痛 走路一拐一拐" }), ctx));
check("紅旗框:沒有病症卡的懷疑病名照樣寫出(SCFE)", /SCFE/.test(scfe) && /儘速就醫/.test(scfe));

const basis = out(S.soapReferralBasisHtml(items, ctx));
check("轉診區:McMurray 陽性 → 常規轉介評估 + OrthoInfo 連結", /McMurray 試驗\(右\) 陽性/.test(basis) && /常規轉介評估/.test(basis) && /href="https:\/\/www\.orthoinfo\.org/.test(basis));
check("轉診區:SLR → 轉診條件未查證", /直腿抬高試驗\(SLR\) 陽性<\/b> — 轉診條件未查證/.test(basis), basis.slice(0, 1200));
check("轉診區:Homan → 「來源沒有寫轉介時效」+ 來源寫的下一步", /Homan 徵 陽性<\/b> — 分級:來源沒有寫轉介時效/.test(basis) && /Wells/.test(basis));
check("轉診區:紅旗組合列在一起", /🚩 胸痛 \+ 小腿痛或腫/.test(basis) && /急診轉介/.test(basis));
check("轉診區:沒有任何依據 → 一行說明", /沒有陽性檢查/.test(S.soapReferralBasisHtml([], ctx)));

// 突變:把 McMurray 的 if_positive 拿掉 → 畫面必須變「未查證」,不准沿用舊分級
const Kmut = JSON.parse(JSON.stringify(K));
Kmut.clinicalExams.records.find((e) => e.id === "exam.mcmurray").if_positive = null;
const Smut = sandbox(Kmut);
const basisMut = Smut.soapReferralBasisHtml(EC.referralItems(Kmut, { examFindings: [{ examId: "exam.mcmurray", result: "positive" }] }), Smut.soapExamCtx());
check("突變:拿掉 McMurray 的來源 → 轉診條件未查證,不出現常規轉介", /轉診條件未查證/.test(basisMut) && !/常規轉介評估/.test(basisMut));

const row = out(S.soapExamRowHtml({ id: "r1", examId: "exam.mcmurray", result: "positive", side: "R", note: "虛構" }, ctx));
check("檢查列:準確度的族群寫中文(不是隱形英文)", /半月板撕裂\(StatPearls 整理\)/.test(row) && !/StatPearls summary/.test(row));
check("紅旗框:「深呼吸時加重」是要問的來源描述,不假裝已比對到", /來源描述肺栓塞的胸痛常在深呼吸時加重 —— 要問/.test(peFull));
check("檢查列:結果、左右保留選取", /value="positive" selected/.test(row) && /value="R" selected/.test(row));
check("檢查列:展開說明有怎麼做 + 準確度 + 來源連結", /完全外旋或內旋/.test(row) && /敏感度 61%/.test(row) && /href="https:\/\/www\.ncbi\.nlm\.nih\.gov\/books\/NBK431067\/"/.test(row));
const rowHoman = out(S.soapExamRowHtml({ id: "r2", examId: "exam.homan_sign", result: "" }, ctx));
check("檢查列:沒有準確度數字 → 「來源沒有給數字」(不留白)", /來源沒有給數字/.test(rowHoman));
const rowSlr = out(S.soapExamRowHtml({ id: "r3", examId: "exam.straight_leg_raise" }, ctx));
check("檢查列:沒有 if_positive → 陽性之後寫「轉診條件未查證」", /轉診條件未查證/.test(rowSlr));
const rowGone = out(S.soapExamRowHtml({ id: "r4", examId: "exam.__gone__", result: "positive" }, ctx));
check("檢查列:查不到的檢查 → 明說,結果照樣保留", /知識庫找不到這個檢查/.test(rowGone) && /value="positive" selected/.test(rowGone));
const rowFree = out(S.soapExamRowHtml({ id: "r5", examId: "", nameText: "虛構手寫", result: "" }, ctx));
check("檢查列:沒有卡的檢查 → 名稱輸入框", /data-role="nameText" value="虛構手寫"/.test(rowFree));

const sIdle = S.soapExamSuggestHtml(EC.suggestExams(K, {}), [], ctx);
check("建議區:沒有症狀 → 說明會出現什麼", /選了症狀卡/.test(sIdle));
const sKnee = out(S.soapExamSuggestHtml(sugKnee, [], ctx));
check("建議區:膝痛 → 「+ McMurray 試驗」按鈕 + 不是必做", /data-add-exam="exam\.mcmurray"/.test(sKnee) && /不是必做/.test(sKnee));
const sKneeHave = S.soapExamSuggestHtml(sugKnee, [{ examId: "exam.mcmurray" }], ctx);
check("建議區:已加的檢查 → ✓、不能再加", /✓ McMurray 試驗/.test(sKneeHave) && !/data-add-exam="exam\.mcmurray"/.test(sKneeHave));
const sNoExam = S.soapExamSuggestHtml(EC.suggestExams(K, { symIds: ["sym.insomnia"] }), [], ctx);
check("建議區:有症狀但沒連到檢查卡 → 明說(可手動加)", /手動加/.test(sNoExam) || /選了症狀卡/.test(sNoExam), sNoExam);

const view = out(S.renderSoapExamView({ examFindings: [{ examId: "exam.mcmurray", result: "positive", side: "R", note: "虛構" }, { examId: "", nameText: "虛構手寫", result: "not_done" }], referralDecision: { status: "asked_preceptor", reasonText: "虛構", decidedAt: "2026-11-30" } }));
check("病歷卡:檢查結果與轉診決定都畫出來", /McMurray 試驗<\/strong> 陽性\(右\)/.test(view) && /沒做/.test(view) && /已問 preceptor · 虛構 · 2026-11-30/.test(view));
check("病歷卡:沒有檢查、沒有決定 → 不畫", S.renderSoapExamView({ examFindings: [], referralDecision: { status: "" } }) === "");
check("病歷卡:舊病歷沒有這兩個欄位 → 不畫、不當機", S.renderSoapExamView({}) === "");

check("畫面上任何地方都沒有「確診」", !allOut.some((s) => /確診|診斷為/.test(s)));

// ── 接線 ──
const iEC = html.indexOf('src="js/exam-check.js"'), iPs = html.indexOf('src="js/preshift.js"'), iApp = html.indexOf('src="app.js"');
check("index.html:exam-check.js 排在 preshift.js 與 app.js 之前", iEC > 0 && iEC < iPs && iEC < iApp, { iEC, iPs, iApp });
const sec = (cls) => { const i = html.indexOf(`<fieldset class="form-section ${cls}"`); return html.slice(i, html.indexOf("</fieldset>", i)); };
check("index.html:紅旗框在 S 區", /id="soapRedFlagHits"/.test(sec("soap-s")));
check("index.html:西醫檢查區在 O 區", /id="soapExamSection"/.test(sec("soap-o")));
const pIdx = html.indexOf('id="soapReferralDecision"');
check("index.html:轉診決定在 P 區、四個選項都在", pIdx > html.indexOf('data-nav-label="P') && ["", "referred", "asked_preceptor", "not_now"].every((v) => html.includes(`name="referralDecisionStatus" value="${v}"`)));
const open = grab("openSoapEditor");
check("openSoapEditor:畫檢查列 + 填轉診決定 + 重算", /renderSoapExamSection\(data\.examFindings/.test(open) && /setSoapReferralDecisionFields\(data\.referralDecision\)/.test(open) && (open.match(/updateSoapExamDerived\(\)/g) || []).length >= 2);
check("存檔:examFindings 與 referralDecision 都寫進 note(區塊沒畫時保留既有值)", /examFindings: document\.getElementById\("soapExamRows"\) \? collectSoapExamRows\(\) : \(current\?\.examFindings \|\| \[\]\)/.test(app) && /referralDecision: document\.getElementById\("soapReferralDecision"\) \? collectSoapReferralDecision\(current\)/.test(app));
check("草稿:examFindings 進草稿、還原時重畫", /examFindings: collectSoapExamRows\(\)/.test(grab("serializeFormDraft")) && /renderSoapExamSection\(rows\.examFindings\)/.test(grab("restoreFormDraft")));
check("監聽:症狀卡、S/O 文字、檢查列、轉診選項都會重算", /e\.target\?\.name === "symptomLinks"\) updateSoapExamDerived/.test(app) && /\["subjective", "objective"\]\.includes\(e\.target\?\.name\)\) scheduleSoapExamDerived/.test(app) && /t\.name === "referralDecisionStatus"\) updateSoapExamDerived/.test(app));
check("病歷卡:真的呼叫 renderSoapExamView", /\$\{renderSoapExamView\(note\)\}/.test(app));
check("normalizeSoapNote:examFindings / referralDecision 有白名單", /examFindings: Array\.isArray\(value\.examFindings\)/.test(app) && /referralDecision: \(\(\) => \{/.test(app));
const carry = grab("soapCarryForwardFields");
check("carry-forward:檢查結果與轉診決定不沿用到下一診", !/examFindings|referralDecision/.test(carry));
const psui = fs.readFileSync(path.join(ROOT, "js/preshift-ui.js"), "utf8");
const briefUI = fs.readFileSync(path.join(ROOT, "js/clinical-brief-ui.js"), "utf8");
check("診前單透過共用摘要傳入 examQuestions", /clinicalBriefView\(c, date, true\)/.test(psui) && /examQuestions:\s*\(last\)/.test(app) && /P\.summarizeCase\(scoped, \{\.\.\.o\.summaryOptions/.test(briefUI));

console.log(`validate-exam-render: ${fail ? "FAIL" : "PASS"} (${pass} PASS / ${fail} FAIL)`);
process.exit(fail ? 1 : 0);
