/* outreach.js — 活動義診系列(2026-11-30,Ting:「這種病人只會治療一次,但是快速、多,然後短時間要緩解或見效」)。
 *
 * 純函式層(真值表 scripts/validate-outreach.js);畫面在 js/outreach-ui.js。
 *
 * 結構:
 *   - 活動(event)記錄存在跟病例同一個雲端(AcuTingClinicalBackend key = acuting-outreach-events-v1,同一個通行碼)。
 *     放日期、地點、合作單位、團隊、時段、角色、器材、整體心得(中/英)、下次計畫。
 *   - 病人仍是一般病例:case.outreachEventId 指向活動 id,clinicSite = "outreach"。
 *     當下處置寫在 SOAP(pointsUsed / modalities / outcomes),事後反省寫在 SOAP 既有的 reflection 與 ifIneffectivePlan。
 *   - 現場紅旗分級 case.outreachTriage(red / yellow / green,"" = 沒分級);建議就醫寫 SOAP 既有的 referralDecision。
 *   - 心得、反省、下次計畫是 Ting 的臨床判斷:這裡只存、只排版,從不生成任何一句。
 *
 * 匯入(Claude 寫不進她的雲端,只能給她檔案):
 *   {schema:"acuting-outreach-event-v1", event:{...}} → 預覽 → 她按「加入」。
 *   新 id = 新增;既有 id = 只填空白欄位,已有內容一個字都不覆寫(append-only)。 */
