/* 結帳時選衛教並列印。判定全部問 js/patient-education-contract.js,畫面用 js/patient-education-ui.js,結帳與定稿用 app.js、js/avs.js 原本那一套。
 * 這裡只做三件事:把畫面放進結帳視窗、把選好的記到草稿的 education、把講義接在診後摘要後面。
 * Ting 2026-12-28:可以自己挑主題;警訊與狀態的回答先不存進病例。內容來自 data/generated/patient_education.js(build-data 只放核准紀錄對得上的)。 */
(function () {
  "use strict";
  const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const english = () => contentMode === "english";
  const T = (zh, en) => esc(english() ? en : `${zh} ${en}`);
  const UI = window.AcuTingPatientEducation, C = window.AcuTingEducationContract, modules = window.ACUTING_PATIENT_EDUCATION?.modules || [];
  if (!UI || !C || !modules.length) { console.error("衛教載入失敗:結帳照常,沒有衛教那一段"); return; }
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); };
  const current = () => modules.filter((m) => C.isCurrent(m, today()));   // 過了複審日就不新發;舊定稿照紀錄重印
  const registry = () => window.ACUTING_KNOWLEDGE?.redFlagRegistry?.records || [];
  const visits = new Map();   // 每次就診:挑了什麼、答了什麼。只在這一頁的記憶體裡,重新整理就要重問。
  const LINKS = ["westernConditionLinks", "easternDiseaseLinks", "symptomLinks", "tcmPatternSelections"];
  /* 警訊選項:這次病歷連到的病症(或醫師自己挑的主題)在紅旗登記檔裡的每一條,等級照登記檔。
   * 沒分級的照樣列,選了就停下來請醫師判斷。最後一條給沒列在上面的警訊用。 */
  function redFlagOptions(ids) {
    const rows = registry().filter((r) => ids.has(r.entity_id) && r.review_status !== "deprecated")
      .map((r) => ({ red_flag_id: r.id, escalation_level: C.REGISTRY_TIER[r.tier] || "", text: [r.trigger_zh, r.trigger_en] }));
    const rank = { emergency: 0, same_day: 1, routine_follow_up: 2 };
    rows.sort((a, b) => (rank[a.escalation_level] ?? 3) - (rank[b.escalation_level] ?? 3));
    return [...rows, { red_flag_id: "other", escalation_level: "", text: ["有其他警訊,沒列在上面", "Another warning sign not listed here"] }];
  }

  function visitOf(kase, note) {
    const links = JSON.stringify(LINKS.map((k) => note[k] || []));
    const old = visits.get(note.id);
    if (old && old.links === links) return old;
    const v = { links, manual: "", open: false, model: null };
    visits.set(note.id, v);
    return build(v, kase, note);
  }
  function build(v, kase, note) {
    const usable = current(), picked = usable.find((m) => m.id === v.manual);
    // 自己挑的主題只影響這裡列出什麼,不寫回病歷的診斷連結。
    const soap = picked ? { symptomLinks: picked.trigger_refs } : note;
    const ids = new Set(picked ? picked.trigger_refs : C.collectTriggers(note).candidateIds);
    const list = picked ? [picked] : usable;
    for (const m of list) if (m.trigger_refs.some((id) => ids.has(id))) m.trigger_refs.forEach((id) => ids.add(id));   // 同一主題的病症,警訊一起問
    const linked = modules.filter((m) => C.collectTriggers(note).candidateIds.some((id) => m.trigger_refs.includes(id)));
    v.suggested = linked.filter((m) => usable.includes(m));
    v.expired = linked.filter((m) => !usable.includes(m));
    v.model = UI.createModel({ contract: C, modules: list, layout: "a4", cases: [{ id: note.id, title: ["", ""], visitId: note.id, visitDate: note.visitDate, soap,
      clinicalStates: kase.clinicalStates || [], functionalStatus: kase.functionalStatus || {}, handoutPreference: kase.handoutPreference || {}, redFlagScreen: null, redFlagOptions: redFlagOptions(ids) }] });
    if (picked) v.model.dispatch("module", { value: picked.id });
    return v;
  }

  const WHY = { MODULE_MISSING: ["這個主題已不在正式集合", "this topic is no longer available"], CONTENT_CHANGED: ["這個主題的內容改過版", "the content of this topic has changed"], RECORD_INCOMPLETE: ["紀錄不完整", "the record is incomplete"] };
  const titleOf = (id) => { const m = modules.find((x) => x.id === id); return m ? [m.title_zh, m.title_en] : ["(主題已移除)", "(topic removed)"]; };

  function place() {
    const body = document.querySelector("#avsCheckoutBody"), { kase, note } = avsCheckoutContext();
    if (!body || !kase || !note || body.querySelector(".avs-co-edu")) return;
    if (!avsWorkingDraft) {
      const fin = AcuTingAVS.latestFinalized(note.avsSnapshots || []);
      if (fin?.education) body.querySelector(".avs-co-final-time")?.insertAdjacentHTML("afterend", `<p class="avs-co-edu">${T("附衛教講義:", "Patient handout: ")}${T(...titleOf(fin.education.moduleId))}</p>`);
      return;
    }
    if (!registry().length) {   // 警訊清單沒載到,就沒有東西可以問,不開衛教
      delete avsWorkingDraft.education;
      body.querySelector(".dialog-actions").insertAdjacentHTML("beforebegin", `<section class="avs-co-section avs-co-edu"><p class="avs-co-warn">${T("警訊清單沒有載入,這次不能附衛教講義。請重新整理再試。", "The warning sign list did not load, so no handout can be added. Reload the page to try again.")}</p></section>`);
      return;
    }
    const v = visitOf(kase, note);
    const lost = avsWorkingDraft.education && !v.model.view().record ? titleOf(avsWorkingDraft.education.moduleId) : null;
    const box = document.createElement("section");
    box.className = "avs-co-section avs-co-edu";
    box.innerHTML = `<details${v.open ? " open" : ""}><summary><b>7 · ${T("衛教講義", "Patient handout")}</b><span data-edu-status role="status"></span></summary>
      ${lost ? `<p class="avs-co-warn">${T(`之前選過「${lost[0]}」。要附上,請重新確認警訊並再選一次。`, `"${lost[1]}" was chosen before. To include it, confirm warning signs and choose again.`)}</p>` : ""}
      ${v.expired.length ? `<p class="avs-co-warn">${T(`「${v.expired.map((m) => m.title_zh).join("、")}」過了複審日,先不提供。`, `Past its review date, not available: ${v.expired.map((m) => m.title_en).join(", ")}.`)}</p>` : ""}
      ${v.suggested.length ? "" : `<div class="edu-manual" data-edu-manual></div>`}<div class="pe-app" data-edu-app></div>${v.suggested.length ? `<div class="edu-manual" data-edu-manual></div>` : ""}</details>`;
    body.querySelector(".dialog-actions").before(box);
    const details = box.firstElementChild;
    details.addEventListener("toggle", () => { if (box.isConnected) v.open = details.open; });
    const mountModel = () => {
      const old = box.querySelector("[data-edu-app]"), app = old.cloneNode(false);
      old.replaceWith(app);
      v.model.dispatch("uiLang", { value: english() ? "en" : "bi" });
      const others = current().filter((m) => !v.suggested.includes(m));
      box.querySelector("[data-edu-manual]").innerHTML = others.length ? `<label>${T(v.suggested.length ? "不用病歷建議的,改自己挑:" : "這次病歷沒有連到衛教主題。要給,請自己挑:", v.suggested.length ? "Choose a different topic:" : "No topic is linked to this visit. To give one, choose it:")}
        <select data-edu-pick><option value="">${v.suggested.length ? T("用病歷建議的", "Use suggested topics") : T("不給", "None")}</option>${others.map((m) => `<option value="${esc(m.id)}"${m.id === v.manual ? " selected" : ""}>${T(m.title_zh, m.title_en)}</option>`).join("")}</select></label>` : "";
      if (!v.suggested.length && !v.manual) { sync(null); return; }
      UI.mount(app, { model: v.model, embed: true, onChange: sync });
      sync(v.model.view());
    };
    // 每次畫面變動都重算:警訊一出現、狀態一改,草稿裡的講義當場拿掉。
    const sync = (view) => {
      if (view && view.record) avsWorkingDraft.education = view.record; else delete avsWorkingDraft.education;
      const m = view && view.module;
      box.querySelector("[data-edu-status]").textContent = english()
        ? (view?.record ? `Will print: ${m.title_en}` : m && view.gate === "open" ? "Not ready; will not print" : "Will not print")
        : (view?.record ? `會一起印:${m.title_zh}` : m && view.gate === "open" ? "還沒選完,不會印" : "不印");
    };
    box.addEventListener("change", (ev) => { if (ev.target.matches("[data-edu-pick]")) { v.manual = ev.target.value; build(v, kase, note); mountModel(); box.querySelector("[data-edu-pick]")?.focus(); } });
    mountModel();
  }

  /* 診後摘要自己的自檢(代號、內部代碼)照跑不變。講義是核准過的固定文字,組的時候碰不到病例,
   * 所以只查內部代碼;拿顯示代號去比,會把 can、and 這種英文字當成病人代號擋掉。 */
  const plain = renderAvsCheckout, htmlOf = avsRenderChecked, textOf = avsRenderTextChecked;
  function attach(snapshot, out, add) {
    if (!out || !snapshot?.education) return out;
    const h = UI.handoutFromRecord(snapshot.education, { contract: C, modules });
    if (!h.ok) { const why = WHY[h.reason] || [h.reason, h.reason]; alert(english() ? `The patient handout was not printed: ${why[1]}. The visit summary prints as usual.` : `衛教講義沒有印:${why[0]}。診後摘要照常。`); return out; }
    const banned = AcuTingAVS.findBannedTokens ? AcuTingAVS.findBannedTokens(h.html, "") : AcuTingAVS.checkPatientOutputSafety(h.html, {});
    if (banned.length) { alert(english() ? "The patient handout contains internal codes and was not printed. The visit summary prints as usual." : "衛教講義含內部代碼,沒有印。診後摘要照常。"); return out; }
    return add(h);
  }
  renderAvsCheckout = function () { plain(); place(); };   // eslint-disable-line no-global-assign
  avsRenderChecked = function (snapshot, kase, note) {   // eslint-disable-line no-global-assign
    const out = htmlOf(snapshot, kase, note);
    return attach(snapshot, out, (h) => appendHtml(out, h.html));
  };
  avsRenderTextChecked = function (snapshot, kase, note) {   // eslint-disable-line no-global-assign
    const out = textOf(snapshot, kase, note);
    return attach(snapshot, out, (h) => `${out}\n\n${h.chosen.map((l) => handoutText(h, l)).join("\n\n")}`);
  };
  const sheetCss = () => { const s = [...document.styleSheets].find((x) => /\/patient-education\.css(\?|$)/.test(x.href || "")); return s ? [...s.cssRules].map((r) => r.cssText).join("\n") : ""; };
  const appendHtml = (doc, handout) => doc.replace("</head>", () => `<style>${sheetCss()}\n.edu-page{max-width:640px;margin:24px auto 0}@media print{.edu-page{max-width:none;margin:0;padding:0;break-before:page}.edu-page .pe-handout{border:0}}</style></head>`)
    .replace(/<\/body>/, () => `<div class="pe-app edu-page">${handout}</div></body>`);
  const TIER = { emergency: ["立即就醫", "Get emergency help now"], same_day: ["當天就醫", "See a doctor the same day"], routine_follow_up: ["預約回診", "Book a follow-up visit"] };
  function handoutText(h, l) {
    const zh = l.id !== "en", s = l.strings, rows = (k) => Object.keys(s).filter((x) => x.startsWith(k + ":")).map((x) => `- ${s[x]}`);
    const flags = Object.keys(TIER).flatMap((t) => { const r = h.module.defined_red_flags.flatMap((f, i) => (f.tier === t ? [`- ${s["defined_red_flags:" + i]}`] : [])); return r.length ? [`【${TIER[t][zh ? 0 : 1]}】`, ...r] : []; });
    return [`■ ${s.title}`, ...h.selected.map((x, i) => `${i + 1}. ${s["action:" + x.id]}`), zh ? "【請不要】" : "【Do not】", ...rows("contraindications"), zh ? "【出現這些情況就停下來】" : "【Stop if this happens】", ...rows("stop_conditions"), ...flags].join("\n");
  }

  if (document.querySelector("#avsCheckoutDialog")?.open) place();
})();
