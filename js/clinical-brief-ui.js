/* Read-only clinical presentation shared by Cases, Patients and PreShift.
 * No persistence, inference, translation or medical matching rules live here. */
(function (root) {
  "use strict";
  const acuSets = typeof module === "object" && module.exports ? require("./acu-sets.js") : root.AcuTingAcuSets;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const arr = (v) => Array.isArray(v) ? v : [];
  const has = (v) => v !== null && v !== undefined && v !== "" && (typeof v !== "string" || v.trim() !== "") && (!Array.isArray(v) || v.length > 0);
  const text = (v) => Array.isArray(v) ? v.map(text).join(" · ") : v && typeof v === "object" ? JSON.stringify(v, null, 2) : String(v ?? "");
  const label = (en, zh) => `<span class="cb-en" lang="en">${esc(en)}</span><span class="cb-zh" lang="zh-Hant">${esc(zh)}</span>`;
  const languageKey = "acuting-clinical-label-language";
  function labelMode() {
    try {
      const value = root.localStorage.getItem(languageKey);
      return value === "en" || value === "zh" ? value : "both";
    } catch (_) {
      return "both";
    }
  }
  function languageControl(mode) {
    return `<label class="ps-language">Labels · 標題<select data-cb-language>
      <option value="both"${mode === "both" ? " selected" : ""}>EN + 繁中</option>
      <option value="en"${mode === "en" ? " selected" : ""}>English</option>
      <option value="zh"${mode === "zh" ? " selected" : ""}>繁體中文</option>
    </select></label>`;
  }
  const source = (n, P) => n ? [n.visitDate, P.splitSupervisorField(n.referralOrSupervisorQuestion).provider].filter(Boolean).join(" · ") : "";
  const sources = {
    recorded: ["Original Record", "原始醫師紀錄"],
    ai_learning: ["AI Clinical Reasoning", "AI 學習性分析"],
    preceptor_teaching: ["Preceptor Teaching", "督導醫師教學"],
    student_observation: ["Student Observation", "學生觀察"],
    knowledge_reference: ["Knowledge Reference", "知識卡"],
    verification_needed: ["Needs Verification", "待確認"],
  };
  const sourceTag = (kind) => `<span class="cb-provenance" data-source="${esc(kind)}">${label(...sources[kind])}</span>`;
  const hasRecordedPattern = (n) => has(n.tcmPattern) || arr(n.tcmPatternSelections).length > 0;
  const isTcmLearning = (entry) => entry.source === "ai_learning" && entry.section.startsWith("tcm.");
  const isReasoning = (entry) => ["tcm.pathogenesis", "tcm.principle"].includes(entry.section);
  function isVisitDate(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const day = new Date(`${date}T00:00:00Z`);
    return Number.isFinite(+day) && day.toISOString().slice(0,10) === date;
  }
  function latestRecordedDate(cases, upTo) {
    let latest = "";
    for (const item of cases) {
      for (const note of arr(item.soapNotes)) {
        const date = note?.visitDate;
        if (isVisitDate(date) && date <= upTo && date > latest) latest = date;
      }
    }
    return latest;
  }
  function build(item, opts, P) {
    const o = opts || {}, date = o.date;
    const valid = (n) => isVisitDate(n.visitDate);
    const all = arr(item.soapNotes).filter(Boolean);
    const history = all.filter((n) => valid(n) && (!date || (o.before ? n.visitDate < date : n.visitDate <= date)))
      .slice().sort((a,b) => b.visitDate.localeCompare(a.visitDate) || Number(b.visitNumber || 0)-Number(a.visitNumber || 0) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    const scoped = {...item, soapNotes: history};
    const summary = P.summarizeCase(scoped, {...o.summaryOptions, today: date});
    const last = P.lastNoteOf(scoped);
    const acupuncture = history.find((n) => has(n.pointsUsed)) || history.find((n) => arr(n.acupointLinks).length) || null;
    const tcm = history.find(hasRecordedPattern) || null;
    const reasoning = history.find((n) => has(n.treatmentPrinciple) || has(n.pathomechanism)) || null;
    const rxHistory = history.filter((n) => has(n.formulaHerbs) || arr(n.formulaLinks).length || arr(n.herbLinks).length);
    const unconfirmed = (n) => o.unconfirmedRx?.(n.formulaHerbs || "");
    const rx = rxHistory.find((n) => !unconfirmed(n)) || null;
    const unverifiedRx = rxHistory[0] && unconfirmed(rxHistory[0]) ? rxHistory[0] : null;
    // D39: this is a read-only presentation input. The storage adapter will
    // come from the clinical data layer. Keep each learning bundle on its SOAP.
    const learningByVisit = new Map();
    if (o.forNote) {
      for (const visit of history) {
        if (!visit.id || !item.id) continue;
        const learning = o.forNote(visit.id)?.learning;
        if (learning?.caseId !== item.id || learning.visitDate !== visit.visitDate) continue;
        learningByVisit.set(visit, arr(learning.items).filter((entry) =>
          entry && typeof entry.section === "string" && entry.source !== "recorded" && Object.hasOwn(sources, entry.source) &&
          (entry.source !== "preceptor_teaching" || (entry.by && entry.date && ["quote", "paraphrase"].includes(entry.mode)))));
      }
    }
    const tcmLearningVisit = history.find((visit) => arr(learningByVisit.get(visit)).some(isTcmLearning));
    return {item, history, last, tcm, reasoning, acupuncture, rx, unverifiedRx, summary, learningByVisit, tcmLearningVisit,
      unknownDate: all.filter((n) => !valid(n)), dayVisits: all.filter((n) => valid(n) && n.visitDate === date),
      date, before: !!o.before, P};
  }
  const row = (en, zh, value, src, extra) => has(value) ? `<div class="cb-row"${extra ? " data-cb-extra" : ""}><dt>${label(en,zh)}</dt><dd><div class="cb-original">${esc(text(value))}</div>${src ? `<small class="cb-source">${esc(src)}</small>` : ""}</dd></div>` : "";
  const section = (en,zh,body) => body ? `<section class="cb-section"><h4>${label(en,zh)}</h4>${body}</section>` : "";
  const list = (items) => items.length ? `<ul class="cb-guidance">${items.map((a) => `<li class="${a.level === "high" || a.level === "flag" || a.kind === "ask_meds" ? "cb-verify" : ""}"><strong>${a.level === "high" || a.level === "flag" || a.kind === "ask_meds" ? label("Verify", "先確認") : label("Source note", "來源提醒")}</strong><div class="cb-original">${esc(a.text || a.label)}</div><small class="cb-source">${esc(a.source || "")}${a.snippet ? ` · ${esc(a.snippet)}` : ""}${a.family ? " · 可能是家人的病，請核對" : a.negated ? " · 可能是否定句，請核對" : ""}</small></li>`).join("")}</ul>` : "";
  function fullSource(note) {
    if (!note) return "";
    return `<details class="cb-full" data-cb-original><summary>${label("Complete source record", "完整原始紀錄")}</summary><p class="cb-source">${label("Original fields, unchanged", "原始欄位，未改寫")}</p><dl>${Object.entries(note).filter(([,v]) => has(v)).map(([k,v]) => row(k,"",v && typeof v === "object" ? JSON.stringify(v,null,2) : v)).join("")}</dl></details>`;
  }
  const pending = () => label("Translation pending", "翻譯待補");
  function bilingualText(value) {
    const { en, zh } = value;
    if (has(en) && has(zh)) {
      return `<div class="cb-bilingual cb-original">${label(en, zh)}</div>`;
    }
    if (!has(en) && !has(zh)) return "";
    const available = has(en) ? "en" : "zh";
    return `<div class="cb-original" lang="${available === "en" ? "en" : "zh-Hant"}">${esc(value[available])}</div>
      <small class="cb-source" data-available-language="${available}">${pending()}</small>`;
  }
  const reviews = {unreviewed: ["Unreviewed", "尚未審閱"], reviewed: ["Reviewed", "已審閱"],
    confirmed_by_preceptor: ["Confirmed by preceptor", "督導已確認"]};
  const supports = {supported: ["Supported by available findings", "有現有發現支持"], possible: ["Possible", "可能"],
    insufficient: ["Insufficient evidence", "證據不足"]};
  const roles = {possible_primary: ["Possible primary pattern", "可能主證"], possible_secondary: ["Possible secondary pattern", "可能兼證"]};
  const learningTitles = {
    "tcm.disease": ["TCM disease", "中醫病名"], "tcm.eight_principles": ["Eight principles", "八綱"],
    "tcm.zang_fu": ["Zang-fu", "臟腑"], "tcm.channel": ["Channels", "經絡"],
    "tcm.qi_blood_fluids": ["Qi, blood & fluids", "氣血津液"], "tcm.root_branch": ["Root & branch", "本標辨證"],
    "tcm.pathogenesis": ["Pathogenesis", "病機"], "tcm.differential": ["Differential", "辨證鑑別"],
    "tcm.tongue_pulse": ["Tongue & pulse reasoning", "舌脈辨析"], "tcm.principle": ["Treatment principle", "治則分析"],
    "acu.overall": ["Overall acupuncture rationale", "整體配穴解析"], "acu.safety": ["Acupuncture safety review", "針灸安全複習"],
    "acu.set": ["Set rationale", "逐組配穴解析"], "herb.formula": ["Herbal rationale", "方證方義"], "herb.safety": ["Herbal safety review", "方藥安全複習"],
    "bio.differential": ["Biomedical differential", "西醫鑑別"], "bio.red_flag": ["Red flag to verify", "待查證紅旗"],
    "ask.must": ["Priority question", "必問"], "ask.if_time": ["If time allows", "有時間再問"], "ask.preceptor": ["Ask preceptor", "請教督導"],
    verify: ["Verify source", "核對原文"],
  };
  function learningEntry(entry, compact = false) {
    const title = learningTitles[entry.section];
    const review = entry.source === "ai_learning" ? reviews[entry.review || "unreviewed"] : null;
    const verified = supports[entry.support];
    const role = roles[entry.role];
    const evidence = [
      ["for", "Supporting findings", "支持依據"],
      ["against", "Findings against", "反對依據"],
      ["missing", "Missing information", "缺少資料"],
    ].map(([key, en, zh]) => arr(entry[key]).length
      ? `<div><dt>${label(en, zh)}</dt><dd><ul>${arr(entry[key]).map((e) =>
        `<li>${bilingualText(e)}${e.cite ? `<small class="cb-source">${esc(e.cite)}</small>` : ""}</li>`).join("")}</ul></dd></div>`
      : "").join("");
    return `<article class="cb-learning-entry">
      <div class="cb-metadata">${sourceTag(entry.source)}
        ${[entry.by || entry.author, entry.date || entry.createdAt].filter(has).map((value) => `<span>${esc(value)}</span>`).join("")}
        ${entry.mode === "quote" ? label("Direct quote", "直接引述") : entry.mode === "paraphrase" ? label("Paraphrase", "轉述") : ""}
        ${review ? `<span>${label(...review)}</span>` : ""}
      </div>
      ${title && !compact ? `<h5>${label(...title)}${entry.section === "acu.set" && Number.isInteger(entry.setIndex) ? ` · ${esc(entry.setIndex)}` : ""}</h5>` : ""}
      ${role || verified ? `<p class="cb-source">${role ? label(...role) : ""}${role && verified ? " · " : ""}${verified ? label(...verified) : ""}</p>` : ""}
      ${bilingualText(entry)}
      ${entry.field || entry.purpose ? `<p class="cb-source">${esc(entry.field || entry.purpose)}</p>` : ""}
      ${entry.patternId || arr(entry.refs).length ? `<p class="cb-source">${label("Knowledge references", "知識卡參照")} · ${esc([entry.patternId, ...arr(entry.refs)].filter(Boolean).join(" · "))}</p>` : ""}
      ${evidence ? `<details class="cb-full"><summary>${label("Pattern evidence", "辨證依據")}</summary><dl class="cb-evidence">${evidence}</dl></details>` : ""}
    </article>`;
  }

  function tcmHtml(v, o) {
    const n = v.tcm || {}, c = v.item, dated = source(v.tcm, v.P);
    const stored = [
      row("Recorded pattern", "原記辨證", n.tcmPattern),
      row("Recorded pattern references", "原記證型對照", arr(n.tcmPatternSelections).map((p) => o.patternName?.(p.patternId) || p.patternId).filter(Boolean)),
    ].join("");
    const context = row("Case-level TCM disease", "病例中醫病名", c.easternDiseases) +
      row("Case-level pattern", "病例證型", c.tcmPatterns);
    const learning = arr(v.learningByVisit.get(v.tcmLearningVisit)).filter((e) => isTcmLearning(e) && !isReasoning(e));
    const candidates = learning.filter((e) => e.section === "tcm.candidate");
    const detail = learning.filter((e) => e.section !== "tcm.candidate");
    return `<section class="cb-section cb-tcm" aria-label="TCM diagnosis 中醫辨證">
      <h4>${label("TCM diagnosis", "中醫辨證")}</h4>
      ${stored ? `<div class="cb-metadata">${sourceTag("recorded")} <span>${esc(dated)}</span></div><dl>${stored}</dl>` :
        `<p class="cb-empty">${label("No dated TCM diagnosis fields documented", "有日期的就診未記載中醫辨證欄位")}</p>`}
      ${context ? `<dl class="cb-case-context">${context}</dl>` : ""}
      ${learning.length ? `<div class="cb-tcm-learning"><h5>${label("AI deep differentiation", "AI 深度辨證")}</h5>
        <p class="cb-source">${esc(source(v.tcmLearningVisit, v.P))} · ${label("For clinical learning", "供臨床學習")}</p>
        ${candidates.map((e) => learningEntry(e, true)).join("")}
        ${detail.length ? `<details class="cb-full"><summary>${label("Root & branch and differentiation", "本標與鑑別")}</summary>${detail.map((e) => learningEntry(e)).join("")}</details>` : ""}
      </div>` : ""}
    </section>`;
  }
  function reasoningHtml(v) {
    const reason = v.reasoning || {}, last = v.last || {};
    const clinical = row("Treatment principle", "原記治則", reason.treatmentPrinciple) +
      row("Pathogenesis", "原記病機", reason.pathomechanism);
    const plan = row("Plan", "原記計畫", last.plan) + row("Advice", "原記醫囑", last.advice) +
      row("If ineffective", "若無效原記備案", last.ifIneffectivePlan);
    const learning = arr(v.learningByVisit.get(v.tcmLearningVisit)).filter((e) => isTcmLearning(e) && isReasoning(e));
    return section("Treatment reasoning", "治療思路",
      (clinical ? `<div class="cb-metadata">${sourceTag("recorded")} <span>${esc(source(v.reasoning, v.P))}</span></div><dl>${clinical}</dl>` :
        `<p class="cb-empty">${label("Treatment principle not documented", "未記載原始治則")}</p>`) +
      (plan ? `<details class="cb-full"><summary>${label("Documented plan & advice", "原記計畫與醫囑")}</summary><div class="cb-metadata">${sourceTag("recorded")} <span>${esc(source(v.last, v.P))}</span></div><dl>${plan}</dl></details>` : "") +
      (learning.length ? `<details class="cb-full"><summary>${label("AI treatment reasoning for study", "AI 治療思路（學習）")}</summary><p class="cb-source">${esc(source(v.tcmLearningVisit, v.P))}</p>${learning.map((entry) => learningEntry(entry)).join("")}</details>` : ""));
  }
  function acupunctureHtml(note, P, options = {}) {
    const values = has(note?.pointsUsed) ? String(note.pointsUsed) : "";
    const parsed = values ? acuSets?.parse(values, options.acuPointOptions?.()) : null;
    const sets = parsed?.sets || [];
    const pointRow = (point) => {
      const name = !/[一-鿿]/.test(point.raw) && point.mapped ? point.nameZh : "";
      const side = { L: ["Left", "左"], R: ["Right", "右"], B: ["Bilateral", "雙側"] }[point.side];
      const display = point.mapped
        ? `<a class="note-term-link" href="#point/${esc(encodeURIComponent(point.code))}" title="${esc(point.code)}">${esc(point.raw)}${name ? ` <span lang="zh-Hant">${esc(name)}</span>` : ""}</a>`
        : `<span class="cb-original">${esc(point.raw)}</span>`;
      return `<li class="cb-point${point.mapped ? " is-mapped" : ""}"><span>${display}</span><small>${
        side ? label(...side) : point.mapped ? label("Side not recorded", "側別未記載") : label("See original", "側別見原文")
      }</small></li>`;
    };
    const points = sets.map((set) => {
      const heading = set.index ? label(`Set ${set.index}`, `第 ${set.index} 組`) : label("Ungrouped in record", "原記未分組");
      const timing = set.index && (set.minutes !== null ? label(`${set.minutes} min`, `${set.minutes} 分鐘`) : label("Duration not documented", "留針時間未記載"));
      const rationale = set.index && sets.filter((other) => other.index === set.index).length === 1
        ? arr(options.acuLearning).filter((e) => e.section === "acu.set" && e.setIndex === set.index) : [];
      return `<section class="cb-acu-set"><h5>${heading} ${timing ? `<small>${timing}</small>` : ""}</h5>
        ${set.items.length ? `<ul class="cb-point-list">${set.items.map(pointRow).join("")}</ul>` : `<p class="cb-empty">${label("No points listed in this set", "此組未列穴位")}</p>`}
        ${rationale.length ? `<details class="cb-full"><summary>${label("Set rationale", "本組配穴解析")}</summary>${rationale.map((e) => learningEntry(e, true)).join("")}</details>` : ""}
      </section>`;
    }).join("");
    const detail = note ? [
      row("Technique", "手法", note.technique), row("Retention (minutes)", "留針（分鐘）", note.retentionMinutes),
      row("Needle count", "針數", note.needleCount), row("Recorded depth", "原記刺深", note.needleDepthText),
      row("Stimulation", "刺激", note.needleStimulation), row("Deqi", "得氣", note.deqiResponse),
      row("Recorded modalities & parameters", "原記外治與參數", note.modalities),
      row("Documented modalities", "原記外治項目", note.modalitiesPerformed), row("Recorded response", "原記反應", note.outcomes),
    ].join("") : "";
    return `<section class="cb-acupuncture cb-section" tabindex="-1" aria-label="Latest acupuncture 最近針灸用穴">
      <h4>${label("Latest acupuncture", "最近針灸用穴")}</h4>
      ${values ? `<div class="cb-metadata">${sourceTag("recorded")} <span>${esc(source(note,P))}</span>${options.prior ? label("Prior visit treatment", "前次實際治療") : ""}</div>
        ${options.showPrinciple ? `<dl>${row("Treatment principle for this visit", "該次原記治則",note.treatmentPrinciple)}</dl>` : ""}
        <div class="cb-acupuncture-points">${points || `<div class="cb-original">${esc(values)}</div>`}</div>
        <details class="cb-full" data-cb-original><summary>${label("Original point and technique record", "穴位與手法原文")}</summary><dl>${row("Recorded points", "用穴原文", values)}${detail}</dl></details>`
        : `<p class="cb-empty">${label("No dated acupuncture points documented", "未記載有日期的針灸用穴")}</p>
          ${arr(note?.acupointLinks).length ? `<dl>${row("Linked references only", "僅有穴位連結可核對",note.acupointLinks,source(note,P))}</dl>` : ""}
          ${detail ? `<details class="cb-full"><summary>${label("Treatment details", "治療欄位")}</summary><dl>${detail}</dl></details>` : ""}`}
    </section>`;
  }

  function deeperLearning(v) {
    return v.history.map((visit) => {
      const sets = visit === v.acupuncture && has(visit.pointsUsed) ? (acuSets?.parse(visit.pointsUsed).sets || []) : [];
      const entries = arr(v.learningByVisit.get(visit)).filter((e) =>
        !(visit === v.tcmLearningVisit && isTcmLearning(e)) &&
        !(visit === v.last && ["ask.must","ask.if_time","ask.preceptor"].includes(e.section)) &&
        !(e.section === "acu.set" && sets.filter((set) => set.index > 0 && set.index === e.setIndex).length === 1));
      return entries.length ? `<details class="cb-full"><summary>${label("Visit learning", "就診學習")}${esc(source(visit, v.P))}</summary>${entries.map((e) => learningEntry(e)).join("")}</details>` : "";
    }).join("");
  }

  function render(v, options) {
    const o = options || {}, c = v.item, n = v.last || {}, s = v.summary, D = s.drafts, P = v.P;
    const src = source(v.last,P), current = "Current case record · 目前病例欄位（非歷史快照）";
    const metricRows = arr(n.outcomeMetrics).filter((m) => has(m.valueNumber)).map((m) => row(o.metricLabel ? o.metricLabel(m.metricId) : m.metricId,"",[m.valueNumber,m.unit].filter(has).join(" "),src)).join("");
    const herbalRecord = (visit, unverified = false) => visit ? `<div class="cb-herbal-record"><div class="cb-metadata">${sourceTag(unverified ? "verification_needed" : "recorded")} <span>${esc(source(visit,P))}</span></div><dl>${row("Recorded prescription", "原記方藥",visit.formulaHerbs || [...arr(visit.formulaLinks),...arr(visit.herbLinks)])}</dl><p class="cb-source">${unverified ? label("Issuance unverified", "是否開立未核實") : label("Historical record · Current use unknown", "歷史記錄 · 目前是否服用未確認")}</p></div>` : "";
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
    const objective = row("Objective findings", "客觀檢查原文",n.objective,src) + row("Tongue body", "舌質",n.tongueBody,src) +
      row("Tongue coating", "舌苔",n.tongueCoating,src) + row("Pulse", "脈象",n.pulse,src) + row("Vital signs", "生命徵象",n.vitals,src);
    const background = row("History of present illness","現病史",c.historyPresent,current) + row("Past medical history","既往史",c.pastHistory,current) +
      row("Goals","就診目標",c.goals,current) + row("Medication text","目前用藥原文",c.currentMeds,current);
    const originalVisits = [...v.history, ...v.unknownDate];
    const biomedical = row("Case diagnoses","病例西醫診斷",c.westernConditions,current) +
      row("Visit diagnosis links","就診診斷連結",n.westernConditionLinks,src);
    const assessment = has(n.assessment) ? `<details class="cb-full"><summary>${label("Original SOAP assessment", "原記 SOAP 評估")}</summary>
      <div class="cb-metadata">${sourceTag("recorded")} <span>${esc(src)}</span></div><p class="cb-original">${esc(n.assessment)}</p></details>` : "";
    const interview = arr(v.learningByVisit.get(v.last)).filter((e) => ["ask.must", "ask.if_time", "ask.preceptor"].includes(e.section));
    const priorityQuestions = interview.filter((e) => e.section === "ask.must");
    const optionalQuestions = interview.filter((e) => e.section !== "ask.must");
    const recordedQuestions = row("Recorded follow-up","原記追蹤事項",n.followUp,src) +
      row("Recorded question for the preceptor", "原記督導問題", P.splitSupervisorField(n.referralOrSupervisorQuestion).question, src);
    const followup = (recordedQuestions ? `<dl>${recordedQuestions}</dl>` : "") +
      priorityQuestions.map((e) => learningEntry(e)).join("") +
      (otherAsks.length ? `<p class="cb-source">${label("Rule-based prompts · Verify in interview", "系統規則提示 · 問診時核對")}</p>${list(otherAsks)}` : "") +
      (optionalQuestions.length ? `<details class="cb-full"><summary>${label("Additional questions", "其他問診與督導問題")}</summary>${optionalQuestions.map((e) => learningEntry(e)).join("")}</details>` : "");
    const learning = o.includeLearning === false ? "" : deeperLearning(v);
    return `<div class="clinical-brief" data-cb-mode="${esc(o.mode || labelMode())}" data-cb-depth="quick">
      ${safety}
      ${section("Clinical highlights","病例重點",`<dl>${row("Chief complaint","主訴",c.chiefComplaint,current)}${row("Latest symptoms","最近症狀",n.subjective,src)}${quick?.symptoms?.scores.length ? `<div class="cb-row"><dt>${label("Recent scores", "最近分數")}</dt><dd>${esc(quick.symptoms.scores.join(" · "))}</dd></div>` : ""}${row("Recorded outcome","原記治療反應",n.outcomes,src)}${metricRows}</dl><div data-cb-extra>${o.prepostView && v.last ? o.prepostView(v.last) : ""}</div>`)}
      <div class="cb-tcm-core">
        ${tcmHtml(v,o)}
        ${acupunctureHtml(v.acupuncture,P,{ ...o, prior: v.before, showPrinciple: v.acupuncture !== v.reasoning, acuLearning: v.learningByVisit.get(v.acupuncture) })}
      </div>
      ${reasoningHtml(v)}
      ${section("Latest herbal record","最近中藥紀錄",herbalRecord(v.rx) + herbalRecord(v.unverifiedRx,true))}
      ${section("Biomedical diagnosis","西醫診斷",
        (biomedical ? `<dl>${biomedical}</dl>` : `<p class="cb-empty">${label("No structured biomedical diagnosis documented", "未記載結構化西醫診斷")}</p>`) + assessment)}
      ${section("Follow-up & interview","追蹤與問診",followup)}
      <div class="cb-reading-modes" role="group" aria-label="Reading depth 閱讀層級">
        <button type="button" class="ghost" data-cb-set="quick" aria-pressed="true">${label("Quick Brief", "快速重點")}</button>
        <button type="button" class="ghost" data-cb-set="clinical" aria-pressed="false">${label("Clinical Brief", "臨床摘要")}</button>
        ${o.fullRecordAction || `<button type="button" class="ghost" data-cb-set="full" aria-pressed="false">${label("Full Record", "完整紀錄")}</button>`}
      </div>
      <div data-cb-extra>
        ${section("History & examination","病史與檢查",(background || objective ? `<dl>${background}${objective}</dl>` : "") + (o.examView && v.last ? o.examView(v.last) : ""))}
        <p class="cb-language-note">${label("Original clinical text preserved · translations shown when verified", "保留臨床原文；缺可靠對照時不補譯")}</p>
      </div>
      <div data-cb-record>
        ${o.includeHistory !== false ? section("Visit records","就診原文",originalVisits.map((visit)=>`<div class="cb-record-visit"><h5>${esc(source(visit,P) || "Undated · 未填日期")}</h5>${fullSource(visit)}</div>`).join("")) : ""}
        ${o.includeLearning !== false ? section("Clinical learning","臨床學習",learning) : ""}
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
  if (root.document) root.document.addEventListener("change", (event) => {
    const select = event.target.closest?.("select[data-cb-language]");
    if (!select) return;
    const mode = select.value;
    try { root.localStorage.setItem(languageKey, mode); } catch (_) { /* presentation preference */ }
    root.document.querySelectorAll("[data-cb-mode]").forEach((element) => { element.dataset.cbMode = mode; });
    root.document.querySelectorAll("select[data-cb-language]").forEach((element) => { element.value = mode; });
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
  const api = {build,render,acupunctureHtml,fullSource,deeperLearning,label,labelMode,languageControl,latestRecordedDate,reviewSchedule,resolveScheduleRows};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.AcuTingClinicalBriefUI = api;
})(typeof window !== "undefined" ? window : globalThis);
