/* preshift-ui.js — 診前單 Pre-shift 的畫面(2026-11-20)。計算全在 js/preshift.js(真值表 scripts/validate-preshift.js)。
 *
 * 一頁看完今天:時間 → 病人(顯示代號 / 系統病人 ID / 性別年齡 / 病名)→ 注意事項置頂 → 上次 SOAP 摘要 → 勾完成 → 寫心得。
 * 病例只讀不改;診前單與心得存在跟病例同一個雲端(AcuTingClinicalBackend.readKey / writeKey,同一個通行碼)。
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
  const isoOf = (t) => { const d = t || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const today = () => (typeof localDateISO === "function" ? localDateISO() : isoOf());
  const nowStamp = () => new Date().toISOString();
  const newId = (p) => `${p}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const cases = () => (typeof clinicalCases !== "undefined" && Array.isArray(clinicalCases) ? clinicalCases : []);
  const S = () => window.AcuTingCaseSearch;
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
  const storeLabel = () => (backend() ? (backend().state && backend().state().backend === "d1" ? "雲端(與病例同一本)" : "本機病例服務") : "這個瀏覽器(沒有雲端服務)");

  let date = "", q = "", addTime = "", msg = { text: "", ok: true };
  const openNotes = new Set();   // 哪幾位的心得框是打開的
  const openDraftKeys = new Set();   // 哪幾位的草稿區是打開的(預設收起)
  const drafts = {};             // 還沒存的心得(重畫畫面時不要把她打的字吃掉)

  function run(op, okText) {
    const r = store.apply(op);
    msg = r.ok ? { text: okText + (r.retried ? "(另一台裝置剛更新過,已疊在最新內容上)" : ""), ok: true } : { text: r.message, ok: false };
    return r.ok;
  }

  // ── 片段 ──
  const caseById = (id) => cases().find((c) => c.id === id) || null;
  function summary(c) {
    return P.summarizeCase(c, {
      today: today(),
      caseSearch: S(),
      // 「可能遇到的問題」只引用知識庫穴位卡自己的注意事項(中文 + 英文都看)
      pointCautions: (code) => {
        const list = typeof points !== "undefined" && Array.isArray(points) ? points : [];
        const p = list.find((x) => String(x.code || "").toUpperCase() === code);
        if (!p) return "";
        const en = Array.isArray(p.pointCautionsEn) ? p.pointCautionsEn.join("\n") : String(p.pointCautionsEn || "");
        return [p.cautions, en].filter(Boolean).join("\n");
      },
      metricLabel: (id) => (typeof outcomeMetricPanelLabel === "function" ? outcomeMetricPanelLabel(id) : String(id).replace(/^metric\./, "")),
      formulaName: (id) => (typeof resolveFormulaName === "function" ? resolveFormulaName(id) : id),
      // D38 交互檢查:目前用藥 × 上次處方。模組或知識庫沒載入 → 回 null,診前單只剩文字比對(不假裝比對過)。
      interactionCheck: (item, last) => {
        const IC = window.AcuTingInteractionCheck, K = globalThis.ACUTING_KNOWLEDGE;
        if (!IC || !K) return null;
        return IC.check(K, { exposures: item.agentExposures || [], formulaLinks: (last && last.formulaLinks) || [], herbLinks: (last && last.herbLinks) || [] });
      },
      // D38 第 1 期:上次陽性檢查 / 紅旗組合 → 本次要問。模組沒載入 → 回 [],這段不出現。
      examQuestions: (last) => {
        const EC = window.AcuTingExamCheck, K = globalThis.ACUTING_KNOWLEDGE;
        if (!EC || !K || !last) return [];
        return EC.previsitQuestions(K, last);
      },
    });
  }
  // 命名標準:★ CODE · ID · F39(後面接病名 CC,跟 OneNote 頁名同一把鑰匙)
  function idLine(s) {
    const dot = `<span class="ps-dot" aria-hidden="true">·</span>`;
    return [
      `<span class="ps-code">${s.marker ? `<span class="ps-marker">${esc(s.marker)}</span> ` : ""}${esc(s.displayCode || "(未設顯示代號)")}</span>`,
      s.patientId ? `<span class="ps-pid" title="系統病人 ID">${esc(s.patientId)}</span>` : "",
      s.sexAgeStd ? `<span class="ps-sexage">${esc(s.sexAgeStd)}</span>` : "",
    ].filter(Boolean).join(dot);
  }
  function attentionHtml(list) {
    if (!list.length) return `<div class="ps-attn ps-attn-none">沒有記錄的安全旗標或過敏 —— 不等於沒有,問診時仍要確認。</div>`;
    return `<ul class="ps-attn">${list.map((a) => {
      if (a.level === "flag") return `<li class="ps-flag"><b>⚠ ${esc(a.label)}</b><small>${esc(a.source)}</small></li>`;
      return `<li class="${a.level === "maybe" ? "ps-maybe" : "ps-mention"}"><b>${a.level === "maybe" ? "?" : "⚑"} ${esc(a.label)}</b>
        <small>${esc(a.source)}提到${a.negated ? "(可能是否定句)" : ""}:「${esc(a.snippet)}」· 自動找到,請核對</small></li>`;
    }).join("")}</ul>`;
  }
  // 1–2:病歷事實(原文)
  function chartHtml(s) {
    const rows = [...s.conditions.map((c) => [c.label, c.text])];
    if (s.last) {
      if (s.last.provider) rows.push(["上次看診", s.last.provider]);
      if (s.last.pattern) rows.push(["上次證型", s.last.pattern]);
      if (s.last.assessment) rows.push(["上次評估 A", s.last.assessment]);
    }
    return `<section class="ps-chart" aria-label="病歷資料">
      <h5>病歷資料 <small>Chart · 原文</small></h5>
      <div class="ps-sub">1 注意事項</div>
      ${attentionHtml(s.attention)}
      <div class="ps-sub">2 病況</div>
      ${rows.length ? `<dl class="ps-last">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : `<div class="ps-last-empty">病歷沒有填診斷、證型或用藥。</div>`}
    </section>`;
  }
  // 3–7:草稿(依上次 SOAP + 規則整理,不是決定)。每一行都寫出處。
  function draftsHtml(s, key) {
    const D = s.drafts;
    const block = (n, title, list, empty) => `<div class="ps-sub">${n} ${esc(title)}</div>${list.length
      ? `<ul class="ps-draft-list">${list.map((x) => `<li class="${x.level === "high" ? "ps-d-high" : x.level === "low" ? "ps-d-low" : ""}"><span>${x.warn ? "⚠ " : ""}${esc(x.text)}</span><small>出處:${esc(x.source)}</small></li>`).join("")}</ul>`
      : `<div class="ps-last-empty">${esc(empty)}</div>`}`;
    const pts = D.points.length
      ? `<div class="ps-sub">5 要扎的穴位</div><div class="ps-pointchips">${D.points.map((p) => `<span class="ps-pt${p.warn ? " is-warn" : ""}" title="${attr(p.source)}">${p.warn ? "⚠ " : ""}${esc(p.text)}</span>`).join("")}</div><small class="ps-src">出處:${esc(D.points[0].source)}(延續上次)</small>${D.pointsRaw ? `<pre class="ps-pointsraw" aria-label="上次用穴原文">${esc(D.pointsRaw)}</pre>` : ""}`
      : `<div class="ps-sub">5 要扎的穴位</div><div class="ps-last-empty">上次 SOAP 沒有記錄用穴。</div>`;
    // 版面第二輪(2026-12-01):8 位病人每張都攤開草稿,手機上要滑很久 → 預設收起,摘要列顯示數量;
    // 高風險問題的數量用警示色寫在摘要列,收起時也看得到(安全提醒不能被摺疊藏掉)。開合記在 openDraftKeys。
    const hi = D.problems.filter((x) => x.level === "high").length;
    const sumBits = [
      D.ask.length ? `要問 ${D.ask.length}` : "",
      hi ? `<b class="ps-sum-hi">⚠ 可能問題 ${hi}</b>` : (D.problems.length ? `可能問題 ${D.problems.length}` : ""),
      s.last && D.points.length ? `穴位 ${D.points.length}` : "",
      s.last && D.suggestions.length ? `建議 ${D.suggestions.length}` : "",
      s.last && D.herbs.length ? `中藥 ${D.herbs.length}` : "",
    ].filter(Boolean).join(" · ");
    const isOpen = key && openDraftKeys.has(key);
    const head = `<summary class="ps-drafts-summary"><span>草稿 <small>依上次 SOAP 整理,不是決定</small></span><span class="ps-drafts-count">${sumBits || "沒有可延續的內容"}</span></summary>`;
    if (!s.last) return `<details class="ps-drafts" aria-label="草稿" data-ps-draftkey="${attr(key || "")}"${isOpen ? " open" : ""}>${head}
      ${block(3, "本次要問", D.ask, "病歷文字裡沒有找到要特別確認的事。")}
      <div class="ps-last-empty">還沒有 SOAP —— 初診,4–7 沒有可以延續的內容。</div>
    </details>`;
    return `<details class="ps-drafts" aria-label="草稿" data-ps-draftkey="${attr(key || "")}"${isOpen ? " open" : ""}>${head}
      ${block(3, "本次要問", D.ask, "上次沒有留下要追蹤的問題。")}
      ${block(4, "可能遇到的問題", D.problems, s.interaction && s.interaction.drugs.some((x) => x.section === "pharmDrugs")
        ? `沒有從病人旗標 × 穴位卡注意事項對到的問題;用藥 × 上次處方:${window.AcuTingInteractionCheck.noHitText(s.interaction.comparedA)}`
        : "沒有從病人旗標 × 穴位卡注意事項對到的問題。")}
      ${pts}
      ${block(6, "建議", D.suggestions, "上次沒有填治則、計畫或醫囑。")}
      ${block(7, "中藥處方(延續上次)", D.herbs, "上次沒有開藥。")}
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
      return `<article class="ps-card ps-missing"><div class="ps-row1"><span class="ps-time">${esc(e.time || "--:--")}</span>
        <span>這個病例找不到了(可能被刪除或還沒同步)。</span>
        <button type="button" class="ghost" data-ps-remove="${attr(e.id)}">移出名單</button></div></article>`;
    }
    const s = summary(c);
    const open = openNotes.has(e.id);
    const flags = s.attention.filter((a) => a.level === "flag").length;
    const dayVisits = (c.soapNotes || []).filter((n) => n.visitDate === date);
    return `<article class="ps-card${e.done ? " is-done" : ""}${flags ? " has-flag" : ""}${isNext ? " is-next" : ""}" data-ps-entry="${attr(e.id)}">
      ${isNext ? `<span class="ps-next-badge">下一位</span>` : ""}
      <div class="ps-row1">
        <label class="ps-check" title="完成 Done"><input type="checkbox" data-ps-done="${attr(e.id)}" ${e.done ? "checked" : ""} aria-label="完成"><span></span></label>
        <input type="time" class="ps-time-input" value="${attr(e.time)}" data-ps-time="${attr(e.id)}" aria-label="時間">
        <div class="ps-ident">${idLine(s)}</div>
      </div>
      <div class="ps-title"><strong>${esc(s.title || s.chiefComplaint || "未命名病例")}</strong>
        ${s.title && s.chiefComplaint && s.chiefComplaint !== s.title ? `<small>主訴 ${esc(s.chiefComplaint)}</small>` : ""}</div>
      <div class="ps-lastvisit">上次就診 <b>${esc(s.lastVisit || "—")}</b>${s.daysSince !== null && s.daysSince >= 0 ? `(${s.daysSince} 天前)` : ""} · 共 ${s.visits} 診
        ${e.done && e.doneAt ? `<span class="ps-donetag">✓ ${esc(fmtStamp(e.doneAt).slice(11))} 完成</span>` : ""}</div>
      ${chartHtml(s)}
      ${draftsHtml(s, e.id)}
      ${dayVisits.map((n) => `${window.AcuTingPrePostUI?.view(n) || ""}<button type="button" class="ghost" data-ps-edit-visit="${attr(n.id)}" data-ps-case="${attr(c.id)}">前後分數 / 編輯 ${esc(n.visitDate)} SOAP${n.visitNumber ? ` #${esc(n.visitNumber)}` : ""}</button>`).join("")}
      <div class="ps-actions">
        <button type="button" data-ps-soap="${attr(c.id)}">寫今天 SOAP</button>
        <button type="button" class="ghost" data-ps-open="${attr(c.id)}">打開病例</button>
        <button type="button" class="ghost" data-ps-togglenote="${attr(e.id)}" aria-expanded="${open}">心得${notes.length ? `(${notes.length})` : ""}</button>
        <button type="button" class="ghost ps-remove" data-ps-remove="${attr(e.id)}">移出名單</button>
      </div>
      ${open ? `<div class="ps-notebox">
        ${notesListHtml(notes)}
        <textarea rows="3" maxlength="${P.MAX_NOTE_CHARS}" data-ps-notetext="${attr(e.id)}" placeholder="這位病人的心得、觀察、下次想試的(會加上時間,存在病例最後面;只加不改)">${esc(drafts[e.id] || "")}</textarea>
        <button type="button" data-ps-savenote="${attr(e.id)}" data-ps-case="${attr(c.id)}">存心得</button>
      </div>` : ""}
    </article>`;
  }

  function hitsHtml() {
    const inList = new Set(P.dayEntries(store.data() || P.emptyData(), date).map((e) => e.caseId));
    const term = q.trim().toLowerCase();
    if (!term) return "";
    const hits = cases().filter((c) => !inList.has(c.id)).map((c) => ({ c, s: summary(c) })).filter(({ c, s }) =>
      [s.displayCode, s.patientId, s.title, s.chiefComplaint, c.id].join(" ").toLowerCase().includes(term))
      .sort((a, b) => String(b.s.lastVisit).localeCompare(String(a.s.lastVisit))).slice(0, 12);
    return hits.length ? `<ul class="ps-hits">${hits.map(({ c, s }) => `<li><button type="button" data-ps-add="${attr(c.id)}">
        <span class="ps-ident">${idLine(s)}</span><span class="ps-hit-title">${esc(s.title || s.chiefComplaint || "未命名病例")}</span>
        <small>上次 ${esc(s.lastVisit || "—")} · ${s.visits} 診</small><b>＋ 加入</b></button></li>`).join("")}</ul>`
      : `<p class="hi-hint">找不到符合的病例${inList.size ? "(已在名單上的不列出)" : ""}。</p>`;
  }
  // 搜尋框本身不重畫(重畫會打斷中文輸入法的選字),只換下面的結果
  function pickerHtml() {
    return `<section class="ps-picker ps-noprint" aria-label="加入病人">
      <div class="ps-picker-bar">
        <input type="search" id="psQ" placeholder="搜尋顯示代號、病人 ID、病名… 加入${date === today() ? "今天" : date}名單" value="${attr(q)}" autocomplete="off">
        <input type="time" id="psAddTime" value="${attr(addTime)}" aria-label="預約時間(可留空)" title="時間(可留空,之後再填)">
      </div>
      <div id="psHits">${hitsHtml()}</div>
    </section>`;
  }
  // ── 貼上排程(Claude 給的那一段)→ 預覽 → 加入 ──
  let importText = "", importOpen = false, preview = null;   // preview = {date, rows, errors}
  function importHtml() {
    const P_ = preview;
    let body = "";
    if (P_) {
      const ok = P_.rows.filter((r) => r.caseId).length, bad = P_.rows.length - ok;
      const d = P_.date ? new Date(P_.date + "T12:00:00") : null;
      body = `<div class="ps-imp-preview">
        ${P_.errors.length ? `<ul class="ps-imp-err">${P_.errors.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : ""}
        ${P_.date ? `<p class="ps-imp-date">排到 <b>${esc(P_.date)}(${WEEK[d.getDay()]})</b> · 對到 ${ok} 位${bad ? ` · <span class="ps-stat-warn">${bad} 行對不到或重複(不會加入)</span>` : ""}</p>` : ""}
        <ol class="ps-imp-rows">${P_.rows.map((r, i) => {
          if (r.dupOf) { const dc = caseById(r.dupOf); return `<li class="is-bad"><span class="ps-time">${esc(r.time || "--:--")}</span> <span>重複(跟上面的 ${esc((dc && (dc.displayCode || dc.patientCode)) || r.dupOf)} 是同一個病例),略過:「${esc(r.line)}」</span></li>`; }
          if (!r.caseId) return `<li class="is-bad"><span class="ps-time">${esc(r.time || "--:--")}</span> <span>✗ 對不到:「${esc(r.line)}」</span></li>`;
          const c = caseById(r.caseId), s = c ? summary(c) : null;
          const pick = r.candidates.length > 1 ? `<select data-ps-imp-pick="${i}" aria-label="選病例">${r.candidates.map((id) => { const cc = caseById(id); return `<option value="${attr(id)}" ${id === r.caseId ? "selected" : ""}>${esc((cc && cc.caseTitle) || id)}</option>`; }).join("")}</select><small>同一位病人有 ${r.candidates.length} 個病例,預設最近就診的</small>` : "";
          return `<li><span class="ps-time">${esc(r.time || "--:--")}</span> <span class="ps-ident">${s ? idLine(s) : esc(r.caseId)}</span> <span class="ps-hit-title">${esc(s ? (s.title || s.chiefComplaint) : "")}</span> ${pick}</li>`;
        }).join("")}</ol>
        ${P_.date && ok ? `<button type="button" id="psImpApply">加入 ${ok} 位到 ${esc(P_.date)}</button>` : ""}
      </div>`;
    }
    return `<details class="ps-import ps-noprint" ${importOpen ? "open" : ""}>
      <summary>貼上排程(Claude 給的日期 + 時間 + 代號)</summary>
      <textarea id="psImpText" rows="5" placeholder="2026-12-01&#10;09:30 XAA&#10;14:30 XBB&#10;(一行一位,時間在前在後都可以;已在名單上的只會更新時間)">${esc(importText)}</textarea>
      <button type="button" class="ghost" id="psImpPreview">預覽</button>
      ${body}
    </details>`;
  }
  function wireImport(el) {
    const det = el.querySelector(".ps-import");
    det?.addEventListener("toggle", () => { importOpen = det.open; });
    const ta = el.querySelector("#psImpText");
    ta?.addEventListener("input", () => { importText = ta.value; });
    el.querySelector("#psImpPreview")?.addEventListener("click", () => {
      importText = ta ? ta.value : importText;
      const parsed = P.parseSchedule(importText, date);
      preview = Object.assign({}, parsed, { rows: P.matchSchedule(parsed, cases()) });
      importOpen = true; render();
    });
    el.querySelectorAll("[data-ps-imp-pick]").forEach((s) => s.addEventListener("change", () => {
      const r = preview && preview.rows[Number(s.dataset.psImpPick)];
      if (r) r.caseId = s.value;
    }));
    el.querySelector("#psImpApply")?.addEventListener("click", () => {
      if (!preview || !preview.date) return;
      let res = null;
      const target = preview.date;
      const ok = run((d) => { res = P.applySchedule(d, target, preview.rows, nowStamp(), newId); return res.data; }, "");
      if (ok && res) {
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

  function render() {
    const el = root();
    if (!el) return;
    if (!date) date = today();
    const data = store.ensure();
    if (!data) {
      el.innerHTML = `<p class="note warn">讀不到診前單:${esc(store.error())}<br>病例也讀不到的話,先在病例頁輸入通行碼。</p>`;
      return;
    }
    const entries = P.dayEntries(data, date);
    const done = entries.filter((e) => e.done).length;
    const nextId = date === today() ? ((entries.find((e) => !e.done) || {}).id || "") : "";   // 只有今天標「下一位」
    const d = new Date(date + "T12:00:00");
    const flagged = entries.filter((e) => { const c = caseById(e.caseId); return c && summary(c).attention.some((a) => a.level === "flag"); }).length;
    const dayNoteList = P.dayNotes(data, date);
    el.innerHTML = `
      <header class="ps-head">
        <div class="ps-datebar ps-noprint">
          <button type="button" class="ghost" data-ps-day="-1" aria-label="前一天">‹</button>
          <input type="date" id="psDate" value="${attr(date)}" aria-label="日期">
          <button type="button" class="ghost" data-ps-day="1" aria-label="後一天">›</button>
          ${date !== today() ? `<button type="button" class="ghost" data-ps-day="0">回今天</button>` : ""}
          <button type="button" class="ghost" id="psPrint">列印</button>
        </div>
        <h3 class="ps-dayline">${esc(date)}(${WEEK[d.getDay()]})${date === today() ? " · 今天" : ""}</h3>
        <div class="ps-stats">
          <span><b>${entries.length}</b> 位</span>
          <span><b>${done}</b> / ${entries.length} 完成</span>
          ${flagged ? `<span class="ps-stat-warn"><b>${flagged}</b> 位有安全旗標</span>` : ""}
          <small class="hi-hint">存在:${esc(storeLabel())}</small>
        </div>
        ${entries.length ? `<div class="ps-progress" aria-hidden="true"><i style="width:${Math.round((done / entries.length) * 100)}%"></i></div>` : ""}
      </header>
      ${msg.text ? `<p class="ps-msg ${msg.ok ? "ok" : "bad"}" role="status">${esc(msg.text)}</p>` : ""}
      ${importHtml()}
      ${pickerHtml()}
      <div class="ps-list">
        ${entries.length ? entries.map((e) => entryHtml(e, e.id === nextId)).join("") : `<div class="case-empty">這天還沒有排病人。用上面的搜尋框加入要看的病例,時間可以先留空。</div>`}
      </div>
      <section class="ps-daynote" aria-label="當天心得">
        <h4>當天心得 Shift notes</h4>
        ${notesListHtml(dayNoteList)}
        <textarea rows="3" maxlength="${P.MAX_NOTE_CHARS}" id="psDayNote" class="ps-noprint" placeholder="有空檔或下班後寫一下今天的整體心得(會加上時間;只加不改)">${esc(drafts["day:" + date] || "")}</textarea>
        <button type="button" id="psSaveDayNote" class="ps-noprint">存當天心得</button>
      </section>`;
    wire(el);
  }

  function wire(el) {
    const keepDraft = (k, v) => { if (v) drafts[k] = v; else delete drafts[k]; };
    el.querySelector("#psDate")?.addEventListener("change", (ev) => { if (P.isISODate(ev.target.value)) { date = ev.target.value; msg = { text: "", ok: true }; render(); } });
    el.querySelectorAll("[data-ps-day]").forEach((b) => b.addEventListener("click", () => {
      const n = Number(b.dataset.psDay); date = n === 0 ? today() : shiftDate(date, n); msg = { text: "", ok: true }; render();
    }));
    // 列印:草稿區全部展開再印(收起的 <details> 印不出內容)
    el.querySelector("#psPrint")?.addEventListener("click", () => { root().querySelectorAll("details.ps-drafts").forEach((d) => { d.open = true; }); window.print(); });
    const qEl = el.querySelector("#psQ");
    if (qEl) {
      const refresh = () => { q = qEl.value; const box = root().querySelector("#psHits"); if (box) { box.innerHTML = hitsHtml(); wireHits(box); } };
      qEl.addEventListener("input", (ev) => { if (!ev.isComposing) refresh(); });
      qEl.addEventListener("compositionend", refresh);
    }
    el.querySelector("#psAddTime")?.addEventListener("change", (ev) => { addTime = ev.target.value; });
    wireHits(el);
    wireImport(el);
    el.querySelectorAll("details.ps-drafts[data-ps-draftkey]").forEach((d) => d.addEventListener("toggle", () => { const k = d.dataset.psDraftkey; if (!k) return; if (d.open) openDraftKeys.add(k); else openDraftKeys.delete(k); }));
    el.querySelectorAll("[data-ps-time]").forEach((inp) => inp.addEventListener("change", () => {
      run((d) => P.setTime(d, date, inp.dataset.psTime, inp.value), "時間已更新"); render();
    }));
    el.querySelectorAll("[data-ps-done]").forEach((cb) => cb.addEventListener("change", () => {
      run((d) => P.setDone(d, date, cb.dataset.psDone, cb.checked, nowStamp()), cb.checked ? "已勾完成" : "已取消完成"); render();
    }));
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
    // 「寫今天 SOAP」(2026-12-01 整合):直接開這位病人的新 SOAP(上次內容照樣帶入),不用先找病例再按「今天就診」
    el.querySelectorAll("[data-ps-soap]").forEach((b) => b.addEventListener("click", () => {
      openCase(b.dataset.psSoap);
      setTimeout(() => { if (typeof openSoapEditor === "function") openSoapEditor(); }, 50);
    }));
  }

  function openCase(id) {
    if (typeof selectedCaseId !== "undefined") selectedCaseId = id;   // eslint-disable-line no-global-assign
    window.location.hash = "#ws/cases";
    if (typeof renderClinicalCases === "function") renderClinicalCases();
    setTimeout(() => document.getElementById("caseDetail")?.scrollIntoView({ block: "start" }), 0);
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
        ${caseQuickAddHtml(item)}</div>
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
      ? `<a class="ghost" href="#ws/preshift">已在今天名單 →</a>`
      : `<button type="button" class="ghost" data-ps-case-add="${attr(item.id)}">+ 加入今天診前單</button>`;
  }
  function wireCase(container) {
    container.querySelectorAll("[data-ps-case-add]").forEach((b) => b.addEventListener("click", () => {
      run((d) => P.addEntry(d, today(), b.dataset.psCaseAdd, "", nowStamp(), newId), "已加入今天名單(時間到診前單再填)");
      date = today();
      window.location.hash = "#ws/preshift";
    }));
  }

  // 瀏覽器自己的列印(Ctrl+P)也先把草稿區展開
  window.addEventListener("beforeprint", () => { document.querySelectorAll("#preshiftApp details.ps-drafts").forEach((d) => { d.open = true; }); });
  // app.js 開機畫首頁時這支還沒載入:載入後補畫一次,首頁「今天」那格才出得來
  // 開機時雲端可能還沒準備好(讀不到就不畫「今天」那格,不猜)→ 載入後、稍後、以及每次回到首頁都再畫一次
  const redrawHome = () => { if (typeof renderHomeQuickGrid === "function") { try { renderHomeQuickGrid(); } catch (_) { /* 首頁沒畫出來不影響診前單 */ } } };
  redrawHome();
  setTimeout(redrawHome, 1500);
  window.addEventListener("hashchange", () => { const h = window.location.hash; if (!h || h === "#ws/home") redrawHome(); });
  const onRoute = () => { if (window.location.hash === "#ws/preshift") { store.load(); render(); } };
  window.addEventListener("hashchange", onRoute);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onRoute); else onRoute();

  // 首頁「今天」那格用:幾位、完成幾位、下一位(時間 + 顯示代號)。讀不到就回 null。
  function todaySummary() {
    const data = store.ensure();
    if (!data) return null;
    const entries = P.dayEntries(data, today());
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
