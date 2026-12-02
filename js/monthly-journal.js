/* monthly-journal.js — 臨床月誌(2026-12-01,Ting:「每個月要有個總結 寫一下心得 然後對之後的提醒」
 * 「這樣我很多年之後來看很有價值」「先做月誌系統 然後自我評估 哪裡可以做更好」)。
 *
 * 純函式層(真值表 scripts/validate-monthly-journal.js);畫面在 js/monthly-journal-ui.js。
 *
 * 一個月一頁,分兩半:
 *   1. 系統算的數字(每次打開現算、不存):就診數、病人數、新 / 舊病人、看診地點、當月活動、❤️ 類別、
 *      最常用的穴位 / 方劑 / 證型 / 處置(沿用 js/practice-audit.js,同一套規則不算兩次)、記錄完整度。
 *      只有計數,永遠不判斷療效好壞(practice-audit 檔頭那條規則同樣適用)。
 *   2. 她寫的(存雲端 kv acuting-monthly-journal-v1,同一個通行碼):本月心得、做得好的、自我評估、
 *      學到的 / 想再查的、印象深的病例、下個月提醒。這些是她的臨床判斷:這裡只存、只排版,從不生成任何一句。
 *
 * 提醒是閉環:這個月寫的提醒,下個月打開時排在最上面讓她勾「做到 / 一半 / 沒做到」,沒做到的可以帶到這個月。 */
