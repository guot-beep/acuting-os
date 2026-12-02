/* deep-study.js — ★ 重要教學病例的「深入研究」資料層(Phase B3,Ting 2026-12-02「核准 Phase B」)。
 * 設計:docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md §2–3「2.2 Case-based discussion」:不加欄位,
 * 只對 ★ 病例把**既有**的推理 / 反思欄位收成一個框。畫面歸 Codex(Ting 2026-12-02:「他會大改介面所以你不碰ui」),
 * 這支只提供資料;真值表 scripts/validate-deep-study.js。
 *
 * 規則:
 *   1. **絕不產生任何一句反思或推理。** 只回報哪些欄位填了、哪些空著(空著的只給欄位名稱當提示),
 *      填了的原文照搬。反思被代寫就不再是她的臨床判斷(index.html 病程反思區的註解)。
 *   2. 只看 ★(caseHighlight === "important")、沒退役的病例。其他病例不出現這個框(設計報告:★ 目前 2/55)。
 *   3. 「若無效的下一步」是開方時寫的可驗證預測;這裡把它跟**下一診**的判定並排(預測對照),不判斷預測對不對。
 *   4. 數字只計數,不解讀:判定空白不等於「沒改善」。
 *   5. 欄位清單跟 app.js 的 CASE_REFLECTION_QUESTIONS 與 SOAP 正規化欄位同一套(validate-deep-study 逐字比對),
 *      改欄位名稱時這支會紅,不會默默變成永遠空白。 */
(function (global) {
  "use strict";
  const str = (v) => (v == null ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const filled = (v) => str(v).trim().length > 0;

  /** 病程層反思六問(app.js CASE_REFLECTION_QUESTIONS,順序即畫面順序) */
  const CASE_REFLECTION = [
    ["reflectionWhatWorked", "哪些有效"],
    ["reflectionWhatDidNotWork", "哪些沒效"],
    ["reflectionWhatChanged", "病人身上變了什麼"],
    ["reflectionWhatSurprised", "哪裡出乎意料"],
    ["reflectionWhatToAdjust", "下次會怎麼改"],
    ["reflectionWhatToStudy", "我需要補什麼"],
  ];
  /** 單診層三問(SOAP 的「臨床推理 / 按語」區) */
  const VISIT_REASONING = [
    ["differentialConsidered", "鑑別考量"],
    ["reflection", "按語"],
    ["ifIneffectivePlan", "若無效的下一步"],
  ];
  const VERDICT_ZH = { improved: "改善", no_change: "無變化", worsened: "加重", lost_followup: "失訪" };

  const isDeepStudyCase = (c) => !!c && !c.deprecated && str(c.caseHighlight) === "important";

  const byDate = (a, b) => str(a.visitDate || a.date).localeCompare(str(b.visitDate || b.date));

  /** 一個 ★ 病例的深入研究資料。learningGroups(選填)= AcuTingLearningQueue.view(...) 的結果,用來列這個病例問過的題目。 */
  function deepStudyOf(c, opts) {
    if (!isDeepStudyCase(c)) return null;
    const notes = arr(c.soapNotes).filter((n) => n && n.id).slice().sort(byDate);
    const reflection = CASE_REFLECTION.map(([key, label]) => ({ key, label, filled: filled(c[key]), text: str(c[key]) }));
    const visits = notes.map((n) => {
      const fields = VISIT_REASONING.map(([key, label]) => ({ key, label, filled: filled(n[key]), text: str(n[key]) }));
      return {
        soapId: str(n.id), visitDate: str(n.visitDate || n.date), verdict: str(n.outcomeVerdict),
        verdictZh: VERDICT_ZH[str(n.outcomeVerdict)] || "", fields,
        missing: fields.filter((f) => !f.filled).map((f) => f.label),
      };
    });
    // 預測對照:第 k 診寫的「若無效的下一步」↔ 第 k+1 診的判定(沒有下一診 = 還等著)
    const predictions = [];
    for (let i = 0; i < visits.length; i++) {
      const plan = visits[i].fields.find((f) => f.key === "ifIneffectivePlan");
      if (!plan.filled) continue;
      const next = visits[i + 1] || null;
      predictions.push({ fromSoapId: visits[i].soapId, fromDate: visits[i].visitDate, plan: plan.text,
        nextSoapId: next ? next.soapId : "", nextDate: next ? next.visitDate : "", nextVerdict: next ? next.verdict : "", nextVerdictZh: next ? next.verdictZh : "",
        status: !next ? "waiting" : next.verdict ? "has_verdict" : "no_verdict" });
    }
    const verdicts = {};
    for (const v of visits) if (v.verdict) verdicts[v.verdict] = (verdicts[v.verdict] || 0) + 1;
    const fieldCount = {};
    for (const [key] of VISIT_REASONING) fieldCount[key] = visits.filter((v) => v.fields.find((f) => f.key === key).filled).length;
    const questions = arr(opts && opts.learningGroups)
      .filter((g) => arr(g.sources).some((s) => s.caseId === str(c.id)))
      .map((g) => ({ text: str(g.text), kind: str(g.kind), status: str(g.status), answer: str(g.answer) }));
    return {
      caseId: str(c.id),
      reflection,
      reflectionFilled: reflection.filter((r) => r.filled).length,
      reflectionTotal: reflection.length,
      visits,
      visitFieldFilled: fieldCount,            // { differentialConsidered: n, reflection: n, ifIneffectivePlan: n }
      predictions,
      questions,
      facts: {
        visits: visits.length,
        dated: visits.filter((v) => v.visitDate).length,
        withVerdict: visits.filter((v) => v.verdict).length,
        verdicts,                               // 只計數;空白 ≠ 沒改善
        withMetrics: notes.filter((n) => arr(n.outcomeMetrics).length > 0).length,
      },
      // 提示只是欄位名稱(她自己寫),永遠不是內容
      prompts: [
        ...reflection.filter((r) => !r.filled).map((r) => `病程反思:${r.label}`),
        ...(visits.length ? VISIT_REASONING.filter(([key]) => fieldCount[key] === 0).map(([, label]) => `單診:${label}(${visits.length} 診都沒寫)`) : []),
      ],
    };
  }

  /** 所有 ★ 病例的一覽(給清單 / 首頁 / 月誌用):反思填了幾題、推理欄位填了幾格,最空的排前面。 */
  function deepStudyList(cases, opts) {
    return arr(cases).filter(isDeepStudyCase).map((c) => {
      const d = deepStudyOf(c, opts);
      const visitSlots = d.visits.length * VISIT_REASONING.length;
      const visitFilled = Object.values(d.visitFieldFilled).reduce((a, b) => a + b, 0);
      return { caseId: d.caseId, displayCode: str(c.displayCode), caseTitle: str(c.caseTitle),
        reflectionFilled: d.reflectionFilled, reflectionTotal: d.reflectionTotal, visitFilled, visitSlots,
        openQuestions: d.questions.filter((q) => q.status === "noted").length, predictions: d.predictions.length };
    }).sort((a, b) => (a.reflectionFilled + a.visitFilled) - (b.reflectionFilled + b.visitFilled) || a.caseId.localeCompare(b.caseId));
  }

  const api = { CASE_REFLECTION, VISIT_REASONING, isDeepStudyCase, deepStudyOf, deepStudyList };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.AcuTingDeepStudy = api;
})(typeof window !== "undefined" ? window : globalThis);
