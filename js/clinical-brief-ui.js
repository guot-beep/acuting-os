/* Read-only clinical presentation shared by Cases, Patients and PreShift.
 * No persistence, inference, translation or medical matching rules live here. */
(function (root) {
  "use strict";
  const acuSets = typeof module === "object" && module.exports ? require("./acu-sets.js") : root.AcuTingAcuSets;
  const {isVisitDate, latestRecordedDate} = typeof module === "object" && module.exports ? require("./case-search.js") : root.AcuTingCaseSearch;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const arr = (v) => Array.isArray(v) ? v : [];
  const has = (v) => v !== null && v !== undefined && v !== "" && (typeof v !== "string" || v.trim() !== "") && (!Array.isArray(v) || v.length > 0);
  const text = (v) => Array.isArray(v) ? v.map(text).join(" · ") : v && typeof v === "object" ? JSON.stringify(v, null, 2) : String(v ?? "");
  const label = (en, zh) => `<span class="cb-en" lang="en">${esc(en)}</span><span class="cb-zh" lang="zh-Hant">${esc(zh)}</span>`;
  const languageKey = "acuting-clinical-label-language";
  function labelMode() {
    if (root.document?.body?.dataset?.contentMode === "english") return "en";
    try {
      const value = root.localStorage.getItem(languageKey);
      return value === "en" || value === "zh" ? value : "both";
    } catch (_) {
      return "both";
    }
  }
  // Global EN is a display override. Restore the saved clinical preference on return.
  function syncLabels() {
    const mode = labelMode();
    root.document.querySelectorAll("[data-cb-mode]").forEach(el => { el.dataset.cbMode = mode; });
    root.document.querySelectorAll("select[data-cb-language]").forEach(el => {
      el.value = mode;
      el.disabled = root.document.body.dataset.contentMode === "english";
    });
  }
  root.document?.addEventListener("acuting:content-mode", syncLabels);
  function languageControl(mode) {
    return `<label class="ps-language">語言 Language<select data-cb-language${root.document?.body?.dataset?.contentMode === "english" ? " disabled" : ""}>
      <option value="both"${mode === "both" ? " selected" : ""}>EN + 繁中</option>
      <option value="en"${mode === "en" ? " selected" : ""}>English</option>
      <option value="zh"${mode === "zh" ? " selected" : ""}>繁體中文</option>
    </select></label>`;
  }
  const source = (n, P) => n ? [n.visitDate, P.splitSupervisorField(n.referralOrSupervisorQuestion).provider].filter(Boolean).join(" · ") : "";
  const sources = {
    recorded: ["Record", "原記"],
    ai_learning: ["AI learning", "AI 學習"],
    preceptor_teaching: ["Teaching", "督導教學"],
    student_observation: ["Student Observation", "學生觀察"],
    knowledge_reference: ["Knowledge Reference", "知識卡"],
    verification_needed: ["Needs Verification", "待確認"],
  };
  const sourceTag = (kind) => `<span class="cb-provenance" data-source="${esc(kind)}">${label(...sources[kind])}</span>`;
  const hasRecordedPattern = (n) => has(n.tcmPattern) || arr(n.tcmPatternSelections).length > 0;
  const isTcmLearning = (entry) => entry.source === "ai_learning" && entry.section.startsWith("tcm.");
  const isReasoning = (entry) => ["tcm.pathogenesis", "tcm.principle"].includes(entry.section);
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
  const row = (en, zh, value) => has(value) ? `<div class="cb-row"><dt>${label(en,zh)}</dt><dd><div class="cb-original">${esc(text(value))}</div></dd></div>` : "";
  const dateMark = (note) => note?.visitDate ? `<time class="cb-date" datetime="${esc(note.visitDate)}">${esc(note.visitDate)}</time>` : "";
  const treatmentVisit = (note, P, stamp = dateMark) => {
    if (!note) return "";
    const provider = P?.splitSupervisorField?.(note.referralOrSupervisorQuestion)?.provider;
    return `${stamp(note)}${provider ? `<span class="cb-treatment-provider">${esc(provider)}</span>` : ""}`;
  };
  const section = (en, zh, body, stamp = "") => body || stamp ? `<section class="cb-section"><h4>${label(en,zh)}${stamp}</h4>${body}</section>` : "";
  const uniqueValues = (value, against) => arr(value).filter((item) =>
    !arr(against).some((other) => text(other).trim() === text(item).trim()));
  const sameText = (a, b) => has(a) && text(a).trim() === text(b).trim();
  function readingMetadata(segment) {
    const cpt = /^CPT\s*[:：]?\s*\d{5}(?:\s*[x×]\s*\d+)?(?:\s*[,，/+&]\s*\d{5}(?:\s*[x×]\s*\d+)?)*\.?$/i;
    if (cpt.test(segment)) return { kind: "billing", value: segment };
    const match = /^(provider|visit\s+type|location)\s*[:：]\s*(.+)$/i.exec(segment);
    if (!match) return null;
    const field = match[1].toLowerCase().replace(/\s+/g, " ");
    const value = match[2].trim();
    // A source field with extra prose, punctuation or numbers is ambiguous.
    const plain = value.replace(/\b(?:dr|mr|mrs|ms)\.\s+/gi, "").replace(/(?:^|\s)\p{Lu}\.(?=\s|$)/gu, " ").replace(/\.$/, "");
    if (!plain || plain.length > 80 || !/^[\p{L}\p{M}'’() /-]+$/u.test(plain) ||
      /\b(?:reports?|recommended|pain|numbness|reassess(?:ed)?|prescribed|denies|administered)\b/i.test(plain)) return null;
    return { kind: field, value };
  }

  function readingProjection(value) {
    const original = typeof value === "string" ? value : "";
    const visible = [];
    const metadata = [];
    const seen = new Set();
    const duplicateLines = [];
    for (const raw of original.split(/\r?\n/)) {
      // Keep the original delimiters inside the clinical remainder.
      const parts = raw.split(/(\s+·\s+)/);
      const segments = parts.filter((_, i) => i % 2 === 0).map((part) => readingMetadata(part.trim()));
      if (segments.every(Boolean)) { metadata.push(...segments); continue; }
      const keep = (part) => !part || part.kind === "billing";
      const first = segments.findIndex(keep);
      const last = segments.findLastIndex(keep);
      metadata.push(...segments.slice(0, first), ...segments.slice(last + 1));
      const content = parts.slice(first * 2, last * 2 + 1).join("");
      if (content.trim().length >= 12 && seen.has(content)) { duplicateLines.push(content); continue; }
      seen.add(content);
      visible.push(content);
    }
    return {text: metadata.length || duplicateLines.length ? visible.join("\n").trim() : original, metadata, duplicateLines};
  }

  function herbalReading(value) {
    if (typeof value !== "string") return value;
    // Keep clinical text around a self-contained billing notice.
    const herbalBilling = String.raw`(?:CPT\s*[:：]?\s*\d{4,5}(?:\s+Herbal Medicine(?:\s+billed)?)?|Herbal Medicine\s+billed|Billing\s*[:：]\s*\d{4,5})`;
    const inlineBilling = new RegExp(`[ \\t]*\\(${herbalBilling}\\)`, "gi");
    const wholeLineBilling = new RegExp(`^${herbalBilling}[.:：]?$`, "i");
    return value.split(/(?<=\n)/).filter((line) => {
      const part = line.trim();
      return !wholeLineBilling.test(part) && readingMetadata(part)?.kind !== "billing";
    }).map((line) => line.replace(inlineBilling, "")).join("");
  }

  function symptomRow(value) {
    const reading = readingProjection(value);
    if (!has(reading.text)) return "";
    if (reading.text.length <= 360) return row("Symptoms", "症狀", reading.text);
    const limit = Math.min(reading.text.length, 320);
    const excerpt = reading.text.slice(0, limit).trimEnd();
    return `<div class="cb-row"><dt>${label("Symptoms", "症狀")}</dt><dd>
      <details class="cb-symptoms"><summary><span class="cb-original">${esc(excerpt)}…</span>
        <span class="cb-symptoms-more">${label("Full symptoms", "症狀全文")}</span></summary>
        <div class="cb-original">${esc(reading.text)}</div>
      </details></dd></div>`;
  }
  function list(items) {
    if (!items.length) return "";
    const evidence = items.filter((a) => a.source || a.snippet);
    return `<ul class="cb-guidance">${items.map((a) => {
      const verify = a.level === "high" || a.level === "flag" || a.kind === "ask_meds" || a.family || a.negated;
      return `<li${verify ? ' class="cb-verify"' : ""}><div class="cb-original">${esc(a.text || a.label)}</div>
        ${a.family ? label("Check family history", "核對是否為家族史") : a.negated ? label("Check wording", "核對原文是否為否定") : ""}</li>`;
    }).join("")}</ul>${evidence.length ? `<details class="cb-full cb-evidence-sources"><summary>${label("Sources", "來源")}</summary>
      <ul>${evidence.map((a) => `<li>${esc([a.label || a.text, a.source, a.snippet].filter(Boolean).join(" · "))}</li>`).join("")}</ul></details>` : ""}`;
  }
  function fullSource(note) {
    if (!note) return "";
    return `<details class="cb-full" data-cb-original><summary>${label("Source record", "原文")}</summary><dl>${Object.entries(note).filter(([,v]) => has(v)).map(([k,v]) => row(k,"",v && typeof v === "object" ? JSON.stringify(v,null,2) : v)).join("")}</dl></details>`;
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
      <small class="cb-source" data-available-language="${available}">${available === "zh" ? label("Original text: Chinese · Translation pending","翻譯待補") : pending()}</small>`;
  }
  const reviews = {unreviewed: ["Unreviewed", "尚未審閱"], reviewed: ["Reviewed", "已審閱"],
    confirmed_by_preceptor: ["Confirmed by preceptor", "督導已確認"]};
  const supports = {supported: ["Supported by available findings", "有現有發現支持"], possible: ["Possible", "可能"],
    insufficient: ["Insufficient evidence", "證據不足"]};
  const roles = {possible_primary: ["Possible primary pattern", "可能主證"], possible_secondary: ["Possible secondary pattern", "可能兼證"]};
  const learningTitles = {
    "tcm.candidate": ["TCM pattern candidate", "中醫證型候選"], "tcm.disease": ["TCM disease", "中醫病名"], "tcm.eight_principles": ["Eight principles", "八綱"],
    "tcm.zang_fu": ["Zang-fu", "臟腑"], "tcm.channel": ["Channels", "經絡"],
    "tcm.qi_blood_fluids": ["Qi, blood & fluids", "氣血津液"], "tcm.root_branch": ["Root & branch", "本標辨證"],
    "tcm.pathogenesis": ["Pathogenesis", "病機"], "tcm.differential": ["Differential", "辨證鑑別"],
    "tcm.tongue_pulse": ["Tongue & pulse reasoning", "舌脈辨析"], "tcm.principle": ["Treatment principle", "治則分析"],
    "acu.overall": ["Overall acupuncture rationale", "整體配穴解析"], "acu.safety": ["Acupuncture safety review", "針灸安全複習"],
    "acu.set": ["Set rationale", "逐組配穴解析"], "herb.formula": ["Herbal rationale", "方證方義"], "herb.safety": ["Herbal safety review", "方藥安全複習"],
    "bio.differential": ["Biomedical differential", "西醫鑑別"], "bio.red_flag": ["Red flag to verify", "待查證紅旗"],
    "ask.must": ["Priority question", "必問"], "ask.if_time": ["If time allows", "有時間再問"], "ask.preceptor": ["Ask preceptor", "請教督導"],
    verify: ["Verify source", "核對原文"], lesson: ["What to learn", "值得學"],
  };
  function learningEntry(entry, compact = false) {
    const title = learningTitles[entry.section];
    const lesson = entry.section === "lesson";
    const review = entry.source === "ai_learning" ? reviews[entry.review || "unreviewed"] : null;
    const verified = supports[entry.support];
    const role = roles[entry.role];
    const evidence = [
      lesson ? ["for", "Record clues", "病歷線索"] : ["for", "Supporting findings", "支持依據"],
      ["against", "Findings against", "反對依據"],
      ["missing", "Missing information", "缺少資料"],
    ].map(([key, en, zh]) => arr(entry[key]).length
      ? `<div><dt>${label(en, zh)}</dt><dd><ul>${arr(entry[key]).map((e) =>
        `<li>${bilingualText(e)}${e.cite ? `<small class="cb-source">${esc(e.cite)}</small>` : ""}</li>`).join("")}</ul></dd></div>`
      : "").join("");
    const teaching = entry.source === "preceptor_teaching";
    const attribution = [entry.by || entry.author, entry.date || entry.createdAt].filter(has);
    return `<article class="cb-learning-entry">
      <div class="cb-metadata">${sourceTag(entry.source)}
        ${teaching ? esc(attribution.join(" · ")) : ""}
        ${entry.mode === "quote" ? label("Quote", "引述") : entry.mode === "paraphrase" ? label("Paraphrase", "轉述") : ""}
        ${review ? `<span>${label(...review)}</span>` : ""}
      </div>
      ${title && !compact ? `<h5>${label(...title)}${entry.section === "acu.set" && Number.isInteger(entry.setIndex) ? ` · ${esc(entry.setIndex)}` : ""}</h5>` : ""}
      ${role || verified ? `<p class="cb-source">${role ? label(...role) : ""}${role && verified ? " · " : ""}${verified ? label(...verified) : ""}</p>` : ""}
      ${bilingualText(entry)}
      ${entry.field || (!lesson && entry.purpose) ? `<p class="cb-source">${esc(entry.field || entry.purpose)}</p>` : ""}
      ${!teaching && attribution.length ? `<details class="cb-attribution"><summary>${label("Source", "來源")}</summary>${esc(attribution.join(" · "))}</details>` : ""}
      ${entry.patternId || arr(entry.refs).length ? `<p class="cb-source">${label("Knowledge references", "知識卡參照")} · ${esc([entry.patternId, ...arr(entry.refs)].filter(Boolean).join(" · "))}</p>` : ""}
      ${evidence ? `<details class="cb-full"><summary>${lesson ? label("Why it matters", "為什麼值得學") : label("Pattern evidence", "辨證依據")}</summary><dl class="cb-evidence">${evidence}</dl></details>` : ""}
      ${lesson && has(entry.purpose) ? `<dl>${row("Next time", "下次怎麼用", entry.purpose)}</dl>` : ""}
    </article>`;
  }

  function tcmHtml(v, o, visitStamp) {
    const n = v.tcm || {}, c = v.item;
    const notePatterns = arr(n.tcmPatternSelections).map((p) => o.patternName?.(p.patternId) || p.patternId).filter(Boolean);
    const shown = [n.tcmPattern, ...notePatterns];
    const stored = [
      row("Recorded pattern", "原記辨證", n.tcmPattern),
      row("Recorded pattern references", "原記證型對照", uniqueValues(notePatterns, [n.tcmPattern])),
    ].join("");
    const context = row("Case-level TCM disease", "病例中醫病名", c.easternDiseases) +
      row("Case pattern", "病例證型", uniqueValues(c.tcmPatterns, shown));
    const learning = o.caseOverview ? [] : arr(v.learningByVisit.get(v.tcmLearningVisit)).filter((e) => isTcmLearning(e) && !isReasoning(e));
    const candidates = learning.filter((e) => e.section === "tcm.candidate");
    const detail = learning.filter((e) => e.section !== "tcm.candidate");
    const empty = !stored && !context && !learning.length;
    if (empty && !o.caseOverview) return "";
    return `<section class="cb-section cb-tcm" aria-label="TCM diagnosis 中醫辨證">
      <h4>${label("TCM diagnosis", "中醫辨證")}${visitStamp(v.tcm)}</h4>
      ${stored ? `<dl data-source="recorded">${stored}</dl>` : ""}
      ${context ? `<dl class="cb-case-context">${context}</dl>` : ""}
      ${empty ? `<p class="cb-empty">${label("No recorded TCM diagnosis", "未記載中醫辨證")}</p>` : ""}
      ${learning.length ? `<div class="cb-tcm-learning"><h5>${label("AI differentiation", "AI 辨證")}${visitStamp(v.tcmLearningVisit)}</h5>
        ${candidates.map((e) => learningEntry(e, true)).join("")}
        ${detail.length ? `<details class="cb-full"><summary>${label("Root & branch and differentiation", "本標與鑑別")}</summary>${detail.map((e) => learningEntry(e)).join("")}</details>` : ""}
      </div>` : ""}
    </section>`;
  }
  function reasoningHtml(v, visitStamp, caseOverview) {
    const reason = v.reasoning || {}, last = v.last || {};
    const clinical = row("Treatment principle", "原記治則", reason.treatmentPrinciple) +
      row("Pathogenesis", "原記病機", reason.pathomechanism);
    const plan = row("Plan", "原記計畫", last.plan) + row("Advice", "原記醫囑", last.advice) +
      row("If ineffective", "若無效原記備案", last.ifIneffectivePlan);
    const learning = caseOverview ? [] : arr(v.learningByVisit.get(v.tcmLearningVisit)).filter((e) => isTcmLearning(e) && isReasoning(e));
    const stamp = clinical ? visitStamp(v.reasoning) : "";
    const recordedPlan = plan && `<dl data-source="recorded">${plan}</dl>`;
    return section("Treatment reasoning", "治療思路",
      (clinical ? `<dl data-source="recorded">${clinical}</dl>` : "") +
      (caseOverview && !clinical && !plan ? `<p class="cb-empty">${label("No recorded treatment reasoning", "未記載治療思路")}</p>` : "") +
      (plan ? (caseOverview && !clinical ? recordedPlan :
        `<details class="cb-full"><summary>${label("Plan & advice", "計畫與醫囑")}</summary>${recordedPlan}</details>`) : "") +
      (learning.length ? `<details class="cb-full"><summary>${label("AI reasoning", "AI 治療思路")}${visitStamp(v.tcmLearningVisit)}</summary>${learning.map((entry) => learningEntry(entry)).join("")}</details>` : ""),
      stamp);
  }
  function acupunctureHtml(note, P, options = {}) {
    const values = has(note?.pointsUsed) ? String(note.pointsUsed) : "";
    const references = arr(note?.acupointLinks);
    const parsed = values ? acuSets?.parse(values, options.acuPointOptions?.()) : null;
    const sets = parsed?.sets || [];
    const pointRow = (point) => {
      const name = !/[一-鿿]/.test(point.raw) && point.mapped ? point.nameZh : "";
      const side = { L: ["Left", "左"], R: ["Right", "右"], B: ["Bilateral", "雙側"] }[point.side];
      const display = point.mapped
        ? `<a class="note-term-link" href="#point/${esc(encodeURIComponent(point.code))}" title="${esc(point.code)}">${esc(point.raw)}${name ? ` <span class="cb-zh" lang="zh-Hant">${esc(name)}</span>` : ""}</a>`
        : `<span class="cb-original">${esc(point.raw)}</span>`;
      // The parser already stripped explicit side markers from text. Keep the original marker in raw.
      const sideInRaw = point.raw.trim() !== point.text || /\bbilateral(?:ly)?\b/i.test(point.raw);
      return `<li class="cb-point${point.mapped ? " is-mapped" : ""}"><span>${display}</span>
        ${side && !sideInRaw ? `<small>${label(...side)}</small>` : ""}</li>`;
    };
    const points = sets.map((set) => {
      const heading = set.index ? label(`Set ${set.index}`, `第 ${set.index} 組`) : label("Ungrouped in record", "原記未分組");
      const timing = set.index && (set.minutes !== null ? label(`${set.minutes} min`, `${set.minutes} 分鐘`) :
        set.minutesNote === "not_documented" ? label("Duration not recorded", "留針時間未記載") : "");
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
      row("Documented modalities", "原記外治項目", note.modalitiesPerformed),
    ].join("") : "";
    const visit = treatmentVisit(note, P, options.visitStamp);
    const heading = !values && references.length ? label("Acupuncture references", "穴位連結") :
      options.caseOverview ? label("Performed acupuncture", "最近實際用穴") :
        options.prior ? label("Prior acupuncture", "前次用穴") : label("Latest acupuncture", "最近用穴");
    return `<section class="cb-acupuncture cb-section" tabindex="-1" aria-label="Acupuncture records 針灸紀錄">
      <h4>${heading}</h4>
      ${visit ? `<p class="cb-acupuncture-visit">${visit}</p>` : ""}
      ${values ? `<div data-source="recorded">
        ${options.showPrinciple ? `<dl>${row("Treatment principle for this visit", "該次原記治則",note.treatmentPrinciple)}</dl>` : ""}
        <div class="cb-acupuncture-points">${points || `<div class="cb-original">${esc(values)}</div>`}</div>
        <details class="cb-full" data-cb-original><summary>${label("Original point and technique record", "穴位與手法原文")}</summary><dl>${row("Recorded points", "用穴原文", values)}${detail}</dl></details></div>`
        : `<p class="cb-empty">${label("No points recorded", "未記載用穴")}</p>
          ${references.length ? `<dl>${row("Linked references only", "僅有穴位連結可核對",references)}</dl>` : ""}
          ${detail ? `<details class="cb-full"><summary>${label("Treatment details", "治療欄位")}</summary><dl>${detail}</dl></details>` : ""}`}
    </section>`;
  }

  function deeperLearning(v, { caseOverview = false } = {}) {
    return v.history.map((visit) => {
      const sets = !caseOverview && visit === v.acupuncture && has(visit.pointsUsed) ? (acuSets?.parse(visit.pointsUsed).sets || []) : [];
      const entries = arr(v.learningByVisit.get(visit)).filter((e) =>
        !(!caseOverview && visit === v.tcmLearningVisit && isTcmLearning(e)) &&
        !(visit === v.last && ["ask.must","ask.if_time","ask.preceptor"].includes(e.section)) &&
        !(e.section === "acu.set" && sets.filter((set) => set.index > 0 && set.index === e.setIndex).length === 1));
      return entries.length ? `<details class="cb-full"><summary>${label("Visit learning", "就診學習")}${esc(source(visit, v.P))}</summary>${entries.map((e) => learningEntry(e)).join("")}</details>` : "";
    }).join("");
  }

  function render(v, options) {
    const o = options || {}, c = v.item, n = v.last || {}, s = v.summary, D = s.drafts, P = v.P;
    const metricRows = arr(n.outcomeMetrics).filter((m) => has(m.valueNumber)).map((m) => row(o.metricLabel ? o.metricLabel(m.metricId) : m.metricId,"",[m.valueNumber,m.unit].filter(has).join(" "))).join("");
    const datedVisits = new Set([v.last]);
    const visitStamp = (visit) => {
      if (!visit?.visitDate || visit === v.last) return "";
      if (datedVisits.has(visit)) {
        return `<span class="cb-date" title="${esc(visit.visitDate)}">${label("Earlier visit", "較早就診")}</span>`;
      }
      datedVisits.add(visit);
      return dateMark(visit);
    };
    const treatmentStamp = (visit) => {
      if (visit === v.last && !o.caseOverview && !o.safetyFirst) return `<span class="cb-date">${label("Same visit", "同次就診")}</span>`;
      datedVisits.add(visit);
      return dateMark(visit);
    };
    const herbalRecord = (visit, unverified = false) => {
      if (!visit) return "";
      const recorded = has(visit.formulaHerbs);
      const original = text(recorded ? visit.formulaHerbs : [...arr(visit.formulaLinks), ...arr(visit.herbLinks)]);
      const reading = herbalReading(original);
      const references = [["formula", visit.formulaLinks], ["herb", visit.herbLinks]].flatMap(([kind, ids]) =>
        [...new Set(arr(ids))].map(id => {
          const item = o.referenceCard?.(kind, id);
          if (!item) return "";
          return `<button type="button" class="ghost" data-cb-reference="${kind}" data-cb-card="${esc(id)}">${label(item.name_en || id, item.name_zh || id)}</button>`;
        })).join("");
      const source = reading === original ? "" : `<details class="cb-full" data-cb-original><summary>${label("Source record", "原文")}</summary><div class="cb-original">${esc(original)}</div></details>`;
      const [status, caption] = unverified ? ["unverified", label("Issuance unverified", "未確認開立")] :
        recorded ? ["recorded", label("Recorded herbs · Current use unknown", "原記方藥 · 服用未確認")] :
          ["references", label("Herbal references only", "僅有方藥連結")];
      return `<div class="cb-herbal-record" data-rx-status="${status}">
        <div class="cb-metadata cb-herbal-visit">${treatmentVisit(visit, P, treatmentStamp)} <span class="cb-herbal-status">${caption}</span></div>
        ${has(reading) ? `<div class="cb-original">${esc(reading)}</div>` : ""}${source}
        ${references ? `<div class="cb-references">${label("Linked study cards","關聯學習卡")}${references}</div>` : ""}</div>`;
    };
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
    const safety = `<div class="cb-safety"><h4>${label("Safety", "安全事項")}</h4>
      ${list([...priority, ...otherCautions])}
      ${!cautions.length && !priority.length ? `<p class="cb-empty">${label("No flags on record", "無已記錄旗標")}</p>` : ""}
      ${v.unknownDate.length ? `<p class="cb-source">${label("Undated visits", "日期待核")} · ${v.unknownDate.length}</p>` : ""}
    </div>`;
    const objective = row("Objective findings", "客觀檢查原文",n.objective) + row("Tongue body", "舌質",n.tongueBody) +
      row("Tongue coating", "舌苔",n.tongueCoating) + row("Pulse", "脈象",n.pulse) + row("Vital signs", "生命徵象",n.vitals);
    const background = row("History of present illness","現病史",c.historyPresent) + row("Past medical history","既往史",c.pastHistory) +
      row("Goals","就診目標",c.goals) + row("Medication text","目前用藥原文",c.currentMeds);
    const originalVisits = [...v.history, ...v.unknownDate];
    const biomedical = row("Case diagnoses","病例西醫診斷",c.westernConditions) +
      row("Visit diagnosis","就診診斷",uniqueValues(n.westernConditionLinks, c.westernConditions));
    const assessment = has(n.assessment) ? `<details class="cb-full"><summary>${label("Original SOAP assessment", "原記 SOAP 評估")}</summary>
      <div data-source="recorded"><p class="cb-original">${esc(n.assessment)}</p></div></details>` : "";
    const interview = arr(v.learningByVisit.get(v.last)).filter((e) => ["ask.must", "ask.if_time", "ask.preceptor"].includes(e.section));
    const priorityQuestions = interview.filter((e) => e.section === "ask.must");
    const optionalQuestions = interview.filter((e) => e.section !== "ask.must");
    const recordedQuestions = row("Recorded follow-up","原記追蹤事項",n.followUp) +
      row("Recorded question for the preceptor", "原記督導問題", readingProjection(n.referralOrSupervisorQuestion).text);
    const followup = (recordedQuestions ? `<dl>${recordedQuestions}</dl>` : "") +
      priorityQuestions.map((e) => learningEntry(e)).join("") +
      (otherAsks.length ? `<h5>${label("Ask at visit", "問診核對")}</h5>${list(otherAsks)}` : "") +
      (optionalQuestions.length ? `<details class="cb-full"><summary>${label("Additional questions", "其他問診與督導問題")}</summary>${optionalQuestions.map((e) => learningEntry(e)).join("")}</details>` : "");
    const learning = o.includeLearning === false ? "" : deeperLearning(v);
    const firstVisit = o.safetyFirst && !v.last;
    const intake = firstVisit ? section("Intake", "新診資料", background ? `<dl data-source="recorded">${background}</dl>` : `<p class="cb-empty">${label("Intake not recorded","尚無初診資料")}</p>`) : "";
    const chief = sameText(c.chiefComplaint, c.caseTitle) ? "" : row("Chief complaint", "主訴", c.chiefComplaint);
    const symptoms = sameText(n.subjective, c.chiefComplaint) ? "" : symptomRow(n.subjective);
    const progress = row("Outcome", "療效", n.outcomes) + metricRows;
    const readingModes = `<div class="cb-reading-modes" role="group" aria-label="Reading depth 閱讀層級">
        <button type="button" class="ghost" data-cb-set="quick" aria-pressed="true">${label("Brief", "速查")}</button>
        <button type="button" class="ghost" data-cb-set="clinical" aria-pressed="false">${label("Details", "詳情")}</button>
        ${o.fullRecordAction || `<button type="button" class="ghost" data-cb-set="full" aria-pressed="false">${label("History", "歷程")}</button>`}
      </div>`;
    const tcm = tcmHtml(v, o, visitStamp);
    const acupuncture = acupunctureHtml(v.acupuncture, P, { ...o, visitStamp: treatmentStamp, showPrinciple: v.acupuncture !== v.reasoning,
      acuLearning: o.caseOverview ? [] : v.learningByVisit.get(v.acupuncture), prior: v.before });
    const western = section("Biomedical diagnosis", "西醫診斷", (biomedical ? `<dl data-source="recorded">${biomedical}</dl>`
      : o.caseOverview ? `<p class="cb-empty">${has(n.assessment)
        ? label("See the recorded assessment", "西醫診斷未結構化，見原記評估")
        : label("No recorded biomedical diagnosis", "未記載西醫診斷")}</p>` : "") + assessment);
    const reasoning = reasoningHtml(v, visitStamp, o.caseOverview);
    const highlights = section("Clinical highlights", "病例重點", chief || symptoms ? `<dl>${chief}${symptoms}</dl>` : "", o.latestDateInHeader ? "" : dateMark(v.last));
    return `<div class="clinical-brief${o.caseOverview ? " cb-case-overview" : ""}" data-cb-mode="${esc(o.mode || labelMode())}" data-cb-depth="quick">
      ${o.caseOverview || o.safetyFirst ? "" : readingModes}
      ${safety}
      ${o.safetyFirst ? (typeof o.patientActions==="function" ? o.patientActions(!!followup) : o.patientActions || "") + readingModes : ""}
      ${o.caseOverview ? `<div class="cb-case-core">
        <div class="cb-case-findings"><div class="cb-case-diagnoses">${tcm}${western}</div>${reasoning}</div>
        ${acupuncture}
      </div>${o.sectionNavigation || ""}${readingModes}${highlights}`
        : `${highlights}${intake}<div class="cb-tcm-core">${tcm}${acupuncture}</div>${western}${reasoning}`}
      ${section("Herbs", "方藥", herbalRecord(v.rx) + herbalRecord(v.unverifiedRx,true))}
      ${section("Treatment response", "治療反應", (progress ? `<dl>${progress}</dl>` : "") + (o.prepostView && v.last ? o.prepostView(v.last) : ""))}
      ${o.safetyFirst && followup ? `<section class="cb-section cb-followup" tabindex="-1"><h4>${label("Follow-up","下次追蹤")}</h4>${followup}</section>` : section("Follow-up", "下次追蹤", followup)}
      <div data-cb-extra>
        ${section("History & examination","病史與檢查",((!firstVisit && background) || objective ? `<dl>${firstVisit ? "" : background}${objective}</dl>` : "") + (o.examView && v.last ? o.examView(v.last) : ""))}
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
  const api = {build,render,acupunctureHtml,fullSource,deeperLearning,label,labelMode,languageControl,isVisitDate,readingProjection,herbalReading,latestRecordedDate,reviewSchedule,resolveScheduleRows};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.AcuTingClinicalBriefUI = api;
})(typeof window !== "undefined" ? window : globalThis);
