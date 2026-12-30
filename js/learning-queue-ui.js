/* learning-queue-ui.js — 學習佇列的畫面(Phase B1,2026-12-02)。計算全在 js/learning-queue.js。
 *
 * #ws/learn:待處理 / 已解答 / 結案 三個分頁 + 來源篩選(問 preceptor / 值得回頭看的就診 / 知識庫找不到)。
 * 每一題:來源(病例、日期,可以點回去)、題目、答案框、答案連到的卡片、一鍵狀態。
 * 狀態與答案存在跟病例同一本雲端(js/cloud-mirror.js;雲端鍵 acuting-learning-queue-v1),本機留副本。
 * 病例只讀不改。
 *
 * 版面刻意樸素:Ocean Flow(Codex)會統一改樣式,這裡只用 lq-* class 與既有 token,不自己定顏色。
 * 依賴 app.js 的全域:escapeHtml、escapeAttribute、clinicalCases、selectedCaseId、renderClinicalCases、
 * readKnowledgeGaps、autoLinkIndexes、openKnowledgeRecord;選用:AcuTingCloudMirror。 */
(function () {
  "use strict";
  const L = window.AcuTingLearningQueue;
  if (!L) return;
  const root = () => document.getElementById("learnApp");
  const esc = (v) => (typeof escapeHtml === "function" ? escapeHtml(v) : String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const attr = (v) => (typeof escapeAttribute === "function" ? escapeAttribute(v) : esc(v));
  const tr = (zh,en) => document.body.dataset.contentMode === "english" ? en : zh;
  const sourceText = value => esc(tr(value, /[\u3400-\u9fff]/.test(value) ? "Original text: Chinese · " + value : value));
  const cases = () => (typeof clinicalCases !== "undefined" && Array.isArray(clinicalCases) ? clinicalCases : []);
  // 病例讀不到(還沒輸入通行碼、服務掛掉、資料壞掉):題目算不出來,不准寫成「0 題 / 沒有題目」(2026-12-24 修 bug)
  const casesDown = () => !!window.__acutingBootIntegrityError;
  const gaps = () => { try { return typeof readKnowledgeGaps === "function" ? readKnowledgeGaps() : []; } catch (_) { return []; } };

  // ── 儲存:同 js/notes.js 的雲端鏡像規則(本機先寫、雲端後補、刪除不復活、雲端壞掉不覆蓋)──
  let mirror = null;
  function getMirror() {
    if (mirror) return mirror;
    const CM = window.AcuTingCloudMirror;
    if (!CM) return null;
    mirror = CM.makeMirror({
      cloudKey: L.STORAGE_KEY,
      localKey: "acuting-learning-queue-local-v1",
      metaKey: "acuting-learning-queue-sync-v1",
      parse: L.parseState,
      serialize: (v) => JSON.stringify({ version: 1, items: (v && v.items) || {} }),
      toMap: (v) => (v && v.items) || {},
      fromMap: (map) => ({ version: 1, items: map }),
      stamp: (s) => s && s.updatedAt,
      combine: (c, l) => CM.keepBoth(c, l, { text: "answer", stamp: "updatedAt", union: ["links"] }),   // 兩台都答過:兩段都留
    });
    return mirror;
  }
  if (window.AcuTingCloudMirror) window.AcuTingCloudMirror.sources.push(getMirror);   // 登出時一起處理
  let lastLoad = { mode: "local", error: null, locked: null };
  function loadState() {
    const M = getMirror();
    if (!M) return L.emptyState();
    try {
      const r = M.load();
      lastLoad = { mode: r.mode, error: r.error, locked: r.cloudUnreadable ? r.error : null };
      return r.value || L.emptyState();
    } catch (err) {
      lastLoad = { mode: "local", error: String((err && err.message) || err), locked: "本機副本讀不懂,唯讀保護中" };
      return L.emptyState();
    }
  }
  function saveState(next, ids) {
    const M = getMirror();
    if (!M) throw new Error("同步模組沒有載入,這次沒有存");
    if (lastLoad.locked) throw new Error(lastLoad.locked);
    const r = M.commit(next, ids, []);
    lastLoad = { mode: r.mode, error: r.error, locked: r.cloudUnreadable ? r.error : null };
    return r;
  }
  const whereText = () => lastLoad.mode === "cloud" ? tr("存在雲端(跟病例同一本)","Stored in the cloud with clinical records")
    : lastLoad.mode === "cloud-down" ? tr(`雲端沒接上(${lastLoad.error || "?"}),先存在這台裝置,接上後自動補上去`,`Cloud unavailable (${lastLoad.error || "?"}). Stored on this device pending sync.`)
      : tr("存在這個瀏覽器","Stored in this browser");

  function groups() { return L.view(L.collect({ cases: cases(), gaps: gaps() }), loadState()); }

  // ── 卡片連結 ──
  function linkIdx() { try { return typeof autoLinkIndexes === "function" ? autoLinkIndexes() : null; } catch (_) { return null; } }
  function linkLabel(link) {
    const [kind, ...rest] = link.split(":"); const id = rest.join(":");
    const K = globalThis.ACUTING_KNOWLEDGE || {};
    if (kind === "point") return id;
    const rec = ((K[kind === "formula" ? "formulas" : "herbs"] || {}).records || []).find((r) => r.id === id);
    return rec ? tr(rec.name_zh || rec.name || id, rec.name_en || rec.pinyin || id) : id;
  }
  function openLink(link) {
    const [kind, ...rest] = link.split(":"); const id = rest.join(":");
    if (kind === "point") { window.location.hash = "#point/" + encodeURIComponent(id); return; }
    if (typeof openKnowledgeRecord === "function") openKnowledgeRecord(kind, id);
  }
  const chips = (links, removable) => links.map((l) => `<span class="lq-chip"><button type="button" class="lq-link" data-lq-open-link="${attr(l)}">${esc(linkLabel(l))}</button>${removable ? `<button type="button" class="lq-x" data-lq-unlink="${attr(l)}" aria-label="${tr("移除連結","Remove link")}">×</button>` : ""}</span>`).join("");

  // ── 畫面狀態 ──
  let tab = "open", kindFilter = "", msg = { text: "", ok: true };
  const TABS = [
    { key: "open", zh: "待處理", en:"Open", test: (g) => g.status === "noted" },
    { key: "answered", zh: "已解答", en:"Answered", test: (g) => g.status === "answered" },
    { key: "done", zh: "結案 / 不用處理", en:"Closed / skipped", test: (g) => g.status === "closed" || g.status === "skip" },
    { key: "all", zh: "全部", en:"All", test: () => true },
  ];

  function sourceHtml(s) {
    const when = s.visitDate ? esc(s.visitDate) : tr("日期未填","Date not recorded");
    if (!s.caseId) return `<li class="lq-src"><span>${when}</span></li>`;
    return `<li class="lq-src"><button type="button" class="lq-open-case" data-lq-case="${attr(s.caseId)}">${esc(s.caseLabel || "—")}</button>
      <span>${esc(s.caseTitle || "")}</span><span>${when}</span>${s.detail ? `<small>${sourceText(s.detail)}</small>` : ""}</li>`;
  }

  function groupHtml(g) {
    const k = L.KINDS[g.kind] || { zh: g.kind,en:g.kind }, status = L.STATUS.find(s=>s.key===g.status);
    const statusBtns = L.STATUS.map((s) => `<button type="button" class="lq-status${g.status === s.key ? " is-on" : ""}" data-lq-status="${s.key}" aria-pressed="${g.status === s.key}">${esc(s.icon)} ${esc(tr(s.zh,s.en))}</button>`).join("");
    const many = g.sources.length > 1 ? `<span class="lq-many">${tr(`同樣的問題出現在 ${g.sources.length} 診`,`Repeated across ${g.sources.length} visits`)}</span>` : "";
    return `<article class="lq-item lq-kind-${attr(g.kind)}" data-lq-group="${attr(g.key)}">
      <header class="lq-head"><span class="lq-kind">${esc(tr(k.zh,k.en))}</span>${many}<span class="lq-state">${esc(status ? tr(status.zh,status.en) : "")}</span></header>
      <p class="lq-q">${sourceText(g.text)}</p>
      <ul class="lq-srcs">${g.sources.slice(0, 1).map(sourceHtml).join("")}</ul>
      ${g.sources.length > 1 ? `<details class="lq-source-history"><summary>${tr(`其餘 ${g.sources.length - 1} 筆來源`,`Other sources (${g.sources.length - 1})`)}</summary><ul class="lq-srcs">${g.sources.slice(1).map(sourceHtml).join("")}</ul></details>` : ""}
      <label class="lq-a-label">${tr("答案 / 筆記","Answer / notes")}<textarea class="lq-a" rows="${g.answer ? 3 : 2}" placeholder="${tr("寫下 preceptor 的回答、查到的資料、下次的做法…(提到的穴位代碼、方劑或中藥名會自動連到卡片)","Add notes or your next step. Point codes and recognized herb and formula names link to cards.")}">${esc(g.answer)}</textarea></label>
      <div class="lq-links">${g.links.length ? chips(g.links, true) : `<small class="lq-nolink">${tr("還沒有連到卡片","No linked cards")}</small>`}
        <input class="lq-link-input" type="text" placeholder="${tr("加卡片:ST36、葛根湯…","Point code or Chinese herb or formula name")}" aria-label="${tr("加一張卡片連結","Link a card")}"><button type="button" class="lq-link-add">${tr("加","Add")}</button></div>
      <div class="lq-actions"><button type="button" class="lq-save">${tr("存答案","Save answer")}</button><span class="lq-status-row">${statusBtns}</span></div>
    </article>`;
  }

  // Private queue only. Never display learning text against an uncertain case.
  function learningAudit() {
    const api = window.AcuTingCaseLearning;
    const unavailable = `<p class="lq-msg is-error" role="status">${tr("暫時無法核對學習項目。","Learning review unavailable.")}</p>`;
    if (casesDown()) return lastLoad.mode === "cloud-down" ? "" : unavailable;   // 沒有病例可對,不能把筆記全說成「對不上」
    if (!api?.readDoc || !api.audit || typeof clinicalCases === "undefined" || !Array.isArray(clinicalCases)) return unavailable;
    try {
      const {doc, error} = api.readDoc();
      if (!doc || error) return lastLoad.mode === "cloud-down" ? "" : unavailable;   // 雲端沒接上:下面 whereText 已經說了,不重複報錯
      const {orphans, mismatched, invalidItems} = api.audit(doc, cases());
      if (!orphans.length && !mismatched.length && !invalidItems.length) return "";
      // 病例 id 沒有爭議(兩邊相同,或只是那一診不見了)才給名稱與按鈕;病例不符的不猜是哪一位。
      const openBtn = r => {
        const id = r.actual ? (r.stored.caseId === r.actual.caseId ? r.actual.caseId : "") : r.caseId;
        const c = id && cases().find(x => x && x.id === id);
        if (!c) return "";
        const S = window.AcuTingCaseSearch;
        const name = (S && S.caseLabelText ? S.caseLabelText(c) : "") || c.displayCode || c.patientCode || id;
        return ` · <button type="button" class="lq-open-case" data-lq-case="${attr(id)}">${esc(name)}</button>`;
      };
      const total = orphans.length + mismatched.length + invalidItems.length;
      const group = (title, items, describe) => items.length ? `<h4>${title} · ${items.length}</h4>
        <ul>${items.map(item => `<li><code>${esc(item.soapId)}</code> · ${esc(describe(item))}${openBtn(item)}</li>`).join("")}</ul>` : "";
      const mismatch = r => [
        r.stored.caseId !== r.actual.caseId && tr("病例不符","Case mismatch"),
        r.stored.visitDate !== r.actual.visitDate && tr("學習層 ","Learning ") + r.stored.visitDate + " / SOAP " + r.actual.visitDate
      ].filter(Boolean).join(" · ");
      return `<details class="lq-audit"><summary>${tr("學習筆記對不上病歷 · Review learning links","Review learning links")} · ${total}</summary>
        <p>${tr("這些筆記都還在，只是目前不會顯示在病例裡。多半是就診日期改過，或那一診被刪掉；日期改回一致就會再出現。這裡只列出，不會改動或刪除。",
          "These notes are kept but hidden from the case, usually because the visit date changed or the visit was removed. They reappear once the dates match. Nothing here is changed or deleted.")}</p>
        ${group(tr("找不到唯一就診 · Missing or duplicate visit","Missing or duplicate visit"), orphans, r => r.visitDate + " · " + r.items + tr(" 項"," item(s)"))}
        ${group(tr("病例或日期不符 · Case or date mismatch","Case or date mismatch"), mismatched, mismatch)}
        ${group(tr("項目格式需核對 · Invalid item","Invalid item"), invalidItems, r => r.id || tr("缺少項目編號","Missing item ID"))}
      </details>`;
    } catch (_) { return unavailable; }
  }

  function render() {
    const el = root();
    if (!el) return;
    const all = groups();
    const s = L.summary(all);
    const cur = TABS.find((t) => t.key === tab) || TABS[0];
    const shown = all.filter(cur.test).filter((g) => !kindFilter || g.kind === kindFilter);
    const down = casesDown();
    const countOf = (t) => down ? "—" : all.filter(t.test).filter((g) => !kindFilter || g.kind === kindFilter).length;
    el.innerHTML = `
      <p class="data-pill">${tr("問 preceptor · 回頭看的就診 · 知識缺口","Preceptor questions · Visits to review · Knowledge gaps")}</p>
      ${learningAudit()}
      <div class="lq-bar">
        <div class="lq-tabs" role="tablist">${TABS.map((t) => `<button type="button" role="tab" class="lq-tab${t.key === tab ? " is-on" : ""}" aria-selected="${t.key === tab}" data-lq-tab="${t.key}">${esc(tr(t.zh,t.en))} <b>${countOf(t)}</b></button>`).join("")}</div>
        <div class="lq-kinds">${[["", "全部來源","All sources"], ...Object.entries(L.KINDS).map(([k, v]) => [k, v.zh,v.en])].map(([k, zh,en]) => `<button type="button" class="lq-kindf${kindFilter === k ? " is-on" : ""}" data-lq-kind="${attr(k)}">${esc(tr(zh,en))}${k ? ` <small>${down ? "—" : s.byKind[k] || 0} ${tr("待處理","open")}</small>` : ""}</button>`).join("")}</div>
      </div>
      <p class="lq-where">${esc(whereText())} · ${tr("題目每次從病例現算,這裡只存狀態、答案與卡片連結;病歷不會被改。","Questions are derived from cases. Only status, answers and card links are saved here. Case records stay unchanged.")}</p>
      ${lastLoad.locked ? `<p class="lq-msg is-error">${esc(lastLoad.locked)}</p>` : ""}
      ${msg.text ? `<p class="lq-msg${msg.ok ? "" : " is-error"}" role="status">${esc(msg.text)}</p>` : ""}
      ${down ? `<p class="lq-msg is-error" role="status">${tr("病例沒有載入,題目現在看不全,不是沒有題目。","Cases are not loaded, so this list is incomplete. It does not mean there are no questions.")}</p>` : ""}
      ${shown.length ? shown.map(groupHtml).join("") : down ? "" : `<p class="lq-empty">${tab === "open" ? tr("沒有待處理的題目。SOAP 寫了「問 preceptor」、判定「無變化 / 加重」、或知識庫找不到的詞,都會自動出現在這裡。","No open questions. Preceptor questions, visits marked unchanged or worsened, and unresolved knowledge references appear here.") : tr("這一頁目前是空的。","This list is empty.")}</p>`}`;
    wire(el, all);
    typing.after(el, keyOf);
  }

  // 打到一半的字:按別題的按鈕、換分頁都會重畫整頁(js/keep-typing.js)
  const typing = window.AcuTingKeepTyping.make();
  const keyOf = (t) => { const c = t.closest && t.closest(".lq-item"); return c && t.classList.contains("lq-a") ? "a|" + c.dataset.lqGroup : c && t.classList.contains("lq-link-input") ? "k|" + c.dataset.lqGroup : ""; };

  function act(group, patch, okText) {
    try {
      const st = loadState();
      const safe = L.guardStale(st, group.ids, typing.base("a|" + group.key), patch, (window.AcuTingCloudMirror || {}).SEPARATOR || "\n\n");
      const r = saveState(L.applyPatch(st, group.ids, safe, new Date().toISOString(), group.text), group.ids);
      msg = r.mode === "cloud-down" ? { text: `${okText} · ${whereText()}`, ok: false } : { text: `${okText}(${whereText()})`, ok: true };
      if ("answer" in patch) typing.clear("a|" + group.key);
      if ("links" in patch) typing.clear("k|" + group.key);
    } catch (err) {
      msg = { text: tr("沒有存到:","Not saved · ") + String((err && err.message) || err), ok: false };
    }
    render();
  }

  function wire(el, all) {
    const byKey = new Map(all.map((g) => [g.key, g]));
    el.querySelectorAll("[data-lq-tab]").forEach((b) => b.addEventListener("click", () => { tab = b.dataset.lqTab; msg = { text: "", ok: true }; render(); }));
    el.querySelectorAll("[data-lq-kind]").forEach((b) => b.addEventListener("click", () => { kindFilter = b.dataset.lqKind; render(); }));
    el.querySelectorAll("[data-lq-case]").forEach((b) => b.addEventListener("click", () => openCase(b.dataset.lqCase)));
    el.querySelectorAll("[data-lq-open-link]").forEach((b) => b.addEventListener("click", () => openLink(b.dataset.lqOpenLink)));
    el.querySelectorAll(".lq-item").forEach((card) => {
      const g = byKey.get(card.dataset.lqGroup);
      if (!g) return;
      const ta = card.querySelector(".lq-a");
      card.querySelector(".lq-save")?.addEventListener("click", () => {
        const ix = linkIdx();
        const found = ix ? L.linksFromText(ta.value, ix.A, ix.pIdx, ix.hIdx) : [];
        const links = [...new Set([...g.links, ...found])];
        act(g, { answer: ta.value, links }, found.length ? tr(`已存答案,連到 ${found.length} 張卡`,`Saved · ${found.length} linked cards`) : tr("已存答案","Answer saved"));
      });
      card.querySelectorAll("[data-lq-status]").forEach((b) => b.addEventListener("click", () => {
        const st = L.STATUS.find((x) => x.key === b.dataset.lqStatus);
        // 狀態按鈕順手把框裡還沒存的答案一起存,免得按了「結案」字不見
        const patch = ta.value !== g.answer ? { status: b.dataset.lqStatus, answer: ta.value } : { status: b.dataset.lqStatus };
        act(g, patch, tr(`已標成「${st ? st.zh : b.dataset.lqStatus}」`,`Marked ${st?.en || b.dataset.lqStatus}`));
      }));
      card.querySelectorAll("[data-lq-unlink]").forEach((b) => b.addEventListener("click", () => {
        act(g, { links: g.links.filter((l) => l !== b.dataset.lqUnlink) }, tr("已移除這個連結","Link removed"));
      }));
      const inp = card.querySelector(".lq-link-input");
      const add = () => {
        const ix = linkIdx();
        const found = ix ? L.linksFromText(inp.value, ix.A, ix.pIdx, ix.hIdx) : [];
        if (!found.length) { msg = { text: tr(`「${inp.value.trim()}」對不到唯一的一張卡(穴位寫代碼,如 ST36;方劑 / 中藥寫完整中文名)`,`No unique match for “${inp.value.trim()}”. Use a point code or full Chinese formula or herb name.`), ok: false }; render(); return; }
        act(g, { links: [...new Set([...g.links, ...found])] }, tr("已連到 ","Linked to ")+found.map(linkLabel).join(" · "));
      };
      card.querySelector(".lq-link-add")?.addEventListener("click", add);
      inp?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    });
  }

  function openCase(id) {
    if (typeof selectedCaseId !== "undefined") selectedCaseId = id;   // eslint-disable-line no-global-assign
    window.location.hash = "#ws/cases";
    if (typeof renderClinicalCases === "function") renderClinicalCases();
    setTimeout(() => document.getElementById("caseDetail")?.scrollIntoView({ block: "start" }), 0);
  }

  /** 知識卡上的「我問過的問題與答案」。沒有就回空字串(卡片不多一行)。 */
  function cardQaHtml(kind, id) {
    let hits = [];
    try { hits = L.questionsFor(groups(), kind, id); } catch (_) { return ""; }
    if (!hits.length) return "";
    return `<section class="lq-card-qa"><h5>${tr("我問過的問題與答案","My questions and answers")} <small>${hits.length} ${tr("題 · 學習佇列","questions · Learning queue")}</small></h5><ul>${hits.slice(0, 8).map((g) => `<li>
      <p class="lq-card-q"><b>${tr("問","Q")}</b> ${sourceText(g.text)}</p><p class="lq-card-a"><b>${tr("答","A")}</b> ${sourceText(g.answer)}</p>
      <small>${esc(L.KINDS[g.kind]?.[tr("zh","en")] || "")}${g.latestDate ? " · " + esc(g.latestDate) : ""}</small></li>`).join("")}</ul>
      <a href="#ws/learn" class="lq-card-more">${tr("打開學習佇列","Open learning queue")}</a></section>`;
  }

  /** 給首頁 / 導覽(Codex)用的數字。病例讀不到時 open 是 null(= 不知道),不是 0。 */
  function summary() { try { const s = L.summary(groups()); return casesDown() ? { ...s, open: null } : s; } catch (_) { return null; } }
  /** 給學習中心翻卡用:自己問過、已經有答案的題目。只讀,不帶病例與日期。 */
  function answered() { try { return groups().filter((g) => g.status === "answered" && g.answer.trim()).map((g) => ({ key: g.key, text: g.text, answer: g.answer })); } catch (_) { return []; } }

  const onRoute = () => { if (window.location.hash === "#ws/learn") { msg = { text: "", ok: true }; render(); } };
  window.addEventListener("hashchange", onRoute);
  document.addEventListener("acuting:content-mode",()=>{if(window.location.hash==="#ws/learn") render();});
  if (document.readyState === "complete") onRoute(); else document.addEventListener("DOMContentLoaded", onRoute);

  window.AcuTingLearningQueueUI = { render, cardQaHtml, summary, answered };
  if (typeof renderHomeQuickGrid === "function") renderHomeQuickGrid();
})();