(function (global) {
  "use strict";
  const STORAGE_KEY = "acuting-monthly-journal-v1";
  const SCHEMA = "acuting-monthly-journal-v1";
  const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
  const str = (v) => (v == null ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);

  // 欄位順序 = 畫面順序 = 每個月的書寫框架
  const FIELDS = [
    { key: "reflection", zh: "本月心得", en: "Reflection", hint: "這個月最有感覺的事:病人、診所、活動、自己的狀態" },
    { key: "wentWell", zh: "做得好的", en: "What went well", hint: "哪些判斷、配穴、手法、溝通這個月做對了" },
    { key: "selfAssessment", zh: "自我評估:哪裡可以做更好", en: "Self-assessment: what to do better", hint: "診斷、配穴、手法、溝通、記錄、時間 —— 下面「記錄數字」可以當參考" },
    { key: "learned", zh: "學到的 / 想再查的", en: "Learned / to look up", hint: "新學到的東西、卡住想回去查的題目" },
    { key: "notes", zh: "其他", en: "Other notes", hint: "" },
  ];
  const FIELD_KEYS = FIELDS.map((f) => f.key);

  const REMINDER_STATUS = [
    { key: "done", icon: "✓", zh: "做到了", en: "Done" },
    { key: "partial", icon: "◐", zh: "一半", en: "Partly" },
    { key: "not_done", icon: "✗", zh: "沒做到", en: "Not done" },
  ];
  const STATUS_KEYS = REMINDER_STATUS.map((s) => s.key);

  const emptyData = () => ({ schema: SCHEMA, months: [] });

  function normalizeReminder(r, i) {
    const o = r && typeof r === "object" ? r : { text: r };
    return {
      id: str(o.id) || "r" + (i + 1),
      text: str(o.text).trim(),
      status: STATUS_KEYS.includes(str(o.status)) ? str(o.status) : "",
      note: str(o.note),
      carriedFrom: MONTH_RE.test(str(o.carriedFrom)) ? str(o.carriedFrom) : "",
    };
  }

  function normalizeEntry(e) {
    const o = e && typeof e === "object" ? e : {};
    const out = { month: str(o.month) };
    FIELD_KEYS.forEach((k) => { out[k] = str(o[k]); });
    const seenR = new Set();
    out.reminders = arr(o.reminders).map(normalizeReminder).filter((r) => r.text && !seenR.has(r.id) && seenR.add(r.id));
    const seenH = new Set();
    out.highlights = arr(o.highlights).map((h) => ({ caseId: str(h && h.caseId), note: str(h && h.note) }))
      .filter((h) => h.caseId && !seenH.has(h.caseId) && seenH.add(h.caseId));
    out.createdAt = str(o.createdAt);
    out.updatedAt = str(o.updatedAt);
    return out;
  }

  /** 壞掉的一筆不能讓整本消失:沒有合法月份的丟掉,同月重複留第一筆 */
  function normalize(raw) {
    const o = raw && typeof raw === "object" ? raw : {};
    const seen = new Set();
    const months = arr(o.months).map(normalizeEntry).filter((e) => MONTH_RE.test(e.month) && !seen.has(e.month) && seen.add(e.month));
    return { schema: SCHEMA, months };
  }

  const getEntry = (data, month) => normalize(data).months.find((e) => e.month === month) || null;
  const hasWriting = (e) => !!e && (FIELD_KEYS.some((k) => str(e[k]).trim()) || e.reminders.length > 0 || e.highlights.length > 0);

  function prevMonth(month) {
    const [y, m] = month.split("-").map(Number);
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  }
  function monthOf(date) {
    const d = date instanceof Date ? date : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  /** 把一個月的 entry 換成新的(其他月份原封不動)。回傳新物件,不改原本的。 */
  function putEntry(data, entry) {
    const d = normalize(data);
    const i = d.months.findIndex((e) => e.month === entry.month);
    const months = d.months.slice();
    if (i < 0) months.push(entry); else months[i] = entry;
    return { schema: SCHEMA, months };
  }
  function baseEntry(data, month, now) {
    if (!MONTH_RE.test(str(month))) throw new Error("月份格式要是 YYYY-MM:" + month);
    return getEntry(data, month) || normalizeEntry({ month, createdAt: now });
  }

  /** 提醒的文字改動:一行一則。文字相同的沿用原本的 id 與勾選狀態;新的一行 = 新提醒;刪掉的行 = 刪掉。 */
  function mergeReminderLines(existing, text) {
    const lines = str(text).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const pool = existing.slice();
    let n = existing.reduce((m, r) => Math.max(m, Number((/^r(\d+)$/.exec(r.id) || [])[1]) || 0), 0);
    return lines.map((line) => {
      const i = pool.findIndex((r) => r.text === line);
      if (i >= 0) return pool.splice(i, 1)[0];
      n += 1;
      return normalizeReminder({ id: "r" + n, text: line }, 0);
    });
  }

  /**
   * 表單存檔:以表單為準(她自己的編輯器)。fields 沒給的欄位不動。
   * fields.remindersText = 一行一則;fields.highlights = [{caseId, note}](給了就整個換)。
   */
  function saveEntry(data, month, fields, now) {
    const cur = baseEntry(data, month, now);
    const f = fields || {};
    const next = Object.assign({}, cur);
    FIELD_KEYS.forEach((k) => { if (k in f) next[k] = str(f[k]); });
    if ("remindersText" in f) next.reminders = mergeReminderLines(cur.reminders, f.remindersText);
    if ("highlights" in f) next.highlights = normalizeEntry({ highlights: f.highlights }).highlights;
    next.updatedAt = now;
    if (!next.createdAt) next.createdAt = now;
    return putEntry(data, normalizeEntry(next));
  }

  /** 勾上個月的提醒(狀態記在那則提醒原本的月份上) */
  function setReminderStatus(data, month, reminderId, status, now) {
    if (status && !STATUS_KEYS.includes(status)) throw new Error("提醒狀態只能是 " + STATUS_KEYS.join(" / "));
    const cur = getEntry(data, month);
    if (!cur) throw new Error(month + " 沒有月誌");
    const i = cur.reminders.findIndex((r) => r.id === reminderId);
    if (i < 0) throw new Error("找不到這則提醒");
    const reminders = cur.reminders.slice();
    reminders[i] = Object.assign({}, reminders[i], { status: str(status) });
    return putEntry(data, Object.assign({}, cur, { reminders, updatedAt: now }));
  }

  /** 沒做到的提醒帶到 toMonth:複製文字、記下從哪個月來;toMonth 已經有同一句就不重複加 */
  function carryReminder(data, fromMonth, reminderId, toMonth, now) {
    const from = getEntry(data, fromMonth);
    const r = from && from.reminders.find((x) => x.id === reminderId);
    if (!r) throw new Error("找不到這則提醒");
    const to = baseEntry(data, toMonth, now);
    if (to.reminders.some((x) => x.text === r.text)) return normalize(data);
    const merged = mergeReminderLines(to.reminders, to.reminders.map((x) => x.text).concat(r.text).join("\n"));
    merged[merged.length - 1] = Object.assign({}, merged[merged.length - 1], { carriedFrom: r.carriedFrom || fromMonth });
    return putEntry(data, Object.assign({}, to, { reminders: merged, updatedAt: now, createdAt: to.createdAt || now }));
  }

  // ── 系統算的數字 ──────────────────────────────────────────
  const inMonth = (n, month) => !!n && str(n.visitDate).slice(0, 7) === month;
  const patientKey = (c) => str(c.patientCode) || str(c.id);
  const filled = (v) => (Array.isArray(v) ? v.length > 0 : !!str(v).trim());

  /**
   * @param {Array} cases  病例(app 的 clinicalCases)
   * @param {string} month YYYY-MM
   * @param {Object} opts  { audit: AcuTingPracticeAudit(可省略), knowledge, outreach: 活動資料 {events:[]}(可省略) }
   */
  function monthStats(cases, month, opts) {
    const o = opts || {};
    const all = arr(cases).filter(Boolean);
    // 每位病人第一次「有日期」的就診 —— 落在這個月 = 新病人
    const firstVisit = new Map();
    let undatedAll = 0;
    for (const c of all) for (const n of arr(c.soapNotes)) {
      if (!n) continue;
      const d = str(n.visitDate);
      if (!d) { undatedAll += 1; continue; }
      const k = patientKey(c);
      if (!firstVisit.has(k) || d < firstVisit.get(k)) firstVisit.set(k, d);
    }
    const monthCases = [];
    const patients = new Set(), bySite = {}, byCategory = new Map();
    let visits = 0;
    const rec = { outcomesText: 0, metric: 0, verdict: 0, reflection: 0, advice: 0, structuredPoints: 0, freeTextPointsOnly: 0 };
    for (const c of all) {
      const notes = arr(c.soapNotes).filter((n) => inMonth(n, month));
      if (!notes.length) continue;
      monthCases.push(Object.assign({}, c, { soapNotes: notes }));
      const k = patientKey(c);
      patients.add(k);
      visits += notes.length;
      const site = str(c.clinicSite);
      bySite[site] = (bySite[site] || 0) + notes.length;
      const cat = str(c.categoryPrimary);
      if (!byCategory.has(cat)) byCategory.set(cat, new Set());
      byCategory.get(cat).add(k);
      for (const n of notes) {
        if (filled(n.outcomes)) rec.outcomesText += 1;
        if (arr(n.outcomeMetrics).length) rec.metric += 1;
        if (str(n.outcomeVerdict)) rec.verdict += 1;
        if (filled(n.reflection) || filled(n.ifIneffectivePlan)) rec.reflection += 1;
        if (filled(n.advice)) rec.advice += 1;
        if (arr(n.acupointLinks).length) rec.structuredPoints += 1;
        else if (filled(n.pointsUsed)) rec.freeTextPointsOnly += 1;
      }
    }
    const newPatients = [...patients].filter((k) => str(firstVisit.get(k)).slice(0, 7) === month).length;
    const lastOf = (c) => arr(c.soapNotes).map((n) => str(n.visitDate)).sort().pop() || "";
    const casesSeen = monthCases.map((c) => ({
      caseId: str(c.id), patientCode: str(c.patientCode), displayCode: str(c.displayCode), caseTitle: str(c.caseTitle),
      clinicSite: str(c.clinicSite), visits: c.soapNotes.length, lastVisit: lastOf(c),
      isNew: str(firstVisit.get(patientKey(c))).slice(0, 7) === month,
    })).sort((a, b) => a.lastVisit.localeCompare(b.lastVisit) || a.patientCode.localeCompare(b.patientCode));
    const audit = o.audit && typeof o.audit.computePracticeAudit === "function"
      ? o.audit.computePracticeAudit({ cases: monthCases, knowledge: o.knowledge || null }) : null;
    const events = arr(o.outreach && o.outreach.events).filter((e) => e && str(e.date).slice(0, 7) === month)
      .map((e) => ({ id: str(e.id), title: str(e.title), date: str(e.date), patients: all.filter((c) => c.outreachEventId === e.id).length }))
      .sort((a, b) => a.date.localeCompare(b.date));
    return {
      month,
      visits,
      patients: patients.size,
      newPatients,
      returningPatients: patients.size - newPatients,
      bySite,
      categories: [...byCategory.entries()].map(([key, set]) => ({ key, patients: set.size }))
        .sort((a, b) => b.patients - a.patients || (a.key ? 0 : 1) - (b.key ? 0 : 1) || a.key.localeCompare(b.key)),
      events,
      casesSeen,
      records: rec,
      mostUsed: audit ? audit.mostUsed : null,
      adverseEvents: audit ? audit.adverseEvents : null,
      undatedAll,
    };
  }

  /** 月份清單:有就診的月份 ∪ 寫過月誌的月份 ∪ 這個月。新的在前。 */
  function monthList(cases, data, today) {
    const set = new Set([monthOf(today)]);
    for (const c of arr(cases)) for (const n of arr(c && c.soapNotes)) { const m = str(n && n.visitDate).slice(0, 7); if (MONTH_RE.test(m)) set.add(m); }
    normalize(data).months.forEach((e) => set.add(e.month));
    return [...set].sort().reverse();
  }

  /** 上個月有看診、卻還沒寫月誌 → 回傳那個月份;否則 ""。 */
  function pendingMonth(cases, data, today) {
    const pm = prevMonth(monthOf(today));
    const saw = arr(cases).some((c) => arr(c && c.soapNotes).some((n) => inMonth(n, pm)));
    return saw && !hasWriting(getEntry(data, pm)) ? pm : "";
  }

  /** 跨月份搜尋她寫的字(多年後回頭看用)。全部詞都要在同一個月出現。 */
  function searchEntries(data, query) {
    const toks = str(query).toLowerCase().split(/\s+/).filter(Boolean);
    if (!toks.length) return [];
    const out = [];
    for (const e of normalize(data).months) {
      const parts = FIELDS.map((f) => ({ label: f.zh, text: e[f.key] }))
        .concat(e.reminders.map((r) => ({ label: "提醒", text: r.text })), e.highlights.map((h) => ({ label: "印象深的病例", text: h.note })))
        .filter((p) => str(p.text).trim());
      const all = parts.map((p) => p.text).join("\n").toLowerCase();
      if (!toks.every((t) => all.includes(t))) continue;
      const hit = parts.find((p) => p.text.toLowerCase().includes(toks[0]));
      out.push({ month: e.month, label: hit ? hit.label : "", text: hit ? hit.text : "" });
    }
    return out.sort((a, b) => b.month.localeCompare(a.month));
  }

  // 讀 → 記住基準 → 寫前比對(另一台裝置寫過就拒絕,不蓋掉對方)。同活動義診 / 藥櫃的 makeSession。
  function makeSession(io) {
    let data = null, baseRaw = null, error = "";
    const same = (a, b) => str(a) === str(b);
    function load() {
      error = "";
      try { const raw = io.read(); data = normalize(raw ? JSON.parse(raw) : null); baseRaw = raw; }
      catch (e) { data = null; error = str((e && e.message) || e); }
      return data;
    }
    function ensure() {
      if (data) { try { if (same(io.read(), baseRaw)) return data; } catch (_) { return data; } }
      return load();
    }
    function commit(next) {
      const s = JSON.stringify(next);
      try {
        if (!same(io.read(), baseRaw)) {
          load();
          return { ok: false, conflict: true, message: "沒有存到:另一台裝置或另一個分頁剛更新過月誌。已經載入最新的內容 —— 請看一下,再做一次。" };
        }
        io.write(s);
        data = normalize(next);
        baseRaw = s;
        return { ok: true, conflict: false, message: "" };
      } catch (e) {
        load();
        return { ok: false, conflict: false, message: "沒有存到:" + str((e && e.message) || e) };
      }
    }
    return { load, ensure, commit, data: () => data, error: () => error };
  }

  /* Phase C3(2026-12-02,Ting「核准 Phase C」):月誌「本月代表病例」連 ★ 病例。
   * 不新增欄位:代表病例就是既有的 highlights(印象深的病例,{caseId, note});這裡只給「候選」與「反查」。
   * 候選 = 這個月有就診的病例,★ 重要教學排最前、✨ 明顯療效其次、其餘再依當月就診數;退役不列。
   * 只是建議清單 —— 選不選、寫什麼由她決定,這裡一個字都不產生。畫面歸 Codex。 */
  const HIGHLIGHT_RANK = { important: 0, notable: 1 };
  function representativeCandidates(cases, month) {
    if (!MONTH_RE.test(str(month))) return [];
    const out = [];
    for (const c of arr(cases)) {
      if (!c || c.deprecated) continue;
      const visits = arr(c.soapNotes).filter((n) => n && str(n.visitDate).slice(0, 7) === month);
      if (!visits.length) continue;
      const hl = str(c.caseHighlight);
      out.push({ caseId: str(c.id), displayCode: str(c.displayCode), caseTitle: str(c.caseTitle), caseHighlight: hl,
        visitsThisMonth: visits.length, starred: hl === "important" });
    }
    const rank = (x) => (Object.prototype.hasOwnProperty.call(HIGHLIGHT_RANK, x.caseHighlight) ? HIGHLIGHT_RANK[x.caseHighlight] : 2);
    return out.sort((a, b) => rank(a) - rank(b) || b.visitsThisMonth - a.visitsThisMonth || a.caseId.localeCompare(b.caseId));
  }
  /** 反查:這個病例被選為哪幾個月的代表病例(新到舊),附當月寫的那句。給病例頁 / ★ 深入研究框用。 */
  function monthsHighlighting(data, caseId) {
    const id = str(caseId);
    if (!id) return [];
    return normalize(data).months
      .map((e) => ({ month: e.month, h: e.highlights.find((h) => h.caseId === id) }))
      .filter((x) => x.h)
      .map((x) => ({ month: x.month, note: x.h.note }))
      .sort((a, b) => b.month.localeCompare(a.month));
  }

  const api = {
    STORAGE_KEY, SCHEMA, MONTH_RE, FIELDS, FIELD_KEYS, REMINDER_STATUS, STATUS_KEYS,
    emptyData, normalize, normalizeEntry, getEntry, hasWriting, prevMonth, monthOf,
    saveEntry, setReminderStatus, carryReminder, mergeReminderLines,
    monthStats, monthList, pendingMonth, searchEntries, makeSession,
    representativeCandidates, monthsHighlighting,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingMonthlyJournal = api;
})(typeof window !== "undefined" ? window : globalThis);
