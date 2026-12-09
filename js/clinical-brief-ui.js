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
  const row = (en, zh, value, src, extra) => has(value) ? `<div class="cb-row"${extra ? " data-cb-extra" : ""}><dt>${label(en,zh)}</dt><dd><div class="cb-original">${esc(text(value))}</div>${src ? `<small class="cb-source">${esc(src)}</small>` : ""}</dd></div>` : "";
  const section = (n,en,zh,body) => `<section class="cb-section"><h4><span class="cb-index" aria-hidden="true">${n}</span>${label(en,zh)}</h4>${body || `<p class="cb-empty">${label("Not documented", "未記載")}</p>`}</section>`;
  const list = (items) => items.length ? `<ul class="cb-guidance">${items.map((a) => `<li class="${a.level === "high" || a.level === "flag" || a.kind === "ask_meds" ? "cb-verify" : ""}"><strong>${a.level === "high" || a.level === "flag" || a.kind === "ask_meds" ? label("Verify", "先確認") : label("Source note", "來源提醒")}</strong><div class="cb-original">${esc(a.text || a.label)}</div><small class="cb-source">${esc(a.source || "")}${a.snippet ? ` · ${esc(a.snippet)}` : ""}${a.family ? " · 可能是家人的病，請核對" : a.negated ? " · 可能是否定句，請核對" : ""}</small></li>`).join("")}</ul>` : "";
  function fullSource(note) {
    if (!note) return "";
    return `<details class="cb-full"><summary>${label("Complete source record", "完整原始紀錄")}</summary><p class="cb-source">${label("Original fields, unchanged", "原始欄位，未改寫")}</p><dl>${Object.entries(note).filter(([,v]) => has(v)).map(([k,v]) => row(k,"",v && typeof v === "object" ? JSON.stringify(v,null,2) : v)).join("")}</dl></details>`;
  }
  function acupunctureHtml(note, P, options = {}) {
    const values = note && (has(note.pointsUsed) ? note.pointsUsed : arr(note.acupointLinks).join(" · "));
    const points = values && (options.pointLinks ? options.pointLinks(values) : esc(values));
    const detail = note ? [
      row("Technique", "手法", note.technique), row("Retention (minutes)", "留針（分鐘）", note.retentionMinutes),
      row("Needle count", "針數", note.needleCount), row("Recorded depth", "原記刺深", note.needleDepthText),
      row("Stimulation", "刺激", note.needleStimulation), row("Deqi", "得氣", note.deqiResponse),
      row("Modalities", "外治", note.modalitiesPerformed || note.modalities), row("Recorded response", "原記反應", note.outcomes),
    ].join("") : "";
    return `<section class="cb-acupuncture" aria-label="Latest acupuncture 最近針灸用穴">
      <header><h4>${label("Latest acupuncture", "最近針灸用穴")}</h4>${points ? `<small class="cb-source">${esc(source(note,P))}</small>` : ""}</header>
      ${points ? `<div class="cb-acupuncture-points cb-original">${points}</div>` : `<p class="cb-empty">${label("No dated acupuncture points documented", "未記載有日期的針灸用穴")}</p>`}
      ${detail ? `<details class="cb-full"><summary>${label("Technique, retention & response", "手法、留針與反應")}</summary><dl>${detail}</dl></details>` : ""}
    </section>`;
  }

  function render(v, options) {
    const o = options || {}, c = v.item, n = v.last || {}, s = v.summary, D = s.drafts, P = v.P;
    const src = source(v.last,P), current = "Current case record · 目前病例欄位（非歷史快照）";
    const metricRows = arr(n.outcomeMetrics).filter((m) => has(m.valueNumber)).map((m) => row(o.metricLabel ? o.metricLabel(m.metricId) : m.metricId,"",[m.valueNumber,m.unit].filter(has).join(" "),src)).join("");
    const herbalRecord = (visit, unverified = false) => visit ? `<dl>${row("Recorded prescription", "原記方藥",visit.formulaHerbs || [...arr(visit.formulaLinks),...arr(visit.herbLinks)],source(visit,P))}</dl><p class="cb-source">${unverified ? label("Issuance unverified — not a confirmed order", "是否開立未核實，不視為已開處方") : label("Historical record — current use unknown", "歷史記錄，目前是否服用未確認")}</p>` : "";
    const quick = s.quick;
    const asks = (quick?.ask || D.ask).filter((a) => a.kind !== "preceptor" && !String(a.source || "").includes("下次計畫"));
    const isPriority = (a) => a.level === "high" || a.level === "flag" || a.kind === "ask_meds";
    // Keep the canonical quick review order. Add existing detailed safety rows only where
    // the quick projection does not already cover them, including family/negation sources.
    const watch = arr(quick?.watch).map((w) => {
      const mention = w.kind === "mention" ? s.attention.find((a) => a.level === "mention" && w.text === `確認:${a.label}`) : null;
      return {...w, snippet: mention?.snippet, level: ["point_flag", "problem", "flag"].includes(w.kind) ? "high" : "mention"};
    });
    const cautions = [...s.attention, ...D.problems, ...D.herbs.filter((a) => a.level === "high")];
    const extraCautions = cautions.filter((a) => !(watch.some((w) => w.text === (a.text || a.label)) || (a.kind === "point_flag" && watch.some((w) => w.kind === "point_flag")) || (a.level === "mention" && watch.some((w) => w.kind === "mention" && w.text === `確認:${a.label}`))));
    const priority = [...watch, ...extraCautions.filter(isPriority), ...asks.filter(isPriority)];
    const otherCautions = extraCautions.filter((a) => !isPriority(a));
    const otherAsks = asks.filter((a) => !isPriority(a));
    const safety = `<div class="cb-safety"><h4>${label("Safety before the visit", "先確認安全事項")}</h4>
      ${list(priority)}${list(otherCautions)}
      ${!cautions.length && !priority.length ? `<p class="cb-empty">${label("No recorded flags found; verify during interview", "未找到已記錄的旗標，問診仍需確認")}</p>` : ""}
      ${v.unknownDate.length ? `<p class="cb-source">${label("Verify visit dates", "先確認就診日期")} · ${v.unknownDate.length} ${label("undated records retained in history", "筆無有效日期，保留於歷程")}</p>` : ""}
    </div>`;
    const objective = `<dl>${row("Objective findings", "客觀檢查原文",n.objective,src)}${row("Tongue body", "舌質",n.tongueBody,src)}${row("Tongue coating", "舌苔",n.tongueCoating,src)}${row("Pulse", "脈象",n.pulse,src)}${row("Vital signs", "生命徵象",n.vitals,src)}</dl>${o.examView && v.last ? o.examView(v.last) : ""}`;
    const background = `<dl>${row("History of present illness","現病史",c.historyPresent,current)}${row("Past medical history","既往史",c.pastHistory,current)}${row("Goals","就診目標",c.goals,current)}${row("Medication text","目前用藥原文",c.currentMeds,current)}</dl>`;
    const originalVisits = [...v.history, ...v.unknownDate];
    return `<div class="clinical-brief" data-cb-mode="${esc(o.mode || "both")}" data-cb-depth="quick">
      ${safety}
      ${acupunctureHtml(v.acupuncture,P,o)}
      <div class="cb-reading-modes" role="group" aria-label="Reading depth 閱讀層級">
        <button type="button" class="ghost" data-cb-set="quick" aria-pressed="true">${label("Quick Brief", "快速重點")}</button>
        <button type="button" class="ghost" data-cb-set="clinical" aria-pressed="false">${label("Clinical Brief", "臨床摘要")}</button>
        <button type="button" class="ghost" data-cb-set="full" aria-pressed="false">${label("Full Record", "完整紀錄")}</button>
      </div>
      ${section("01","Clinical highlights","病例重點",`<dl>${row("Chief complaint","主訴",c.chiefComplaint,current)}${row("Latest symptoms","最近症狀",n.subjective,src)}${quick?.symptoms?.scores.length ? `<div class="cb-row" data-cb-quick><dt>${label("Recent scores", "最近分數")}</dt><dd>${esc(quick.symptoms.scores.join(" · "))}</dd></div>` : ""}</dl><div data-cb-extra><dl>${row("Recorded assessment","原記評估",n.assessment,src)}${row("Recorded outcome","原記治療反應",n.outcomes,src)}${metricRows}</dl>${o.prepostView && v.last ? o.prepostView(v.last) : ""}</div>`)}
      <div class="cb-diagnoses" data-cb-extra>
        ${section("02","Biomedical diagnosis","西醫診斷",row("Recorded diagnosis","原記診斷",c.westernConditions,current) || row("Visit diagnosis links","就診診斷連結",n.westernConditionLinks,src) ? `<dl>${row("Recorded diagnosis","原記診斷",c.westernConditions,current)}${row("Visit diagnosis links","就診診斷連結",n.westernConditionLinks,src)}</dl>` : "")}
        ${section("03","TCM diagnosis","中醫診斷與辨證",[c.easternDiseases,c.tcmPatterns,n.tcmPattern,n.tcmPatternSelections,n.treatmentPrinciple].some(has) ? `<dl>${row("TCM disease","中醫病名",c.easternDiseases,current)}${row("Working pattern","病例證型",c.tcmPatterns,current)}${row("Visit pattern","就診辨證",n.tcmPattern || n.tcmPatternSelections,src)}${row("Treatment principle","治則",n.treatmentPrinciple,src)}</dl>` : "")}
      </div>
      ${section("04","Latest herbal record","最近中藥紀錄",herbalRecord(v.rx) + herbalRecord(v.unverifiedRx,true))}
      ${section("05","Today's focus","本次重點與問診",`<dl>${row("Recorded follow-up","原記追蹤事項",n.followUp,src)}</dl>${otherAsks.length ? `<p class="cb-source">${label("Existing rule-based prompts — verify before use", "既有規則提示，使用前請核對")}</p>${list(otherAsks)}` : !n.followUp && !asks.length ? `<p class="cb-empty">${label("No follow-up questions recorded","未記載追蹤問題")}</p>` : ""}`)}
      <div data-cb-extra>
        ${section("06","History & examination","病史與檢查",background + objective)}
        ${v.last && (n.plan || n.advice || n.ifIneffectivePlan) ? `<details class="cb-full"><summary>${label("Prior plan and advice", "前次計畫與醫囑")}</summary><dl>${row("Plan","原記計畫",n.plan,src)}${row("Advice","原記醫囑",n.advice,src)}${row("If ineffective","若無效原記備案",n.ifIneffectivePlan,src)}</dl></details>` : ""}
        <p class="cb-language-note">${label("Original clinical text preserved · translations shown when verified", "保留臨床原文；缺可靠對照時不補譯")}</p>
      </div>
      <div data-cb-record>
        ${section("07","Visit records and reasoning","就診原文與推理",originalVisits.length ? originalVisits.map((visit)=>`<div class="cb-record-visit"><h5>${esc(source(visit,P) || "Undated · 未填日期")}</h5>${fullSource(visit)}</div>`).join("") : "")}
      </div>
    </div>`;
  }

  if (root.document) root.document.addEventListener("click", (event) => {
    const button = event.target.closest?.("button[data-cb-set]");
    const brief = button?.closest(".clinical-brief");
    if (!brief) return;
    brief.dataset.cbDepth = button.dataset.cbSet;
    brief.querySelectorAll("[data-cb-set]").forEach((control) => control.setAttribute("aria-pressed", String(control === button)));
  });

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
  const api = {build,render,acupunctureHtml,fullSource,label,reviewSchedule,resolveScheduleRows};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.AcuTingClinicalBriefUI = api;
})(typeof window !== "undefined" ? window : globalThis);
