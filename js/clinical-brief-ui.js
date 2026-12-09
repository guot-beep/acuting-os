/* Read-only clinical presentation shared by Cases, Patients and PreShift.
 * No persistence, inference, translation or medical matching rules live here. */
(function (root) {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const arr = (v) => Array.isArray(v) ? v : [];
  const has = (v) => v !== null && v !== undefined && v !== "" && (typeof v !== "string" || v.trim() !== "") && (!Array.isArray(v) || v.length > 0);
  const text = (v) => Array.isArray(v) ? v.map(text).join(" · ") : v && typeof v === "object" ? JSON.stringify(v, null, 2) : String(v ?? "");
  const label = (en, zh) => `<span class="cb-en">${esc(en)}</span><span class="cb-zh" lang="zh-Hant">${esc(zh)}</span>`;
  const source = (n, P) => n ? [n.visitDate, P.splitSupervisorField(n.referralOrSupervisorQuestion).provider].filter(Boolean).join(" · ") : "";
  function build(item, opts, P) {
    const o = opts || {}, date = o.date;
    const valid = (n) => {
      if (!n || !P.isISODate(n.visitDate)) return false;
      const day = new Date(`${n.visitDate}T00:00:00Z`);
      return Number.isFinite(+day) && day.toISOString().slice(0,10) === n.visitDate;
    };
    const all = arr(item.soapNotes).filter(Boolean);
    const history = all.filter((n) => valid(n) && (!date || (o.before ? n.visitDate < date : n.visitDate <= date)))
      .slice().sort((a,b) => b.visitDate.localeCompare(a.visitDate) || Number(b.visitNumber || 0)-Number(a.visitNumber || 0) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    const scoped = {...item, soapNotes: history};
    const summary = P.summarizeCase(scoped, {...o.summaryOptions, today: date});
    const last = P.lastNoteOf(scoped);
    const acupuncture = history.find((n) => has(n.pointsUsed) || arr(n.acupointLinks).length) || null;
    const rxHistory = history.filter((n) => has(n.formulaHerbs) || arr(n.formulaLinks).length || arr(n.herbLinks).length);
    const unconfirmed = (n) => o.unconfirmedRx?.(n.formulaHerbs || "");
    const rx = rxHistory.find((n) => !unconfirmed(n)) || null;
    const unverifiedRx = rxHistory[0] && unconfirmed(rxHistory[0]) ? rxHistory[0] : null;
    return {item, history, last, acupuncture, rx, unverifiedRx, summary,
      unknownDate: all.filter((n) => !valid(n)), dayVisits: all.filter((n) => valid(n) && n.visitDate === date),
      date, before: !!o.before, P};
  }
  const row = (en, zh, value, src) => has(value) ? `<div class="cb-row"><dt>${label(en,zh)}</dt><dd><div class="cb-original">${esc(text(value))}</div>${src ? `<small class="cb-source">${esc(src)}</small>` : ""}</dd></div>` : "";
  const section = (n,en,zh,body) => `<section class="cb-section"><h4><span class="cb-index" aria-hidden="true">${n}</span>${label(en,zh)}</h4>${body || `<p class="cb-empty">${label("Not documented", "未記載")}</p>`}</section>`;
  const list = (items) => items.length ? `<ul class="cb-guidance">${items.map((a) => `<li class="${a.level === "high" || a.level === "flag" ? "cb-verify" : ""}"><strong>${a.level === "high" || a.level === "flag" ? label("Verify", "先確認") : label("Source note", "來源提醒")}</strong><div class="cb-original">${esc(a.text || a.label)}</div><small class="cb-source">${esc(a.source || "")}${a.snippet ? ` · ${esc(a.snippet)}` : ""}${a.family ? " · 可能是家人的病，請核對" : a.negated ? " · 可能是否定句，請核對" : ""}</small></li>`).join("")}</ul>` : "";
  function fullSource(note) {
    if (!note) return "";
    return `<details class="cb-full"><summary>${label("Complete source record", "完整原始紀錄")}</summary><p class="cb-source">${label("Original fields, unchanged", "原始欄位，未改寫")}</p><dl>${Object.entries(note).filter(([,v]) => has(v)).map(([k,v]) => row(k,"",v && typeof v === "object" ? JSON.stringify(v,null,2) : v)).join("")}</dl></details>`;
  }
  function render(v, options) {
    const o = options || {}, c = v.item, n = v.last || {}, s = v.summary, D = s.drafts, P = v.P;
    const src = source(v.last,P), current = "Current case record · 目前病例欄位（非歷史快照）";
    const metricRows = arr(n.outcomeMetrics).filter((m) => has(m.valueNumber)).map((m) => row(o.metricLabel ? o.metricLabel(m.metricId) : m.metricId,"",[m.valueNumber,m.unit].filter(has).join(" "),src)).join("");
    const treatment = (t, herbal, unverified = false) => {
      if (!t) return "";
      const body = herbal ? row("Recorded prescription", "原記方藥",t.formulaHerbs || [...arr(t.formulaLinks),...arr(t.herbLinks)],source(t,P))
        : row("Points / sets · original sequence", "穴位／組別・原始順序",t.pointsUsed || t.acupointLinks,source(t,P))
          + row("Technique", "手法", t.technique) + row("Retention (minutes)", "留針（分鐘）",t.retentionMinutes)
          + row("Needle count", "針數",t.needleCount) + row("Recorded depth", "原記刺深",t.needleDepthText)
          + row("Stimulation", "刺激",t.needleStimulation) + row("Deqi", "得氣",t.deqiResponse)
          + row("Modalities", "外治",t.modalitiesPerformed || t.modalities);
      return `<dl>${body}</dl>${herbal ? `<p class="cb-source">${unverified ? label("Issuance unverified — not a confirmed order", "是否開立未核實，不視為已開處方") : label("Historical record — current use unknown", "歷史記錄，目前是否服用未確認")}</p>` : ""}`;
    };
    const ask = D.ask.filter((a) => a.kind !== "preceptor" && !String(a.source || "").includes("下次計畫"));
    const cautions = [...s.attention, ...D.problems, ...D.herbs.filter((a) => a.level === "high")];
    const alerts = cautions.filter((a) => a.level === "flag" || a.level === "high");
    return `<div class="clinical-brief" data-cb-mode="${esc(o.mode || "both")}">
      <p class="cb-language-note">${label("Original clinical text preserved · translation pending where no verified pair exists", "保留臨床原文；缺少已核對的雙語欄位時待翻譯")}</p>
      ${v.unknownDate.length ? `<p class="cb-date-warning">${label("Verify visit dates", "先確認就診日期")} · ${v.unknownDate.length} ${label("undated records excluded from dated summary; retained in history", "筆無有效日期，不列入日期摘要，保留於歷程")}</p>` : ""}
      ${alerts.length ? `<p class="cb-date-warning">⚠ ${label("Review safety precautions", "先確認看診注意事項")} · ${alerts.length}</p>` : ""}
      ${section("01","Clinical highlights","病例重點",`<dl>${row("Chief complaint","主訴",c.chiefComplaint,current)}${row("Latest symptoms","最近症狀",n.subjective,src)}${row("Recorded assessment","原記評估（非自動診斷）",n.assessment,src)}${row("Recorded outcome","原記治療反應",n.outcomes,src)}${metricRows}</dl>${o.prepostView && v.last ? o.prepostView(v.last) : ""}`)}
      <div class="cb-diagnoses">
      ${section("02","Biomedical diagnosis","西醫診斷",`<dl>${row("Recorded diagnosis","原記診斷",c.westernConditions,current)}${row("Visit diagnosis links","就診診斷連結",n.westernConditionLinks,src)}</dl>${!has(c.westernConditions) && !has(n.westernConditionLinks) ? `<p class="cb-empty">${label("Not documented","未記載")}</p>` : ""}`)}
      ${section("03","TCM diagnosis","中醫診斷與辨證",`<dl>${row("TCM disease","中醫病名",c.easternDiseases,current)}${row("Working pattern","病例證型",c.tcmPatterns,current)}${row("Visit pattern","就診辨證",n.tcmPattern || n.tcmPatternSelections,src)}${row("Tongue body / coat","舌質／舌苔",[n.tongueBody,n.tongueCoating].filter(has))}${row("Pulse","脈象",n.pulse)}${row("Treatment principle","治則",n.treatmentPrinciple)}</dl>${!has(c.easternDiseases) && !has(c.tcmPatterns) && !has(n.tcmPattern) && !has(n.tcmPatternSelections) ? `<p class="cb-empty">${label("Not documented","未記載")}</p>` : ""}`)}
      </div>
      ${section("04","Latest acupuncture treatment","最近針灸治療",treatment(v.acupuncture,false))}
      ${section("05","Latest herbal record","最近中藥紀錄",treatment(v.rx,true) + treatment(v.unverifiedRx,true,true))}
      ${section("06","Clinical precautions","看診注意事項",`<dl>${row("Medication text", "目前用藥原文", c.currentMeds, current)}</dl><p class="cb-source">${label("Current case flags + dated source notes; no warning is a safety clearance", "目前病例旗標＋有日期的來源紀錄；沒有提醒不代表安全無虞")}</p>${list(cautions) || `<p class="cb-empty">${label("No recorded flags found; verify during interview","未找到已記錄的旗標，問診仍需確認")}</p>`}`)}
      ${section("07","Follow-up questions","本次問診",`<dl>${row("Recorded follow-up","原記追蹤事項",n.followUp,src)}</dl>${ask.length ? `<p class="cb-source">${label("Existing rule-based prompts — verify before use", "既有規則提示，使用前請核對")}</p>${list(ask)}` : !n.followUp ? `<p class="cb-empty">${label("No follow-up questions recorded","未記載追蹤問題")}</p>` : ""}`)}
      ${o.fullSource && v.last && (n.plan || n.advice || n.ifIneffectivePlan) ? `<details class="cb-full"><summary>${label("Prior plan and advice", "前次計畫與醫囑")}</summary><dl>${row("Plan","原記計畫",n.plan,src)}${row("Advice","原記醫囑",n.advice,src)}${row("If ineffective","若無效原記備案",n.ifIneffectivePlan,src)}</dl></details>` : ""}
      ${o.fullSource && (c.historyPresent || c.pastHistory || c.goals) ? `<details class="cb-full"><summary>${label("Current case background", "目前病例背景")}</summary><dl>${row("History of present illness","現病史",c.historyPresent,current)}${row("Past medical history","既往史",c.pastHistory,current)}${row("Goals","就診目標",c.goals,current)}</dl></details>` : ""}
      ${o.fullSource ? fullSource(v.last) : ""}
    </div>`;
  }
  function reviewSchedule(parsed,cases,P) {
    // Match each row without letting an unconfirmed earlier choice reserve an identity.
    return parsed.rows.map((r) => {
      const m = P.matchSchedule({...parsed,rows:[r]},cases)[0];
      return {...m,caseId: m.candidates.length === 1 ? m.caseId : "",dupOf:""};
    });
  }
  function resolveScheduleRows(rows) {
    const seen = new Set();
    return rows.map((r) => {
      const duplicate = !!r.caseId && seen.has(r.caseId);
      if (r.caseId) seen.add(r.caseId);
      return duplicate ? {...r,dupOf:r.caseId,caseId:""} : r;
    });
  }
  const api = {build,render,fullSource,label,reviewSchedule,resolveScheduleRows};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.AcuTingClinicalBriefUI = api;
})(typeof window !== "undefined" ? window : globalThis);
