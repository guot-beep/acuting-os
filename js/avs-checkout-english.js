/* 結帳畫面的英文(只給醫師看,不進 snapshot、不進病人文件)。
 * 判讀完全照 js/avs.js 的 assessSafety;這裡只把同一份判讀寫成英文,不改級別、不增減任何一項。
 * 對不上中文版(行數、類別、來源數不同,或缺翻譯)就整段退回中文 —— 寧可是中文,不可以少一條。
 * 跟中文版一樣只說「病歷寫了什麼、要確認什麼」,不寫停藥、改藥、劑量或能不能治療。 */
(function (global) {
  "use strict";
  const TOKEN = { "safety.anticoagulant": "anticoagulant", "safety.antiplatelet": "antiplatelet", "safety.active_chemotherapy": "chemotherapy", "safety.active_radiation": "radiation therapy", "safety.immunosuppressed": "immunosuppression", "safety.pregnancy": "pregnancy", "safety.bleeding_tendency": "bleeding tendency", "safety.pacemaker": "pacemaker", "safety.diabetes": "diabetes", "safety.active_heavy_bleeding": "heavy bleeding", "safety.post_exertional_malaise": "malaise after activity", "safety.hormone_sensitive_malignancy": "hormone-sensitive tumor", "safety.potassium_restriction_ordered": "ordered potassium restriction" };
  const SOURCE = { visit_flag: "Safety flags, this visit", case_flag: "Safety flags, case", ledger: "Medication ledger", visit_medication: "SOAP medications, this visit", current_meds: "Current medications field", visit_meds_text: "SOAP medication text, this visit", allergies: "Allergies field" };
  const REASON = {
    stated: "stated as present", not_stopped: "stated as not stopped", canonical_token: "standard flag", legacy_token: "standard flag (older format)", ledger_current: "in use", ledger_prn: "as needed only", visit_medication: "checked this visit",
    mention_only: "name only; does not say whether it is in use", listed_as_current: "listed as current, no date", class_unconfirmed: "general term only; class and drug not known", symptom_not_tendency: "says bleeding, not a bleeding tendency", status_vs_stop_date: "status says in use, but there is a stop date",
    stated_uncertain: "wording is uncertain", positive_test: "pregnancy test recorded as positive", stated_unknown: "stated as unknown", not_assessed: "not asked or not checked yet", absence_expired: "case record says no, without a date; not confirmed this visit",
    stated_past: "in the past", stated_resolved: "stopped or finished", stated_recently_stopped: "stopped recently", ledger_stopped: "stopped", ledger_status_unknown: "status blank or unclear", temporarily_held: "on hold", not_started: "not started yet",
    id_name_mismatch: "linked drug and written name do not match", family_history: "family history", subject_unclear: "unclear whether this is about the patient", about_someone_else: "about someone else, not the patient",
    ambiguous_term: "term has two meanings", compound_term: "part of a different term", negative_result: "says negative, without saying of what", planned_or_advised: "reads as advice or a plan, not current use", not_about_now: "not about the present", borderline: "borderline or pre-stage", review_prompt: "review prompt from the menu",
    allergy_only: "allergy", allergy_negated: "says no allergy; does not say whether it is in use", allergy_but_in_use: "recorded as an allergy and as in use", allergy_with_other_text: "allergy, followed by text that could not be read",
    negation_with_other_text: "says no, but with other text next to it", negation_not_understood: "negative wording could not be read", negation_recent_only: "only says not recently", negation_scope_unclear: "unclear what the \"no\" covers", negation_about_something_else: "the \"no\" is about something else",
    stated_absent: "stated as absent", unrecognized_token: "flag code not recognized", no_engine_rule: "no matching reminder rule", pain_radiation: "radiating pain, not radiation therapy"
  };
  const PHASE = { active: "in treatment now", post_treatment: "finished or received in the past; not in treatment now. Confirm whether after-effects such as blood counts, infection or bleeding need follow-up. The chart does not say the patient has these problems", not_started: "not started; not in treatment now. Confirm whether it is scheduled", uncertain: "treatment status unclear. Confirm whether it is ongoing, finished or not started" };
  const CLEARED = { other_person: "not about the patient; no reminder", unrelated: "same word, different meaning; no reminder" };

  function describe(a, drugs) {
    const need = (table, key) => { if (!Object.prototype.hasOwnProperty.call(table, key)) throw new Error("no English for " + key); return table[key]; };
    const drugName = (id, label) => ((drugs || []).find((d) => d && d.id === id) || {}).name_en || ((global.AcuTingDrugAlias?.LIBRARY_DRUGS || []).find((d) => d[0] === id) || [])[2] || label;
    // 用藥帳只連到藥卡、沒打名稱時,原文是系統帶出的「英文 中文」;英文畫面只留英文。醫師自己打的字不動。
    const zhName = (id) => ((drugs || []).find((d) => d && d.id === id) || {}).name_zh || ((global.AcuTingDrugAlias?.LIBRARY_DRUGS || []).find((d) => d[0] === id) || [])[3];
    const raw = (r) => { const en = drugName(r.drugId, ""), zh = zhName(r.drugId); return r.source === "ledger" && en && zh ? r.raw.replace(`${en} ${zh}`, () => en) : r.raw; };
    const where = (r) => `${need(SOURCE, r.source)}: "${raw(r)}"`;
    const src = (r) => `${where(r)} (${need(REASON, r.reason)}${r.source === "ledger" && r.state === "discontinued" ? `; stop date: ${r.stopApprox || "not entered"}` : ""})`;
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const title = (it) => { const cls = it.tokens.map((t) => need(TOKEN, t)).join(" or "); return it.label ? `${drugName(it.drugId, it.label)} (${cls})` : cap(cls); };
    const line = (it, tone, lead) => ({ tone, text: `${title(it)}: ${lead}.`, sources: it.evidence.map(src) });
    const out = [], known = a.items.filter((it) => it.tokens.some((t) => TOKEN[t]));
    for (const it of known.filter((x) => x.conflict)) out.push(line(it, "conflict", "chart entries disagree. Please confirm"));
    for (const it of known.filter((x) => x.level === "L1")) out.push(line(it, "active", it.phase ? PHASE.active : it.kind ? (it.prn ? "as needed (PRN)" : "in use") : "present"));
    for (const it of known.filter((x) => x.level === "L2" && !x.conflict)) out.push(line(it, "review", it.phase ? need(PHASE, it.phase) : `${need(REASON, it.why)}. Please confirm`));
    const allergyName = (x) => { const n = drugName(x.drugId, x.label); return /[\u4e00-\u9fff]/.test(n) ? cap([...new Set(x.evidence.map((r) => need(TOKEN, r.token)))].join(" or ")) : n; };   // 只寫總稱時 label 是中文
    for (const x of a.allergies) out.push({ tone: "allergy", text: `${allergyName(x)}: allergy on record. ${x.inUse ? "Also recorded as in use. Please confirm." : "An allergy record does not mean it is in use."}`, sources: x.evidence.map(where) });
    if (a.unresolved.length) out.push({ tone: "unresolved", text: "No matching rule, so no reminder is produced.", sources: [...new Set(a.unresolved.map(where))] });
    const inConflict = new Set(known.filter((x) => x.conflict).flatMap((x) => x.evidence));
    for (const it of known.filter((x) => x.level === "L0" && !x.evidence.every((r) => inConflict.has(r)))) out.push(line(it, "cleared", CLEARED[it.status] || "stated as absent; no reminder"));
    return out;
  }

  /** zh = describeSafety(a) 的結果。逐行對得上才用英文,否則原樣交回中文。 */
  function safetyLines(a, zh, drugs) {
    try {
      const en = describe(a, drugs);
      if (en.length === zh.length && en.every((l, i) => l.tone === zh[i].tone && l.sources.length === zh[i].sources.length)) return en;
      console.error("結帳安全確認:英文與中文對不上,改顯示中文");
    } catch (e) { console.error("結帳安全確認:缺英文,改顯示中文", e.message); }
    return zh;
  }

  const warning = (w) => (w.code === "herb_caution_without_medication_rows"
    ? `This summary has no medication rows. ${w.texts.length === 1 ? "This herbal caution" : `These ${w.texts.length} herbal cautions`} will print alone for the patient. If a medication was left out, add it first.`
    : w.message_zh);

  global.AcuTingAVSEnglish = { safetyLines, warning };
})(typeof window !== "undefined" ? window : globalThis);
