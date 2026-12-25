/* preshift-ui.js — 診前單 Pre-shift 的畫面(2026-11-20)。計算全在 js/preshift.js(真值表 scripts/validate-preshift.js)。
 *
 * 一頁看完今天:時間 → 病人(顯示代號 / 系統病人 ID / 性別年齡 / 病名)→ 注意事項置頂 → 上次 SOAP 摘要 → 勾完成 → 寫心得。
 * 病例只讀不改 —— 例外只有兩個,都經過 app.js 的 window.AcuTingCaseWrite(2026-12-11):改顯示代號(A/B/W/M)、建新病人(只有病人沒有病歷)。
 * 班表當天可以改:時間、取消 / 沒來(留著可恢復)、改到別天、移出名單。診前單與心得存在跟病例同一個雲端(AcuTingClinicalBackend.readKey / writeKey,同一個通行碼)。
 * 沒有雲端服務的本機開法(file://)才退回 localStorage,畫面會講清楚。
 * 依賴 app.js 的全域:escapeHtml、escapeAttribute、clinicalCases、selectedCaseId、renderClinicalCases、localDateISO、
 *   resolveFormulaName、AcuTingCaseSearch。 */
(function () {
  "use strict";
  const P = window.AcuTingPreshift;
  const root = () => document.getElementById("preshiftApp");
  if (!P) return;
  const esc = (v) => (typeof escapeHtml === "function" ? escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const attr = (v) => (typeof escapeAttribute === "function" ? escapeAttribute(v) : esc(v));
  // Only interface labels participate in the global toggle. Keep the clinical
  // brief's independent preference, original text and unsaved inputs intact.
  const uiText = (zh, en) => document.body?.dataset?.contentMode === "english" ? en : zh;
  const ui = (zh, en) => `<span data-mode-text data-bilingual="${attr(zh)}" data-english="${attr(en)}">${esc(uiText(zh, en))}</span>`;
  const uiAttr = (key, zh, en) => `${key}="${attr(uiText(zh, en))}" data-mode-${key} data-bilingual-${key}="${attr(zh)}" data-english-${key}="${attr(en)}"`;
  const dayName = d => ui("週"+WEEK[d.getDay()], d.toLocaleDateString("en-US", {weekday:"short"}));
  const choice = (value, selected, zh, en = zh) =>
    `<option value="${attr(value)}" ${selected === value ? "selected" : ""} data-mode-text data-bilingual="${attr(zh)}" data-english="${attr(en)}">${esc(uiText(zh,en))}</option>`;
  const codePreview = code => code ? `${ui("代號會是","Display code")} <b>${esc(code)}</b>` :
    ui("選字母、填縮寫後這裡會顯示代號","Choose a letter and enter initials to preview the code.");
  const isoOf = (t) => { const d = t || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const today = () => (typeof localDateISO === "function" ? localDateISO() : isoOf());
  const nowStamp = () => new Date().toISOString();
  const newId = (p) => `${p}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const cases = () => (typeof clinicalCases !== "undefined" && Array.isArray(clinicalCases) ? clinicalCases : []);
  const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
  const fmtStamp = (iso) => {
    const d = new Date(iso);
    if (isNaN(d)) return String(iso || "");
    return `${isoOf(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const shiftDate = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return isoOf(d); };

  // ── 儲存 ──
  const backend = () => { const b = window.AcuTingClinicalBackend; return b && typeof b.readKey === "function" && typeof b.writeKey === "function" ? b : null; };
  const store = P.makeStore({
    read() { const b = backend(); if (b) return b.readKey(P.STORAGE_KEY); try { return localStorage.getItem(P.STORAGE_KEY); } catch (_) { return null; } },
    write(s) { const b = backend(); if (b) b.writeKey(P.STORAGE_KEY, s); else localStorage.setItem(P.STORAGE_KEY, s); },
    refresh() { const b = backend(); if (b && typeof b.refresh === "function") b.refresh(); },
  });
  const storeLabel = () => (backend() ? (backend().state && backend().state().backend === "d1" ? ui("雲端(與病例同一本)","Cloud (case store)") : ui("本機病例服務","Local case service")) : ui("這個瀏覽器(沒有雲端服務)","This browser (no cloud service)"));

  let date = "", q = "", addTime = "", msg = { text: "", ok: true };
  const openNotes = new Set();   // 哪幾位的心得框是打開的
  const activeByDate = {};
  let rosterQuery = "";
  let safetyReviewOpen = false;
  let exportOpen = false;
  const exportSelectionByDate = new Map();
  const expandedBriefs = new Set();
  const drafts = {};             // 還沒存的心得(重畫畫面時不要把她打的字吃掉)
  let recodeEntry = "", recodeDraft = "";            // 哪一列正在改顯示代號
  let moveEntryId = "", moveDraft = { date: "", time: "" };   // 哪一列正在改到別天
  const np = { letter: "", initials: "", time: "", sex: "", site: "external", title: "" };   // 新病人表單(重畫不清掉)
  const LETTERS = [["A", "亞洲 Asian"], ["B", "黑人 Black"], ["W", "白人 White"], ["M", "墨西哥 Mexican / Latino"]];
  const caseWrite = () => (window.AcuTingCaseWrite && typeof window.AcuTingCaseWrite.createNewPatient === "function" ? window.AcuTingCaseWrite : null);
  const statusLabel = (e) => (e && e.status ? (P.STATUSES[e.status] || e.status) : "");
  const statusHtml = e => e.status ? ui(statusLabel(e), ({cancelled:"Cancelled",noshow:"No-show"})[e.status] || statusLabel(e)) : "";

  function run(op, okText) {
    const r = store.apply(op);
    msg = r.ok ? { text: okText + (r.retried ? "(另一台裝置剛更新過,已疊在最新內容上)" : ""), ok: true } : { text: r.message, ok: false };
    return r.ok;
  }

  // ── 片段 ──
  const caseById = (id) => cases().find((c) => c.id === id) || null;
  function summary(c) {
    return clinicalBriefView(c, date || today(), true).summary;
  }
  // 診前單與病例沿用相同的顯示代號、永久編號與性別年齡。
  function idLine(s) {
    const dot = `<span class="ps-dot" aria-hidden="true">·</span>`;
    return [
      `<span class="ps-code">${s.marker ? `<span class="ps-marker">${esc(s.marker)}</span> ` : ""}${s.displayCode ? esc(s.displayCode) : ui("(未設顯示代號)","(No display code)")}</span>`,
      s.patientId ? `<span class="ps-pid" ${uiAttr("title","系統病人 ID","Patient ID")}>${esc(s.patientId)}</span>` : "",
      s.sexAgeStd ? `<span class="ps-sexage">${esc(s.sexAgeStd)}</span>` : "",
    ].filter(Boolean).join(dot);
  }
  // 班表上面:一分鐘安全複習(每人最多 3 個關鍵字,跟各自的「需要注意」同一份清單;點代號跳到那一位)
  function reviewHtml(entries, flagged) {
    const rows = entries.map((e) => { const c = caseById(e.caseId); return c ? { e, s: summary(c) } : null; }).filter(Boolean);
    if (!rows.length) return "";
    const any = rows.some((r) => r.s.quick && r.s.quick.keywords.length);
    return `<details class="ps-review" ${uiAttr("aria-label","全班安全速查","Shift safety")} ${safetyReviewOpen ? "open" : ""}>
      <summary>${ui("全班安全 · Shift safety","Shift safety")}${flagged ? ` <strong class="ps-stat-warn">${flagged} ${ui("位待核","to review")}</strong>` : ""}</summary>
      ${any ? `<table class="ps-review-table"><tbody>${rows.map(({ e, s }) => `<tr><td class="ps-time">${esc(e.time || "--:--")}</td>
        <th scope="row"><button type="button" class="ghost ps-review-pick" data-ps-select="${attr(e.id)}">${esc(s.displayCode || s.patientId || "—")}</button></th>
        <td>${s.quick && s.quick.keywords.length ? s.quick.keywords.map((k) => `<span class="ps-kw">${ui(k, window.AcuTingClinicalBriefUI?.cueEn?.(k) || k)}</span>`).join("") : `<span class="ps-q-none">${ui("沒有記錄的","None recorded")}</span>`}</td></tr>`).join("")}</tbody></table>`
        : `<p class="ps-q-none">${ui("無已記錄旗標 No flags on record","No flags on record")}</p>`}
    </details>`;
  }
  function notesListHtml(list) {
    return list.length ? `<ol class="ps-notes">${list.map((n) => `<li><time>${esc(fmtStamp(n.createdAt))}</time><p>${esc(n.text)}</p></li>`).join("")}</ol>` : "";
  }

  function entryHtml(e, isNext) {
    const c = caseById(e.caseId);
    const data = store.data();
    const notes = P.caseNotes(data, e.caseId);
    if (!c) {
      return `<article class="ps-card ps-missing${activeByDate[date] === e.id ? " is-active" : ""}" data-ps-entry="${attr(e.id)}"><div class="ps-row1"><span class="ps-time">${esc(e.time || "--:--")}</span>
        <span>${ui("這個病例找不到了(可能被刪除或還沒同步)。","This case could not be found. It may have been deleted or has not synced yet.")}</span>
        <button type="button" class="ghost" data-ps-remove="${attr(e.id)}">${ui("移出名單","Remove from schedule")}</button></div></article>`;
    }
    const view = clinicalBriefView(c, date, true);
    const s = view.summary;
    const open = openNotes.has(e.id);
    const flags = s.attention.filter((a) => a.level === "flag").length;
    const dayVisits = view.dayVisits;
    const st = statusLabel(e);
    return `<article class="ps-card${activeByDate[date] === e.id ? " is-active" : ""}${e.done ? " is-done" : ""}${flags ? " has-flag" : ""}${isNext ? " is-next" : ""}${st ? " is-cancelled" : ""}" data-ps-entry="${attr(e.id)}" data-ps-previous-visit="${attr(view.last?.id || "")}" data-ps-reading-case="${attr(c.id)}">
      ${st ? `<p class="ps-status-tag" role="status">${statusHtml(e)}${e.statusAt ? ` · ${esc(fmtStamp(e.statusAt).slice(11))}` : ""} <button type="button" class="ghost ps-noprint" data-ps-status="${attr(e.id)}" data-ps-status-to="">${ui("恢復 Restore","Restore")}</button></p>` : ""}
      ${isNext ? `<span class="ps-next-badge">${ui("下一位","Next")}</span>` : ""}
      <div class="ps-row1">
        <label class="ps-check" ${uiAttr("title","完成 Done","Done")}><input type="checkbox" data-ps-done="${attr(e.id)}" ${e.done ? "checked" : ""} ${st ? "disabled" : ""} ${uiAttr("aria-label","完成","Done")}><span></span></label>
        <input type="time" class="ps-time-input" value="${attr(e.time)}" data-ps-time="${attr(e.id)}" ${uiAttr("aria-label","時間","Time")}>
        <div class="ps-ident">${idLine(s)}</div>
        <button type="button" class="ghost ps-recode-btn ps-noprint" data-ps-recode="${attr(e.id)}" aria-expanded="${recodeEntry === e.id}">${ui("改代號","Edit code")}</button>
      </div>
      ${recodeEntry === e.id ? recodeHtml(c, s) : ""}
      <div class="ps-title"><strong>${s.title || s.chiefComplaint ? esc(s.title || s.chiefComplaint) : ui("未命名病例","Untitled case")}</strong></div>
      <div class="ps-lastvisit">${ui("上次就診","Last visit")} <b>${esc(s.lastVisit || "—")}</b>${s.daysSince !== null && s.daysSince >= 0 ? `(${s.daysSince} ${ui("天前","days ago")})` : ""} · ${ui("總診次","Visits")} ${s.visits}
        ${e.done && e.doneAt ? `<span class="ps-donetag">✓ ${esc(fmtStamp(e.doneAt).slice(11))} ${ui("完成","Done")}</span>` : ""}</div>
      ${clinicalBriefHtml(view, {latestDateInHeader: s.lastVisit === view.last?.visitDate, safetyFirst: true,
        referenceCard: (kind,id) => {
          if (!window.ACUTING_KNOWLEDGE_API?.hasRecord?.(kind,id)) return null;
          return window.ACUTING_KNOWLEDGE?.[kind==="formula"?"formulas":"herbs"]?.records?.find(r=>r.id===id);
        }, patientActions: hasFollowUp => `
      <div class="ps-actions ps-primary-action">
        <button type="button" class="ghost" data-ps-acupuncture>${ui("最近用穴 · Points","Recent points")}</button>
        ${hasFollowUp ? `<button type="button" class="ghost" data-ps-followup>${ui("追問 · Follow-up","Follow-up")}</button>` : ""}
        <button type="button" class="ghost" data-ps-open="${attr(c.id)}">${ui("打開病例 · Case","Open case")}</button>
      </div>`})}
      ${dayVisits.length ? `<h4 class="ps-current-visit">${ui("當日紀錄 · Selected-day visits","Selected-day visits")} · ${esc(date)}</h4>` : ""}
      ${dayVisits.map((n) => `${window.AcuTingPrePostUI?.view(n) || ""}${AcuTingClinicalBriefUI.fullSource(n)}<button type="button" class="ghost" data-ps-edit-visit="${attr(n.id)}" data-ps-case="${attr(c.id)}">${ui("前後分數 / 編輯","Pre/post scores · Edit")} ${esc(n.visitDate)} SOAP${n.visitNumber ? ` #${esc(n.visitNumber)}` : ""}</button><button type="button" class="ps-noprint" data-ps-checkout="${attr(n.id)}" data-ps-case="${attr(c.id)}">${ui("結帳 · Checkout","Checkout")}</button>`).join("")}
      <div class="ps-actions">
        <button type="button" class="ghost" data-ps-togglenote="${attr(e.id)}" aria-expanded="${open}">${ui("心得","Notes")}${notes.length ? `(${notes.length})` : ""}</button>
        ${date === today() ? `<button type="button" class="ghost" data-ps-soap="${attr(c.id)}">${ui("新增 SOAP","Add SOAP")}</button>` : ""}
        ${st ? "" : `<button type="button" class="ghost ps-noprint" data-ps-status="${attr(e.id)}" data-ps-status-to="cancelled">${ui("取消預約","Cancel appointment")}</button>
        <button type="button" class="ghost ps-noprint" data-ps-status="${attr(e.id)}" data-ps-status-to="noshow">${ui("沒來","No-show")}</button>`}
        <button type="button" class="ghost ps-noprint" data-ps-move="${attr(e.id)}" aria-expanded="${moveEntryId === e.id}">${ui("改到別天","Reschedule")}</button>
        <button type="button" class="ghost ps-remove" data-ps-remove="${attr(e.id)}">${ui("移出名單","Remove from schedule")}</button>
      </div>
      ${moveEntryId === e.id ? `<div class="ps-move ps-noprint">
        <label>${ui("改到","Move to")} <input type="date" data-ps-move-date value="${attr(moveDraft.date)}"></label>
        <label>${ui("時間","Time")} <input type="time" data-ps-move-time value="${attr(moveDraft.time || e.time)}"></label>
        <button type="button" data-ps-move-go="${attr(e.id)}">${ui("移過去","Move")}</button>
        <button type="button" class="ghost" data-ps-move-cancel>${ui("不改了","Cancel")}</button>
        <small>${ui("心得跟著病例走,不用搬;那天已經排了這位就只更新時間。","Notes stay with the case. If already scheduled that day, only the time changes.")}</small>
      </div>` : ""}
      ${open ? `<div class="ps-notebox">
        ${notesListHtml(notes)}
        <textarea rows="3" maxlength="${P.MAX_NOTE_CHARS}" data-ps-notetext="${attr(e.id)}" ${uiAttr("placeholder","這位病人的心得、觀察、下次想試的(會加上時間,存在病例最後面;只加不改)","Notes, observations and ideas for next time. Time-stamped and appended to the case. Saved notes cannot be edited.")}>${esc(drafts[e.id] || "")}</textarea>
        <button type="button" data-ps-savenote="${attr(e.id)}" data-ps-case="${attr(c.id)}">${ui("存心得","Save note")}</button>
      </div>` : ""}
    </article>`;
  }

  // 改顯示代號:四個字母按鈕只換開頭那個字母(看到病人之後最常改的就是這個),也可以整個重打。
  function recodeHtml(c, s) {
    const cur = recodeDraft || s.displayCode || "";
    return `<div class="ps-recode ps-noprint" role="group" ${uiAttr("aria-label","改顯示代號","Change display code")}>
      <span class="ps-recode-label">${ui("開頭字母","First letter")}</span>
      ${LETTERS.map(([L, name]) => `<button type="button" class="ghost ps-letter-btn" data-ps-recode-letter="${L}" ${uiAttr("title",name,name.slice(name.indexOf(" ")+1))} aria-pressed="${cur.charAt(0).toUpperCase() === L}">${L}</button>`).join("")}
      <input type="text" data-ps-recode-input value="${attr(cur)}" maxlength="8" autocomplete="off" spellcheck="false" ${uiAttr("aria-label","新的顯示代號","New display code")} ${uiAttr("placeholder","例 AQZ","e.g. AQZ")}>
      <button type="button" data-ps-recode-save="${attr(c.id)}">${ui("存代號","Save code")}</button>
      <button type="button" class="ghost" data-ps-recode-cancel>${ui("不改了","Cancel")}</button>
      <small>${ui("這位病人的每個病例一起改顯示代號，重複代號會擋下來。病人編號不變","Changes the display code across all cases for this patient. Duplicate codes are blocked. Patient ID stays the same")} ${esc(s.patientId || "")}</small>
    </div>`;
  }
  function newPatientHtml() {
    const code = np.letter && np.initials ? (np.letter + np.initials).toUpperCase() : "";
    return `<section class="ps-newpt ps-noprint" ${uiAttr("aria-label","新病人 New patient","New patient")}>
      <h5>${ui("＋ 新病人 · New patient","＋ New patient")}</h5>
      <p class="hi-hint">${ui("只建病人(顯示代號 + 系統自動給的病人編號),還沒有病歷。下班後 ChatGPT 整合的交接檔用這個代號或編號就會接到這位。","Creates a patient with a display code and system ID, without a visit. The post-shift ChatGPT handoff can match either identifier.")}</p>
      <fieldset class="ps-newpt-letters"><legend>${ui("開頭字母(必選,不猜)","First letter (required, do not guess)")}</legend>
        ${LETTERS.map(([L, name]) => `<label><input type="radio" name="psNpLetter" value="${L}" ${np.letter === L ? "checked" : ""}> ${L} <small>${ui(name,name.slice(name.indexOf(" ")+1))}</small></label>`).join("")}
      </fieldset>
      <div class="ps-newpt-row">
        <label>${ui("名姓縮寫","Initials")} <input type="text" id="psNpInitials" value="${attr(np.initials)}" maxlength="4" autocomplete="off" spellcheck="false" ${uiAttr("placeholder","例 XQ","e.g. XQ")}></label>
        <label>${ui("時間","Time")} <input type="time" id="psNpTime" value="${attr(np.time)}"></label>
        <label>${ui("性別","Sex")} <select id="psNpSex">${choice("",np.sex,"不填","Unspecified")}${["F","M","Other"].map(v=>choice(v,np.sex,v)).join("")}</select></label>
        <label>${ui("地點","Site")} <select id="psNpSite">${choice("external",np.site,"外部診所","External clinic")}${choice("bastyr",np.site,"Bastyr")}${choice("home",np.site,"自家","Home")}</select></label>
        <label class="ps-newpt-title">${ui("主訴(可留空)","Chief complaint (optional)")}<input type="text" id="psNpTitle" value="${attr(np.title)}" autocomplete="off" ${uiAttr("placeholder","留空 = New patient — chief complaint pending","Blank = New patient — chief complaint pending")}></label>
      </div>
      <p class="ps-newpt-preview" id="psNpPreview">${codePreview(code)}</p>
      <button type="button" id="psNpCreate">${ui("建立並加入","Create and add to")} ${esc(date)}</button>
    </section>`;
  }

  function rosterHtml(entries) {
    const active = activeByDate[date], index = entries.findIndex((e)=>e.id===active);
    const title = (e) => { const c = caseById(e.caseId); return [e.time || "—", c?.displayCode || c?.patientCode || "Missing case", c?.caseTitle || ""].filter(Boolean).join(" · "); };
    return `<aside class="ps-roster ps-noprint" ${uiAttr("aria-label","Schedule 今日班表","Schedule")}><h4>${ui("班表 · Schedule","Schedule")}</h4>
      ${entries.length > 4 ? `<input type="search" id="psRosterSearch" ${uiAttr("placeholder","搜尋代號、主訴 Search","Search by code or complaint")} ${uiAttr("aria-label","搜尋班表 Search schedule","Search schedule")} autocomplete="off" value="${attr(rosterQuery)}">` : ""}
      <p id="psRosterEmpty" class="hi-hint" role="status" hidden>${ui("找不到符合的病例 No matches","No matches")}</p>
      <nav class="ps-roster-list" ${uiAttr("aria-label","Patients 班表病例","Scheduled patients")}>${entries.map((e)=>{ const c=caseById(e.caseId),v=c?summary(c):null; return `<button type="button" class="ghost ps-roster-item" data-ps-select="${attr(e.id)}" aria-pressed="${e.id===active}" data-ps-search="${attr([title(e), v?.patientId, v?.chiefComplaint].filter(Boolean).join(" "))}"><time>${esc(e.time || "—")}</time><span><strong>${esc(v?.displayCode || v?.patientId || "Missing case")}</strong><span>${c?.caseTitle ? esc(c.caseTitle) : ui("病例尚未同步","Case not synced")}</span>${e.done || e.status || v?.attention.some((a) => a.level === "flag") ? `<small>${[e.done ? ui("✓ 已完成","✓ Done") : "", statusHtml(e), v?.attention.some((a) => a.level === "flag") ? ui("⚠ 先確認","⚠ Review first") : ""].filter(Boolean).join(" · ")}</small>` : ""}</span></button>`; }).join("")}</nav>
      ${entries.length ? `<div class="ps-patient-step">
        <button class="ghost" type="button" data-ps-select="${attr(entries[index-1]?.id || "")}" ${index<=0?"disabled":""} ${uiAttr("aria-label","上一位 Previous","Previous patient")}>‹</button>
        <span class="ps-step-count">${index+1} / ${entries.length}</span>
        <div class="ps-mobile-picker"><label class="sr-only" for="psPatientSelect">${ui("選擇病例 Patient","Choose patient")}</label><select id="psPatientSelect">${entries.map((e)=>`<option value="${attr(e.id)}" ${e.id===active?"selected":""}>${esc([title(e), statusLabel(e)].filter(Boolean).join(" · "))}</option>`).join("")}</select></div>
        <button class="ghost" type="button" data-ps-select="${attr(entries[index+1]?.id || "")}" ${index>=entries.length-1?"disabled":""} ${uiAttr("aria-label","下一位 Next","Next patient")}>›</button>
      </div>` : ""}
    </aside>`;
  }

  function hitsHtml() {
    const inList = new Set(P.dayEntries(store.data() || P.emptyData(), date).map((e) => e.caseId));
    const term = q.trim().toLowerCase();
    if (!term) return "";
    const hits = cases().filter((c) => !inList.has(c.id)).map((c) => ({ c, s: summary(c) })).filter(({ c, s }) =>
      [s.displayCode, s.patientId, s.title, s.chiefComplaint, c.id].join(" ").toLowerCase().includes(term))
      .sort((a, b) => String(b.s.lastVisit).localeCompare(String(a.s.lastVisit))).slice(0, 12);
    return hits.length ? `<ul class="ps-hits">${hits.map(({ c, s }) => `<li><button type="button" data-ps-add="${attr(c.id)}">
        <span class="ps-ident">${idLine(s)}</span><span class="ps-hit-title">${s.title || s.chiefComplaint ? esc(s.title || s.chiefComplaint) : ui("未命名病例","Untitled case")}</span>
        <small>${ui("上次","Last visit")} ${esc(s.lastVisit || "—")} · ${ui("診次","Visits")} ${s.visits}</small><b>＋ ${ui("加入","Add")}</b></button></li>`).join("")}</ul>`
      : `<p class="hi-hint">${inList.size ? ui("找不到符合的病例(已在名單上的不列出)。","No matching cases. Scheduled cases are excluded.") : ui("找不到符合的病例。","No matching cases.")}</p>`;
  }
  // 搜尋框本身不重畫(重畫會打斷中文輸入法的選字),只換下面的結果
  function pickerHtml() {
    return `<section class="ps-picker ps-noprint" ${uiAttr("aria-label","加入病人","Add patient")}>
      <div class="ps-picker-bar">
        <input type="search" id="psQ" ${uiAttr("aria-label","搜尋病人加入名單","Search patients to add")} ${uiAttr("placeholder",`搜尋顯示代號、病人 ID、病名… 加入${date === today() ? "今天" : date}名單`,`Search by code, ID or diagnosis to add to ${date}`)} value="${attr(q)}" autocomplete="off">
        <input type="time" id="psAddTime" value="${attr(addTime)}" ${uiAttr("aria-label","預約時間(可留空)","Appointment time (optional)")} ${uiAttr("title","時間(可留空,之後再填)","Optional time. Set it later.")}>
      </div>
      <div id="psHits">${hitsHtml()}</div>
    </section>`;
  }
  // ── 貼上排程(Claude 給的那一段)→ 預覽 → 加入 ──
  let importText = "", manageOpen = false, importOpen = false, preview = null;   // preview = {date, rows, errors}
  function importHtml(first = false) {
    const P_ = preview && {...preview, rows:AcuTingClinicalBriefUI.resolveScheduleRows(preview.rows)};
    let body = "";
    if (P_) {
      const ok = P_.rows.filter((r) => r.caseId).length, bad = P_.rows.length - ok;
      const d = P_.date ? new Date(P_.date + "T12:00:00") : null;
      body = `<div class="ps-imp-preview">
        ${P_.errors.length ? `<ul class="ps-imp-err">${P_.errors.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
        ${P_.date ? `<p class="ps-imp-date">排到 <b>${esc(P_.date)}(${WEEK[d.getDay()]})</b> · 對到 ${ok} 位${bad ? ` · <span class="ps-stat-warn">${bad} 行對不到或重複(不會加入)</span>` : ""}</p>` : ""}
        <ol class="ps-imp-rows">${P_.rows.map((r, i) => {
          if (r.dupOf) { const dc = caseById(r.dupOf); return `<li class="is-bad"><span class="ps-time">${esc(r.time || "--:--")}</span> <span>重複(跟上面的 ${esc((dc && (dc.displayCode || dc.patientCode)) || r.dupOf)} 是同一個病例),略過:「${esc(r.line)}」</span></li>`; }
          if (r.candidates.length > 1) return `<li class="${r.caseId ? "" : "is-bad"}"><time>${esc(r.time || "—")}</time><span>${esc(r.line)}</span><label>Verify case · 確認病例<select data-ps-imp-pick="${i}"><option value="">Choose explicitly · 請明確選擇</option>${r.candidates.map((id)=>{const cc=caseById(id);return `<option value="${attr(id)}" ${id===r.caseId?"selected":""}>${esc([cc?.displayCode,cc?.patientCode,cc?.caseTitle].filter(Boolean).join(" · "))}</option>`;}).join("")}</select></label><small>Multiple matches · 尚未選擇時不會加入</small></li>`;
          if (!r.caseId) return `<li class="is-bad"><span class="ps-time">${esc(r.time || "--:--")}</span> <span>✗ 對不到:「${esc(r.line)}」</span></li>`;
          const c = caseById(r.caseId), s = c ? summary(c) : null;
          return `<li><span class="ps-time">${esc(r.time || "--:--")}</span> <span class="ps-ident">${s ? idLine(s) : esc(r.caseId)}</span> <span class="ps-hit-title">${esc(s ? (s.title || s.chiefComplaint) : "")}</span></li>`;
        }).join("")}</ol>
        ${P_.date && ok ? `<button type="button" id="psImpApply">加入 ${ok} 位到 ${esc(P_.date)}</button>` : ""}
      </div>`;
    }
    return `<details class="ps-import ps-noprint" ${importOpen || first ? "open" : ""}>
      <summary>${ui("貼上排程(Claude 給的日期 + 時間 + 代號)","Paste schedule (date, time and code from Claude)")}</summary>
      <textarea id="psImpText" rows="5" ${uiAttr("aria-label","貼上排程","Paste schedule")} ${uiAttr("placeholder","2026-12-01\n09:30 XAA\n14:30 XBB\n(一行一位,時間在前在後都可以;已在名單上的只會更新時間)","2026-12-01\n09:30 XAA\n14:30 XBB\nOne per line. Time can come first or last. Existing entries only update the time.")}>${esc(importText)}</textarea>
      <button type="button" class="ghost" id="psImpPreview">${ui("預覽","Preview")}</button>
      ${body}
    </details>`;
  }
  // 精簡流程(Ting 2026-12-24「整套上線」):這天還沒排人時,貼上排程直接攤開在外面;有人之後收回「班表工具」。
  function wireImport(el) {
    const manage = el.querySelector(".ps-manage");
    manage?.addEventListener("toggle", () => { manageOpen = manage.open; });
    const det = el.querySelector(".ps-import");
    det?.addEventListener("toggle", () => { importOpen = det.open; });
    const ta = el.querySelector("#psImpText");
    ta?.addEventListener("input", () => {
      importText = ta.value;
      preview = null;
      el.querySelector(".ps-imp-preview")?.remove();
    });
    // 貼上就出預覽;要不要加入仍然自己按
    ta?.addEventListener("paste", () => setTimeout(() => el.querySelector("#psImpPreview")?.click(), 0));
    el.querySelector("#psImpPreview")?.addEventListener("click", () => {
      importText = ta ? ta.value : importText;
      const parsed = P.parseSchedule(importText, date);
      preview = Object.assign({}, parsed, { rows: AcuTingClinicalBriefUI.reviewSchedule(parsed, cases(), P) });
      importOpen = true; render();
    });
    el.querySelectorAll("[data-ps-imp-pick]").forEach((s) => s.addEventListener("change", () => {
      const r = preview && preview.rows[Number(s.dataset.psImpPick)];
      if (r) r.caseId = s.value;
      render();
    }));
    el.querySelector("#psImpApply")?.addEventListener("click", () => {
      if (!preview || !preview.date) return;
      let res = null;
      const target = preview.date;
      const ok = run((d) => { res = P.applySchedule(d, target, preview.rows, nowStamp(), newId); return res.data; }, "");
      if (ok && res) {
        manageOpen = false;
        msg = { text: `已排到 ${target}:新加 ${res.added} 位、更新時間 ${res.updated} 位${res.skipped ? `、略過 ${res.skipped} 行(對不到或重複)` : ""}${msg.text}`, ok: true };
        date = target; preview = null; importText = ""; importOpen = false;
      }
      render();
    });
  }

  function wireHits(el) {
    el.querySelectorAll("[data-ps-add]").forEach((b) => b.addEventListener("click", () => {
      const t = (root().querySelector("#psAddTime") || {}).value || "";
      if (run((d) => P.addEntry(d, date, b.dataset.psAdd, t, nowStamp(), newId), "已加入名單")) { q = ""; addTime = ""; }
      render();
    }));
  }

  function exportHtml(entries) {
    if (typeof preshiftExport !== "function" || typeof window.AcuTingPreshiftExport?.build !== "function") return "";
    const chosen = exportSelectionByDate.get(date);
    const seen = new Set();
    const choices = entries.flatMap((entry) => {
      const item = caseById(entry.caseId);
      if (!item?.patientCode || seen.has(item.id)) return [];
      seen.add(item.id);
      const title = [entry.time, item.displayCode, item.patientCode].filter(Boolean).join(" · ");
      return [`<label><input type="checkbox" value="${attr(item.id)}" data-ps-export-case ${!chosen || chosen.has(item.id) ? "checked" : ""}> ${esc(title)}</label>`];
    });
    if (!choices.length) return "";
    return `<details id="psHandoffExport" class="ps-noprint ps-export"${exportOpen ? " open" : ""}>
      <summary>${ui("診前匯出 · AI Handoff","AI Handoff")}</summary>
      <fieldset><legend>${ui("選取病例 Select cases","Select cases")}</legend>${choices.join("")}</fieldset>
      <p class="ps-export-note">${ui("交接唯讀。提供給外部 AI 前，請在核准環境人工複核自由文字與身分資料。","Read-only handoff. Manually review free text and identifiers in an approved environment before sharing with external AI.")}</p>
      <button type="button" class="ghost" data-ps-export-preview>${ui("預覽 Preview","Preview")}</button>
      <p data-ps-export-status role="status"></p>
      <textarea data-ps-export-text ${uiAttr("aria-label","交接預覽 Handoff preview","Handoff preview")} rows="8" readonly hidden></textarea>
      <div class="ps-actions" data-ps-export-actions hidden>
        <button type="button" class="ghost" data-ps-export-copy>${ui("複製 Markdown","Copy Markdown")}</button>
        <button type="button" class="ghost" data-ps-export-download>${ui("下載 JSON","Download JSON")}</button>
      </div>
    </details>`;
  }

  function wireExport(el, entries) {
    const panel = el.querySelector("#psHandoffExport");
    if (!panel) return;
    const status = panel.querySelector("[data-ps-export-status]");
    const preview = panel.querySelector("[data-ps-export-text]");
    const actions = panel.querySelector("[data-ps-export-actions]");
    const checkedCases = () => new Set([...panel.querySelectorAll("[data-ps-export-case]:checked")].map((input) => input.value));
    const reset = () => {
      preview.value = "";
      preview.hidden = actions.hidden = true;
      status.textContent = "";
    };
    let result = null;
    let version = 0;
    panel.addEventListener("toggle", () => { exportOpen = panel.open; });
    panel.addEventListener("change", () => {
      exportSelectionByDate.set(date, checkedCases());
      version++; result = null; reset();
    });
    panel.querySelector("[data-ps-export-preview]").addEventListener("click", async () => {
      result = null;
      reset();
      const selection = checkedCases();
      if (!selection.size) { status.innerHTML = ui("請先選取病例。","Select a case first."); return; }
      const requestVersion = ++version;
      const requestDate = date;
      const picks = entries.filter((entry) => selection.has(entry.caseId)).map(({ caseId, time }) => ({ caseId, time }));
      try {
        const packet = await preshiftExport(requestDate, picks);
        if (!panel.isConnected || date !== requestDate || requestVersion !== version) return;
        if (packet?.data?.schema !== "acuting-preshift-export-v1" || typeof packet.json !== "string"
            || typeof packet.markdown !== "string" || !packet.markdown.trim()) {
          throw new Error("No approved export packet");
        }
        result = packet;
        preview.value = packet.markdown;
        preview.hidden = actions.hidden = false;
        const {patients, skipped, redactedLines, schema} = packet.data;
        const noHistory = patients.filter((entry) => !entry.lastTreatment).length;
        status.innerHTML = ui(`${requestDate} · 匯出 ${patients.length} 位 · 移除 ${redactedLines} 行${skipped.length ? ` · 略過 ${skipped.length} 筆` : ""}${noHistory ? ` · ${noHistory} 位無歷史就診` : ""} · ${schema}`, `${requestDate} · Patients exported ${patients.length} · Lines removed ${redactedLines}${skipped.length ? ` · Skipped ${skipped.length}` : ""}${noHistory ? ` · No prior visits ${noHistory}` : ""} · ${schema}`);
      } catch (_) {
        if (panel.isConnected && requestVersion === version) status.innerHTML = ui("目前無法產生交接檔。","Unable to generate the handoff.");
      }
    });
    panel.querySelector("[data-ps-export-copy]").addEventListener("click", async () => {
      if (!result) return;
      try { await navigator.clipboard.writeText(result.markdown); status.innerHTML = ui("已複製 Markdown。","Markdown copied."); }
      catch (_) { preview.focus(); preview.select(); status.innerHTML = ui("請複製已選取的文字。","Copy the selected text."); }
    });
    panel.querySelector("[data-ps-export-download]").addEventListener("click", () => {
      if (!result) return;
      const url = URL.createObjectURL(new Blob([result.json], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `acuting-preshift-${date}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  function render() {
    const el = root();
    if (!el) return;
    if (!date) date = today();
    const data = store.ensure();
    if (!data) {
      el.innerHTML = `<p class="note warn" role="alert"><strong>${ui("讀不到診前單 · Pre-shift unavailable","Pre-shift unavailable")}</strong><br>${esc(store.error())}<br>${ui("病例也讀不到的話,先在病例頁輸入通行碼。","If cases are also unavailable, enter the passcode on the Cases page.")}</p>`;
      return;
    }
    const entries = P.dayEntries(data, date);
    const active = P.activeEntries(entries);   // 取消 / 沒來的不算人數、不當下一位,但卡片留著可以恢復
    const offList = entries.length - active.length;
    if (!entries.some((e)=>e.id===activeByDate[date])) activeByDate[date]=(active.find((e)=>!e.done)||entries[0])?.id || "";
    const done = active.filter((e) => e.done).length;
    const nextId = date === today() ? ((active.find((e) => !e.done) || {}).id || "") : "";   // 只有今天標「下一位」
    const d = new Date(date + "T12:00:00");
    const flagged = entries.filter((e) => { const c = caseById(e.caseId); return c && summary(c).attention.some((a) => a.level === "flag"); }).length;
    const dayNoteList = P.dayNotes(data, date);
    el.innerHTML = `
      <header class="ps-head">
        <div class="ps-headline">
          <div class="ps-datebar ps-noprint">
            <button type="button" class="ghost" data-ps-day="-1" ${uiAttr("aria-label","前一天","Previous day")}>‹</button>
            <input type="date" id="psDate" value="${attr(date)}" ${uiAttr("aria-label","診前日期 Shift date","Shift date")}>
            <button type="button" class="ghost" data-ps-day="1" ${uiAttr("aria-label","後一天","Next day")}>›</button>
            ${date !== today() ? `<button type="button" class="ghost" data-ps-day="0">${ui("回今天","Today")}</button>` : ""}
          </div>
          <h3 class="ps-dayline ps-print-date">${esc(date)} ${dayName(d)}</h3>
          <div class="ps-stats">
            <span class="ps-noprint">${date === today() ? ui("今天 · ","Today · ") : ""}${dayName(d)}</span>
            <span><b>${done}</b> / ${active.length} ${ui("Done · 已完成","Done")}</span>
            ${offList ? `<span>${offList} ${ui("取消／未到","cancelled or absent")}</span>` : ""}
          </div>
        </div>
        ${active.length ? `<div class="ps-progress" aria-hidden="true"><i style="width:${Math.round((done / active.length) * 100)}%"></i></div>` : ""}
      </header>
      ${msg.text ? `<p class="ps-msg ${msg.ok ? "ok" : "bad"}" role="status">${esc(msg.text)}</p>` : ""}
      <div class="ps-prep-tools ps-noprint">
        ${exportHtml(active)}
        ${reviewHtml(entries, flagged)}
        <button type="button" class="ghost" data-ps-handoff>${ui("匯入就診交接 · Import","Import visits")}</button>
        ${entries.length ? "" : importHtml(true)}
        <details class="ps-manage" ${manageOpen ? "open" : ""}>
          <summary>${ui("班表工具 · Tools","Tools")}</summary>
          <div class="ps-tool-options">
            <button type="button" class="ghost" id="psPrint">${ui("列印整天 · Print","Print")}</button>
            ${AcuTingClinicalBriefUI.languageControl(AcuTingClinicalBriefUI.labelMode())}
            <small>${ui("儲存位置","Storage")} · ${storeLabel()}</small>
          </div>
          ${pickerHtml()}${newPatientHtml()}${entries.length ? importHtml() : ""}
        </details>
      </div>
      <div class="ps-workspace">${rosterHtml(entries)}<div class="ps-list">
        ${entries.length ? entries.map((e) => entryHtml(e, e.id === nextId)).join("") : `<div class="case-empty">${ui("這天還沒有排病人。可從「班表工具」加入病例，時間可稍後填寫。","No patients scheduled. Add a case from Tools. You can set the time later.")}</div>`}
      </div>
      </div>
      <section class="ps-daynote" ${uiAttr("aria-label","當天心得","Shift notes")}>
        <h4>${ui("當天心得 Shift notes","Shift notes")}</h4>
        ${notesListHtml(dayNoteList)}
        <textarea rows="3" maxlength="${P.MAX_NOTE_CHARS}" id="psDayNote" class="ps-noprint" ${uiAttr("aria-label","今天的整體心得","Shift note")} ${uiAttr("placeholder","有空檔或下班後寫一下今天的整體心得(會加上時間;只加不改)","Add a time-stamped shift note. Saved notes cannot be edited.")}>${esc(drafts["day:" + date] || "")}</textarea>
        <button type="button" id="psSaveDayNote" class="ps-noprint">${ui("存當天心得","Save shift note")}</button>
      </section>`;
    el.querySelectorAll(".ps-card details").forEach((d,i)=>{
      const key = `${date}:${d.closest("[data-ps-entry]")?.dataset.psEntry}:${i}`;
      d.open=expandedBriefs.has(key);
      d.addEventListener("toggle",()=>{if(d.open) expandedBriefs.add(key);else expandedBriefs.delete(key);});
    });
    wire(el);
    wireExport(el, active);
  }

  function wire(el) {
    el.querySelectorAll("[data-cb-reference]").forEach(button=>button.addEventListener("click",()=>{
      const {cbReference,cbCard}=button.dataset;
      if(window.ACUTING_KNOWLEDGE_API?.hasRecord?.(cbReference,cbCard)) openKnowledgeRecord(cbReference,cbCard);
    }));
    const choose = (id, fromSelect) => {
      if (!id) return;
      activeByDate[date] = id;
      render();
      const next = fromSelect ? el.querySelector("#psPatientSelect") : [...el.querySelectorAll(".ps-roster-list [data-ps-select]")].find((b) => b.dataset.psSelect === id);
      (next?.getClientRects().length ? next : el.querySelector("#psPatientSelect"))?.focus({preventScroll:true});
    };
    el.querySelectorAll("[data-ps-select]").forEach((b)=>b.addEventListener("click",()=>choose(b.dataset.psSelect)));
    el.querySelector("#psPatientSelect")?.addEventListener("change",(e)=>choose(e.target.value,true));
    const safetyReview = el.querySelector(".ps-review");
    safetyReview?.addEventListener("toggle", () => { safetyReviewOpen = safetyReview.open; });
    const rosterSearch = el.querySelector("#psRosterSearch");
    if (rosterSearch) {
      const filter = () => {
        rosterQuery = rosterSearch.value;
        const query = rosterQuery.trim().toLowerCase();
        const items = [...el.querySelectorAll("[data-ps-search]")];
        for (const item of items) item.hidden = !item.dataset.psSearch.toLowerCase().includes(query);
        el.querySelector("#psRosterEmpty").hidden = items.some((item) => !item.hidden);
      };
      rosterSearch.addEventListener("input", (event) => { if (!event.isComposing) filter(); });
      rosterSearch.addEventListener("compositionend", filter);
      filter();
    }
    const keepDraft = (k, v) => { if (v) drafts[k] = v; else delete drafts[k]; };
    el.querySelector("#psDate")?.addEventListener("change", (ev) => { if (P.isISODate(ev.target.value)) { date = ev.target.value; rosterQuery = ""; msg = { text: "", ok: true }; preview = null; render(); } });
    el.querySelectorAll("[data-ps-day]").forEach((b) => b.addEventListener("click", () => {
      const n = Number(b.dataset.psDay); date = n === 0 ? today() : shiftDate(date, n); rosterQuery = ""; msg = { text: "", ok: true }; preview = null; render();
    }));
    // 列印:草稿區全部展開再印(收起的 <details> 印不出內容)
    el.querySelector("#psPrint")?.addEventListener("click", () => { window.print(); });
    const qEl = el.querySelector("#psQ");
    if (qEl) {
      const refresh = () => { q = qEl.value; const box = root().querySelector("#psHits"); if (box) { box.innerHTML = hitsHtml(); wireHits(box); } };
      qEl.addEventListener("input", (ev) => { if (!ev.isComposing) refresh(); });
      qEl.addEventListener("compositionend", refresh);
    }
    el.querySelector("#psAddTime")?.addEventListener("change", (ev) => { addTime = ev.target.value; });
    wireHits(el);
    wireImport(el);
    el.querySelectorAll("[data-ps-time]").forEach((inp) => inp.addEventListener("change", () => {
      run((d) => P.setTime(d, date, inp.dataset.psTime, inp.value), "時間已更新"); render();
    }));
    el.querySelectorAll("[data-ps-done]").forEach((cb) => cb.addEventListener("change", () => {
      run((d) => P.setDone(d, date, cb.dataset.psDone, cb.checked, nowStamp()), cb.checked ? "已勾完成" : "已取消完成"); render();
    }));
    // ── 班表當天的變動 ──
    el.querySelectorAll("[data-ps-status]").forEach((b) => b.addEventListener("click", () => {
      const to = b.dataset.psStatusTo || "";
      run((d) => P.setStatus(d, date, b.dataset.psStatus, to, nowStamp()), to ? `已標成「${P.STATUSES[to]}」(還在名單上,可以恢復)` : "已恢復"); render();
    }));
    el.querySelectorAll("[data-ps-move]").forEach((b) => b.addEventListener("click", () => {
      moveEntryId = moveEntryId === b.dataset.psMove ? "" : b.dataset.psMove; moveDraft = { date: "", time: "" }; render();
    }));
    el.querySelector("[data-ps-move-date]")?.addEventListener("change", (ev) => { moveDraft.date = ev.target.value; });
    el.querySelector("[data-ps-move-time]")?.addEventListener("change", (ev) => { moveDraft.time = ev.target.value; });
    el.querySelector("[data-ps-move-cancel]")?.addEventListener("click", () => { moveEntryId = ""; render(); });
    el.querySelector("[data-ps-move-go]")?.addEventListener("click", (ev) => {
      const box = ev.target.closest(".ps-move");
      const to = (box.querySelector("[data-ps-move-date]") || {}).value || "";
      const t = (box.querySelector("[data-ps-move-time]") || {}).value || "";
      if (run((d) => P.moveEntry(d, date, ev.currentTarget.dataset.psMoveGo, to, t, nowStamp(), newId), `已改到 ${to}${t ? " " + t : ""}`)) { moveEntryId = ""; moveDraft = { date: "", time: "" }; }
      render();
    });
    // ── 改顯示代號 ──
    el.querySelectorAll("[data-ps-recode]").forEach((b) => b.addEventListener("click", () => {
      recodeEntry = recodeEntry === b.dataset.psRecode ? "" : b.dataset.psRecode; recodeDraft = ""; render();
      root().querySelector("[data-ps-recode-input]")?.focus();
    }));
    const recodeInput = el.querySelector("[data-ps-recode-input]");
    recodeInput?.addEventListener("input", () => { recodeDraft = recodeInput.value; });
    el.querySelectorAll("[data-ps-recode-letter]").forEach((b) => b.addEventListener("click", () => {
      const cur = (recodeInput ? recodeInput.value : recodeDraft).trim();
      recodeDraft = b.dataset.psRecodeLetter + cur.slice(1);
      if (recodeInput) recodeInput.value = recodeDraft;
      el.querySelectorAll("[data-ps-recode-letter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
    el.querySelector("[data-ps-recode-cancel]")?.addEventListener("click", () => { recodeEntry = ""; recodeDraft = ""; render(); });
    el.querySelector("[data-ps-recode-save]")?.addEventListener("click", (ev) => {
      const w = caseWrite();
      const value = recodeInput ? recodeInput.value : recodeDraft;
      if (!w) { msg = { text: "病例寫入模組沒載入,代號沒改。請重新整理。", ok: false }; render(); return; }
      const r = w.setPatientDisplayCode(ev.currentTarget.dataset.psRecodeSave, value);
      if (r.ok) { msg = { text: `代號已改:${r.from || "(原本沒有)"} → ${r.to}(病人編號 ${r.patientCode} 不變)`, ok: true }; recodeEntry = ""; recodeDraft = ""; }
      else { msg = { text: r.errors.join(";"), ok: !!r.unchanged }; recodeDraft = value; }
      render();
    });
    // ── 新病人 ──
    el.querySelectorAll('input[name="psNpLetter"]').forEach((r) => r.addEventListener("change", () => { np.letter = r.value; syncNpPreview(); }));
    const npBind = (sel, key) => { const x = el.querySelector(sel); x?.addEventListener("input", () => { np[key] = x.value; syncNpPreview(); }); x?.addEventListener("change", () => { np[key] = x.value; syncNpPreview(); }); };
    npBind("#psNpInitials", "initials"); npBind("#psNpTime", "time"); npBind("#psNpSex", "sex"); npBind("#psNpSite", "site"); npBind("#psNpTitle", "title");
    el.querySelector("#psNpCreate")?.addEventListener("click", () => {
      const w = caseWrite();
      if (!w) { msg = { text: "病例寫入模組沒載入,什麼都沒建。請重新整理。", ok: false }; render(); return; }
      if (!np.letter) { msg = { text: "先選開頭字母(A / B / W / M),系統不猜。", ok: false }; render(); return; }
      if (!P.isTime(np.time)) { msg = { text: "時間格式要像 14:30(也可以留空)", ok: false }; render(); return; }
      const r = w.createNewPatient({ displayCode: np.letter + np.initials, sex: np.sex, clinicSite: np.site, caseTitle: np.title });
      if (!r.ok) { msg = { text: r.errors.join(";"), ok: false }; render(); return; }
      const added = run((d) => P.addEntry(d, date, r.caseId, np.time, nowStamp(), newId), "");
      const tail = r.placeholderTitle ? "病例標題先放佔位字,診後匯入時換成真正的主訴。" : "";
      msg = added
        ? { text: `已建立 ${r.displayCode} · ${r.patientCode},加到 ${date}${np.time ? " " + np.time : ""}。${tail}`, ok: true }
        : { text: `已建立 ${r.displayCode} · ${r.patientCode},但沒加進名單(${msg.text});用上面的搜尋框再加一次。`, ok: false };
      if (added) {
        const entry = P.dayEntries(store.data(), date).find((e) => e.caseId === r.caseId);
        if (entry) activeByDate[date] = entry.id;
        Object.assign(np, { letter: "", initials: "", time: "", sex: "", title: "" });
      }
      render();
    });
    el.querySelectorAll("[data-ps-remove]").forEach((b) => b.addEventListener("click", () => {
      run((d) => P.removeEntry(d, date, b.dataset.psRemove), "已移出名單(病例與心得都沒動)"); render();
    }));
    el.querySelectorAll("[data-ps-togglenote]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.psTogglenote; if (openNotes.has(id)) openNotes.delete(id); else openNotes.add(id); render();
      root().querySelector(`[data-ps-notetext="${CSS.escape(id)}"]`)?.focus();
    }));
    el.querySelectorAll("[data-ps-notetext]").forEach((ta) => ta.addEventListener("input", () => keepDraft(ta.dataset.psNotetext, ta.value)));
    el.querySelectorAll("[data-ps-savenote]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.psSavenote, ta = root().querySelector(`[data-ps-notetext="${CSS.escape(id)}"]`);
      if (run((d) => P.addNote(d, { caseId: b.dataset.psCase, date, text: ta ? ta.value : "" }, nowStamp(), newId), "心得已存,病例頁最後面也看得到")) delete drafts[id];
      render();
    }));
    const dn = el.querySelector("#psDayNote");
    dn?.addEventListener("input", () => keepDraft("day:" + date, dn.value));
    el.querySelector("#psSaveDayNote")?.addEventListener("click", () => {
      if (run((d) => P.addNote(d, { caseId: "", date, text: dn ? dn.value : "" }, nowStamp(), newId), "當天心得已存")) delete drafts["day:" + date];
      render();
    });
    el.querySelectorAll("[data-ps-acupuncture], [data-ps-followup]").forEach((b) => b.addEventListener("click", () => {
      const target = b.closest(".ps-card")?.querySelector(b.hasAttribute("data-ps-followup")?".cb-followup":".cb-acupuncture");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start" });
    }));
    el.querySelectorAll("[data-ps-open]").forEach((b) => b.addEventListener("click", () => openCase(b.dataset.psOpen)));
    el.querySelectorAll("[data-ps-edit-visit]").forEach((b) => b.addEventListener("click", () => {
      const note = caseById(b.dataset.psCase)?.soapNotes.find((n) => n.id === b.dataset.psEditVisit);
      if (!note) return;
      openCase(b.dataset.psCase);
      if (typeof openSoapEditor === "function") {
        openSoapEditor(note);
        document.querySelector(".soap-prepost")?.scrollIntoView({ block: "start" });
      }
    }));
    el.querySelectorAll("[data-ps-checkout]").forEach((b) => b.addEventListener("click", () => openCheckout(b)));
    el.querySelector("[data-ps-handoff]")?.addEventListener("click", () => {
      const file = document.querySelector("#importHandoffFile");
      if (!file) return;
      file.addEventListener("change", () => { window.location.hash = "#ws/cases"; }, { once: true });   // 配對、備份、確認都在病例頁
      file.click();
    });
    // 「寫今天 SOAP」(2026-12-01 整合):直接開這位病人的新 SOAP(上次內容照樣帶入),不用先找病例再按「今天就診」
    el.querySelectorAll("[data-ps-soap]").forEach((b) => b.addEventListener("click", () => {
      if (date !== today()) return;
      openCase(b.dataset.psSoap);
      if (typeof openSoapEditor === "function") openSoapEditor();
    }));
  }

  function syncNpPreview() {
    const p = root() && root().querySelector("#psNpPreview");
    if (!p) return;
    const code = np.letter && np.initials ? (np.letter + np.initials).toUpperCase().replace(/[\s.-]+/g, "") : "";
    p.innerHTML = codePreview(code);
  }

  function openCase(id) {
    if (typeof selectedCaseId !== "undefined") selectedCaseId = id;   // eslint-disable-line no-global-assign
    window.location.hash = "#ws/cases";
    if (typeof renderClinicalCases === "function") renderClinicalCases();
    setTimeout(() => document.getElementById("caseDetail")?.scrollIntoView({ block: "start" }), 0);
  }

  // ── 診前單上直接結帳(Ting 2026-12-24)──
  // 視窗、定稿、確認、存檔都是 app.js 原本那一套;這裡只管「從哪裡開」和「定稿真的存好之後」的打勾與列印。
  let checkoutEntry = "", openedFinal = "";   // 從診前單開的是哪一位、打開當下已有的定稿版本
  function finalId() {
    const { kase, note } = avsCheckoutContext();
    return (kase && note && AcuTingAVS.latestFinalized(note.avsSnapshots || [])?.id) || "";
  }
  function openCheckout(b) {
    if (typeof openAvsCheckout !== "function") return;
    checkoutEntry = b.closest("[data-ps-entry]")?.dataset.psEntry || "";
    selectedCaseId = b.dataset.psCase;   // eslint-disable-line no-global-assign
    renderClinicalCases();   // 病例頁跟著換到同一位,回頭看才不會是別人
    openAvsCheckout(b.dataset.psCheckout);
    openedFinal = finalId();
  }
  // 判準是「病例裡多了一個新的定稿版本」,不是「按過按鈕」:取消確認、存檔失敗、只是打開舊的來看,都不算。
  function finalizeAndPrint() {
    const before = finalId();
    document.querySelector("#avsFinalizeBtn")?.click();
    const id = finalId();
    if (!id || id === before) return;
    const print = document.querySelector(`#avsCheckoutBody [data-avs-print="${CSS.escape(id)}"]`);
    if (!print) return;
    // 確認視窗停超過 5 秒,瀏覽器會擋掉接著跳出的列印頁。那時不硬開,請她再按一下。
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      print.insertAdjacentHTML("beforebegin", `<p class="avs-co-note" role="status" data-ps-print-again>${ui("已定稿並存好。瀏覽器擋住了自動列印,請按「列印 / 存 PDF」。","Finalized and saved. The browser blocked automatic printing. Press 列印 / 存 PDF (Print).")}</p>`);
      print.focus();
      return;
    }
    print.click();
  }
  function wireCheckout() {
    const dialog = document.querySelector("#avsCheckoutDialog"), body = document.querySelector("#avsCheckoutBody");
    if (!dialog || !body) return;
    new MutationObserver(() => {
      const fin = body.querySelector("#avsFinalizeBtn");
      if (fin && !body.querySelector("[data-ps-finalize-print]")) {
        fin.classList.add("ghost");
        // 字直接放在按鈕上:手機版 .dialog-actions 會藏掉 span(那是排版用的空格)
        fin.insertAdjacentHTML("afterend", `<button type="button" data-ps-finalize-print data-mode-text data-bilingual="定稿並列印 Finalize &amp; print" data-english="Finalize &amp; print">${esc(uiText("定稿並列印 Finalize & print","Finalize & print"))}</button>`);
        fin.nextElementSibling.addEventListener("click", finalizeAndPrint);
      }
      if (!dialog.open || !checkoutEntry) return;
      const id = finalId();
      if (!id || id === openedFinal) return;
      openedFinal = id;
      const box = root()?.querySelector(`[data-ps-done="${CSS.escape(checkoutEntry)}"]`);
      if (box && !box.checked && !box.disabled) box.click();
    }).observe(body, { childList: true });
    dialog.addEventListener("close", () => {
      if (checkoutEntry) root()?.querySelector(`[data-ps-done="${CSS.escape(checkoutEntry)}"]`)?.focus();
      checkoutEntry = openedFinal = "";
    });
  }

  // ── 病例頁:最後面的心得(只讀)+ 「加入今天名單」 ──
  function caseNotesHtml(item) {
    if (!item) return "";
    const data = store.ensure();
    if (!data) return "";
    const list = P.caseNotes(data, item.id);
    // 沒有心得就不畫整區(2026-12-01「Hide empty sections」):「心得」與「+ 加入今天診前單」改到病例頁那一行「尚未記錄」裡
    if (!list.length) return "";
    return `<div class="timeline-head" id="caseSecPreshiftNotes"><strong>心得 Notes</strong><small class="timeline-date">${list.length} 則</small>
        </div>
      ${notesListHtml(list)}`;
  }
  function caseNoteCount(item) {
    const data = item ? store.ensure() : null;
    return data ? P.caseNotes(data, item.id).length : 0;
  }
  function caseQuickAddHtml(item) {
    const data = item ? store.ensure() : null;
    if (!data) return "";
    return P.dayEntries(data, today()).some((e) => e.caseId === item.id)
      ? `<a class="ghost" href="#ws/preshift">${ui("已在今天名單 →", "On today's list →")}</a>`
      : `<button type="button" class="ghost" data-ps-case-add="${attr(item.id)}">+ 加入今天診前單</button>`;
  }
  function wireCase(container) {
    container.querySelectorAll("[data-ps-case-add]").forEach((b) => b.addEventListener("click", () => {
      run((d) => P.addEntry(d, today(), b.dataset.psCaseAdd, "", nowStamp(), newId), "已加入今天名單(時間到診前單再填)");
      date = today();
      window.location.hash = "#ws/preshift";
    }));
  }

  // 列印整天採用共用速查。還原每位病人的畫面展開狀態。
  let printState = [];
  window.addEventListener("beforeprint", () => {
    if (printState.length) return;
    printState = [...document.querySelectorAll("#preshiftApp .ps-card details[open]")].map((d) => [d, d.open]);
    printState.forEach(([d]) => { d.open = false; });
  });
  window.addEventListener("afterprint", () => { printState.forEach(([d,open])=>{d.open=open;});printState=[]; });
  // app.js 開機畫首頁時這支還沒載入:載入後補畫一次,首頁「今天」那格才出得來
  // 開機時雲端可能還沒準備好(讀不到就不畫「今天」那格,不猜)→ 載入後、稍後、以及每次回到首頁都再畫一次
  const redrawHome = () => { if (typeof renderHomeQuickGrid === "function") { try { renderHomeQuickGrid(); } catch (_) { /* 首頁沒畫出來不影響診前單 */ } } };
  redrawHome();
  setTimeout(redrawHome, 1500);
  window.addEventListener("hashchange", () => { const h = window.location.hash; if (!h || h === "#ws/home") redrawHome(); });
  wireCheckout();
  const onRoute = () => { if (window.location.hash === "#ws/preshift") { store.load(); render(); } };
  window.addEventListener("hashchange", onRoute);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onRoute); else onRoute();

  // 首頁「今天」那格用:幾位、完成幾位、下一位(時間 + 顯示代號)。讀不到就回 null。
  function todaySummary() {
    const data = store.ensure();
    if (!data) return null;
    const entries = P.activeEntries(P.dayEntries(data, today()));
    const next = entries.find((e) => !e.done);
    let nextText = "";
    if (next) {
      const c = caseById(next.caseId);
      const s = c ? summary(c) : null;
      nextText = [next.time, s ? (s.displayCode || s.patientId) : ""].filter(Boolean).join(" ");
    }
    return { total: entries.length, done: entries.filter((e) => e.done).length, next: nextText };
  }
  window.AcuTingPreshiftUI = { render, caseNotesHtml, caseNoteCount, caseQuickAddHtml, wireCase, todaySummary, reload: () => store.load() };
})();
