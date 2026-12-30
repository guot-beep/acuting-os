/* 診前唯讀匯出 acuting-preshift-export-v1(2026-12-09 Ting Workflow Update「一班只匯入一次」)
 *
 * 診前單勾今天的病人 → 這支產出 JSON(給程式)+ Markdown(貼進當天的 ChatGPT 對話)。私有檔,不進 git。
 *
 * 只讀:不建 Visit、不寫病例、不寫診前單、不碰任何儲存。輸入被 deep-freeze 也照樣跑(真值表守著)。
 * 不另寫判讀:每位病人的資料都來自 view(item) —— app.js 傳 (item) => clinicalBriefView(item, date, true),
 *   跟診前單畫面(js/preshift-ui.js)同一個呼叫、同一組 summaryOptions 與 forNote;回傳的是 AcuTingClinicalBriefUI.build()
 *   的結果(含 summarizeCase 的 summary)。這裡只從那份結果與原欄位挑欄位、排版。
 * 不帶:姓名(OS 本來就沒存)、完整生日(只有 F39 這種性別年齡)、聯絡方式、保險、計費碼(CPT)、未審閱的 AI 推論
 *   (學習層只帶 review = reviewed / confirmed_by_preceptor)。自由文字裡含計費碼 / 電話 / email / 生日 / 保險字樣的
 *   「那一行」整行拿掉,只記行數(redactedLines),不轉述內容。
 * 同一個輸入 → 逐字相同的輸出:產生時間由呼叫端傳入(generatedAt),這裡不讀時鐘。
 */