(function (global) {
  "use strict";
  const STORAGE_KEY = "acuting-outreach-events-v1";
  const SCHEMA = "acuting-outreach-v1";
  const IMPORT_SCHEMA = "acuting-outreach-event-v1";
  const ID_RE = /^evt\.[A-Za-z0-9._-]{1,100}$/;
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  // 欄位順序 = 畫面順序 = 下一場活動的填寫框架
  const FIELDS = [
    { key: "title", zh: "活動名稱", en: "Event", kind: "line", hint: "YYYY 某某馬拉松義診" },
    { key: "date", zh: "日期", en: "Date", kind: "date" },
    { key: "location", zh: "地點", en: "Location", kind: "line", hint: "會場名稱" },
    { key: "partners", zh: "合作單位", en: "Partners", kind: "text", hint: "主辦、合作的學校 / 社團 / 其他專業" },
    { key: "team", zh: "團隊", en: "Team", kind: "text", hint: "總人數、各專業、督導" },
    { key: "hours", zh: "時段", en: "Hours", kind: "line", hint: "全天幾點到幾點;我幾點到幾點" },
    { key: "role", zh: "我的角色", en: "My role", kind: "text", hint: "輔助、按摩、針灸…" },
    { key: "patientCountNote", zh: "人數", en: "Patients", kind: "line", hint: "總人數、我經手幾位" },
    { key: "equipment", zh: "現場器材", en: "Equipment", kind: "text", hint: "針、電針、罐、刮痧板、貼紮、耳豆、按摩床…" },
    { key: "setting", zh: "現場設置", en: "Setting", kind: "text", hint: "空間、姿勢(仰 / 俯 / 坐)、時間限制、病人群體" },
    { key: "summaryZh", zh: "整體心得(中文)", en: "Reflection (Chinese)", kind: "long" },
    { key: "summaryEn", zh: "整體心得(英文)", en: "Reflection (English)", kind: "long" },
    { key: "nextPlan", zh: "下次計畫", en: "Next-time plan", kind: "long", hint: "關注點、要帶的器材、預備的快速配穴組合" },
    { key: "nextPlanEn", zh: "下次計畫(英文)", en: "Next-time plan (English)", kind: "long" },
    { key: "notes", zh: "其他", en: "Other notes", kind: "long" },
  ];
  const FIELD_KEYS = FIELDS.map((f) => f.key);

  // 現場紅旗分級(2026-12-01,Ting:「對於這種活動我還是要想一個紅旗……這樣子我們好知道做到什麼程度跟之後給予什麼建議」「兩個都放進系統」)。
  // 存在病例 case.outreachTriage;"" = 沒分級(不是「🟢」)。是否建議就醫另存 SOAP 既有的 referralDecision(D38),不另開欄位。
  const TRIAGE = [
    { key: "red", icon: "🔴", zh: "立刻停止、轉出", en: "Stop and send out" },
    { key: "yellow", icon: "🟡", zh: "緩解 + 建議 24–72 小時內就醫", en: "Relieve, advise care in 24–72 h" },
    { key: "green", icon: "🟢", zh: "治療 + 注意事項", en: "Treat with aftercare" },
  ];
  const TRIAGE_KEYS = TRIAGE.map((t) => t.key);
  const normalizeTriage = (v) => (TRIAGE_KEYS.includes(String(v || "")) ? String(v) : "");
  const triageInfo = (v) => TRIAGE.find((t) => t.key === v) || null;

  // 現場紅旗清單(Ting 12/01 確認放進系統)。路跑 / 運動賽事的常規醫療站分級。
  const RED_FLAGS = {
    red: {
      action: "不扎針、不按摩;陪著病人,立刻叫醫療站或 911。",
      rows: [
        ["胸痛、胸悶、心悸、呼吸困難、突然昏倒", "心臟問題(賽事猝死的主因)"],
        ["意識混亂、講話不清、走路不穩、抽搐", "熱中暑、低血鈉(喝太多水)、低血糖"],
        ["頭痛加嘔吐、全身腫(手指、手錶變緊)", "運動相關低血鈉"],
        ["皮膚發燙乾、體溫很高 / 或發抖不止、嘴唇發紫", "熱中暑 / 失溫"],
        ["小腿或前脛劇痛、腫脹發硬,被動牽拉更痛", "腔室症候群"],
        ["單側小腿腫痛發熱", "深部靜脈栓塞(DVT)"],
        ["茶色或可樂色的尿、肌肉劇痛無力", "橫紋肌溶解"],
        ["麻木或無力持續、加重,或只有單側", "神經受壓、腰椎問題"],
        ["骨頭壓痛、不能承重走 4 步、明顯變形", "骨折(Ottawa 踝 / 足、膝規則)"],
        ["跌倒撞頭", "腦震盪"],
        ["糖尿病病人發抖、冒冷汗、混亂", "低血糖"],
      ],
    },
    yellow: {
      action: "只做溫和的處理(遠端穴位、輕手法);明確告訴病人要去檢查,並記錄你有說(SOAP 轉診決定)。",
      items: [
        "疑似半月板或韌帶:關節卡住、交鎖、打軟腿、明顯積液",
        "骨頭上的局部痛,特別是脛骨、足部蹠骨(疲勞性骨折)",
        "治療後沒改善或反而更腫",
        "足底急性腫、熱、痛,走路困難",
        "曾經心臟不舒服、近期生病還跑完",
      ],
    },
    green: {
      items: ["肌肉痠痛、抽筋、IT band、小腿、髖、下背緊繃", "治療中症狀明顯改善"],
      aftercare: [
        "補水和電解質,不要一次喝太多白開水",
        "今天到明天輕度活動、保暖",
        "如果出現腫脹加劇、麻木、茶色尿、發燒、胸痛、走不了路 → 立刻就醫",
      ],
    },
    cautions: [
      ["剛跑完、還沒吃東西、脫水、第一次扎針", "暈針風險高", "一律躺著扎,輕刺激,先問「有吃東西嗎?」"],
      ["吃抗凝血藥、阿斯匹靈", "出血、瘀青", "不刺血、刮痧輕一點"],
      ["可能懷孕", "禁忌穴", "先問,避開合谷、三陰交、腰骶部"],
      ["局部麻木、感覺變差", "燙傷、刮傷感覺不到", "拔罐和刮痧要輕、時間短"],
      ["皮膚破損、水泡、擦傷", "感染", "避開該區"],
      ["病人轉身或換姿勢", "針痛、彎針", "先起針再轉身"],
    ],
    intake: ["有吃東西、喝水嗎?", "有沒有吃抗凝血藥?有沒有可能懷孕?", "治療前痛幾分?(起針後再問一次)"],
  };

  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const emptyData = () => ({ schema: SCHEMA, events: [] });

  function normalizeEvent(e) {
    const out = { id: str(e && e.id).trim() };
    FIELD_KEYS.forEach((k) => { out[k] = str(e && e[k]); });
    out.createdAt = str(e && e.createdAt);
    out.updatedAt = str(e && e.updatedAt);
    return out;
  }
  function normalize(raw) {
    if (!raw || typeof raw !== "object") return emptyData();
    const seen = new Set();
    const events = (Array.isArray(raw.events) ? raw.events : [])
      .filter((e) => e && ID_RE.test(str(e.id).trim()))
      .map(normalizeEvent)
      .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));   // 重複 id 留第一筆(與 find 一致)
    return { schema: SCHEMA, events };
  }

  function validateEvent(e) {
    const errors = [];
    if (!ID_RE.test(str(e && e.id))) errors.push("活動 id 要像 evt.2026-11-29-seattle-marathon(evt. 開頭,只用英數 . _ -)");
    if (!str(e && e.title).trim()) errors.push("活動名稱必填");
    if (str(e && e.date) && !DATE_RE.test(str(e.date))) errors.push("日期格式 YYYY-MM-DD");
    return errors;
  }

  function slug(s) {
    return str(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  }
  /** 新活動的 id:evt.<日期>-<英文名稱 slug>;撞到既有 id 就加 -2、-3 */
  function makeEventId(data, date, title) {
    const body = [DATE_RE.test(str(date)) ? date : "", slug(title)].filter(Boolean).join("-");
    const base = "evt." + (body || "event");
    const ids = new Set((data && data.events || []).map((e) => e.id));
    let id = base, n = 2;
    while (ids.has(id)) id = `${base}-${n++}`;
    return id;
  }

  /** 新增活動。fields 只收 FIELDS 的鍵。回傳新的一本(不改原本)。 */
  function addEvent(data, fields, now) {
    const d = normalize(data);
    const e = normalizeEvent(Object.assign({}, fields, { createdAt: now, updatedAt: now }));
    const errs = validateEvent(e);
    if (errs.length) throw new Error(errs.join(";"));
    if (d.events.some((x) => x.id === e.id)) throw new Error(`活動 id 已存在:${e.id}`);
    return { schema: SCHEMA, events: [...d.events, e] };
  }

  /** 她在畫面上編輯:整筆以表單為準(她自己的字,她可以改、可以清空)。id 與 createdAt 不動。 */
  function editEvent(data, id, fields, now) {
    const d = normalize(data);
    const i = d.events.findIndex((e) => e.id === id);
    if (i < 0) throw new Error(`找不到活動:${id}`);
    const cur = d.events[i];
    const next = normalizeEvent(Object.assign({}, cur, pick(fields), { id: cur.id, createdAt: cur.createdAt, updatedAt: now }));
    const errs = validateEvent(next);
    if (errs.length) throw new Error(errs.join(";"));
    const events = d.events.slice();
    events[i] = next;
    return { schema: SCHEMA, events };
  }
  function pick(fields) {
    const out = {};
    FIELD_KEYS.forEach((k) => { if (fields && Object.prototype.hasOwnProperty.call(fields, k)) out[k] = str(fields[k]); });
    return out;
  }

  /** 匯入檔 → 預覽。不寫任何東西。
   *  回傳 {ok, errors, event, mode:"new"|"fill"|"same", fill:[鍵], kept:[{key, current, incoming}]} */
  function previewImport(data, payload) {
    const res = { ok: false, errors: [], event: null, mode: "", fill: [], kept: [] };
    let p = payload;
    if (typeof p === "string") {
      try { p = JSON.parse(p); } catch (e) { res.errors.push("不是合法的 JSON:" + str(e && e.message)); return res; }
    }
    if (!p || p.schema !== IMPORT_SCHEMA) { res.errors.push(`schema 要是 ${IMPORT_SCHEMA}`); return res; }
    const unknown = Object.keys(p.event || {}).filter((k) => k !== "id" && !FIELD_KEYS.includes(k));
    if (unknown.length) res.errors.push("不認得的欄位(不會匯入,請先改名或搬進「其他」):" + unknown.join("、"));
    const e = normalizeEvent(p.event || {});
    res.errors.push(...validateEvent(e));
    if (res.errors.length) return res;
    res.event = e;
    const cur = normalize(data).events.find((x) => x.id === e.id);
    if (!cur) { res.mode = "new"; res.fill = FIELD_KEYS.filter((k) => e[k]); res.ok = true; return res; }
    FIELD_KEYS.forEach((k) => {
      if (!e[k]) return;
      if (!cur[k]) res.fill.push(k);
      else if (cur[k] !== e[k]) res.kept.push({ key: k, current: cur[k], incoming: e[k] });
    });
    res.mode = res.fill.length ? "fill" : "same";
    res.ok = true;
    return res;
  }

  /** 套用預覽:新活動整筆加入;既有活動只填空白欄位。已有內容不覆寫。 */
  function applyImport(data, preview, now) {
    if (!preview || !preview.ok) throw new Error("預覽沒有通過,不能匯入");
    const d = normalize(data);
    if (preview.mode === "new") return addEvent(d, preview.event, now);
    if (preview.mode === "same") return d;
    const i = d.events.findIndex((x) => x.id === preview.event.id);
    if (i < 0) throw new Error("活動在預覽之後被刪除了,請重新預覽");
    const next = Object.assign({}, d.events[i]);
    preview.fill.forEach((k) => { if (!next[k]) next[k] = preview.event[k]; });
    next.updatedAt = now;
    const events = d.events.slice();
    events[i] = next;
    return { schema: SCHEMA, events };
  }

  const sortEvents = (data) => normalize(data).events.slice().sort((a, b) => str(b.date).localeCompare(str(a.date)) || a.title.localeCompare(b.title));

  /** 掛在這個活動下的病例(不含已刪除的病例 —— clinicalCases 裡本來就沒有) */
  function casesForEvent(cases, eventId) {
    return (Array.isArray(cases) ? cases : []).filter((c) => c && c.outreachEventId === eventId)
      .slice().sort((a, b) => str(a.displayCode || a.patientCode).localeCompare(str(b.displayCode || b.patientCode)));
  }

  /** 每位病人一列:主訴 → 當下處置 → 反應 → 事後反省。只搬她寫的欄位,不摘要、不改寫。 */
  function caseRows(cases, eventId) {
    return casesForEvent(cases, eventId).map((c) => {
      const notes = (c.soapNotes || []).slice().sort((a, b) => str(a.visitDate).localeCompare(str(b.visitDate)));
      const join = (k) => notes.map((n) => str(n[k]).trim()).filter(Boolean).join("\n");
      return {
        caseId: c.id,
        code: str(c.displayCode || c.patientCode),
        caseTitle: str(c.caseTitle),
        chiefComplaint: str(c.chiefComplaint),
        categoryPrimary: str(c.categoryPrimary),
        points: join("pointsUsed") || notes.flatMap((n) => n.acupointLinks || []).join("、"),
        modalities: join("modalities"),
        technique: join("technique"),
        outcomes: join("outcomes"),
        reflection: join("reflection"),
        ifIneffectivePlan: join("ifIneffectivePlan"),
        triage: normalizeTriage(c.outreachTriage),
        advice: join("advice"),
        // 轉診決定(D38 SOAP.referralDecision):取最後一筆有寫的
        referral: notes.map((n) => n.referralDecision || {}).filter((d) => d.status || str(d.reasonText).trim()).map((d) => ({ status: str(d.status), reasonText: str(d.reasonText) })).pop() || null,
      };
    });
  }

  /** 跨活動的「主訴 → 配穴」:依 ❤️ 主類別分組(沒標的歸「未分類」),每組列出每位病人的處置與反省 */
  function complaintIndex(cases, data) {
    const events = normalize(data).events;
    const groups = new Map();
    events.forEach((ev) => caseRows(cases, ev.id).forEach((r) => {
      const k = r.categoryPrimary || "";
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(Object.assign({ eventId: ev.id, eventTitle: ev.title, eventDate: ev.date }, r));
    }));
    return [...groups.entries()].map(([category, rows]) => ({ category, rows }))
      .sort((a, b) => (a.category ? 0 : 1) - (b.category ? 0 : 1) || b.rows.length - a.rows.length || a.category.localeCompare(b.category));
  }

  /** 病例指向不存在的活動(活動被刪、id 打錯)—— 畫面要講出來,不能靜默消失 */
  function orphanCases(cases, data) {
    const ids = new Set(normalize(data).events.map((e) => e.id));
    return (Array.isArray(cases) ? cases : []).filter((c) => c && c.outreachEventId && !ids.has(c.outreachEventId));
  }

  // 讀 → 記住基準 → 寫前比對(另一台裝置寫過就拒絕,不蓋掉對方)。同藥櫃的 makeSession。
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
          return { ok: false, conflict: true, message: "沒有存到:另一台裝置或另一個分頁剛更新過活動。已經載入最新的內容 —— 請看一下,再做一次。" };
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

  const api = {
    STORAGE_KEY, SCHEMA, IMPORT_SCHEMA, FIELDS, FIELD_KEYS, ID_RE, TRIAGE, TRIAGE_KEYS, RED_FLAGS, normalizeTriage, triageInfo,
    emptyData, normalize, normalizeEvent, validateEvent, makeEventId, addEvent, editEvent,
    previewImport, applyImport, sortEvents, casesForEvent, caseRows, complaintIndex, orphanCases, makeSession,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingOutreach = api;
})(typeof window !== "undefined" ? window : globalThis);
