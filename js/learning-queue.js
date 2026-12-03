/* learning-queue.js — 學習佇列 Clinical Learning Queue 的純函式層(Phase B1,Ting 2026-12-02「核准 Phase B」)。
 * 設計:docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md §2–3「2.1 學習佇列」、§5 第 6 點、§9 B 欄。
 * 畫面在 js/learning-queue-ui.js;真值表 scripts/validate-learning-queue.js。
 *
 * 要解決的事:她在 SOAP 寫了「問 preceptor」(34/83 筆有實際問題)、判定「無變化 / 加重」的就診、知識庫找不到的詞
 * (知識缺口),這些都是「該回頭學」的東西,但散在各處、沒有地方寫答案,答案也回不到知識卡上。
 *
 * 規則(每條都對一個會出事的情境):
 *   1. **不複製病歷。** 佇列的題目每次打開都從病例 / 缺口現算;雲端只存「狀態 + 答案 + 連到哪張卡」,
 *      以來源 id 為鍵(SOAP id、缺口鍵)。病歷改了,題目跟著變;關掉佇列,病歷一個字不動。
 *   2. **狀態一鍵,預設「已記下」。** 沒有任何紀錄 = 已記下;她不必先分類才算數(否則她會變成資料輸入員)。
 *   3. **同樣的問題合併。** 文字正規化後相同的 preceptor 問題併成一題,答一次就寫進每一個來源。
 *   4. **答案裡提到的穴位 / 方劑 / 中藥自動連到卡**(用 js/auto-link.js 同一套對照,只連唯一對得上的),
 *      知識卡再反查「我問過的問題與答案」。只連,不改知識卡資料。
 *   5. **月誌提醒不收進來。** 它在月誌裡已經有自己的「做到 / 一半 / 沒做到」閉環;收進來就有兩個狀態、兩個真相。
 *   6. 使用紀錄 ≠ 療效:「無變化 / 加重」的就診是「值得回頭看」,不是「這個治療無效」的結論;題目文字照這樣寫。 */
