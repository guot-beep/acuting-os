/* outreach-ui.js — 活動義診系列的畫面(2026-11-30)。計算全在 js/outreach.js(真值表 scripts/validate-outreach.js)。
 *
 * #ws/outreach:活動清單 → 一場活動(資訊、整體心得中/英、下次計畫、每位病人的主訴→處置→反應→事後反省)
 *   → 跨活動「主訴 → 配穴」索引 → 下一場活動的填寫框架。
 * 病例只讀不改(病人就是一般病例,case.outreachEventId 指回活動);活動記錄存在跟病例同一個雲端、同一個通行碼。
 * 沒有雲端服務的本機開法(file://)才退回 localStorage,畫面會講清楚。
 * 依賴 app.js 的全域:escapeHtml、escapeAttribute、clinicalCases、selectedCaseId、renderClinicalCases、AcuTingCaseSearch。 */
(function () {
  "use strict";
  const O = window.AcuTingOutreach;
  const root = () => document.getElementById("outreachApp");
  if (!O) return;
  const esc = (v) => (typeof escapeHtml === "function" ? escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const attr = (v) => (typeof escapeAttribute === "function" ? escapeAttribute(v) : esc(v));
  const nowStamp = () => new Date().toISOString();
  const cases = () => (typeof clinicalCases !== "undefined" && Array.isArray(clinicalCases) ? clinicalCases : []);
  const S = () => window.AcuTingCaseSearch || {};
  const catLabel = (k) => { const c = (S().CASE_CATEGORIES || {})[k]; return c ? `${c.icon} ${c.zh}` : "未分類"; };
  const caseLabel = (c) => (S().caseLabelText ? S().caseLabelText(c) : "") || c.displayCode || c.patientCode;
  const pre = (t) => (t ? `<div class="or-pre">${esc(t)}</div>` : `<div class="or-empty">未填</div>`);
  const triageBadge = (k) => { const t = O.triageInfo(k); return t ? `<span class="or-triage or-triage-${t.key}" title="${attr(t.en)}">${t.icon} ${esc(t.zh)}</span>` : ""; };
  const REFERRAL_LABEL = { "": "還沒決定", referred: "已轉診 / 已建議就醫", asked_preceptor: "已問 preceptor", not_now: "暫不轉" };

  // ── 儲存 ──
  const backend = () => { const b = window.AcuTingClinicalBackend; return b && typeof b.readKey === "function" && typeof b.writeKey === "function" ? b : null; };
  const session = O.makeSession({
    read() { const b = backend(); if (b) return b.readKey(O.STORAGE_KEY); try { return localStorage.getItem(O.STORAGE_KEY); } catch (_) { return null; } },
    write(s) { const b = backend(); if (b) b.writeKey(O.STORAGE_KEY, s); else localStorage.setItem(O.STORAGE_KEY, s); },
  });
  const storeLabel = () => (backend() ? (backend().state && backend().state().backend === "d1" ? "雲端(與病例同一本)" : "本機病例服務") : "這個瀏覽器(沒有雲端服務)");

  let selected = "", mode = "view", importPreview = null, importText = "", msg = { text: "", ok: true };
  // 打到一半的字(js/keep-typing.js)
  const typing = window.AcuTingKeepTyping.make();
  const formKey = () => (mode === "new" ? "new" : selected) + "|";
  const keyOf = (t) => (t.form && t.form.id === "orForm" && t.name ? formKey() + t.name : "");
  function commit(next, okText) {
    const r = session.commit(next);
    msg = r.ok ? { text: okText, ok: true } : { text: r.message, ok: false };
    return r.ok;
  }

  /** 給病例表單的活動下拉用 */
  function listEvents() { const d = session.ensure(); return d ? O.sortEvents(d) : []; }
  function eventById(id) { return listEvents().find((e) => e.id === id) || null; }

  // ── 片段 ──
  function formHtml(ev) {
    const isNew = !ev;
    return `<form class="or-form" id="orForm">
      <h3>${isNew ? "新增活動 New event" : "編輯活動 Edit event"}</h3>
      <p class="note">欄位順序就是下一場活動的填寫框架。心得與下次計畫請用你自己的話;沒有就留空。</p>
      <div class="or-form-grid">
        ${O.FIELDS.map((f) => {
          const v = ev ? ev[f.key] : "";
          const label = `${esc(f.zh)} <small>${esc(f.en)}</small>`;
          const ph = f.hint ? ` placeholder="${attr(f.hint)}"` : "";
          if (f.kind === "date") return `<label>${label}<input type="date" name="${f.key}" value="${attr(v)}" /></label>`;
          if (f.kind === "line") return `<label>${label}<input name="${f.key}" value="${attr(v)}"${ph} /></label>`;
          return `<label class="wide">${label}<textarea name="${f.key}" rows="${f.kind === "long" ? 6 : 2}"${ph}>${esc(v)}</textarea></label>`;
        }).join("")}
      </div>
      <div class="or-actions"><button type="submit">存檔</button><button type="button" class="ghost" data-or-cancel>取消</button></div>
    </form>`;
  }

  function patientHtml(r) {
    const treat = [r.points ? `<div><small>配穴 Points</small>${pre(r.points)}</div>` : "",
      (r.modalities || r.technique) ? `<div><small>手法 / 處置 Modalities</small>${pre([r.technique, r.modalities].filter(Boolean).join("\n"))}</div>` : ""].join("");
    return `<article class="or-patient">
      <header><strong>${esc(r.code)}</strong> ${triageBadge(r.triage)} <span>${esc(r.caseTitle)}</span>
        <button type="button" class="ghost" data-or-open="${attr(r.caseId)}">Open case · 打開病例 ↗</button></header>
      ${r.chiefComplaint ? `<div><small>主訴 CC</small>${pre(r.chiefComplaint)}</div>` : ""}
      <div class="or-cols">
        <div><h5>Treatment · 當下處置</h5>${treat || `<div class="or-empty">SOAP 還沒有處置</div>`}</div>
        <div><h5>Response · 治療反應</h5>${pre(r.outcomes)}${r.advice ? `<div><small>注意事項 Advice</small>${pre(r.advice)}</div>` : ""}${r.referral ? `<div><small>轉診 Referral</small>${pre([REFERRAL_LABEL[r.referral.status] ?? r.referral.status, r.referral.reasonText].filter(Boolean).join(" · "))}</div>` : ""}</div>
        ${r.reflection || r.ifIneffectivePlan ? `<details class="cb-full or-reflection"><summary>Reflection · 事後反省</summary>${r.reflection ? pre(r.reflection) : ""}${r.ifIneffectivePlan ? `<div><small>Next time · 下次會怎麼做</small>${pre(r.ifIneffectivePlan)}</div>` : ""}</details>` : ""}
      </div>
    </article>`;
  }

  function eventHtml(ev) {
    const rows = O.caseRows(cases(), ev.id);
    const meta = O.FIELDS.filter((f) => !["title", "summaryZh", "summaryEn", "nextPlan", "nextPlanEn", "notes"].includes(f.key) && ev[f.key]);
    return `<section class="or-event">
      <div class="or-event-head">
        <div><p class="eyebrow">${esc(ev.date || "日期未填")}</p><h3>${esc(ev.title)}</h3></div>
        <button type="button" class="ghost" data-or-edit>編輯</button>
      </div>
      <dl class="or-meta">${meta.map((f) => `<div><dt>${esc(f.zh)} <small>${esc(f.en)}</small></dt><dd>${esc(ev[f.key])}</dd></div>`).join("")}</dl>
      <h4>病人 Patients <small>${rows.length} 位</small></h4>
      ${rows.length ? rows.map(patientHtml).join("") : `<div class="or-empty">還沒有病例掛在這個活動。病例表單「標籤」區的「活動義診」選這一場即可。</div>`}
      <h4>總結 Summary</h4>
      <div class="or-bilingual"><div><h5>中文</h5>${pre(ev.summaryZh)}</div><div><h5>English</h5>${pre(ev.summaryEn)}</div></div>
      <h4>下次計畫 Next-time plan</h4>
      <div class="or-bilingual"><div><h5>中文</h5>${pre(ev.nextPlan)}</div><div><h5>English</h5>${pre(ev.nextPlanEn)}</div></div>
      ${ev.notes ? `<h4>其他 Notes</h4>${pre(ev.notes)}` : ""}
    </section>`;
  }

  function indexHtml(data) {
    const groups = O.complaintIndex(cases(), data);
    if (!groups.length) return "";
    return `<details class="or-index"><summary>跨活動:主訴 → 配穴 Complaint → points (${groups.reduce((n, g) => n + g.rows.length, 0)} 位)</summary>
      ${groups.map((g) => `<h5>${esc(catLabel(g.category))} <small>${g.rows.length} 位</small></h5>
        <table class="or-table"><thead><tr><th>病人</th><th>主訴</th><th>配穴 / 處置</th><th>反應</th><th>事後反省</th></tr></thead><tbody>
        ${g.rows.map((r) => `<tr><td>${esc(r.code)}<br><small>${esc(r.eventDate)} ${esc(r.eventTitle)}</small></td><td>${esc(r.caseTitle || r.chiefComplaint)}</td>
          <td>${esc([r.points, r.modalities].filter(Boolean).join(" · "))}</td><td>${esc(r.outcomes)}</td><td>${esc(r.reflection)}</td></tr>`).join("")}
        </tbody></table>`).join("")}
    </details>`;
  }

  /** 現場紅旗清單(Ting 12/01):每場活動都看得到,預設收起 */
  function redFlagHtml() {
    const F = O.RED_FLAGS;
    const t = (k) => O.triageInfo(k);
    return `<details class="or-redflags"><summary>現場紅旗 Red flags — 做到什麼程度、之後給什麼建議</summary>
      <h5>${t("red").icon} 第一層:${esc(t("red").zh)}(我們不處理)</h5>
      <table class="or-table"><thead><tr><th>看到什麼</th><th>可能是什麼</th></tr></thead><tbody>
        ${F.red.rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}
      </tbody></table>
      <p><strong>做法:</strong>${esc(F.red.action)}</p>
      <h5>${t("yellow").icon} 第二層:${esc(t("yellow").zh)}</h5>
      <ul>${F.yellow.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p><strong>做法:</strong>${esc(F.yellow.action)}</p>
      <h5>${t("green").icon} 第三層:${esc(t("green").zh)}</h5>
      <ul>${F.green.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p><strong>治療後提醒(溫柔地提醒):</strong></p>
      <ul>${F.green.aftercare.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <h5>⚠️ 針灸和手法本身的注意(賽後跑者特別容易出事)</h5>
      <table class="or-table"><thead><tr><th>情況</th><th>風險</th><th>怎麼做</th></tr></thead><tbody>
        ${F.cautions.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td>${esc(c)}</td></tr>`).join("")}
      </tbody></table>
      <h5>📝 現場問診加三題(30 秒)</h5>
      <ol>${F.intake.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
      <p class="note">每位病人的分級記在病例表單「標籤」區的「活動紅旗分級」;有建議就醫的,寫在那一診 SOAP 的「轉診決定」。</p>
    </details>`;
  }

  function frameworkHtml() {
    return `<details class="or-framework"><summary>下一場活動的口述框架 Framework</summary>
      <ol>
        <li><strong>整場活動</strong>:${O.FIELDS.filter((f) => !/^(summary|nextPlan|notes)/.test(f.key)).map((f) => esc(f.zh)).join("、")}</li>
        <li><strong>每位病人</strong>(一位講完再換下一位,不講姓名,用活動流水號):性別 / 年齡 / 項目 → 主訴 + 部位 + 左右 → 何時開始、怎麼來 →
          <em>治療前分數</em>(現場就問病人 0–10、哪個動作不行)→ 當下判斷 + <em>紅旗分級</em>(🔴 / 🟡 / 🟢)→ <em>當下處置</em>(穴位、左右、手法、留針)→
          <em>治療後分數與反應</em>(起針後再問一次 0–10)→ 溫柔地提醒注意事項 / 有沒有建議就醫 → <em>事後反省</em></li>
        <li><strong>整場心得與下次計畫</strong>:最常見主訴各用什麼最有效、卡在哪裡、下次要帶什麼 / 改什麼 / 先備好哪幾組配穴</li>
      </ol>
      <p class="note">病人寫成一般病例:看診地點「活動義診」+ 標籤區選這場活動;當下處置寫 SOAP 的用穴 / 處置 / 變化,事後反省寫 SOAP 的「按語」;紅旗分級在標籤區,建議就醫寫 SOAP 的「轉診決定」。</p>
    </details>`;
  }

  function importHtml() {
    const p = importPreview;
    const label = (k) => { const f = O.FIELDS.find((x) => x.key === k); return f ? f.zh : k; };
    return `<details class="or-import" ${importText || p ? "open" : ""}><summary>匯入活動檔 Import</summary>
      <p class="note">貼上 Claude 給你的活動檔(schema ${esc(O.IMPORT_SCHEMA)})→ 預覽 → 加入。已經有的活動只會補空白欄位,不會蓋掉你寫過的字。</p>
      <textarea id="orImportText" rows="5" aria-label="貼上活動匯入檔 Paste event import" placeholder='{"schema":"${esc(O.IMPORT_SCHEMA)}","event":{...}}'>${esc(importText)}</textarea>
      <div class="or-actions"><button type="button" class="ghost" data-or-preview>預覽</button>
        ${p && p.ok && p.mode !== "same" ? `<button type="button" data-or-apply>加入</button>` : ""}</div>
      ${p ? (p.ok ? `<div class="or-preview">
          <p><strong>${p.mode === "new" ? "新活動" : p.mode === "fill" ? "既有活動:補空白欄位" : "既有活動:沒有要補的"}</strong> ${esc(p.event.title)}(${esc(p.event.id)})</p>
          ${p.fill.length ? `<p>會寫入:${p.fill.map((k) => esc(label(k))).join("、")}</p>` : ""}
          ${p.kept.length ? `<p class="or-warn">這些欄位你已經寫過、內容不同,<strong>保留你的</strong>,不匯入:${p.kept.map((x) => esc(label(x.key))).join("、")}</p>` : ""}
        </div>` : `<div class="or-preview or-warn">${p.errors.map(esc).join("<br>")}</div>`) : ""}
    </details>`;
  }

  function render() {
    const el = root();
    if (!el) return;
    const data = session.ensure();
    if (!data) { el.innerHTML = `<p class="or-warn" role="alert"><strong data-mode-text data-bilingual="讀不到活動記錄 · Events unavailable" data-english="Events unavailable">${document.body.dataset.contentMode==="english"?"Events unavailable":"讀不到活動記錄 · Events unavailable"}</strong><br>${esc(session.error())}</p>`; return; }
    const events = O.sortEvents(data);
    if (!events.some((e) => e.id === selected)) selected = events[0] ? events[0].id : "";
    const ev = events.find((e) => e.id === selected) || null;
    const orphans = O.orphanCases(cases(), data);
    el.innerHTML = `
      <div class="or-toolbar">
        <div class="or-tabs">${events.map((e) => `<button type="button" class="${e.id === selected ? "active" : ""}" data-or-select="${attr(e.id)}">
          <small>${esc(e.date)}</small> ${esc(e.title)} <small>${O.casesForEvent(cases(), e.id).length} 位</small></button>`).join("")}</div>
        <button type="button" data-or-new>+ 新增活動</button>
      </div>
      <p class="note">存在:${esc(storeLabel())}</p>
      ${msg.text ? `<p class="${msg.ok ? "or-ok" : "or-warn"}">${esc(msg.text)}</p>` : ""}
      ${orphans.length ? `<p class="or-warn">${orphans.length} 個病例指向不存在的活動(${esc([...new Set(orphans.map((c) => c.outreachEventId))].join("、"))})—— 請先匯入那場活動,或在病例表單改選。</p>` : ""}
      ${redFlagHtml()}
      ${mode === "new" ? formHtml(null) : mode === "edit" && ev ? formHtml(ev) : ev ? eventHtml(ev) : `<div class="or-empty">還沒有活動。按「+ 新增活動」或匯入活動檔。</div>`}
      ${indexHtml(data)}
      ${importHtml()}
      ${frameworkHtml()}`;
    wire(el, ev);
    typing.after(el, keyOf);
  }

  function wire(el, ev) {
    el.querySelectorAll("[data-or-select]").forEach((b) => b.addEventListener("click", () => { selected = b.dataset.orSelect; mode = typing.has(selected + "|") ? "edit" : "view"; msg = { text: "" }; render(); }));
    el.querySelector("[data-or-new]")?.addEventListener("click", () => { mode = "new"; msg = { text: "" }; render(); });
    el.querySelector("[data-or-edit]")?.addEventListener("click", () => { mode = "edit"; msg = { text: "" }; render(); });
    el.querySelector("[data-or-cancel]")?.addEventListener("click", () => { typing.clear(formKey()); mode = "view"; render(); });
    el.querySelectorAll("[data-or-open]").forEach((b) => b.addEventListener("click", () => openCase(b.dataset.orOpen)));
    el.querySelector("#orForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(e.target).entries());
      const d = session.ensure(), key = formKey();
      try {
        if (mode === "new") {
          const id = O.makeEventId(d, fields.date, fields.title);
          if (commit(O.addEvent(d, Object.assign({ id }, fields), nowStamp()), "活動已建立")) { selected = id; mode = "view"; typing.clear(key); }
        } else {
          // 只送她改過的欄位;同一欄別台也改過就兩段都留
          const cur = O.normalize(d).events.find((x) => x.id === ev.id) || {}, changed = {};
          O.FIELDS.forEach((f) => { const v = typing.merge(key + f.key, fields[f.key] ?? "", cur[f.key], f.kind === "date" ? "value" : f.kind === "line" ? "line" : "text"); if (v !== undefined) changed[f.key] = v; });
          if (commit(O.editEvent(d, ev.id, changed, nowStamp()), "已存")) { mode = "view"; typing.clear(key); }
        }
      } catch (err) { msg = { text: String(err && err.message || err), ok: false }; }
      render();
    });
    const ta = el.querySelector("#orImportText");
    ta?.addEventListener("input", () => { importText = ta.value; importPreview = null; });
    el.querySelector("[data-or-preview]")?.addEventListener("click", () => { importText = ta.value; importPreview = O.previewImport(session.ensure(), importText); render(); });
    el.querySelector("[data-or-apply]")?.addEventListener("click", () => {
      const d = session.ensure();
      const fresh = O.previewImport(d, importText);   // 預覽之後雲端可能變了:用最新的一本重算一次
      if (!fresh.ok) { importPreview = fresh; render(); return; }
      try {
        if (commit(O.applyImport(d, fresh, nowStamp()), fresh.mode === "new" ? "活動已加入" : `已補 ${fresh.fill.length} 個空白欄位`)) {
          selected = fresh.event.id; importText = ""; importPreview = null; mode = "view";
        }
      } catch (err) { msg = { text: String(err && err.message || err), ok: false }; }
      render();
    });
  }

  function openCase(id) {
    if (typeof selectedCaseId !== "undefined") selectedCaseId = id;   // eslint-disable-line no-global-assign
    window.location.hash = "#ws/cases";
    if (typeof renderClinicalCases === "function") renderClinicalCases();
    setTimeout(() => document.getElementById("caseDetail")?.scrollIntoView({ block: "start" }), 0);
  }

  /** 病例詳情頁的一行:這位病人屬於哪場活動(點了去活動頁) */
  function caseChipHtml(item) {
    if (!item || !item.outreachEventId) return "";
    const ev = eventById(item.outreachEventId);
    return `<button type="button" class="case-clinic or-chip" data-or-goto="${attr(item.outreachEventId)}" title="打開活動頁">活動:${esc(ev ? `${ev.date} ${ev.title}` : `${item.outreachEventId}(找不到這場活動)`)}</button>${triageBadge(item.outreachTriage)}`;
  }
  function wireCase(container) {
    container.querySelectorAll("[data-or-goto]").forEach((b) => b.addEventListener("click", () => { selected = b.dataset.orGoto; mode = "view"; window.location.hash = "#ws/outreach"; }));
  }
  /** 病例表單的活動下拉:每次開表單重長(活動會變);目前值不在清單裡也保留,存檔不會清掉 */
  function fillCaseSelect(select, currentId) {
    if (!select) return;
    const evs = listEvents();
    const opts = [`<option value="">不屬於活動 —</option>`, ...evs.map((e) => `<option value="${attr(e.id)}">${esc(`${e.date} ${e.title}`)}</option>`)];
    if (currentId && !evs.some((e) => e.id === currentId)) opts.push(`<option value="${attr(currentId)}">${esc(currentId)}(找不到這場活動)</option>`);
    select.innerHTML = opts.join("");
    // 紅旗分級只對活動病人有意義:沒選活動就收起(值照留,存檔不清)。表單水合在這之後才跑,所以下一輪再看一次。
    const triage = select.form && select.form.elements.outreachTriage;
    const label = triage && triage.closest("label");
    if (!label) return;
    const sync = () => { label.hidden = !select.value && !triage.value; };
    select.onchange = sync;
    setTimeout(sync, 0);
  }

  const onRoute = () => { if (window.location.hash === "#ws/outreach") { session.load(); render(); } };
  window.addEventListener("hashchange", onRoute);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onRoute); else onRoute();

  window.AcuTingOutreachUI = { render, listEvents, caseChipHtml, wireCase, fillCaseSelect, reload: () => session.load() };
})();
