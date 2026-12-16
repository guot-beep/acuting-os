/* case-learning.js — D39 學習層 acuting-case-learning-v1(docs/CLINICAL_RECORD_CONTRACT.md §5、§6、§8)。
 *
 * 一個雲端鍵、跟病例同一個 D1 kv。AI 分析、督導教學、學生觀察、知識卡參照、待確認,全部放這裡,
 * 以 SOAP id 掛回病歷。SOAP 一個字都不改;刪掉整個學習層,病歷完全不受影響。
 *
 * 這支有兩半:
 *   讀(唯讀介面,畫面用):forNote(soapId, cases) → { learning: { caseId, visitDate, items } } 或 null。
 *     - 病例 id、就診日期都要跟**系統裡那筆 SOAP** 逐字相同才回傳;不同就是 null(不猜、不修正)。
 *     - 沒有學習層(舊資料 / 雲端還沒有這個鍵)= 每一筆都是 null,畫面照舊只讀紀錄層。
 *     - 學習層讀不到或讀不懂 = null + status().error,**永不拋錯進畫面**(病例頁不能因為學習層壞了就打不開)。
 *   寫(只給「匯入就診交接」用):validateLearning / mergeLearning 是純函式,不碰儲存;
 *     以 noteIdFor(ref) 為鍵,同一個 item id 已經在 → 保留原本那筆(Ting 可能已標 reviewed),內容不同列成衝突;
 *     從不刪除、從不改寫既有項目。重放同一份交接 = 零變化。
 *
 * 驗收:scripts/validate-case-learning.js(全部虛構病例)。 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "acuting-case-learning-v1";
  const VERSION = 1;
  // §5 section 固定清單
  // lesson(2026-12-16):End Shift 格式的「這個病人哪裡值得學」。原本沒有專屬 section,匯入時無處可放。
  //   學什麼 → en / zh;為什麼(病歷裡的哪條線索)→ for[{ en|zh, cite }](必填、要指得回病歷);下次怎麼用 → purpose(一行)。
  //   全用既有欄位:摘要畫面本來就會印 en/zh、for、purpose,不必等畫面改版才看得到(只缺標題,交 Codex)。
  const SECTIONS = [
    "tcm.disease", "tcm.candidate", "tcm.eight_principles", "tcm.zang_fu", "tcm.channel", "tcm.qi_blood_fluids",
    "tcm.root_branch", "tcm.pathogenesis", "tcm.differential", "tcm.tongue_pulse", "tcm.principle",
    "acu.set", "acu.overall", "acu.safety", "herb.formula", "herb.safety", "bio.differential", "bio.red_flag",
    "ask.must", "ask.if_time", "ask.preceptor", "teaching", "observation", "verify", "lesson",
  ];
  const LESSON_SOURCES = ["ai_learning", "student_observation"];
  // §2:recorded 只存在病歷欄位,學習層不收
  const SOURCES = ["ai_learning", "preceptor_teaching", "student_observation", "knowledge_reference", "verification_needed"];
  const SUPPORT = ["supported", "possible", "insufficient"];   // 質性;不准數字信心度
  const REVIEW = ["unreviewed", "reviewed", "confirmed_by_preceptor"];
  const ROLES = ["possible_primary", "possible_secondary"];
  const MODES = ["quote", "paraphrase"];
  const ITEM_KEYS = ["id", "section", "source", "author", "createdAt", "review", "role", "patternId", "en", "zh",
    "for", "against", "missing", "support", "setIndex", "by", "date", "mode", "purpose", "field", "refs"];
  const EVIDENCE_KEYS = ["en", "zh", "cite"];
  const LEARNING_KEYS = ["items", "caseId", "visitDate"];   // 交接檔 item.learning
  const CONFIDENCE_KEY = /confiden|probab|likelihood|certaint|score|percent|weight/i;
  const CONFIDENCE_TEXT = [
    /(confidence|probability|likelihood|certainty|信心|把握|機率|可能性|確定度)\s*(level|score|值|度|程度)?\s*(為|是|of|is|約|about|~|≈|[:：=])?\s*(約|about|~|≈)?\s*\d/i,
    /\d+(\.\d+)?\s*[%％]\s*(confidence|confident|likely|likelihood|probab|chance|信心|把握|機率|可能)/i,
    /\b0?\.\d+\s*(confidence|probability|likelihood)/i,
  ];

  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const nonEmpty = (v) => typeof v === "string" ? v.trim() !== "" : Array.isArray(v) ? v.length > 0 : v !== null && v !== undefined && v !== "";
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const msg = (e) => String((e && e.message) || e).split("\n")[0];
  function isVisitDate(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const d = new Date(`${date}T00:00:00Z`);
    return Number.isFinite(+d) && d.toISOString().slice(0, 10) === date;
  }
  /** 物件鍵排序後的字串 —— 比對「同一個 item id 內容是否相同」用,不受鍵順序影響。 */
  function canon(v) {
    if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
    if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(",")}}`;
    return JSON.stringify(v);
  }
  function acuSets() {
    if (global.AcuTingAcuSets) return global.AcuTingAcuSets;
    if (typeof require === "function") return require("./acu-sets.js");
    return null;
  }

  // ─── 文件形狀 ─────────────────────────────────────────────────────────
  const emptyDoc = () => ({ version: VERSION, notes: {} });
  /** 讀雲端那份。沒有 = 空的學習層(舊資料相容);壞 JSON / 形狀不對 / 版本不認得 = throw(呼叫端決定唯讀,絕不拿空的去蓋)。 */
  function parseDoc(raw) {
    if (raw === null || raw === undefined || raw === "") return emptyDoc();
    const doc = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!isObj(doc) || doc.version !== VERSION || !isObj(doc.notes)) {
      throw new Error(`學習層形狀不對(需要 { version: ${VERSION}, notes: {} })`);
    }
    return doc;
  }
  const serialize = (doc) => JSON.stringify(doc);

  // ─── 單一項目:不需要病歷就能判斷的形狀規則(讀、寫共用) ─────────────────
  function numericConfidence(v, path, out) {
    if (typeof v === "number" && path[path.length - 1] !== "setIndex") out.push(`${path.join(".")} 是數字 —— 學習層不收數字信心度,support 只用 ${SUPPORT.join(" / ")}`);
    else if (typeof v === "string") {
      if (["en", "zh"].includes(path[path.length - 1]) && CONFIDENCE_TEXT.some((re) => re.test(v))) out.push(`${path.join(".")} 寫了數字信心度(例「信心 80%」)—— 改用 support 的質性分級`);
    } else if (Array.isArray(v)) v.forEach((x, i) => numericConfidence(x, path.concat(String(i)), out));
    else if (isObj(v)) for (const k of Object.keys(v)) {
      if (CONFIDENCE_KEY.test(k)) out.push(`${path.concat(k).join(".")}:學習層不收數字信心度 / 分數欄位`);   // 一條就夠,不再往下報同一個值
      else numericConfidence(v[k], path.concat(k), out);
    }
    return out;
  }
  const REF_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
  // cite / field:"<YYYY-MM-DD>.<SOAP 欄位>" 或 "case.<病例欄位>"
  function parseAnchor(s) {
    const m = /^(\d{4}-\d{2}-\d{2}|case)\.([A-Za-z][A-Za-z0-9]*)$/.exec(str(s).trim());
    if (!m) return null;
    if (m[1] !== "case" && !isVisitDate(m[1])) return null;
    return { scope: m[1] === "case" ? "case" : "visit", date: m[1] === "case" ? "" : m[1], field: m[2] };
  }

  /** 單一學習項目的形狀錯誤(字串陣列;空 = 形狀合格)。i 只用來寫訊息。 */
  function itemErrors(it, i) {
    const at = `第 ${Number.isInteger(i) ? i + 1 : "?"} 項`;
    const e = [];
    if (!isObj(it)) return [`${at} 不是物件`];
    const extra = Object.keys(it).filter((k) => !ITEM_KEYS.includes(k) && !CONFIDENCE_KEY.test(k));
    if (extra.length) e.push(`${at} 有不認得的欄位:${extra.join("、")}`);
    if (!nonEmpty(it.id) || typeof it.id !== "string" || it.id.length > 64) e.push(`${at} 缺 id(重放靠 id 去重,一定要有)`);
    if (!SECTIONS.includes(it.section)) e.push(`${at} section 不認得:${str(it.section) || "(空)"}`);
    if (it.source === "recorded") e.push(`${at} source 不能是 recorded —— 原始紀錄只存在病歷欄位`);
    else if (!SOURCES.includes(it.source)) e.push(`${at} source 不認得:${str(it.source) || "(空)"}`);
    for (const k of ["en", "zh", "author", "by", "purpose", "createdAt"]) if (own(it, k) && typeof it[k] !== "string") e.push(`${at} ${k} 要是文字`);
    if (!nonEmpty(it.en) && !nonEmpty(it.zh)) e.push(`${at} en、zh 都是空的`);
    if (own(it, "support") && !SUPPORT.includes(it.support)) e.push(`${at} support 只能是 ${SUPPORT.join(" / ")}(收到 ${JSON.stringify(it.support)})`);
    if (own(it, "review") && !REVIEW.includes(it.review)) e.push(`${at} review 只能是 ${REVIEW.join(" / ")}`);
    if (own(it, "mode") && !MODES.includes(it.mode)) e.push(`${at} mode 只能是 quote / paraphrase`);
    if (own(it, "role") && !ROLES.includes(it.role)) e.push(`${at} role 只能是 ${ROLES.join(" / ")}`);
    if (own(it, "role") && it.section !== "tcm.candidate") e.push(`${at} role 只用在 tcm.candidate`);
    if (it.section === "tcm.candidate" && !ROLES.includes(it.role)) e.push(`${at} tcm.candidate 要有 role(possible_primary / possible_secondary)`);
    if (own(it, "patternId") && !/^pattern\.[a-z0-9_]+$/.test(str(it.patternId))) e.push(`${at} patternId 要是 pattern.<english_slug>`);
    if (own(it, "date") && !isVisitDate(it.date)) e.push(`${at} date 要是 YYYY-MM-DD`);
    if (own(it, "refs") && (!Array.isArray(it.refs) || it.refs.some((r) => typeof r !== "string" || !REF_RE.test(r)))) e.push(`${at} refs 只放知識卡 id(字串清單)`);
    if (it.section === "acu.set") { if (!Number.isInteger(it.setIndex) || it.setIndex < 1) e.push(`${at} acu.set 要有 setIndex(1 起算的整數)`); }
    else if (own(it, "setIndex")) e.push(`${at} setIndex 只用在 acu.set`);
    // 來源與 section 的固定搭配(§2、§3)
    if (it.section === "teaching" && it.source !== "preceptor_teaching") e.push(`${at} teaching 的 source 要是 preceptor_teaching`);
    if (it.section === "observation" && it.source !== "student_observation") e.push(`${at} observation 的 source 要是 student_observation`);
    if (it.section === "verify" && it.source !== "verification_needed") e.push(`${at} verify 的 source 要是 verification_needed`);
    if (it.source === "preceptor_teaching" && (!nonEmpty(it.by) || !isVisitDate(it.date) || !MODES.includes(it.mode))) {
      e.push(`${at} 督導教學一定要有 by、date(YYYY-MM-DD)與 mode(quote / paraphrase)`);
    }
    if (it.source === "verification_needed" && !parseAnchor(it.field)) e.push(`${at} 待確認要有 field(例 2026-12-03.tongueBody 或 case.currentMeds)`);
    if (it.source === "knowledge_reference" && !nonEmpty(it.refs) && !nonEmpty(it.patternId)) e.push(`${at} 知識卡參照要有 refs(既有知識卡 id)`);
    for (const k of ["for", "against", "missing"]) {
      if (!own(it, k)) continue;
      if (!Array.isArray(it[k])) { e.push(`${at} ${k} 要是清單`); continue; }
      it[k].forEach((ev, j) => {
        if (!isObj(ev)) { e.push(`${at} ${k}[${j}] 不是物件`); return; }
        const bad = Object.keys(ev).filter((x) => !EVIDENCE_KEYS.includes(x) && !CONFIDENCE_KEY.test(x));
        if (bad.length) e.push(`${at} ${k}[${j}] 有不認得的欄位:${bad.join("、")}`);
        for (const x of ["en", "zh", "cite"]) if (own(ev, x) && typeof ev[x] !== "string") e.push(`${at} ${k}[${j}].${x} 要是文字`);
        if (!nonEmpty(ev.en) && !nonEmpty(ev.zh)) e.push(`${at} ${k}[${j}] en、zh 都是空的`);
        if (own(ev, "cite") && !parseAnchor(ev.cite)) e.push(`${at} ${k}[${j}] cite 格式要是 YYYY-MM-DD.<欄位> 或 case.<欄位>`);
      });
    }
    if (it.section === "tcm.candidate") arr(it.for).forEach((ev, j) => { if (isObj(ev) && !own(ev, "cite")) e.push(`${at} tcm.candidate 的支持依據 for[${j}] 要有 cite(指回病歷欄位與日期)`); });
    if (it.section === "lesson") {
      if (!LESSON_SOURCES.includes(it.source)) e.push(`${at} lesson(值得學)的 source 只能是 ${LESSON_SOURCES.join(" / ")} —— 醫師說的放 teaching`);
      if (!arr(it.for).some((ev) => isObj(ev) && own(ev, "cite"))) e.push(`${at} lesson(值得學)要在 for 寫出病歷裡的哪條線索,並帶 cite(例 2026-12-03.subjective)`);
    }
    numericConfidence(it, [`第${Number.isInteger(i) ? i + 1 : "?"}項`], e);
    return e;
  }

  // ─── 讀:唯讀介面 ─────────────────────────────────────────────────────
  /** 在病例清單裡找這個 SOAP id:剛好一筆才算(兩個病例出現同一個 id = 不知道是哪個,回 null)。 */
  function locate(cases, soapId) {
    if (!soapId) return null;
    let hit = null, n = 0;
    for (const c of arr(cases)) for (const note of arr(c && c.soapNotes)) {
      if (note && note.id === soapId) { n++; hit = { caseId: str(c.id), visitDate: str(note.visitDate), note, caseRecord: c }; }
    }
    return n === 1 ? hit : null;
  }

  /** 純函式。actual = 系統裡那筆 SOAP 的 { caseId, visitDate }。不一致 / 沒有 / 沒日期 → null。
   *  items 只回形狀合格的(不合格的由 audit() 列出,不靜默);回傳的是副本,畫面改不到學習層。 */
  function forNoteIn(doc, soapId, actual) {
    if (!doc || !isObj(doc.notes) || !soapId || !actual || !own(doc.notes, soapId)) return null;
    const entry = doc.notes[soapId];
    if (!isObj(entry) || !actual.caseId || !isVisitDate(actual.visitDate)) return null;
    if (entry.caseId !== actual.caseId || entry.visitDate !== actual.visitDate) return null;
    const items = arr(entry.items).filter((it, i) => itemErrors(it, i).length === 0).map(clone);
    return { learning: { caseId: entry.caseId, visitDate: entry.visitDate, items } };
  }

  /** 讀取器。read() 回原始字串(可 throw);cases() 回目前病例清單。同一份字串只解析一次。 */
  function createReader(opts) {
    let seen = false, lastRaw, lastDoc = null, lastError = null;
    function load() {
      let raw;
      try { raw = opts.read(); }
      catch (e) { seen = false; lastDoc = null; lastError = `學習層讀不到(${msg(e)})`; return null; }
      if (seen && raw === lastRaw) return lastDoc;
      seen = true; lastRaw = raw;
      try { lastDoc = parseDoc(raw); lastError = null; }
      catch (e) { lastDoc = null; lastError = `學習層讀不懂(${msg(e)}),不顯示、也不會覆蓋它`; }
      return lastDoc;
    }
    return {
      forNote(soapId, cases) {
        try {
          const doc = load();
          if (!doc) return null;
          const at = locate(cases || (opts.cases ? opts.cases() : []), soapId);
          return at ? forNoteIn(doc, soapId, at) : null;
        } catch (e) { lastError = `學習層讀取失敗(${msg(e)})`; return null; }
      },
      /** 給匯入用:{ doc, error }。error 不是 null 時 doc 也是 null —— 讀不懂的雲端那份不能拿來合併再寫回。 */
      readDoc() { const doc = load(); return { doc: doc ? clone(doc) : null, error: doc ? null : lastError }; },
      status() {
        const doc = load();
        return { key: STORAGE_KEY, ok: !!doc, error: doc ? null : lastError, notes: doc ? Object.keys(doc.notes).length : 0,
          items: doc ? Object.values(doc.notes).reduce((n, e) => n + arr(e && e.items).length, 0) : 0 };
      },
      invalidate() { seen = false; },
    };
  }

  /** 整理畫面用:學習層裡掛不回病歷的筆(孤兒:SOAP 不在或在兩個病例)、對不上的筆(病例 / 日期不符)、形狀不合格的項目。
   *  只列,不刪(§5:病歷被刪或改 id → 學習項目變成孤兒,在整理畫面列出,不自動刪)。 */
  function audit(doc, cases) {
    const out = { notes: 0, items: 0, orphans: [], mismatched: [], invalidItems: [] };
    if (!doc || !isObj(doc.notes)) return out;
    for (const soapId of Object.keys(doc.notes)) {
      const entry = doc.notes[soapId];
      out.notes++;
      const items = arr(entry && entry.items);
      out.items += items.length;
      items.forEach((it, i) => { const e = itemErrors(it, i); if (e.length) out.invalidItems.push({ soapId, id: str(it && it.id), errors: e }); });
      const at = locate(cases, soapId);
      if (!at) out.orphans.push({ soapId, caseId: str(entry && entry.caseId), visitDate: str(entry && entry.visitDate), items: items.length });
      else if (!entry || entry.caseId !== at.caseId || entry.visitDate !== at.visitDate) {
        out.mismatched.push({ soapId, stored: { caseId: str(entry && entry.caseId), visitDate: str(entry && entry.visitDate) }, actual: { caseId: at.caseId, visitDate: at.visitDate } });
      }
    }
    return out;
  }

  // ─── 寫:交接檔 learning 的驗證與合併(純函式) ────────────────────────
  /** ctx = { note, caseId, caseNotes, caseRecord }:note 是這筆 SOAP(交接檔的或系統裡既有的),
   *  caseNotes 是目標病例的全部 SOAP(含這筆,用來解析 cite),caseRecord 是目標病例(解析 case.<欄位>)。
   *  回 { errors, warnings, items }。errors 非空 = 這一包不能寫。 */
  function validateLearning(learning, ctx) {
    const errors = [], warnings = [];
    if (!isObj(learning)) return { errors: ["learning 要是物件 { items: [...] }"], warnings, items: [] };
    const extra = Object.keys(learning).filter((k) => !LEARNING_KEYS.includes(k));
    if (extra.length) errors.push(`learning 有不認得的欄位:${extra.join("、")}`);
    const note = ctx && ctx.note;
    const visitDate = str(note && note.visitDate);
    if (!isVisitDate(visitDate)) errors.push("這筆 SOAP 沒有有效的就診日期(YYYY-MM-DD),學習項目掛不上去");
    if (own(learning, "visitDate") && learning.visitDate !== visitDate) errors.push(`learning 的就診日期 ${str(learning.visitDate)} 跟 SOAP 的 ${visitDate || "(空)"} 不符`);
    if (own(learning, "caseId") && learning.caseId !== str(ctx && ctx.caseId)) errors.push("learning 的 caseId 跟要寫入的病例不符");
    if (!Array.isArray(learning.items)) { errors.push("learning.items 要是清單"); return { errors, warnings, items: [] }; }
    if (!learning.items.length) warnings.push("learning.items 是空的,沒有東西要寫");
    const ids = new Set();
    learning.items.forEach((it, i) => {
      errors.push(...itemErrors(it, i));
      if (isObj(it) && nonEmpty(it.id)) { if (ids.has(it.id)) errors.push(`第 ${i + 1} 項 id 重複:${it.id}`); ids.add(it.id); }
    });
    // §6:acu.set 的 setIndex 不能超過那份病歷實際的組數
    const sets = acuSets() && nonEmpty(note && note.pointsUsed) ? acuSets().parse(String(note.pointsUsed)).sets.filter((s) => s.index > 0) : [];
    const setCount = new Set(sets.map((s) => s.index)).size;
    learning.items.forEach((it, i) => {
      if (!isObj(it) || it.section !== "acu.set" || !Number.isInteger(it.setIndex) || it.setIndex < 1) return;
      const same = sets.filter((s) => s.index === it.setIndex).length;
      if (!same) errors.push(`第 ${i + 1} 項 acu.set 的 setIndex ${it.setIndex} 超過這筆病歷實際的組數(pointsUsed 有 ${setCount} 組)`);
      else if (same > 1) warnings.push(`第 ${i + 1} 項:原記有 ${same} 個第 ${it.setIndex} 組,解析不會掛在組上,改放在就診學習`);
    });
    // §9「資料少時不編造」:支持 / 反對依據要指到真的、有內容的病歷欄位(且不晚於這次就診)
    const notes = arr(ctx && ctx.caseNotes);
    const resolves = (cite) => {
      const a = parseAnchor(cite);
      if (!a) return false;
      if (a.scope === "case") return nonEmpty(ctx && ctx.caseRecord && ctx.caseRecord[a.field]);
      if (visitDate && a.date > visitDate) return false;
      return notes.some((n) => n && n.visitDate === a.date && nonEmpty(n[a.field]));
    };
    learning.items.forEach((it, i) => {
      if (!isObj(it)) return;
      for (const k of ["for", "against"]) arr(it[k]).forEach((ev, j) => {
        if (isObj(ev) && own(ev, "cite") && parseAnchor(ev.cite) && !resolves(ev.cite)) {
          errors.push(`第 ${i + 1} 項 ${k}[${j}] 的 cite ${str(ev.cite)} 指不到有內容的病歷欄位(不晚於 ${visitDate || "這次就診"})`);
        }
      });
      if (it.source === "verification_needed") {
        const a = parseAnchor(it.field);
        if (a && a.scope === "visit" && !notes.some((n) => n && n.visitDate === a.date)) errors.push(`第 ${i + 1} 項待確認的 field ${str(it.field)}:這個病例沒有那天的就診`);
      }
    });
    return { errors, warnings, items: errors.length ? [] : clone(learning.items) };
  }

  /** 把一包學習項目併進學習層(回新物件,不改原物件)。bundle = { caseId, visitDate, items }。
   *  - 這個 noteId 已經掛在別的病例 / 別的日期 → 不合併,回 error(不猜哪一邊對)。
   *  - item id 已在:內容相同 = same;不同 = 保留原本那筆,列進 conflicts。新的 id 接在後面。從不刪除。 */
  function mergeLearning(doc, noteId, bundle) {
    const out = doc ? clone(doc) : emptyDoc();
    const res = { doc: out, added: 0, addedIds: [], same: 0, conflicts: [], error: null };
    if (!noteId) { res.error = "缺 SOAP id"; res.doc = doc; return res; }
    const prev = own(out.notes, noteId) ? out.notes[noteId] : null;
    if (prev && (prev.caseId !== bundle.caseId || prev.visitDate !== bundle.visitDate)) {
      res.error = `學習層裡這筆 SOAP 已經掛在 ${str(prev.caseId)} / ${str(prev.visitDate)},跟這次的 ${str(bundle.caseId)} / ${str(bundle.visitDate)} 不符,不合併`;
      res.doc = doc;
      return res;
    }
    const entry = prev || { caseId: bundle.caseId, visitDate: bundle.visitDate, items: [] };
    if (!Array.isArray(entry.items)) entry.items = [];
    const byId = new Map(entry.items.map((it) => [str(it && it.id), it]));
    for (const it of arr(bundle.items)) {
      const have = byId.get(str(it.id));
      if (!have) { entry.items.push(clone(it)); byId.set(str(it.id), it); res.added++; res.addedIds.push(str(it.id)); }
      else if (canon(have) === canon(it)) res.same++;
      else res.conflicts.push(str(it.id));
    }
    if (!prev && res.added) out.notes[noteId] = entry;
    if (!res.added) res.doc = doc ? clone(doc) : out;
    return res;
  }

  /** §5「refs 只放既有知識卡 id;卡不存在 → 進知識缺口」。回這包項目引用了、但 exists(id) 說查不到的 id(去重、照出現順序)。
   *  exists 不是函式 = 沒辦法判斷 → 回 [](不猜「都不存在」,那會把整包都記成缺口)。只列,不擋匯入。 */
  function unresolvedRefs(items, exists) {
    if (typeof exists !== "function") return [];
    const out = [];
    for (const it of arr(items)) {
      if (!isObj(it)) continue;
      for (const id of [...arr(it.refs), ...(nonEmpty(it.patternId) ? [it.patternId] : [])]) {
        const s = str(id).trim();
        if (s && !out.includes(s) && !exists(s)) out.push(s);
      }
    }
    return out;
  }

  // ─── 瀏覽器:跟病例同一個雲端(AcuTingClinicalBackend);沒有雲端服務的本機開法退回 localStorage ──
  function browserBackend() {
    const b = global.AcuTingClinicalBackend;
    return b && typeof b.readKey === "function" && typeof b.writeKey === "function" ? b : null;
  }
  const browser = createReader({
    read() {
      const b = browserBackend();
      if (b) return b.readKey(STORAGE_KEY);
      return global.localStorage ? global.localStorage.getItem(STORAGE_KEY) : null;
    },
    cases: () => [],
  });
  /** 只給匯入用。寫雲端走 backend 的 If-Match(別的分頁先寫過 → 409,backend 會備份並拋錯)。 */
  function writeDoc(doc) {
    parseDoc(doc);   // 形狀不對就不寫
    const s = serialize(doc);
    const b = browserBackend();
    if (b) b.writeKey(STORAGE_KEY, s);
    else global.localStorage.setItem(STORAGE_KEY, s);
    browser.invalidate();
  }

  const api = {
    STORAGE_KEY, VERSION, SECTIONS, SOURCES, SUPPORT, REVIEW, ROLES, MODES, ITEM_KEYS, EVIDENCE_KEYS, LEARNING_KEYS, LESSON_SOURCES,
    emptyDoc, parseDoc, serialize, isVisitDate, parseAnchor, canon, itemErrors, locate, forNoteIn, createReader, audit,
    validateLearning, mergeLearning, unresolvedRefs,
    // 畫面用的正式唯讀介面:forNote(soapId, cases) → { learning: { caseId, visitDate, items } } | null
    forNote: (soapId, cases) => browser.forNote(soapId, cases),
    status: () => browser.status(),
    readDoc: () => browser.readDoc(),
    writeDoc,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingCaseLearning = api;
})(typeof window !== "undefined" ? window : globalThis);