(function (root) {
  "use strict";
  const SCHEMA = "acuting-preshift-export-v1";
  const RECENT_POINTS = 3;     // 最近 3 次的用穴摘要(Workflow Update 草案)
  const RECENT_OUTCOMES = 5;   // 歷史療效:最近 5 次有記療效 / 分數的就診
  const REVIEWED = ["reviewed", "confirmed_by_preceptor"];
  const SOURCE_LABELS = {
    recorded: "原始紀錄", ai_learning: "AI 學習性分析", preceptor_teaching: "督導教學",
    student_observation: "學生觀察", knowledge_reference: "知識卡", verification_needed: "待確認",
  };
  // 整行拿掉的字樣。計費碼規則與 scripts/check-visit-handoff-file.js 的 BILLING 相同。
  const REDACT = [
    /\bCPT\b|\b9[79]\d{3}\b/,
    /\(?\b\d{3}\)?[-. ]?\d{3}[-. ]\d{4}\b/,
    /\b\d{10}\b/,
    /[\w.+-]+@[\w-]+\.[\w.]+/,
    /\b(DOB|D\.O\.B|born|birth ?date)\b|出生日期|生日|\b\d{1,2}\/\d{1,2}\/(19\d{2}|200\d|201\d)\b/i,
    /insurance|保險|\bmember ?id\b|\bpolicy ?(no|number|#)|\bcopay|\bdeductible|\bpayer\b/i,
  ];
  // 這些是代號 / 系統值,不過濾(過濾只看自由文字)
  const KEEP = new Set(["patientCode", "caseId", "displayCode", "sexAge", "time", "visitDate", "date", "source", "section", "review", "id",
    "status", "level", "kind", "metric", "setIndex", "daysSince"]);

  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const has = (v) => v !== null && v !== undefined && (typeof v !== "string" || v.trim() !== "") && (!Array.isArray(v) || v.length > 0);
  const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;

  function redact(value, counter, key) {
    if (typeof value === "string") {
      if (KEEP.has(key)) return value;
      const lines = value.split(/\r?\n/);
      const keep = lines.filter((l) => !REDACT.some((re) => re.test(l)));
      counter.n += lines.length - keep.length;
      return keep.join("\n").trim();
    }
    if (Array.isArray(value)) return value.map((v) => redact(v, counter, key));
    if (value && typeof value === "object") {
      const out = {};
      for (const k of Object.keys(value)) out[k] = redact(value[k], counter, k);
      return out;
    }
    return value;
  }

  const providerOf = (P, n) => (n ? str(P.splitSupervisorField(n.referralOrSupervisorQuestion).provider) : "");
  const listOf = (v) => arr(v).map(str).map((s) => s.trim()).filter(Boolean);

  /** 交互檢查到底有沒有比:狀態與用語只有一份,在 js/clinical-safety-summary.js(SOL S9-2:所有畫面與匯出共用四種狀態)。 */
  function interactionState(ic) {
    const S = globalThis.AcuTingClinicalSafetySummary || (typeof require === "function" ? require("./clinical-safety-summary.js") : null);
    if (!S) return { state: "not_checked", complete: false, checked: false, note: "沒有檢查，請確認原因。" };
    const r = S.interactionState(ic), [zh, en] = S.describeState(r);
    return { state: r.state, complete: r.complete, checked: r.state !== "not_checked", note: `${zh} / ${en}` };
  }

  function patientEntry(item, pick, o) {
    const v = o.view(item);
    if (!v || !v.summary || !v.P || typeof v.P.pointSets !== "function") throw new Error("view(item) 要回傳 AcuTingClinicalBriefUI.build() 的結果");
    if (v.date !== o.date || v.before !== true) throw new Error("view(item) 要用匯出日期、before = true(診前單同一個切面)");
    const P = v.P, s = v.summary;
    const metric = typeof o.metricLabel === "function" ? o.metricLabel : (id) => str(id).replace(/^metric\./, "");
    const fname = typeof o.formulaName === "function" ? o.formulaName : (id) => id;
    const condition = (label) => str((arr(s.conditions).find((c) => c.label === label) || {}).text);
    const lastTcm = v.tcm ? {
      text: has(v.tcm.tcmPattern) ? str(v.tcm.tcmPattern) : arr(v.tcm.tcmPatternSelections).map((x) => (x && typeof x === "object" ? str(x.label || x.name_zh || x.id) : str(x))).filter(Boolean).join("、"),
      visitDate: str(v.tcm.visitDate), provider: providerOf(P, v.tcm), source: "recorded",
    } : null;
    const last = v.last;
    const quickT = s.quick && s.quick.treatment;
    const entry = {
      time: str(pick.time),
      identity: { patientCode: str(s.patientId), caseId: str(s.caseId), displayCode: str(s.displayCode), sexAge: str(s.sexAgeStd), caseTitle: str(s.title) },
      chiefComplaint: str(s.chiefComplaint),
      diagnosis: {
        western: { items: listOf(item.westernConditions), source: "recorded", field: "case.westernConditions" },
        tcmDisease: { items: listOf(item.easternDiseases), source: "recorded", field: "case.easternDiseases" },
        tcmPattern: { items: listOf(item.tcmPatterns), source: "recorded", field: "case.tcmPatterns" },
        lastRecordedPattern: lastTcm,
      },
      safety: {
        flags: listOf(item.safetyFlags),
        allergies: { status: str(item.allergyStatus), text: str(item.allergies) },
        currentMeds: str(item.currentMeds),
        structuredMeds: condition("結構化用藥"),
        // summarizeCase 的注意事項(旗標原文、文字提到、可能是否定句 / 家人的),每條帶出處
        attention: arr(s.attention).map((a) => ({ level: str(a.level), label: str(a.label), source: str(a.source), snippet: str(a.snippet),
          negated: !!a.negated, family: !!a.family, conflict: !!a.conflict })),
        // D38 交互檢查有沒有真的比:沒跑、沒有西藥、上次沒有處方可比都不算比過(interactionNote 寫是哪一種)
        interactionStatus: interactionState(s.interaction).state,
        interactionComplete: interactionState(s.interaction).complete,
        interactionChecked: interactionState(s.interaction).checked,
        interactionNote: interactionState(s.interaction).note,
        problems: arr(s.drafts && s.drafts.problems).map((p) => ({ level: str(p.level), text: str(p.text), source: str(p.source) })),
      },
      lastTreatment: last ? {
        visitDate: str(s.lastVisit), daysSince: s.daysSince === null || s.daysSince === undefined ? null : s.daysSince,
        provider: str(s.last && s.last.provider),
        pattern: str(s.last && s.last.pattern),
        treatmentPrinciple: str(last.treatmentPrinciple),
        pathomechanism: str(last.pathomechanism),
        sets: arr(quickT && quickT.sets).map((x) => ({ head: str(x.head), items: str(x.items) })),
        method: str(quickT && quickT.method),
        herbs: {
          issued: v.rx ? { visitDate: str(v.rx.visitDate), text: str(v.rx.formulaHerbs) || arr(v.rx.formulaLinks).map((x) => str(fname(x))).concat(arr(v.rx.herbLinks).map(str)).join("、") } : null,
          notConfirmed: v.unverifiedRx ? { visitDate: str(v.unverifiedRx.visitDate), text: str(v.unverifiedRx.formulaHerbs), status: "not confirmed as issued" } : null,
        },
      } : null,
      recentPoints: arr(v.history).filter((n) => has(n.pointsUsed)).slice(0, RECENT_POINTS).map((n) => ({
        visitDate: str(n.visitDate), provider: providerOf(P, n),
        sets: P.pointSets(n.pointsUsed).map((x) => ({ head: str(x.head), items: str(x.items) })),
      })),
      outcomes: arr(v.history).filter((n) => has(n.outcomes) || arr(n.prePostScores).length || arr(n.outcomeMetrics).some((m) => m && has(m.valueNumber)))
        .slice(0, RECENT_OUTCOMES).map((n) => ({
          visitDate: str(n.visitDate), outcomes: str(n.outcomes), verdict: str(n.outcomeVerdict),
          prePost: arr(n.prePostScores).filter(Boolean).map((m) => ({ metric: str(metric(m.metricId)), before: str(m.scoreBefore), after: str(m.scoreAfter) })),
          metrics: arr(n.outcomeMetrics).filter((m) => m && has(m.valueNumber)).map((m) => ({ metric: str(metric(m.metricId)), value: str(m.valueNumber) })),
        })),
      ask: arr(s.quick && s.quick.ask).map((a) => ({ text: str(a.text), source: str(a.source) })),
      learning: [],
    };
    for (const visit of arr(v.history)) {
      for (const it of arr(v.learningByVisit && v.learningByVisit.get(visit))) {
        if (!REVIEWED.includes(it.review)) continue;   // 未審閱的 AI 推論不帶
        const copy = JSON.parse(JSON.stringify(it));
        delete copy.author; delete copy.createdAt;
        entry.learning.push(Object.assign({ visitDate: str(visit.visitDate) }, copy));
      }
    }
    return entry;
  }

  function build(input) {
    const o = input || {};
    if (!isDate(o.date)) throw new Error("診前匯出需要日期(YYYY-MM-DD)");
    if (typeof o.view !== "function") throw new Error("診前匯出需要 view(item)(app.js:clinicalBriefView(item, date, true))");
    const byId = new Map(arr(o.cases).filter(Boolean).map((c) => [c.id, c]));
    const counter = { n: 0 };
    const patients = [], skipped = [], seen = new Set();
    for (const pick of arr(o.picks)) {
      const id = str(pick && pick.caseId);
      if (seen.has(id)) { skipped.push({ caseId: id, reason: "同一個病例勾了兩次,只匯出一次" }); continue; }
      seen.add(id);
      const item = byId.get(id);
      if (!item) { skipped.push({ caseId: id, reason: "找不到這個病例" }); continue; }
      const before = counter.n;
      const entry = redact(patientEntry(item, pick, o), counter, "");
      entry.redactedLines = counter.n - before;
      patients.push(entry);
    }
    const data = { schema: SCHEMA, date: o.date, generatedAt: o.generatedAt ? str(o.generatedAt) : null,
      notice: "唯讀匯出,不是病歷正本;病例以 AcuTing OS 為準。不含姓名、完整生日、聯絡方式、保險、計費碼、未審閱的 AI 推論。",
      patients, skipped, redactedLines: counter.n };
    return { data, json: JSON.stringify(data, null, 2), markdown: toMarkdown(data) };
  }

  const indent = (t) => str(t).split(/\r?\n/).join("\n    ");
  const bullet = (label, t) => (has(t) ? `- ${label}${indent(t)}` : "");
  function toMarkdown(d) {
    const L = [];
    L.push(`# AcuTing 診前資料 · Pre-shift export · ${d.date}`, "");
    L.push(`> ${SCHEMA}${d.generatedAt ? ` · 產生於 ${d.generatedAt}` : ""}。${d.notice}`);
    L.push(`> 共 ${d.patients.length} 位${d.redactedLines ? `;另有 ${d.redactedLines} 行含計費碼 / 聯絡方式 / 生日 / 保險字樣,已整行拿掉` : ""}${d.skipped.length ? `;${d.skipped.length} 個勾選沒有匯出(${d.skipped.map((x) => x.reason).join("、")})` : ""}。`, "");
    d.patients.forEach((p, i) => {
      const id = p.identity;
      L.push(`## ${i + 1}. ${[p.time || "—", id.displayCode || "—", id.patientCode, id.sexAge, id.caseTitle].filter(Boolean).join(" · ")}`, "");
      if (p.chiefComplaint) L.push(bullet("主訴:", p.chiefComplaint), "");
      L.push("**診斷 Diagnosis**");
      const dg = p.diagnosis;
      L.push(...[bullet("西醫(病例):", dg.western.items.join("、")), bullet("中醫病名(病例):", dg.tcmDisease.items.join("、")),
        bullet("證型(病例):", dg.tcmPattern.items.join("、")),
        dg.lastRecordedPattern ? bullet(`證型(${dg.lastRecordedPattern.visitDate} SOAP 原記${dg.lastRecordedPattern.provider ? " · " + dg.lastRecordedPattern.provider : ""}):`, dg.lastRecordedPattern.text) : ""]
        .filter(Boolean), "");
      const sf = p.safety;
      L.push("**安全 Safety**");
      L.push(...[...sf.attention.filter((a) => a.conflict).map((a) => `- ‼ ${a.label}(${a.source})`), ...sf.flags.map((f) => `- ⚑ ${f}`),
        bullet("過敏:", [sf.allergies.status, sf.allergies.text].filter(Boolean).join(" · ")),
        bullet("目前用藥:", sf.currentMeds), bullet("結構化用藥:", sf.structuredMeds),
        `- 中藥 × 西藥交互檢查:${sf.interactionNote}`,
        "- 這是匯出當時的結果。之後用藥或處方若有變更，請重新比對。 / Result at export time. If medications or prescriptions change, repeat the check.",
        ...sf.problems.map((x) => `- ${x.level === "high" ? "‼ " : ""}${indent(x.text)}(${x.source})`),
        ...sf.attention.filter((a) => a.level !== "flag").map((a) => `- 確認:${a.label}(${a.source}${a.snippet ? `:「${a.snippet}」` : ""}${a.negated ? ",可能是否定句" : ""}${a.family ? ",可能是家人的" : ""})`)]
        .filter(Boolean), "");
      const t = p.lastTreatment;
      if (t) {
        L.push(`**上次治療 Last treatment · ${t.visitDate || "日期未填"}${t.daysSince !== null ? `(${t.daysSince} 天前)` : ""}${t.provider ? " · " + t.provider : ""}**`);
        L.push(...[bullet("證型:", t.pattern), bullet("治則:", t.treatmentPrinciple), bullet("病機(原記):", t.pathomechanism),
          t.sets.length ? "- 用穴(原文,逐組):\n" + t.sets.map((x) => `    - ${x.head ? x.head + ": " : ""}${str(x.items).split(/\r?\n/).join("\n      ")}`).join("\n") : "",
          bullet("手法:", t.method),
          t.herbs.issued ? bullet(`方藥(${t.herbs.issued.visitDate} 開立):`, t.herbs.issued.text) : "",
          t.herbs.notConfirmed ? bullet(`方藥(${t.herbs.notConfirmed.visitDate},not confirmed as issued):`, t.herbs.notConfirmed.text) : ""]
          .filter(Boolean), "");
      } else L.push("**上次治療**:這是初診(今天之前沒有就診紀錄)", "");
      if (p.recentPoints.length) {
        L.push(`**最近 ${p.recentPoints.length} 次用穴 Recent points**`);
        for (const r of p.recentPoints) L.push(`- ${r.visitDate}${r.provider ? " · " + r.provider : ""}:${r.sets.map((x) => (x.head ? x.head + ": " : "") + x.items.replace(/\r?\n/g, " ")).join(";")}`);
        L.push("");
      }
      if (p.outcomes.length) {
        L.push("**療效 Outcomes**");
        for (const r of p.outcomes) {
          const parts = [r.outcomes.replace(/\r?\n/g, " "), r.verdict ? `判定 ${r.verdict}` : "",
            ...r.prePost.map((m) => `${m.metric} 治療前 ${m.before || "—"} → 後 ${m.after || "—"}`), ...r.metrics.map((m) => `${m.metric} ${m.value}`)].filter(Boolean);
          L.push(`- ${r.visitDate}:${parts.join(";")}`);
        }
        L.push("");
      }
      if (p.ask.length) { L.push("**本次要問 Ask today**", ...p.ask.map((a) => `- ${indent(a.text)}(${a.source})`), ""); }
      if (p.learning.length) {
        L.push("**學習層(已審閱)Reviewed learning**");
        for (const x of p.learning) L.push(`- ${x.visitDate} · ${SOURCE_LABELS[x.source] || x.source} · ${x.section}${x.by ? ` · ${x.by}` : ""}:${indent([x.zh, x.en].filter(Boolean).join(" / "))}`);
        L.push("");
      }
    });
    return L.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  }

  const api = { SCHEMA, RECENT_POINTS, RECENT_OUTCOMES, REVIEWED, build, toMarkdown };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AcuTingPreshiftExport = api;
})(typeof window !== "undefined" ? window : globalThis);
