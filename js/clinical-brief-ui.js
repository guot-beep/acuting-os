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
      return `<li${verify ? ' class="cb-verify"' : ""}><div class="cb-original">${cue(a.text || a.label)}</div>
        ${a.family ? label("Check family history", "核對是否為家族史") : a.negated ? label("Check wording", "核對原文是否為否定") : ""}</li>`;
    }).join("")}</ul>${evidence.length ? `<details class="cb-full cb-evidence-sources"><summary>${label("Sources", "來源")}</summary>
      <ul>${evidence.map((a) => `<li>${[cue(a.label || a.text || ""), cue(a.source || ""), esc(a.snippet || "")].filter(Boolean).join(" · ")}</li>`).join("")}</ul></details>` : ""}`;
  }
  function fullSource(note) {
    if (!note) return "";
    return `<details class="cb-full" data-cb-original><summary>${label("Source record", "原文")}</summary><dl>${Object.entries(note).filter(([,v]) => has(v)).map(([k,v]) => row(k,"",v && typeof v === "object" ? JSON.stringify(v,null,2) : v)).join("")}</dl></details>`;
  }
  /* 英文模式的安全句(2026-12-24,C11 T5 修正)。規則句由 js/preshift.js 用中文樣板組成;這裡只換顯示,不碰規則、不動病歷原文。
   * 認得樣板才換;認不得(她自己寫的旗標、藥卡原句)就照原文印,不猜。 */
  const CUE_TERMS = { "氣胸": "Pneumothorax", "氣胸史": "Pneumothorax history", "懷孕": "Pregnancy", "懷孕 / 備孕": "Pregnancy / TTC", "高血壓": "Hypertension", "抗凝血": "Anticoagulant",
    "抗凝血藥": "Anticoagulant drug", "心律調節器": "Pacemaker", "癲癇": "Seizure", "出血傾向": "Bleeding disorder", "糖尿病": "Diabetes", "癌症": "Cancer", "紅旗": "Red flag",
    "安全旗標": "Safety flag", "上次 SOAP 安全警示": "Safety alert in the last SOAP", "過敏": "Allergies", "結構化用藥(藥卡旗標)": "Medication list (drug card flag)", "用藥帳": "Medication list", "過敏紀錄 × 用藥紀錄": "Allergy record × medication record", "過敏與用藥矛盾": "Allergy vs. current use", "用藥帳(藥名比對,沒有藥卡旗標,請核對)": "Medication list (matched by name, no drug card flag; please verify)",
    "病名": "case title", "主訴": "chief complaint", "既往史": "past history", "現病史": "history of present illness", "用藥": "medication text", "婦科史": "menstrual and obstetric history", "西醫診斷": "biomedical diagnosis",
    "上次 S": "last S", "上次 A": "last A", "上次 P": "last P", "上次醫囑": "last advice", "上次西藥": "last Western meds", "西藥": "Western meds", "醫囑": "advice", "上次 SOAP 西藥(藥卡旗標)": "Western meds in the last SOAP (drug card flag)", "上次 SOAP 西藥(藥名比對,沒有藥卡旗標,請核對)": "Western meds in the last SOAP (matched by name, no drug card flag; please verify)", "上次問 preceptor": "last question for the preceptor", "問 preceptor": "question for the preceptor",
    "成效指標": "outcome measures", "不良事件": "adverse events", "方藥": "herbs", "用穴": "points", "西醫檢查": "biomedical exam", "S/O 與症狀卡": "S/O and symptom cards",
    "藥卡旗標 × 中藥卡 / 補充劑卡旗標(D38 B 層)": "Drug card flag × herb or supplement card flag", "交互檢查的比對範圍": "Interaction check coverage", "中藥卡旗標 × 最近處方": "Herb card flag × recent prescriptions" };
  // 規則自己的標籤要一字不差才換(js/preshift.js KEYWORD_RULES);「懷孕 LMP unknown」這種她寫的內容不能被切掉前半。
  const CUE_LABELS = { "氣胸 Pneumothorax": "Pneumothorax", "懷孕 / 備孕 Pregnancy / TTC": "Pregnancy / TTC", "高血壓 Hypertension": "Hypertension", "抗凝血 / 抗血小板 Anticoagulant": "Anticoagulant",
    "心律調節器 Pacemaker": "Pacemaker", "癲癇 Seizure": "Seizure", "出血傾向 Bleeding disorder": "Bleeding disorder", "糖尿病 Diabetes": "Diabetes", "癌症 Cancer / 化療": "Cancer / chemotherapy", "紅旗 Red flag": "Red flag" };
  const CUE_TAILS = { "(可能是家人的)": " (may be a family member)", "(有過敏紀錄，尚未確認目前是否使用)": " (allergy documented; current use not confirmed)",
    "(過敏紀錄涉及的藥物不明確，請逐項確認)": " (the medications covered by this allergy record are unclear; please verify each item)",
    "(此紀錄否認對該藥過敏，但未確認用藥狀態)": " (this record denies an allergy to this medication but does not establish current use)" };
  function cueTerm(value) {
    const raw = text(value).trim(), tail = Object.keys(CUE_TAILS).find((x) => raw.endsWith(x)) || "", t = tail ? raw.slice(0, -tail.length) : raw;
    const dated = /^(\d{4}-\d{2}-\d{2}|較早一診) (.+)$/.exec(t);   // 較早就診的來源:「2026-12-01 西藥」
    const en = CUE_TERMS[t] || CUE_LABELS[t] || (dated && CUE_TERMS[dated[2]] ? `${dated[1] === "較早一診" ? "earlier visit" : dated[1]} ${CUE_TERMS[dated[2]]}` : null);
    return en && tail ? en + CUE_TAILS[tail] : en;
  }
  // 「為什麼沒有比對」的英文;鍵 = js/interaction-check.js 的 WHY(validate-interaction-check.js 守著兩邊一致)
  const GAP_WHY_EN = { "知識庫沒有這張卡": "no card in the library", "沒有連到知識庫卡片": "not linked to a card", "連到舊版藥物資料": "linked to an old drug record", "用藥狀態不明": "status unknown",
    "此方沒有結構化組成": "formula has no structured ingredients", "知識庫裡找不到這個項目": "not found in the library", "方裡這一味沒有連到中藥卡": "this ingredient has no herb card",
    "只有文字,沒有連到方劑卡或中藥卡": "text only, not linked to a formula or herb card", "藥卡沒有記載中藥或補充劑的配對": "drug card lists no herb or supplement pairs",
    "藥卡沒有標風險類別": "drug card has no risk flags", "中藥卡沒有標風險類別": "herb card has no risk flags", "補充劑卡沒有標交互類別": "supplement card has no interaction flags",
    "藥卡標的風險,中藥卡沒有對應的類別": "herb cards have no matching risk class", "藥卡標的風險,補充劑卡沒有對應的類別": "supplement cards have no matching risk class",
    "藥卡標的風險,中藥卡和補充劑卡都沒有對應的類別": "herb and supplement cards have no matching risk class",
    "風險類別對照表沒有載入": "risk class table not loaded", "藥卡沒有寫針刺注意": "drug card has no needling note", "只有文字,沒有連到藥卡": "text only, not linked to a drug card" };
  const gapEn = (value) => value.split(";").map((part) => { const m = /^([\s\S]+)\(([^()]+)\)$/.exec(part); return m && GAP_WHY_EN[m[2]] ? `${m[1].replace(/、/g, ", ")} (${GAP_WHY_EN[m[2]]})` : part; }).join("; ");
  const CARD_LANG = (quote) => /[\u4e00-\u9fff]/.test(quote) ? " (card text in Chinese)" : "";
  const drugEn = (name) => text(name).replace(/^([^\u3400-\u9fff]*[A-Za-z][^\u3400-\u9fff]*?)\s*[\u3400-\u9fff].*$/, "$1");   // 藥名是「英文 中文」;只有中文時照留
  const CUE_RULES = [
    [/^重要安全提醒：(.+?) 同時有過敏及目前用藥紀錄。請在治療決策前優先確認。$/, (a) => `Important safety alert: ${drugEn(a)}: both allergy and current-use records exist for the same medication. Verify as a priority before making treatment decisions`],
    [/^(確認:)?(.+?)：請確認目前用藥狀態及最後一次使用時間$/, (a, b) => `${a ? "Confirm: " : ""}${b}: verify current medication status and the time of the last dose`],
    [/^確認:(.+?)\(病歷寫的可能是「沒有」:「([\s\S]*)」\)$/, (a, b) => cueTerm(a) && `Confirm: ${cueTerm(a)} (the record may say "no": "${b}")`],
    [/^確認:(.+?\((?:可能是家人的|有過敏紀錄，尚未確認目前是否使用|過敏紀錄涉及的藥物不明確，請逐項確認|此紀錄否認對該藥過敏，但未確認用藥狀態)\)):「([\s\S]*)」$/, (a, b) => cueTerm(a) && `Confirm: ${cueTerm(a)}: "${b}"`],
    [/^確認:(.+)$/, (a) => cueTerm(a) && `Confirm: ${cueTerm(a)}`],
    [/^上次扎過 (.+?),病人有(.+?) —— 穴位卡:([\s\S]+)$/, (a, b, c) => cueTerm(b) && `Needled last time: ${a.replace(/、/g, ", ")}. On record: ${cueTerm(b)}. Point card: ${c.replace(/;/g, "; ")}${CARD_LANG(c)}`],
    [/^(.+?):病人有(.+?),穴位卡寫「([\s\S]*)」$/, (a, b, c) => cueTerm(b) && `${a}: on record, ${cueTerm(b)}. Point card: 「${c}」${CARD_LANG(c)}`],
    [/^用藥有出血風險:([\s\S]+)$/, (a) => `Medicine with bleeding risk: ${a}`],
    [/^過敏 ([\s\S]+)$/, (a) => `Allergy: ${a}`],
    [/^上次發生過:([\s\S]+)$/, (a) => `Happened last time: ${a}`],
    [/^上次的不良反應現在如何:([\s\S]+)$/, (a) => `How is the reaction from last time: ${a}`],
    [/^再量一次 ([\s\S]+)\(上次 ([^)]*)\)$/, (a, b) => `Measure again: ${a} (last ${b})`],
    [/^上次就診是 (\d+) 天前:近況、用藥、旗標都要重新問$/, (a) => `Last visit was ${a} days ago. Ask again about current condition, medicines and flags`],
    [/^兩張卡都標了([^:]+):(.+?) × (.+?) —— 不是交互作用的證據$/, (a, b, c) => `Both cards are flagged「${a}」: ${b} × ${c.replace(/、/g, ", ")}. This is not evidence of an interaction`],
    [/^交互檢查沒有比對到:([\s\S]+)。沒有提醒不代表沒有風險$/, (a) => `Interaction check did not cover: ${gapEn(a)}. No alert does not mean no risk`],
    [/^(\S+?):針刺注意「([\s\S]*)」$/, (a, b) => `${a}: needling caution「${b}」${CARD_LANG(b)}`],
    [/^目前用藥沒記錄,中藥 × 西藥交互檢查沒東西可比:問在吃什麼西藥,記進「目前用藥」。最近處方碰到 ([\s\S]+)$/, (a) => `No current medicines on record, so herbs could not be checked against them. Ask what medicines are taken and record them. Recent prescriptions touch: ${a}`],
    [/^用藥紀錄的狀態不明,中藥 × 西藥交互檢查沒東西可比:問在吃什麼西藥,記進「目前用藥」。最近處方碰到 ([\s\S]+)$/, (a) => `Medicines are on record but their current status is unclear, so herbs could not be checked against them. Ask what medicines are taken and record them. Recent prescriptions touch: ${a}`],
    [/^目前用藥只有文字、沒有整理成清單,中藥 × 西藥交互檢查沒東西可比:問在吃什麼西藥,記進「目前用藥」。最近處方碰到 ([\s\S]+)$/, (a) => `Current medicines are recorded as text only, not as a list, so herbs could not be checked against them. Ask what medicines are taken and add them to the list. Recent prescriptions touch: ${a}`],
    [/^病人有懷孕 \/ 備孕紀錄:處方要請 preceptor 確認$/, () => "Pregnancy or TTC on record. Ask the preceptor to confirm the prescription"],
    [/^穴位卡 (.+?) 的注意事項 × 病人(.+)$/, (a, b) => cueTerm(b) && `Point card ${a.replace(/、/g, ", ")} cautions × ${cueTerm(b)} on record`],
    [/^穴位卡 (.+?) 的注意事項\(深度\)$/, (a) => `Point card ${a} cautions (depth)`],
    [/^(.+?)文字提到,沒有正式旗標$/, (a) => `Mentioned in ${cueTerm(a) || a}, no formal flag`],
    [/^病歷「(.+)」$/, (a) => `Record: ${cueTerm(a) || a}`],
    [/^(\S+) SOAP「(.+?)」$/, (a, b) => cueTerm(b) && `${a === "上次" ? "Last" : a} SOAP, ${cueTerm(b)}`],
    [/^上次就診 (\S+)$/, (a) => `Last visit ${a}`],
    [/^(\S+) × (\S+)$/, (a, b) => cueTerm(b) && `${a} × ${cueTerm(b)}`],
    [/^(\d+) 個月沒來$/, (a) => `${a} months since last visit`],
    [/^(.+)\?$/, (a) => cueTerm(a) && `${cueTerm(a)}?`],
  ];
  /** 規則句 → 英文;認不得回空字串。 */
  function cueEn(value) {
    const t = text(value).trim();
    if (!/[\u4e00-\u9fff]/.test(t)) return "";
    const direct = cueTerm(t);
    if (direct) return direct;
    for (const [re, make] of CUE_RULES) { const m = re.exec(t); const en = m && make(...m.slice(1)); if (en) return en; }
    return "";
  }
  const cue = (value) => { const en = cueEn(value); return en ? `<span class="cb-not-en">${esc(value)}</span><span class="cb-only-en" lang="en">${esc(en)}</span>` : esc(value); };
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

  function medicineRow(c, lastMeds) {
    const states = { current: null, prn: ["As needed", "需要時用"], unknown: ["Status unknown", "狀態不明"], "": ["Status unknown", "狀態不明"] };
    const listed = arr(c.agentExposures).filter((e) => e && states[e.status || ""] !== undefined).map((e) =>
      `<li>${esc([e.nameText || e.agentId, e.doseText, e.frequencyText].filter(has).join(" · "))}${states[e.status || ""] ? ` <small>(${label(...states[e.status || ""])})</small>` : ""}</li>`).join("");
    const raw = has(c.currentMeds) ? `<div class="cb-original">${esc(text(c.currentMeds))}</div>` : "";
    const soapMeds = lastMeds ? [lastMeds.text, ...arr(lastMeds.cards).filter((m) => m.ledger !== "listed").map((m) => m.name + (m.ledger === "stopped" ? "(用藥帳已停 stopped in medication list)" : ""))].filter(has) : [];
    const soap = soapMeds.length ? `<div class="cb-original" data-cb-soap-meds>${esc(soapMeds.join("\n"))} <small>(${label("Written in the last SOAP; not a full list", "上次 SOAP 寫的,不是完整清單")})</small></div>` : "";
    return `<div class="cb-row" data-cb-medicines><dt>${label("Current medication", "目前用藥")}</dt><dd>${listed ? `<ul>${listed}</ul>` : ""}${raw}${soap}${
      listed || raw || soap ? "" : `<strong>${label("Not recorded. Ask today.", "沒有記錄,今天要問")}</strong>`}</dd></div>`;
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
    // 規則只看用藥清單;只有文字時說「沒記錄」會跟旁邊印出來的用藥互相矛盾(C11 T5 修正,只換說法)。
    const onlyText = (has(c.currentMeds) || has(s.lastMeds?.text)) && !arr(c.agentExposures).length;
    const asks = (quick?.ask || D.ask).filter((a) => a.kind !== "preceptor" && !String(a.source || "").includes("下次計畫"))
      .map((a) => a.kind === "ask_meds" && onlyText ? { ...a, text: a.text.replace(/^目前用藥沒記錄,/, "目前用藥只有文字、沒有整理成清單,") } : a);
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
    // SOL S9-2:中藥 × 西藥交互檢查的狀態,跟病例頁、匯出同一句。summary 沒帶 interaction → 模組沒載入,也要說。
    const S = globalThis.AcuTingClinicalSafetySummary, check = S && "interaction" in s ? S.describeState(S.interactionState(s.interaction)) : null;
    const checkLine = check ? `<p class="cb-source" data-interaction-state="${esc(S.interactionState(s.interaction).state)}">${label("Herb × medicine check", "中藥 × 西藥交互檢查")}:${label(check[1], check[0])}</p>` : "";
    const safety = `<div class="cb-safety"><h4>${label("Safety", "安全事項")}</h4>
      ${list([...priority, ...otherCautions])}
      ${checkLine}
      ${!cautions.length && !priority.length ? `<p class="cb-empty">${label("No flags on record", "無已記錄旗標")}</p>` : ""}
      ${v.unknownDate.length ? `<p class="cb-source">${label("Undated visits", "日期待核")} · ${v.unknownDate.length}</p>` : ""}
    </div>`;
    const objective = row("Objective findings", "客觀檢查原文",n.objective) + row("Tongue body", "舌質",n.tongueBody) +
      row("Tongue coating", "舌苔",n.tongueCoating) + row("Pulse", "脈象",n.pulse) + row("Vital signs", "生命徵象",n.vitals);
    const background = row("History of present illness","現病史",c.historyPresent) + row("Past medical history","既往史",c.pastHistory) +
      row("Goals","就診目標",c.goals) + (o.safetyFirst ? "" : row("Medication text","目前用藥原文",c.currentMeds));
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
    // 診前卡:目前用藥放在速查(2026-12-24,C11 T5)。原本收在「詳情」裡,看診前要多點一次才看得到抗凝血藥。
    // 只搬位置:用藥帳與原文都照印;沒記錄就說沒記錄,不寫成「沒有用藥」。
    const medicines = !o.safetyFirst ? "" : medicineRow(c, s.lastMeds);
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
    const highlights = section("Clinical highlights", "病例重點", chief || symptoms || medicines ? `<dl>${chief}${symptoms}${medicines}</dl>` : "", o.latestDateInHeader ? "" : dateMark(v.last));
    // 診前單:上次交代要追問的,排在病例重點下面(今天就要問);其他頁維持原位。
    const asked = o.safetyFirst && followup ? `<section class="cb-section cb-followup" tabindex="-1"><h4>${label("Follow-up","下次追蹤")}</h4>${followup}</section>` : "";
    return `<div class="clinical-brief${o.caseOverview ? " cb-case-overview" : ""}" data-cb-mode="${esc(o.mode || labelMode())}" data-cb-depth="quick">
      ${o.caseOverview || o.safetyFirst ? "" : readingModes}
      ${safety}
      ${o.safetyFirst ? (typeof o.patientActions==="function" ? o.patientActions(!!followup) : o.patientActions || "") + readingModes : ""}
      ${o.caseOverview ? `<div class="cb-case-core">
        <div class="cb-case-findings"><div class="cb-case-diagnoses">${tcm}${western}</div>${reasoning}</div>
        ${acupuncture}
      </div>${o.sectionNavigation || ""}${readingModes}${highlights}`
        : `${highlights}${intake}${asked}<div class="cb-tcm-core">${tcm}${acupuncture}</div>${western}${reasoning}`}
      ${section("Herbs", "方藥", herbalRecord(v.rx) + herbalRecord(v.unverifiedRx,true))}
      ${section("Treatment response", "治療反應", (progress ? `<dl>${progress}</dl>` : "") + (o.prepostView && v.last ? o.prepostView(v.last) : ""))}
      ${asked ? "" : section("Follow-up", "下次追蹤", followup)}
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
  const api = {build,render,acupunctureHtml,fullSource,deeperLearning,label,labelMode,languageControl,isVisitDate,readingProjection,herbalReading,latestRecordedDate,reviewSchedule,resolveScheduleRows,cueEn};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.AcuTingClinicalBriefUI = api;
})(typeof window !== "undefined" ? window : globalThis);