(function (global) {
  "use strict";
  const STORAGE_KEY = "acuting-learning-queue-v1";
  const str = (v) => (v == null ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);

  const STATUS = [
    { key: "noted", icon: "•", zh: "已記下", en: "Noted" },
    { key: "answered", icon: "✓", zh: "已解答", en: "Answered" },
    { key: "closed", icon: "■", zh: "結案", en: "Closed" },
    { key: "skip", icon: "–", zh: "不用處理", en: "Skip" },
  ];
  const STATUS_KEYS = STATUS.map((s) => s.key);
  const OPEN_STATUSES = ["noted"];          // 「待處理」只算已記下(答了、結案、不用處理都不算)

  const KINDS = {
    preceptor: { zh: "問 preceptor", en: "Ask preceptor" },
    verdict: { zh: "值得回頭看的就診", en: "Visit to revisit" },
    gap: { zh: "知識庫找不到", en: "Knowledge gap" },
  };
  const REVISIT_VERDICTS = { no_change: "無變化", worsened: "加重" };

  /** 同一題的判準:去掉空白與標點、大小寫不分。只用在 preceptor 問題(其他來源本身就是唯一鍵)。 */
  function normalizeText(t) {
    return str(t).toLowerCase().replace(/[\s　]+/g, "").replace(/[.,;:!?。，、；：！？「」『』()（）\[\]【】"'`~\-–—…]/g, "");
  }

  /* SOAP 的「問 preceptor / 轉介」欄會夾著「Provider: …」這種病歷事實(誰看的),那不是問題。
   * 跟 js/preshift.js splitSupervisorField 同一條規則;這裡自帶一份是因為這支要能單獨在 node 跑,
   * validate-learning-queue 有一條確認兩支對同一批輸入給出同樣的結果。 */
  function questionOf(v) {
    const lines = str(v).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const isProv = (l) => /^(provider|preceptor|supervisor|attending)\s*[:：]/i.test(l);
    return lines.filter((l) => !isProv(l)).join("\n");
  }

  const caseLabelOf = (c) => [str(c.displayCode), str(c.patientCode)].filter(Boolean).join(" · ");

  /** 從病例與缺口現算題目。不讀、不寫任何儲存。
   *  in: { cases: [...], gaps: [{fieldName, fieldLabel, query, count, lastLoggedAt}] }
   *  out: [{ id, kind, text, caseId, soapId, caseLabel, caseTitle, visitDate, detail, groupKey }] */
  function collect(input) {
    const out = [];
    for (const c of arr(input && input.cases)) {
      if (!c || c.deprecated) continue;
      for (const n of arr(c.soapNotes)) {
        if (!n || !n.id) continue;
        const base = { caseId: str(c.id), soapId: str(n.id), caseLabel: caseLabelOf(c), caseTitle: str(c.caseTitle), visitDate: str(n.visitDate || n.date) };
        const q = questionOf(n.referralOrSupervisorQuestion).trim();
        if (q) out.push(Object.assign({ id: "q:" + n.id, kind: "preceptor", text: q, detail: "", groupKey: "q#" + normalizeText(q) }, base));
        const v = str(n.outcomeVerdict);
        if (REVISIT_VERDICTS[v]) {
          const bits = [str(n.pointsUsed).split(/\r?\n/)[0], str(n.formulaHerbs).split(/\r?\n/)[0]].map((s) => s.trim()).filter(Boolean);
          out.push(Object.assign({ id: "v:" + n.id, kind: "verdict",
            text: `這一診判定「${REVISIT_VERDICTS[v]}」:當時的辨證與處置,下次要不要調整?`,
            detail: bits.join(" · ").slice(0, 160), groupKey: "v#" + n.id }, base));
        }
      }
    }
    for (const g of arr(input && input.gaps)) {
      if (!g || !g.fieldName || !g.query) continue;
      const key = `${g.fieldName}␟${g.query}`;
      out.push({ id: "g:" + key, kind: "gap", text: `知識庫找不到「${str(g.query)}」`,
        detail: `${str(g.fieldLabel || g.fieldName)} · 記了 ${Number(g.count) || 1} 次`,
        caseId: "", soapId: "", caseLabel: "", caseTitle: "", visitDate: str(g.lastLoggedAt).slice(0, 10), groupKey: "g#" + key });
    }
    return out;
  }

  /** 題目指紋(不存題目原文)。答案存的時候記著,SOAP 上的題目後來改寫了就看得出來。 */
  function fingerprint(text) {
    let h = 5381;
    for (const ch of normalizeText(text)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
    return h.toString(36);
  }

  const emptyState = () => ({ version: 1, items: {} });
  /** 雲端那份的形狀檢查:壞掉就 throw(呼叫端唯讀,不覆蓋)。 */
  function parseState(raw) {
    if (raw === null || raw === undefined || raw === "") return emptyState();
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object" || !p.items || typeof p.items !== "object" || Array.isArray(p.items)) throw new Error("學習佇列的雲端資料形狀不對(缺少 items)");
    return { version: 1, items: p.items };
  }
  function stateOf(state, id) {
    const s = state && state.items && state.items[id];
    return {
      status: s && STATUS_KEYS.includes(s.status) ? s.status : "noted",
      answer: str(s && s.answer),
      links: arr(s && s.links).map(str).filter(Boolean),
      updatedAt: str(s && s.updatedAt),
      about: str(s && s.about),
    };
  }

  /** 題目 + 狀態 → 分組後的清單(同樣的 preceptor 問題併成一題)。
   *  一組的狀態 / 答案取「最近更新的那一個來源」;沒有任何紀錄 = 已記下。 */
  function view(items, state) {
    const groups = new Map();
    for (const it of arr(items)) {
      const g = groups.get(it.groupKey) || { key: it.groupKey, kind: it.kind, text: it.text, sources: [] };
      g.sources.push(it);
      groups.set(it.groupKey, g);
    }
    const out = [];
    for (const g of groups.values()) {
      const states = g.sources.map((s) => stateOf(state, s.id));
      let best = states[0];
      for (const s of states) if (s.updatedAt > best.updatedAt) best = s;
      g.ids = g.sources.map((s) => s.id);
      // 題目改寫過:舊答案留在框裡給她看,但退回「已記下」、不上知識卡,等她確認再存 —— 不然舊答案會掛在新題目底下
      g.textChanged = !!best.about && best.about !== fingerprint(g.text);
      g.status = g.textChanged ? "noted" : best.status; g.answer = best.answer; g.links = best.links; g.updatedAt = best.updatedAt;
      g.sources.sort((a, b) => str(b.visitDate).localeCompare(str(a.visitDate)));
      g.latestDate = g.sources[0] ? str(g.sources[0].visitDate) : "";
      out.push(g);
    }
    // 待處理在前;同狀態依來源日期新到舊
    const rank = (s) => (s === "noted" ? 0 : s === "answered" ? 1 : 2);
    return out.sort((a, b) => rank(a.status) - rank(b.status) || str(b.latestDate).localeCompare(str(a.latestDate)));
  }

  /** 寫狀態 / 答案 / 連結到一組的每一個來源 id。回傳新的 state(不改輸入)。
   *  patch: { status?, answer?, links? }。寫了非空答案而狀態還是「已記下」→ 自動變「已解答」(一鍵原則:寫完就算答了)。 */
  function applyPatch(state, ids, patch, now, text) {
    const next = { version: 1, items: Object.assign({}, (state && state.items) || {}) };
    for (const id of arr(ids)) {
      const cur = stateOf(state, id);
      const merged = Object.assign({}, cur, patch || {});
      if (patch && "answer" in patch && str(patch.answer).trim() && !("status" in patch) && cur.status === "noted") merged.status = "answered";
      if (!STATUS_KEYS.includes(merged.status)) throw new Error("不認得的狀態:" + merged.status);
      next.items[id] = { status: merged.status, answer: str(merged.answer), links: arr(merged.links).map(str).filter(Boolean), updatedAt: str(now) };
      const about = text ? fingerprint(text) : cur.about;
      if (about) next.items[id].about = about;
    }
    return next;
  }

  /** 存答案前:別台在這期間改過同一題(現在存的 ≠ 她開始打字時看到的 base)→ 兩段都留;她沒改過就不送。回傳新的 patch。 */
  function guardStale(state, ids, base, patch, sep) {
    if (!patch || !("answer" in patch)) return patch;
    let cur = stateOf(state, arr(ids)[0]);
    for (const id of arr(ids)) { const s = stateOf(state, id); if (s.updatedAt > cur.updatedAt) cur = s; }
    const a = str(patch.answer).trim(), b = str(base).trim(), c = cur.answer.trim();
    if (a === b) { const rest = Object.assign({}, patch); delete rest.answer; return rest; }
    if (c === b || !c || a.includes(c)) return patch;
    return Object.assign({}, patch, { answer: (a ? a + sep : "") + c });
  }

  /** 答案文字 → 卡片連結(point:CODE / formula:id / herb:id)。用 auto-link 的索引,只取唯一對得上的;
   *  中文句子裡的詞不切開猜(auto-link 本來就是整項比對),所以一般敘述不會亂連。 */
  function linksFromText(text, A, pIdx, hIdx) {
    if (!A || !pIdx || !hIdx) return [];
    const out = [];
    const t = str(text);
    // 句子拆成短片段再比:auto-link 是為清單寫的,一整句不會對到任何東西。
    // 含中文的片段再依空白切開(「考慮 葛根湯」→「葛根湯」);英文片段不切(Ge Gen Tang 是一個名字)。
    // 沒有空白的中文句子不切 —— 從「可以考慮葛根湯」裡猜詞就是在亂連。
    const raw = t.split(/[\n,;、，；。.!?！？()（）]+|\s{2,}/).map((s) => s.trim()).filter(Boolean);
    const pieces = [];
    for (const p of raw) {
      pieces.push(p);
      if (/[一-鿿]/.test(p) && /\s/.test(p)) for (const w of p.split(/\s+/)) if (/[一-鿿]/.test(w)) pieces.push(w);
    }
    for (const p of A.linkPoints(pieces.join("\n"), pIdx).codes) out.push("point:" + p);
    const h = A.linkHerbs(pieces.join("\n"), hIdx);
    for (const f of h.formulas) out.push("formula:" + f);
    for (const x of h.herbs) out.push("herb:" + x);
    return [...new Set(out)];
  }

  /** 知識卡反查:哪些題目的答案連到這張卡。只回有答案的。 */
  function questionsFor(groups, kind, id) {
    const key = `${kind}:${id}`;
    return arr(groups).filter((g) => !g.textChanged && g.answer.trim() && g.links.includes(key));
  }

  /** 給首頁 / 導覽的數字。待處理 = 已記下。 */
  function summary(groups) {
    const s = { total: 0, open: 0, answered: 0, closed: 0, skip: 0, byKind: { preceptor: 0, verdict: 0, gap: 0 } };
    for (const g of arr(groups)) {
      s.total++;
      if (g.status === "noted") { s.open++; s.byKind[g.kind] = (s.byKind[g.kind] || 0) + 1; }
      else if (g.status === "answered") s.answered++;
      else if (g.status === "closed") s.closed++;
      else s.skip++;
    }
    return s;
  }

  const api = { fingerprint, STORAGE_KEY, STATUS, STATUS_KEYS, OPEN_STATUSES, KINDS, REVISIT_VERDICTS,
    normalizeText, questionOf, collect, emptyState, parseState, stateOf, view, applyPatch, guardStale, linksFromText, questionsFor, summary };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.AcuTingLearningQueue = api;
})(typeof window !== "undefined" ? window : globalThis);
