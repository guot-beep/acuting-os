/* monthly-journal-ui.js — 臨床月誌的畫面(2026-12-01)。計算全在 js/monthly-journal.js(真值表 scripts/validate-monthly-journal.js)。
 *
 * #ws/journal:月份清單 → 一個月一頁:
 *   上個月給自己的提醒(勾做到 / 一半 / 沒做到、帶到這個月)→ 這個月的數字(系統現算)→ 我寫的(心得、做得好的、
 *   自我評估、學到的、印象深的病例、下個月提醒)→ 跨月份搜尋 → 書寫框架。
 * 病例只讀不改;月誌存在跟病例同一個雲端、同一個通行碼。沒有雲端服務的本機開法(file://)才退回 localStorage。
 * 依賴 app.js 的全域:escapeHtml、escapeAttribute、clinicalCases、selectedCaseId、renderClinicalCases;
 * 選用:AcuTingCaseSearch、AcuTingPracticeAudit、ACUTING_KNOWLEDGE、AcuTingOutreach(活動資料)。 */
(function () {
  "use strict";
  const J = window.AcuTingMonthlyJournal;
  const root = () => document.getElementById("journalApp");
  if (!J) return;
  const esc = (v) => (typeof escapeHtml === "function" ? escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const attr = (v) => (typeof escapeAttribute === "function" ? escapeAttribute(v) : esc(v));
  const nowStamp = () => new Date().toISOString();
  const cases = () => (typeof clinicalCases !== "undefined" && Array.isArray(clinicalCases) ? clinicalCases : []);
  const S = () => window.AcuTingCaseSearch || {};
  const pre = (t) => (String(t || "").trim() ? `<div class="mj-pre">${esc(t)}</div>` : `<div class="mj-empty">未填</div>`);
  const siteLabel = (k) => { const s = (S().CLINIC_SITES || {})[k]; return s ? s.zh : "地點未填"; };
  const catLabel = (k) => { const c = (S().CASE_CATEGORIES || {})[k]; return c ? `${c.icon} ${c.zh}` : "未分類"; };
  const monthLabel = (m) => { const [y, mm] = m.split("-"); return `${y} 年 ${Number(mm)} 月`; };
  const frac = (n, d) => `${n}/${d}`;
  // 存的是 UTC 時間戳;畫面顯示她當地的日期(西雅圖晚上存的不能顯示成隔天)
  const localDate = (iso) => { const d = new Date(iso); if (isNaN(d)) return ""; const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };

  // ── 儲存 ──
  const backend = () => { const b = window.AcuTingClinicalBackend; return b && typeof b.readKey === "function" && typeof b.writeKey === "function" ? b : null; };
  const session = J.makeSession({
    read() { const b = backend(); if (b) return b.readKey(J.STORAGE_KEY); try { return localStorage.getItem(J.STORAGE_KEY); } catch (_) { return null; } },
    write(s) { const b = backend(); if (b) b.writeKey(J.STORAGE_KEY, s); else localStorage.setItem(J.STORAGE_KEY, s); },
  });
  const storeLabel = () => (backend() ? (backend().state && backend().state().backend === "d1" ? "雲端(與病例同一本)" : "本機病例服務") : "這個瀏覽器(沒有雲端服務)");
  /** 活動資料(唯讀):只拿來列「這個月有哪些活動」 */
  function outreachData() {
    const O = window.AcuTingOutreach;
    if (!O) return null;
    try { const b = backend(); const raw = b ? b.readKey(O.STORAGE_KEY) : localStorage.getItem(O.STORAGE_KEY); return O.normalize(raw ? JSON.parse(raw) : null); } catch (_) { return null; }
  }

  let selected = "", mode = "view", query = "", msg = { text: "", ok: true };
  // 打到一半的字:按上個月提醒、搜尋、換月份、存檔失敗都會重畫整頁(js/keep-typing.js)
  const typing = window.AcuTingKeepTyping.make();
  const keyOf = (t) => (t.form && t.form.id === "mjForm" && t.name ? `${selected}|${t.name}${t.type === "checkbox" ? ":" + t.value : ""}` : "");
  function commit(next, okText) {
    const r = session.commit(next);
    msg = r.ok ? { text: okText, ok: true } : { text: r.message, ok: false };
    return r.ok;
  }
  function act(fn, okText) {
    try { return commit(fn(session.ensure()), okText); } catch (err) { msg = { text: String((err && err.message) || err), ok: false }; return false; }
  }

  // ── 片段 ──
  function prevRemindersHtml(data, month) {
    const pm = J.prevMonth(month);
    const prev = J.getEntry(data, pm);
    if (!prev || !prev.reminders.length) return "";
    const cur = J.getEntry(data, month);
    const carried = new Set(cur ? cur.reminders.map((r) => r.text) : []);
    const counts = J.STATUS_KEYS.map((k) => prev.reminders.filter((r) => r.status === k).length);
    return `<section class="mj-block mj-prev">
      <h4>上個月給自己的提醒 <small>${esc(monthLabel(pm))} · ${J.REMINDER_STATUS.map((s, i) => `${s.icon} ${counts[i]}`).join(" · ")} · 還沒勾 ${prev.reminders.filter((r) => !r.status).length}</small></h4>
      <ul class="mj-reminders">${prev.reminders.map((r) => `<li>
        <span class="mj-rtext">${esc(r.text)}${r.carriedFrom ? ` <small>(從 ${esc(r.carriedFrom)} 帶過來)</small>` : ""}</span>
        <span class="mj-rbtns">${J.REMINDER_STATUS.map((s) => `<button type="button" class="ghost${r.status === s.key ? " active" : ""}" data-mj-status="${attr(s.key)}" data-mj-rid="${attr(r.id)}" data-mj-rmonth="${attr(pm)}" aria-pressed="${r.status === s.key}">${s.icon} ${esc(s.zh)}</button>`).join("")}
          ${r.status !== "done" ? (carried.has(r.text) ? `<small class="mj-ok">已帶到這個月</small>` : `<button type="button" class="ghost" data-mj-carry="${attr(r.id)}" data-mj-rmonth="${attr(pm)}">帶到這個月 →</button>`) : ""}</span>
      </li>`).join("")}</ul>
    </section>`;
  }

  function topList(title, rows) {
    if (!rows || !rows.length) return `<div><h5>${esc(title)}</h5><div class="mj-empty">沒有結構化記錄</div></div>`;
    return `<div><h5>${esc(title)}</h5><ol class="mj-top">${rows.slice(0, 8).map((r) => `<li>${esc(r.name || r.id)} <small>${r.visits} 診 · ${r.cases} 例</small></li>`).join("")}</ol></div>`;
  }

  function statsHtml(st) {
    const r = st.records;
    const sites = Object.entries(st.bySite).sort((a, b) => b[1] - a[1]);
    const recRows = [
      ["有寫療效 / 變化", r.outcomesText],
      ["有治療前後分數(結構化指標)", r.metric],
      ["有療效判定", r.verdict],
      ["有按語 / 若無效的下一步(反省)", r.reflection],
      ["有衛教 / 注意事項", r.advice],
      ["用穴是結構化的(算得進排行)", r.structuredPoints],
    ];
    return `<section class="mj-block">
      <h4>這個月的數字 <small>系統依就診日期現算,只是計數,不判斷療效好壞</small></h4>
      ${st.visits ? `<div class="mj-kpis">
        <div><b>${st.visits}</b><small>就診</small></div>
        <div><b>${st.patients}</b><small>病人</small></div>
        <div><b>${st.newPatients}</b><small>新病人</small></div>
        <div><b>${st.returningPatients}</b><small>回診病人</small></div>
      </div>
      <div class="mj-cols">
        <div><h5>看診地點</h5><ul class="mj-plain">${sites.map(([k, n]) => `<li>${esc(siteLabel(k))} <small>${n} 診</small></li>`).join("")}</ul>
          ${st.events.length ? `<h5>這個月的活動</h5><ul class="mj-plain">${st.events.map((e) => `<li><a href="#ws/outreach">${esc(e.date)} ${esc(e.title)}</a> <small>${e.patients} 位</small></li>`).join("")}</ul>` : ""}</div>
        <div><h5>❤️ 類別 <small>病人數</small></h5><ul class="mj-plain">${st.categories.map((c) => `<li>${esc(catLabel(c.key))} <small>${c.patients} 位</small></li>`).join("")}</ul></div>
      </div>
      ${st.mostUsed ? `<div class="mj-cols">${topList("最常用的穴位", st.mostUsed.points)}${topList("方劑", st.mostUsed.formulas)}${topList("證型", st.mostUsed.patterns)}${topList("處置", st.mostUsed.modalities)}</div>
        ${r.freeTextPointsOnly ? `<p class="note">另有 ${r.freeTextPointsOnly} 診的用穴只寫在自由文字,沒有算進穴位排行。</p>` : ""}` : ""}
      <h5>記錄數字 <small>自我評估可以參考;分母 = 這個月 ${st.visits} 診</small></h5>
      <table class="mj-table"><tbody>${recRows.map(([label, n]) => `<tr><td>${esc(label)}</td><td>${frac(n, st.visits)}</td></tr>`).join("")}</tbody></table>
      ${st.adverseEvents && st.adverseEvents.visitsWithAe ? `<p class="note">記錄到不良反應的診:${st.adverseEvents.visitsWithAe}</p>` : ""}`
      : `<div class="mj-empty">這個月還沒有有日期的就診。</div>`}
      ${st.undatedAll ? `<p class="mj-warn">全部病歷裡有 ${st.undatedAll} 診沒有就診日期,算不進任何一個月 —— 補上日期,月誌的數字才完整。</p>` : ""}
    </section>`;
  }

  function caseName(cs) {
    const c = cases().find((x) => x.id === cs.caseId);
    const label = c && S().caseLabelText ? S().caseLabelText(c) : "";
    return [label, cs.caseTitle || cs.patientCode].filter(Boolean).join(" ");
  }

  function writingViewHtml(entry, st) {
    const e = entry || J.normalizeEntry({ month: selected });
    const seen = new Map(st.casesSeen.map((c) => [c.caseId, c]));
    return `<section class="mj-block">
      <div class="mj-head"><h4>我寫的 <small>${entry && entry.updatedAt ? "最後修改 " + esc(localDate(entry.updatedAt)) : "還沒寫"}</small></h4>
        <button type="button" data-mj-edit>${J.hasWriting(entry) ? "編輯" : "開始寫這個月"}</button></div>
      ${J.FIELDS.map((f) => `<div class="mj-field"><h5><span class="i18n-zh">${esc(f.zh)} </span><small>${esc(f.en)}</small></h5>${pre(e[f.key])}</div>`).join("")}
      <div class="mj-field"><h5><span class="i18n-zh">印象深的病例 </span><small>Memorable cases</small></h5>
        ${e.highlights.length ? `<ul class="mj-plain">${e.highlights.map((h) => { const cs = seen.get(h.caseId) || { caseId: h.caseId, caseTitle: (cases().find((x) => x.id === h.caseId) || {}).caseTitle || "(病例已不在)" };
          return `<li><button type="button" class="ghost" data-mj-open="${attr(h.caseId)}">${esc(caseName(cs))} ↗</button>${h.note ? `<div class="mj-pre">${esc(h.note)}</div>` : ""}</li>`; }).join("")}</ul>` : `<div class="mj-empty">未選</div>`}</div>
      <div class="mj-field"><h5><span class="i18n-zh">下個月提醒 </span><small>Reminders for next month — 下個月打開時會排在最上面讓你勾</small></h5>
        ${e.reminders.length ? `<ul class="mj-plain">${e.reminders.map((r) => `<li>${esc(r.text)}${r.carriedFrom ? ` <small>(從 ${esc(r.carriedFrom)} 帶過來)</small>` : ""}${r.status ? ` <small>${esc((J.REMINDER_STATUS.find((s) => s.key === r.status) || {}).zh || "")}</small>` : ""}</li>`).join("")}</ul>` : `<div class="mj-empty">未填</div>`}</div>
    </section>`;
  }

  function writingFormHtml(entry, st) {
    const e = entry || J.normalizeEntry({ month: selected });
    const hl = new Map(e.highlights.map((h) => [h.caseId, h.note]));
    // 選得到的病例 = 這個月看過的 + 先前已經選過的(就算那筆就診日期後來改了也不會被默默拿掉)
    const candidates = J.representativeCandidates(cases(),selected);
    const rank = new Map(candidates.map((c,index)=>[c.caseId,index]));
    const pick = st.casesSeen.slice().sort((a,b)=>(rank.get(a.caseId) ?? Infinity)-(rank.get(b.caseId) ?? Infinity));
    e.highlights.forEach((h) => { if (!pick.some((c) => c.caseId === h.caseId)) pick.push({ caseId: h.caseId, caseTitle: (cases().find((x) => x.id === h.caseId) || {}).caseTitle || "(病例已不在)", visits: 0 }); });
    return `<form class="mj-block mj-form" id="mjForm">
      <h4>${esc(monthLabel(selected))} · 我寫的</h4>
      <p class="note">用你自己的話;沒有就留空。上面的數字只是參考,不會自動寫進來。</p>
      ${J.FIELDS.map((f) => `<label><span class="i18n-zh">${esc(f.zh)} </span><small>${esc(f.en)}</small><textarea name="${f.key}" rows="${f.key === "notes" ? 2 : 4}" placeholder="${attr(f.hint)}">${esc(e[f.key])}</textarea></label>`).join("")}
      <fieldset class="mj-pick"><legend>印象深的病例 <small>勾選,可以加一句為什麼</small></legend>
        ${pick.length ? pick.map((c) => `<div class="mj-pick-row"><label><input type="checkbox" name="hl" value="${attr(c.caseId)}" ${hl.has(c.caseId) ? "checked" : ""} /> ${esc(caseName(c))}${c.visits ? ` <small>${c.visits} 診${c.isNew ? " · 新" : ""}</small>` : ""}</label>
          <input name="hlnote:${attr(c.caseId)}" value="${attr(hl.get(c.caseId) || "")}" placeholder="為什麼印象深(選填)" /></div>`).join("") : `<div class="mj-empty">這個月沒有有日期的就診可選。</div>`}
      </fieldset>
      <label>下個月提醒 <small>一行一則</small><textarea name="remindersText" rows="4" placeholder="例:每位病人治療前後都問 0–10 分">${esc(e.reminders.map((r) => r.text).join("\n"))}</textarea></label>
      <div class="mj-actions"><button type="submit">存檔</button><button type="button" class="ghost" data-mj-cancel>取消</button></div>
    </form>`;
  }

  function searchHtml(data) {
    const hits = query ? J.searchEntries(data, query) : [];
    return `<details class="mj-search" ${query ? "open" : ""}><summary>搜尋所有月份 Search my journal</summary>
      <input id="mjQuery" type="search" aria-label="搜尋月誌 Search journal" value="${attr(query)}" placeholder="例:手法、溝通、IT band" />
      ${query ? (hits.length ? `<ul class="mj-plain">${hits.map((h) => `<li><button type="button" class="ghost" data-mj-select="${attr(h.month)}">${esc(monthLabel(h.month))}</button> <small>${esc(h.label)}</small><div class="mj-pre mj-snip">${esc(h.text.slice(0, 160))}${h.text.length > 160 ? "…" : ""}</div></li>`).join("")}</ul>` : `<div class="mj-empty">沒有找到</div>`) : ""}
    </details>`;
  }

  function frameworkHtml() {
    return `<details class="mj-framework"><summary>每個月怎麼寫 Framework</summary>
      <ol>
        <li>先看「上個月給自己的提醒」:逐則勾做到 / 一半 / 沒做到;沒做到、還想做的帶到這個月。</li>
        <li>看「這個月的數字」:看了幾位、在哪裡看、最常見的類別、最常用的穴位與方劑、記錄完整度。</li>
        <li>寫<strong>本月心得</strong>與<strong>做得好的</strong>。</li>
        <li>寫<strong>自我評估:哪裡可以做更好</strong>(診斷、配穴、手法、溝通、記錄、時間)。</li>
        <li>勾<strong>印象深的病例</strong>,各加一句為什麼 —— 多年後從這裡點回病例。</li>
        <li>寫<strong>下個月提醒</strong>,一行一則、具體到做得到。</li>
      </ol>
    </details>`;
  }

  function render() {
    const el = root();
    if (!el) return;
    const data = session.ensure();
    if (!data) { el.innerHTML = `<p class="mj-warn" role="alert"><strong data-mode-text data-bilingual="讀不到月誌 · Journal unavailable" data-english="Journal unavailable">${document.body.dataset.contentMode==="english"?"Journal unavailable":"讀不到月誌 · Journal unavailable"}</strong><br>${esc(session.error())}</p>`; return; }
    const today = new Date();
    const months = J.monthList(cases(), data, today);
    const pending = J.pendingMonth(cases(), data, today);
    if (!months.includes(selected)) selected = pending || months.find((m) => cases().some((c) => (c.soapNotes || []).some((n) => String(n.visitDate || "").startsWith(m)))) || months[0];
    const entry = J.getEntry(data, selected);
    const st = J.monthStats(cases(), selected, { audit: window.AcuTingPracticeAudit, knowledge: globalThis.ACUTING_KNOWLEDGE, outreach: outreachData() });
    const tabStats = (m) => { const s = J.monthStats(cases(), m, {}); return s.visits; };
    el.innerHTML = `
      <div class="mj-tabs" role="tablist">${months.map((m) => { const e = J.getEntry(data, m); const v = tabStats(m);
        return `<button type="button" role="tab" class="${m === selected ? "active" : ""}" aria-selected="${m === selected}" data-mj-select="${attr(m)}">${esc(m)} <small>${v} 診 · ${J.hasWriting(e) ? "已寫" : "未寫"}</small></button>`; }).join("")}</div>
      <p class="note">存在:${esc(storeLabel())}</p>
      ${pending && pending !== selected ? `<p class="mj-warn">${esc(monthLabel(pending))}有看診,還沒寫月誌。<button type="button" class="ghost" data-mj-select="${attr(pending)}">去寫</button></p>` : ""}
      ${msg.text ? `<p class="${msg.ok ? "mj-ok" : "mj-warn"}">${esc(msg.text)}</p>` : ""}
      <h3 class="mj-title">${esc(monthLabel(selected))}</h3>
      ${prevRemindersHtml(data, selected)}
      ${statsHtml(st)}
      ${mode === "edit" ? writingFormHtml(entry, st) : writingViewHtml(entry, st)}
      ${searchHtml(data)}
      ${frameworkHtml()}`;
    wire(el, entry, st);
    typing.after(el, keyOf);
  }

  function wire(el) {
    el.querySelectorAll("[data-mj-select]").forEach((b) => b.addEventListener("click", () => { selected = b.dataset.mjSelect; mode = typing.has(selected + "|") ? "edit" : "view"; msg = { text: "" }; render(); }));
    el.querySelector("[data-mj-edit]")?.addEventListener("click", () => { mode = "edit"; msg = { text: "" }; render(); });
    el.querySelector("[data-mj-cancel]")?.addEventListener("click", () => { mode = "view"; typing.clear(selected + "|"); render(); });
    el.querySelectorAll("[data-mj-open]").forEach((b) => b.addEventListener("click", () => openCase(b.dataset.mjOpen)));
    el.querySelectorAll("[data-mj-status]").forEach((b) => b.addEventListener("click", () => {
      const cur = (J.getEntry(session.ensure(), b.dataset.mjRmonth) || { reminders: [] }).reminders.find((r) => r.id === b.dataset.mjRid);
      const next = cur && cur.status === b.dataset.mjStatus ? "" : b.dataset.mjStatus;   // 再按一次 = 取消勾選
      act((d) => J.setReminderStatus(d, b.dataset.mjRmonth, b.dataset.mjRid, next, nowStamp()), "已記下");
      render();
    }));
    el.querySelectorAll("[data-mj-carry]").forEach((b) => b.addEventListener("click", () => {
      act((d) => J.carryReminder(d, b.dataset.mjRmonth, b.dataset.mjCarry, selected, nowStamp()), "已帶到這個月的提醒");
      render();
    }));
    el.querySelector("#mjForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      // 只送她真的改過的欄位;同一欄別台也改過就兩段都留(原本整張表單送出,會蓋掉別台剛寫的心得)
      const f = e.target, cur = J.getEntry(session.ensure(), selected) || J.normalizeEntry({ month: selected });
      const fields = {}, put = (k, v) => { if (v !== undefined) fields[k] = v; };
      J.FIELD_KEYS.forEach((k) => put(k, typing.merge(`${selected}|${k}`, f.elements[k].value, cur[k])));
      put("remindersText", typing.merge(`${selected}|remindersText`, f.elements.remindersText.value, cur.reminders.map((r) => r.text).join("\n"), "lines"));
      const hl = new Map(cur.highlights.map((h) => [h.caseId, h.note]));
      f.querySelectorAll('[name="hl"]').forEach((box) => {
        const id = box.value, on = typing.merge(`${selected}|hl:${id}`, box.checked, hl.has(id));
        const note = typing.merge(`${selected}|hlnote:${id}`, f.elements["hlnote:" + id].value, hl.get(id) || "", "line");
        if (on === undefined ? hl.has(id) : on) hl.set(id, note === undefined ? hl.get(id) || "" : note); else hl.delete(id);
      });
      fields.highlights = [...hl].map(([caseId, note]) => ({ caseId, note }));
      if (act((d) => J.saveEntry(d, selected, fields, nowStamp()), "已存")) { mode = "view"; typing.clear(selected + "|"); }
      render();
    });
    const q = el.querySelector("#mjQuery");
    q?.addEventListener("change", () => { query = q.value.trim(); render(); });
    q?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); query = q.value.trim(); render(); } });
  }

  function openCase(id) {
    if (typeof selectedCaseId !== "undefined") selectedCaseId = id;   // eslint-disable-line no-global-assign
    window.location.hash = "#ws/cases";
    if (typeof renderClinicalCases === "function") renderClinicalCases();
    setTimeout(() => document.getElementById("caseDetail")?.scrollIntoView({ block: "start" }), 0);
  }

  const onRoute = () => { if (window.location.hash === "#ws/journal") { session.load(); render(); } };
  window.addEventListener("hashchange", onRoute);
  // 開機期結束只能掛 DOMContentLoaded(defer 執行時 readyState 是 interactive,病例可能還沒載完)
  if (document.readyState === "complete") onRoute(); else document.addEventListener("DOMContentLoaded", onRoute);

  function caseLinks(caseId) {
    const data = session.ensure();
    const links = data ? J.monthsHighlighting(data,caseId) : [];
    return links.length ? `<div class="case-actions"><span>Journal highlights · 月誌代表病例</span>${links.map(({month})=>`<button type="button" class="ghost" data-case-journal="${attr(month)}">${esc(month)} ↗</button>`).join("")}</div>` : "";
  }
  function openMonth(month) {
    if (!J.MONTH_RE.test(month)) return;
    selected = month;
    mode = typing.has(selected + "|") ? "edit" : "view";
    msg = { text: "" };
    if (window.location.hash === "#ws/journal") render();
    else window.location.hash = "#ws/journal";
  }
  window.AcuTingMonthlyJournalUI = { render, caseLinks, openMonth, reload: () => session.load() };
})();
