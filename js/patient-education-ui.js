/**
 * patient-education-ui.js — 病人衛教畫面(P08 / R4)。規格:docs/PATIENT_EDUCATION_CONTRACT.md §7。
 *
 * 結帳視窗(js/patient-education-checkout.js)與原型頁共用。這支只管畫面;能不能給、擋不擋、哪個語言可用,全部問 js/patient-education-contract.js;
 * 插圖指令只有原型頁會傳進來(illustrate),正式站沒有。這裡沒有第二套判定,也沒有任何存檔、連網或「核准」的能力。
 *
 *   const ui = AcuTingPatientEducation.mount(root, { contract, modules, cases, keyNames, notice });
 */
(function (global) {
  "use strict";

  const MAX_ACTIONS = 3;
  const BASE = { en: "en", "zh-Hant": "zh" };
  const LOCALES = [["en", "English"], ["zh-Hant", "繁體中文"], ["ko", "한국어"], ["ja", "日本語"], ["ru", "Русский"],
    ["zh-Hans", "简体中文"], ["es", "Español"], ["vi", "Tiếng Việt"]];
  const LAYOUTS = { mobile: ["手機", "Phone", "mobile_9x16"], a4: ["A4 列印", "A4 print", "a4_print"], large: ["大字", "Large print", "senior_large_print"] };
  const POST_NEEDLING = "edu.post_acupuncture_home_care";
  const TOPICS = [["about", "病情說明", "About your condition"], ["home", "居家照護", "Home care"], ["diet", "飲食", "Food"],
    ["sleep", "睡眠", "Sleep"], ["exercise", "運動及伸展", "Movement and stretching"], ["after", "針灸後注意", "After acupuncture"],
    ["medication", "用藥安全提醒", "Medicine safety"], ["urgent", "就醫警訊", "When to get medical help"]];
  const TOPIC_OF_DOMAIN = { diet: "diet", sleep: "sleep", exercise_and_mobility: "exercise", posture_and_ergonomics: "exercise" };
  const topicOf = (m, a) => (m.id === POST_NEEDLING ? "after" : TOPIC_OF_DOMAIN[a.domain] || "home");
  const TIER = { emergency: ["立即就醫", "Get emergency help now"], same_day: ["當天就醫", "See a doctor the same day"], routine_follow_up: ["預約回診", "Book a follow-up visit"] };

  const KEYS = {
    "safety.pregnancy": ["懷孕", "Pregnancy"], "safety.active_heavy_bleeding": ["正在大量出血", "Heavy bleeding now"],
    "safety.anticoagulant": ["抗凝血藥", "Anticoagulant"], "safety.antiplatelet": ["抗血小板藥", "Antiplatelet"],
    "safety.bleeding_tendency": ["容易出血", "Bleeding tendency"], "safety.immunosuppressed": ["免疫力低下", "Immunosuppressed"],
    "safety.diabetes": ["糖尿病", "Diabetes"], "safety.pacemaker": ["心律調節器", "Pacemaker"],
    "safety.active_chemotherapy": ["化療中", "Chemotherapy now"], "safety.active_radiation": ["放療中", "Radiation now"],
    "safety.post_exertional_malaise": ["活動後症狀加重", "Post-exertional malaise"],
    "safety.hormone_sensitive_malignancy": ["荷爾蒙敏感腫瘤", "Hormone-sensitive cancer"],
    "safety.potassium_restriction_ordered": ["醫囑限鉀", "Potassium restriction ordered"],
    "functional.mobilitySupport": ["行動", "Mobility"], "functional.visionFormat": ["閱讀字體", "Reading format"],
    "functional.handDexterity": ["手部靈活度", "Hand dexterity"], "functional.fallRisk": ["跌倒風險", "Fall risk"],
    "functional.thermalSensation": ["冷熱感覺", "Hot and cold sensation"]
  };
  const STATE = {
    known_present: ["有", "Yes"], known_absent: ["沒有", "No"], history: ["以前有", "In the past"], not_applicable: ["不適用", "Not applicable"],
    unknown: ["還沒問", "Not asked yet"], intact: ["正常", "Normal"], impaired: ["減退", "Reduced"], present: ["有", "Yes"], absent: ["沒有", "No"],
    independent: ["可自行活動", "Independent"], assisted: ["需要協助", "Needs help"], seated_only: ["只能坐著", "Seated only"],
    standard: ["一般字體", "Standard"], large_print: ["需要大字", "Large print"], limited: ["受限", "Limited"]
  };
  const STATE_WHY = {
    absent_not_reconfirmed_this_visit: ["上次說沒有,這次還沒問", "Answered No last time; not asked this visit"],
    release_without_confirmation: ["之前記錄為「有」。要改成沒有,請寫確認人和理由", "Recorded as Yes before. To change it, enter who confirmed it and why"],
    same_day_conflict: ["同一天的紀錄互相矛盾", "Conflicting records on the same day"], malformed_entry: ["舊紀錄格式有問題,請重新確認", "Old record is unreadable; please confirm again"],
    unrecognized_key_present: ["病例裡有一筆看不懂的安全紀錄,先當成不知道", "The case has a safety record that cannot be read, so this stays unknown"]
  };
  const ANSWERS = {
    clinical: ["known_present", "known_absent", "history"], "functional.thermalSensation": ["intact", "impaired"], "functional.fallRisk": ["absent", "present"],
    "functional.mobilitySupport": ["independent", "assisted", "seated_only"], "functional.visionFormat": ["standard", "large_print"], "functional.handDexterity": ["intact", "limited"]
  };
  const WHY = {
    MODULE_NOT_APPROVED: ["這份內容還沒有核准", "This content is not approved yet"], TEXT_MISSING: ["這個語言的文字不齊", "Text is missing in this language"],
    TRANSLATION_MISSING: ["還沒有翻譯", "No translation yet"], TRANSLATION_NOT_REVIEWED: ["翻譯還沒有經過合格譯者審核", "Translation has not been reviewed by a qualified translator"],
    TRANSLATION_OUTDATED: ["原文改過,翻譯過期", "The source text changed; translation is out of date"], TRANSLATION_INCOMPLETE: ["翻譯不完整", "Translation is incomplete"],
    LOCALE_UNKNOWN: ["不支援這個語言", "Language not supported"], EDITED: ["醫師改過文字,這個翻譯不能用", "The clinician edited the text, so this translation cannot be used"],
    EDIT_ONE_SIDED: ["文字改過,但這個語言還沒跟著改", "The text was edited but not in this language"],
    MODULE_EXTERNAL_IMAGE_NOT_ALLOWED: ["這個主題不准用外部 AI 畫圖", "External AI images are not allowed for this topic"],
    MODULE_REVIEW_EXPIRED_OR_UNDATED: ["沒有複審日期,或已過期", "Review date is missing or has passed"], RED_FLAG_GATE_CLOSED: ["警訊還沒確認", "Warning signs are not cleared"],
    SCENE_MISSING_OR_TOO_LONG: ["沒有審過的場景描述", "No reviewed scene description"], FOOD_NOT_IN_REVIEWED_LIST: ["食物不在審過的清單裡", "Food is not on the reviewed list"],
    SCENE_HAS_DISALLOWED_CONTENT: ["場景描述有不准送出的內容", "The scene contains content that must not be sent"], PRESET_UNKNOWN: ["版面不認得", "Unknown layout"]
  };
  const FAULT = {
    RED_FLAG_SCREEN_MISSING: ["這次還沒有問警訊", "Warning signs have not been asked this visit"], RED_FLAG_SCREEN_NOT_DONE: ["這次還沒有問警訊", "Warning signs have not been asked this visit"],
    RED_FLAG_LIST_MALFORMED: ["警訊紀錄讀不出來", "Warning-sign record is unreadable"], RED_FLAG_ENTRY_MALFORMED: ["警訊紀錄讀不出來", "Warning-sign record is unreadable"],
    RED_FLAG_ID_MISSING: ["警訊沒有對應到登記表", "Warning sign is not linked to the registry"], RED_FLAG_LEVEL_UNKNOWN: ["這條警訊還沒有分級", "This warning sign has no urgency level"],
    RED_FLAG_LEVEL_CONFLICT: ["同一條警訊的等級互相矛盾", "Conflicting urgency levels"]
  };

  const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const clean = (v) => String(v ?? "").trim();

  // -------------------------------------------------------------------------
  // 狀態與推導。view() 每次從頭算,不快取:答案一改,被擋的項目當場從講義消失。
  function createModel({ contract: C, modules = [], cases = [], keyNames = {}, notice = null, uiLang = "bi", layout = "mobile", illustrate = null }) {
    const fresh = (caseId) => ({ caseId, moduleId: "", selected: [], overrides: {}, edits: {}, answers: {}, screen: null, primary: null, secondary: "",
      layout, foods: [], imageUrl: "", imageChecked: false, promptChecked: false });
    let s = fresh(cases[0] && cases[0].id);
    let lang = uiLang;

    const slot = (key, site) => (site ? `${key}@${site}` : key);

    function context(c) {
      const clinical = [], functional = { ...(c.functionalStatus || {}) };
      let thermal = Array.isArray(functional.thermalSensation) ? functional.thermalSensation.slice() : [];
      for (const a of Object.values(s.answers)) {
        if (a.key === "functional.thermalSensation") thermal = thermal.filter((r) => r.site !== a.site).concat({ site: a.site, state: a.state, asOf: c.visitDate });
        else if (/^functional\./.test(a.key)) functional[a.key.slice(11)] = a.state;
        else clinical.push({ key: a.key, state: a.state, asOf: c.visitDate, visitId: c.visitId, source: "recorded", confirmedBy: a.confirmedBy || "", reason: a.reason || "" });
      }
      functional.thermalSensation = thermal;
      return { clinicalStates: [...(c.clinicalStates || []), ...clinical], functionalStatus: functional, visitId: c.visitId, evaluationDate: c.visitDate };
    }

    function view() {
      const c = cases.find((x) => x.id === s.caseId);
      const screen = s.screen || c.redFlagScreen;
      const redFlags = C.assessRedFlags(screen);
      const v = { lang, cases, c, notice, state: s, redFlags, screen, gate: redFlags.lifestyleAllowed ? "open" : redFlags.tier === "emergency" || redFlags.tier === "same_day" ? redFlags.tier : "confirm" };
      if (v.gate !== "open") return v; // 關著的時候,下面的候選、語言、插圖連算都不算。

      const ctx = context(c);
      const triggered = new Set(C.collectTriggers(c.soap).candidateIds);
      v.candidates = modules.filter((m) => (m.trigger_refs || []).some((id) => triggered.has(id)));
      const m = v.candidates.find((x) => x.id === s.moduleId) || null;
      v.module = m;
      if (!m) return v;

      const rows = new Map();
      v.actions = m.actions.map((a) => {
        const reqs = (a.requires || []).map((key) => {
          const site = key === "functional.thermalSensation" ? a.target_site : "";
          const r = { ...C.resolveRequirement(key, { ...ctx, targetSite: site }), site, slot: slot(key, site) };
          rows.set(r.slot, r);
          return r;
        });
        const blocking = reqs.filter((r) => r.blocks);
        const signature = blocking.map((r) => `${r.slot}=${r.state}`).join("|");
        const o = s.overrides[a.action_id];
        const overridden = Boolean(blocking.length && o && clean(o.reason) && o.signature === signature);
        const pending = a.evidence_status !== "source_verified";
        const edit = s.edits[a.action_id] || {};
        const topic = topicOf(m, a);
        return { a, id: a.action_id, topic, blocking, signature, overridden, pending, edit, edited: Boolean(clean(edit.en) || clean(edit.zh)),
          allowed: !pending && (!blocking.length || overridden) };
      });
      v.requirements = [...rows.values()];
      v.selected = v.actions.filter((x) => x.allowed && s.selected.includes(x.id));
      v.dropped = v.actions.filter((x) => !x.allowed && s.selected.includes(x.id));

      const edited = v.selected.filter((x) => x.edited);
      v.locales = LOCALES.map(([id, label]) => {
        const d = C.localeDeliverable(m, id);
        if (!d.ok) return { id, label, ok: false, reason: d.reason };
        if (!edited.length) return { id, label, ok: true, strings: d.strings };
        if (!BASE[id]) return { id, label, ok: false, reason: "EDITED" };
        if (edited.some((x) => !clean(x.edit[BASE[id]]))) return { id, label, ok: false, reason: "EDIT_ONE_SIDED" };
        return { id, label, ok: true, strings: { ...d.strings, ...Object.fromEntries(edited.map((x) => ["action:" + x.id, clean(x.edit[BASE[id]])])) } };
      });
      const asked = clean(c.handoutPreference && c.handoutPreference.language);
      const prefer = asked === "bilingual" ? ["zh-Hant", "en"] : [asked, ""];
      v.preferenceAsked = asked;
      v.primary = s.primary === null ? prefer[0] : s.primary;
      v.secondary = s.primary === null ? prefer[1] : s.secondary;
      const byId = (id) => v.locales.find((l) => l.id === id);
      const chosen = [v.primary, v.secondary].filter(Boolean).map(byId);
      v.chosen = chosen;
      v.ready = Boolean(v.selected.length && chosen.length && chosen.every((l) => l && l.ok));
      v.image = illustrate ? illustrate({ module: m, preset: LAYOUTS[s.layout][2], foodObjects: s.foods, evaluationDate: c.visitDate, redFlags }) : { ok: false, reasons: [] };
      v.topics = TOPICS.map(([id, zh, en]) => ({ id, zh, en,
        count: id === "urgent" ? m.defined_red_flags.length : v.actions.filter((x) => x.topic === id).length,
        draftOnly: id === "about" && Boolean(clean(m.patient_summary_zh)) }));
      if (v.ready) v.record = { moduleId: m.id, moduleHash: C.contentHash(m), layout: s.layout, actionIds: v.selected.map((x) => x.id), locales: chosen.map((l) => l.id),
        overrides: v.selected.filter((x) => x.overridden).map((x) => ({ actionId: x.id, reason: clean(s.overrides[x.id].reason) })) };
      return v;
    }

    const resetModule = { selected: [], overrides: {}, edits: {}, foods: [], imageUrl: "", imageChecked: false, promptChecked: false };
    const actions = {
      uiLang: (p) => { lang = p.value === "en" ? "en" : "bi"; },
      case: (p) => { s = fresh(p.value); },
      screen: (p) => { s.screen = p.screen; },
      module: (p) => { if (s.moduleId !== p.value) s = { ...s, ...resetModule, moduleId: p.value }; },
      answer: (p) => { const k = slot(p.key, p.site); s.answers = { ...s.answers, [k]: { ...(s.answers[k] || {}), key: p.key, site: p.site || "", state: p.value } }; },
      release: (p) => { const k = slot(p.key, p.site); if (s.answers[k]) s.answers = { ...s.answers, [k]: { ...s.answers[k], [p.field]: p.value } }; },
      select: (p) => {
        const on = s.selected.includes(p.value), row = view().actions.find((x) => x.id === p.value);
        if (on) s.selected = s.selected.filter((x) => x !== p.value);
        else if (row && row.allowed && view().selected.length < MAX_ACTIONS) s.selected = [...s.selected, p.value];
      },
      override: (p) => { const row = view().actions.find((x) => x.id === p.id); if (row) s.overrides = { ...s.overrides, [p.id]: { reason: p.value, signature: row.signature } }; },
      edit: (p) => { s.edits = { ...s.edits, [p.id]: { ...(s.edits[p.id] || {}), [p.field]: p.value } }; },
      primary: (p) => { const v = view(); s.secondary = v.secondary === p.value ? "" : v.secondary; s.primary = p.value; },
      secondary: (p) => { const v = view(); s.primary = v.primary; s.secondary = p.value === v.primary ? "" : p.value; },
      layout: (p) => { if (LAYOUTS[p.value]) { s.layout = p.value; s.promptChecked = false; } },
      food: (p) => { s.foods = s.foods.includes(p.value) ? s.foods.filter((x) => x !== p.value) : [...s.foods, p.value].slice(0, 3); s.promptChecked = false; },
      promptChecked: (p) => { s.promptChecked = Boolean(p.value); },
      image: (p) => { s.imageUrl = p.value; s.imageChecked = false; },
      imageChecked: (p) => { s.imageChecked = Boolean(p.value); }
    };
    return { view, dispatch: (type, payload = {}) => { if (!actions[type]) throw new Error("unknown action " + type); actions[type](payload); return view(); },
      setModules: (list) => { modules = list; }, keyNames };
  }

  // -------------------------------------------------------------------------
  // 印出畫面。只讀 view(),不做判斷。
  // embed = 放進結帳視窗:不印標題列、病人清單、改字、插圖與自己的列印鈕(改過的字不在定稿紀錄裡,重印會變回原文)。
  function render(v, keyNames = {}, { embed = false } = {}) {
    const en = v.lang === "en";
    const L = (pair) => (en ? esc(pair[1]) : `${esc(pair[0])} <span class="pe-en" lang="en">${esc(pair[1])}</span>`);
    const P = (pair) => (en ? pair[1] : `${pair[0]} ${pair[1]}`);
    const why = (code) => L(WHY[String(code).split(":")[0]] || ["不能使用", "Not available"]);
    const keyName = (r) => KEYS[r.key] || keyNames[r.key] || ["一項需要確認的狀況", "A condition to confirm"];
    const siteName = (r) => (r.site ? keyNames["site:" + r.site] || ["要敷的部位", "Area to be treated"] : null);
    const st = v.state;
    const btn = (act, value, pair, on, extra = "") => `<button type="button" class="pe-btn" data-act="${act}" data-value="${esc(value)}" aria-pressed="${on ? "true" : "false"}"${extra}>${L(pair)}</button>`;
    const step = (n, pair, body, id = "") => `<section class="pe-step"${id ? ` id="${id}"` : ""}><h2><span class="pe-num">${n}</span>${L(pair)}</h2>${body}</section>`;
    const out = [];

    if (!embed) out.push(`<header class="pe-head"><div><h1>${L(["病人衛教", "Patient education"])}</h1>${v.notice ? `<p class="pe-notice" role="note">${L(v.notice)}</p>` : ""}</div>
      <div class="pe-seg" role="group" aria-label="${esc(P(["畫面語言", "Screen language"]))}">${btn("uiLang", "bi", ["中英", "Bilingual"], !en)}${btn("uiLang", "en", ["英文", "English"], en)}</div></header>`);
    if (!embed) out.push(`<nav class="pe-cases" aria-label="${esc(P(["虛構病人", "Fictional patients"]))}">${v.cases.map((c) => `<button type="button" class="pe-case" data-act="case" data-value="${esc(c.id)}" aria-pressed="${c.id === v.c.id}">${L(c.title)}</button>`).join("")}</nav>`);

    // 步驟 1:警訊。永遠在最前面。
    const opts = v.c.redFlagOptions || [];
    const flagged = new Set((Array.isArray(v.screen && v.screen.flags) ? v.screen.flags : []).map((f) => f && f.red_flag_id));
    const flagRow = (o) => `<li><button type="button" class="pe-btn pe-flag" data-act="flag" data-value="${esc(o.red_flag_id)}" aria-pressed="${flagged.has(o.red_flag_id)}">${L(o.text)}</button></li>`;
    const none = v.screen && v.screen.status === "done" && Array.isArray(v.screen.flags) && !v.screen.flags.length;
    let gate = "";
    if (v.gate === "emergency" || v.gate === "same_day") gate = `<div class="pe-stop" role="alert"><strong>${L(v.gate === "emergency" ? ["急症警訊:先處理,這次不給衛教", "Emergency warning sign: act on it first. No handout this visit"] : ["需要當天就醫:這次不給衛教", "Needs same-day medical care: no handout this visit"])}</strong></div>`;
    else if (v.gate === "confirm") gate = `<div class="pe-stop pe-stop--ask" role="alert"><strong>${L(["請醫師現在確認警訊", "Clinician: please confirm warning signs now"])}</strong></div>`;
    const faults = [...new Set(v.redFlags.faults.map((f) => L(FAULT[f] || ["警訊需要確認", "Warning signs need confirmation"])))];
    if (faults.length) gate += `<ul class="pe-faults">${faults.map((f) => `<li>${f}</li>`).join("")}</ul>`;
    out.push(step(1, ["警訊", "Warning signs"], `${gate}<div class="pe-row">${btn("screenNone", "", ["問過了,沒有警訊", "Asked: none"], none)}</div>
      ${opts.length ? `<p class="pe-hint">${L(["有的話,點出是哪一條:", "If present, choose which one:"])}</p><ul class="pe-flags">${opts.map(flagRow).join("")}</ul>` : ""}`, "pe-flags"));
    if (v.gate !== "open") return out.join("");

    // 步驟 2:候選主題,不預先勾選。
    out.push(step(2, ["主題", "Topic"], v.candidates.length
      ? `<p class="pe-hint">${L(["依這次病歷的診斷連結列出,由醫師選。", "Listed from diagnoses linked in this visit. The clinician chooses."])}</p><div class="pe-row">${v.candidates.map((m) => btn("module", m.id, [m.title_zh, m.title_en], v.module && v.module.id === m.id)).join("")}</div>`
      : `<p class="pe-empty">${L(["這次病歷沒有對應的衛教主題。", "No education topic matches this visit."])}</p>`));
    if (!v.module) return out.join("");

    // 步驟 3:狀態確認。
    const reqRow = (r) => {
      const site = siteName(r), a = st.answers[r.slot];
      const release = r.reason === "release_without_confirmation" || (a && a.state !== "known_present" && (a.confirmedBy || a.reason));
      const options = (ANSWERS[r.key] || (/^functional\./.test(r.key) ? [] : r.key === "safety.pregnancy" ? [...ANSWERS.clinical, "not_applicable"] : ANSWERS.clinical));
      const data = ` data-key="${esc(r.key)}" data-site="${esc(r.site)}"`;
      return `<li class="pe-req${r.blocks ? " is-blocking" : ""}"><div class="pe-req-name"><b>${L(keyName(r))}</b>${site ? `<small>${L(site)}</small>` : ""}</div>
        <div class="pe-req-state" data-state="${esc(r.state)}">${L(STATE[r.state] || STATE.unknown)}</div>
        <div class="pe-row">${options.map((o) => btn("answer", o, STATE[o], a && a.state === o, data)).join("")}</div>
        ${STATE_WHY[r.reason] ? `<p class="pe-hint">${L(STATE_WHY[r.reason])}</p>` : ""}
        ${release ? `<div class="pe-release"><label>${L(["確認人", "Confirmed by"])}<input data-act="release" data-field="confirmedBy"${data} value="${esc((a && a.confirmedBy) || "")}"></label><label>${L(["理由", "Reason"])}<input data-act="release" data-field="reason"${data} value="${esc((a && a.reason) || "")}"></label></div>` : ""}</li>`;
    };
    out.push(step(3, ["目前狀態", "Current status"], v.requirements.length ? `<ul class="pe-reqs">${v.requirements.map(reqRow).join("")}</ul>` : `<p class="pe-empty">${L(["這個主題不需要額外確認。", "Nothing extra to confirm for this topic."])}</p>`));

    // 步驟 4:選 1–3 條。
    const actionCard = (x) => {
      const on = v.selected.some((y) => y.id === x.id), full = !on && v.selected.length >= MAX_ACTIONS;
      const topic = TOPICS.find((t) => t[0] === x.topic);
      const lines = en ? [["en", x.a.instruction_en]] : [["zh-Hant", x.a.instruction_zh], ["en", x.a.instruction_en]];
      return `<li class="pe-action${x.allowed ? "" : " is-blocked"}"><label class="pe-pick"><input type="checkbox" data-act="select" data-value="${esc(x.id)}"${on ? " checked" : ""}${x.allowed && !full ? "" : " disabled"}>
        <span><small class="pe-tag">${L([topic[1], topic[2]])}</small>${lines.map(([l, t]) => `<span class="pe-line" lang="${l}">${esc(t)}</span>`).join("")}</span></label>
        ${x.pending ? `<p class="pe-why">${L(["來源還沒查證,不能給病人。", "Source not verified; cannot be given to patients."])}</p>` : ""}
        ${x.blocking.length ? `<p class="pe-why">${L(["先擋下,因為:", "On hold because:"])} ${x.blocking.map((r) => `${L(keyName(r))}:${L(STATE[r.state] || STATE.unknown)}`).join("、")}</p>
          ${x.pending ? "" : `<label class="pe-field">${L(["醫師看過仍要給,請寫理由", "To give it anyway, the clinician writes a reason"])}<input data-act="override" data-id="${esc(x.id)}" value="${esc((st.overrides[x.id] || {}).reason || "")}"></label>`}` : ""}
        ${on && !embed ? `<details class="pe-edit"${x.edited ? " open" : ""}><summary>${x.edited ? L(["醫師修改過", "Edited by clinician"]) : L(["改這一條的文字", "Edit this text"])}</summary>
          <label class="pe-field">中文<textarea rows="3" lang="zh-Hant" data-act="edit" data-id="${esc(x.id)}" data-field="zh" placeholder="${esc(x.a.instruction_zh)}">${esc(x.edit.zh || "")}</textarea></label>
          <label class="pe-field">English<textarea rows="3" lang="en" data-act="edit" data-id="${esc(x.id)}" data-field="en" placeholder="${esc(x.a.instruction_en)}">${esc(x.edit.en || "")}</textarea></label></details>` : ""}</li>`;
    };
    out.push(step(4, [`建議(最多 ${MAX_ACTIONS} 條)`, `Advice (up to ${MAX_ACTIONS})`], `${v.dropped.length ? `<p class="pe-why" role="status">${L(["狀態改變,已從講義拿掉 " + v.dropped.length + " 條。", v.dropped.length + " item(s) removed because the status changed."])}</p>` : ""}
      <ul class="pe-actions">${v.actions.map(actionCard).join("")}</ul>
      <details class="pe-cover"><summary>${L(["這個主題有哪些內容", "What this topic covers"])}</summary><ul>${v.topics.map((t) => `<li>${L([t.zh, t.en])}<b>${t.count ? esc(t.count) : t.draftOnly ? L(["有草稿,還不能印", "Draft only; not printed"]) : L(["還沒有內容", "No content yet"])}</b></li>`).join("")}</ul></details>`));

    // 步驟 5:語言與版面。
    const option = (l, cur) => `<option value="${esc(l.id)}"${l.id === cur ? " selected" : ""}${l.ok ? "" : " disabled"}>${esc(l.label)}${l.ok ? "" : " — " + esc(P(WHY[l.reason] || ["不能使用", "Not available"]))}</option>`;
    const off = v.locales.filter((l) => !l.ok);
    const blockedChoice = v.chosen.filter((l) => l && !l.ok);
    out.push(step(5, ["語言與版面", "Language and layout"], `
      <p class="pe-hint">${v.preferenceAsked ? L(["病人說想看:" + ((LOCALES.find((l) => l[0] === v.preferenceAsked) || [])[1] || "中英並列"), "Patient asked for: " + ((LOCALES.find((l) => l[0] === v.preferenceAsked) || [])[1] || "Bilingual")]) : L(["病人想看的語言:還沒問", "Preferred language: not asked yet"])}</p>
      <div class="pe-grid2"><label class="pe-field">${L(["語言", "Language"])}<select data-act="primary"><option value=""${v.primary ? "" : " selected"}>${esc(P(["請選擇", "Choose"]))}</option>${v.locales.map((l) => option(l, v.primary)).join("")}</select></label>
      <label class="pe-field">${L(["第二語言", "Second language"])}<select data-act="secondary"><option value="">${esc(P(["不加", "None"]))}</option>${v.locales.filter((l) => l.id !== v.primary).map((l) => option(l, v.secondary)).join("")}</select></label></div>
      ${blockedChoice.map((l) => `<p class="pe-why" role="status">${esc(l.label)}:${why(l.reason)}</p>`).join("")}
      ${off.length ? `<details class="pe-cover"><summary>${L([`${off.length} 種語言還不能用`, `${off.length} language(s) not available`])}</summary><ul>${off.map((l) => `<li>${esc(l.label)}<b>${why(l.reason)}</b></li>`).join("")}</ul></details>` : ""}
      <div class="pe-row pe-seg" role="group" aria-label="${esc(P(["版面", "Layout"]))}">${Object.entries(LAYOUTS).filter(([id]) => !embed || id !== "mobile").map(([id, [zh, e]]) => btn("layout", id, [zh, e], st.layout === id)).join("")}</div>`));

    // 步驟 6:插圖(只有 Mode A:無字插圖)。
    const foods = v.module.food_objects_en || [];
    if (!embed) out.push(step(6, ["插圖(可略過)", "Illustration (optional)"], v.image.ok ? `
      <p class="pe-hint">${L(["圖裡不放字。病情、注意事項和語言由下面的講義排版,不送到外部 AI。", "The picture has no words. Advice, cautions and languages are laid out in the handout below and are not sent to an outside AI."])}</p>
      ${foods.length ? `<div class="pe-row" role="group" aria-label="${esc(P(["食物,最多 3 樣", "Foods, up to 3"]))}">${foods.map((f) => `<button type="button" class="pe-btn" lang="en" data-act="food" data-value="${esc(f)}" aria-pressed="${st.foods.includes(f)}">${esc(f)}</button>`).join("")}</div>` : ""}
      <textarea class="pe-prompt" rows="4" readonly lang="en" aria-label="${esc(P(["插圖指令", "Image prompt"]))}">${esc(v.image.prompt)}</textarea>
      <label class="pe-check"><input type="checkbox" data-act="promptChecked"${st.promptChecked ? " checked" : ""}>${L(["我看過指令,裡面沒有病人資料", "I checked the prompt; it has no patient information"])}</label>
      <div class="pe-row"><button type="button" class="pe-btn pe-main" data-act="copy"${st.promptChecked ? "" : " disabled"}>${L(["複製給 ChatGPT 或 Gemini", "Copy for ChatGPT or Gemini"])}</button>
      <label class="pe-btn pe-file">${L(["放入畫好的圖", "Add the finished picture"])}<input type="file" accept="image/*" data-act="imageFile"></label></div><p class="pe-hint" data-copy-status role="status"></p>
      ${st.imageUrl ? `<label class="pe-check"><input type="checkbox" data-act="imageChecked"${st.imageChecked ? " checked" : ""}>${L(["我看過這張圖,可以給病人", "I checked this picture; it can go to the patient"])}</label>` : ""}`
      : `<ul class="pe-faults">${v.image.reasons.map((r) => `<li>${why(r)}</li>`).join("")}</ul>`));

    // 步驟 7:講義。
    if (embed) {
      out.push(v.ready ? `<details class="pe-cover" id="pe-handout-step"><summary>${L(["看講義長什麼樣", "See the handout"])}</summary>${handout(v)}</details>`
        : `<p class="pe-empty">${v.selected.length ? L(["請選一種可以用的語言。", "Choose an available language."]) : L(["請先在第 4 步選至少一條建議。", "Choose at least one item in step 4."])}</p>`);
      return out.join("");
    }
    out.push(step(7, ["講義", "Handout"], v.ready ? `<div class="pe-row pe-noprint"><button type="button" class="pe-btn pe-main" data-act="print">${L(["列印", "Print"])}</button></div>${handout(v)}
      <details class="pe-cover pe-noprint"><summary>${L(["定稿時會記下什麼(原型不存檔)", "What would be recorded (this prototype saves nothing)"])}</summary><pre>${esc(JSON.stringify(v.record, null, 2))}</pre></details>`
      : `<p class="pe-empty">${v.selected.length ? L(["請選一種可以用的語言。", "Choose an available language."]) : L(["請先在第 4 步選至少一條建議。", "Choose at least one item in step 4."])}</p>`, "pe-handout-step"));
    return out.join("");
  }

  /** 病人拿到的那一頁。文字只來自 localeDeliverable() 放行的 strings 與醫師的修改;安全句一條都不省。 */
  function handout(v) {
    const langs = v.chosen, s = v.state;
    // 標題只有中英兩種審過的寫法;其他語言不印標題,不拿英文頂替。
    const heading = (zh, en, cls = "") => {
      const h = langs.filter((l) => BASE[l.id]).map((l) => `<span lang="${l.id}">${esc(l.id === "en" ? en : zh)}</span>`);
      return h.length ? `<h4${cls ? ` class="${cls}"` : ""}>${h.join(" ")}</h4>` : "";
    };
    const pair = (key, tag = "p") => `<${tag} class="pe-pair">${langs.map((l) => `<span lang="${l.id}">${esc(l.strings[key])}</span>`).join("")}</${tag}>`;
    const keysOf = (prefix) => Object.keys(langs[0].strings).filter((k) => k.startsWith(prefix + ":"));
    const topics = TOPICS.map((t) => [t, v.selected.filter((x) => x.topic === t[0])]).filter(([, list]) => list.length);
    let n = 0;
    const advice = topics.map(([t, list]) => list.map((x, i) => {
      const brk = s.layout === "large" && n && n % 2 === 0 ? " pe-newpage" : ""; n += 1;
      return `<div class="pe-item${brk}">${i ? "" : heading(t[1], t[2])}<div class="pe-numbered"><b>${n}</b>${pair("action:" + x.id, "div")}</div></div>`;
    }).join("")).join("");
    const list = (prefix) => keysOf(prefix).map((k) => pair(k, "li")).join("");
    const flags = Object.keys(TIER).map((tier) => {
      const rows = v.module.defined_red_flags.map((f, i) => (f.tier === tier ? pair("defined_red_flags:" + i, "li") : "")).join("");
      return rows ? `<div class="pe-tier pe-tier--${tier}">${heading(TIER[tier][0], TIER[tier][1])}<ul>${rows}</ul></div>` : "";
    }).join("");
    const mark = v.notice ? `<p class="pe-mark">${esc(v.notice[0])} · ${esc(v.notice[1])}</p>` : "";
    return `<article class="pe-handout pe-handout--${s.layout} pe-langs-${langs.length}" data-handout>${mark}
      <div class="pe-title">${langs.map((l) => `<h3 lang="${l.id}">${esc(l.strings.title)}</h3>`).join("")}</div>
      ${s.imageUrl && s.imageChecked ? `<img class="pe-picture" src="${esc(s.imageUrl)}" alt="">` : ""}
      ${advice}
      ${flags}
      <div class="pe-safety">${heading("請不要", "Do not")}<ul>${list("contraindications")}</ul>${heading("出現這些情況就停下來", "Stop if this happens")}<ul>${list("stop_conditions")}</ul></div>
      <div class="pe-teach">${heading("離開前,請說說看", "Before you leave")}${pair("teach_back")}</div>${mark}</article>`;
  }

  /** 由定稿紀錄重印同一頁。內容改過版就不印,不拿新字冒充舊講義。 */
  function handoutFromRecord(record, { contract: C, modules = [] }) {
    const m = modules.find((x) => x.id === (record && record.moduleId));
    if (!m) return { ok: false, reason: "MODULE_MISSING" };
    if (C.contentHash(m) !== record.moduleHash) return { ok: false, reason: "CONTENT_CHANGED" };
    const chosen = (record.locales || []).map((id) => ({ id, ...C.localeDeliverable(m, id) }));
    const selected = (record.actionIds || []).map((id) => { const a = m.actions.find((x) => x.action_id === id); return a && { a, id, topic: topicOf(m, a) }; });
    if (!chosen.length || !selected.length || chosen.some((l) => !l.ok) || selected.some((x) => !x)) return { ok: false, reason: "RECORD_INCOMPLETE" };
    const layout = LAYOUTS[record.layout] ? record.layout : "a4";
    return { ok: true, module: m, chosen, selected, html: handout({ chosen, selected, module: m, state: { layout }, notice: null }) };
  }

  // -------------------------------------------------------------------------
  function mount(root, options) {
    const model = options.model || createModel(options);
    const doc = root.ownerDocument;
    let imageUrl = "";
    const paint = () => {
      const active = root.contains(doc.activeElement) ? doc.activeElement : null;
      const id = active && ["act", "value", "key", "site", "id", "field"].map((k) => [k, active.dataset[k]]).filter(([, x]) => x !== undefined);
      const open = [...root.querySelectorAll("details")].map((d) => d.open);
      const y = doc.defaultView.scrollY;
      root.innerHTML = render(model.view(), model.keyNames, options);
      const now = root.querySelectorAll("details");
      if (now.length === open.length) now.forEach((d, i) => { d.open = d.open || open[i]; });
      if (id && id.length) {
        const same = [...root.querySelectorAll("[data-act]")].find((el) => id.every(([k, x]) => el.dataset[k] === x));
        if (same) same.focus({ preventScroll: true });
      }
      doc.defaultView.scrollTo(0, y);
      if (options.onChange) options.onChange(model.view());
    };
    const go = (type, payload) => { model.dispatch(type, payload); paint(); };
    const dropImage = () => { if (imageUrl) URL.revokeObjectURL(imageUrl); imageUrl = ""; };

    root.addEventListener("click", (ev) => {
      const el = ev.target.closest("button[data-act]");
      if (!el || !root.contains(el) || el.disabled) return;
      const { act, value, key, site } = el.dataset;
      if (act === "print") { doc.defaultView.print(); return; }
      if (act === "copy") {
        const status = root.querySelector("[data-copy-status]"), box = root.querySelector(".pe-prompt");
        const say = (zh, en) => { status.textContent = model.view().lang === "en" ? en : `${zh} ${en}`; };
        const fallback = () => { box.focus(); box.select(); say("沒辦法自動複製,已選取文字,請按 Ctrl+C。", "Could not copy. The text is selected; press Ctrl+C."); };
        try { doc.defaultView.navigator.clipboard.writeText(box.value).then(() => say("已複製。", "Copied."), fallback); } catch { fallback(); }
        return;
      }
      if (act === "screenNone") return go("screen", { screen: { status: "done", flags: [] } });
      if (act === "flag") {
        const v = model.view(), o = v.c.redFlagOptions.find((x) => x.red_flag_id === value);
        const now = Array.isArray(v.screen && v.screen.flags) ? v.screen.flags : [];
        const has = now.some((f) => f && f.red_flag_id === value);
        // 取消最後一條 ≠ 問過了沒有:回到「還沒問」,要醫師自己按「沒有警訊」。
        const flags = has ? now.filter((f) => f.red_flag_id !== value) : [...now, { red_flag_id: o.red_flag_id, escalation_level: o.escalation_level }];
        return go("screen", { screen: { status: flags.length ? "done" : "not_done", flags } });
      }
      if (act === "case" || act === "module") dropImage();
      if (act === "answer") return go("answer", { key, site, value });
      go(act, { value });
    });
    root.addEventListener("change", (ev) => {
      const el = ev.target.closest("[data-act]");
      if (!el || el.tagName === "BUTTON") return;
      const { act, value, key, site, id, field } = el.dataset;
      if (act === "imageFile") { dropImage(); if (el.files[0]) imageUrl = URL.createObjectURL(el.files[0]); return go("image", { value: imageUrl }); }
      if (act === "select") return go("select", { value });
      if (act === "promptChecked" || act === "imageChecked") return go(act, { value: el.checked });
      if (act === "release") return go("release", { key, site, field, value: el.value });
      if (act === "override") return go("override", { id, value: el.value });
      if (act === "edit") return go("edit", { id, field, value: el.value });
      go(act, { value: el.value });
    });
    paint();
    return { model, repaint: paint };
  }

  const api = { createModel, render, mount, handoutFromRecord, LOCALES, LAYOUTS, TOPICS, KEYS };
  global.AcuTingPatientEducation = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
