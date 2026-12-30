/* old-casebook.js — 搬上雲端之前留在這台裝置的舊病例簿:先跟雲端逐筆比對,她按了才清除(Ting 2026-12-29「做清理功能」)。
 *
 * 舊病例簿是明文,登出或過期之後還讀得到。當初刻意留作備份,所以這裡絕不自動清:
 *   - 只在雲端病例讀得到、而且不是空的時候才給清。
 *   - 雲端沒有的病例、SOAP、欄位全部列出來;有差異要先勾「看過了」。
 *   - 按下去的當下重讀兩邊再比一次,跟畫面上看到的不一樣就不清。
 * 不寫雲端。雲端沒有的整筆病例可以下載,用現有的「匯入 → 合併」放回去。 */
(function (global) {
  "use strict";
  const POINTER = "acuting-clinical-active";
  const BOOK_KEYS = ["acuting-clinical-cases-v1", "acuting-clinical-v2-staging", "acuting-clinical-v2-staging-candidate", "acuting-clinical-conflict-backup"];

  /* ---------- 比對(純函式) ---------- */
  const blank = (v) => v === undefined || v === null || v === false || (typeof v === "string" ? !v.trim() : typeof v === "object" ? Object.values(v).every(blank) : false);
  const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join()}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().filter((k) => !blank(v[k])).map((k) => JSON.stringify(k) + ":" + stable(v[k])).join()}}` : JSON.stringify(typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : v));
  const lines = (s) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  /** 舊的內容雲端都有(一樣,或雲端多寫了幾行)。要整行一樣才算:「頸痛」不算被「沒有頸痛」涵蓋。 */
  const covered = (was, now) => {
    if (stable(was) === stable(now)) return true;
    if (typeof was === "string" && typeof now === "string") { const have = new Set(lines(now)); return lines(was).every((x) => have.has(x)); }
    if (Array.isArray(was) && Array.isArray(now)) { const have = new Set(now.map(stable)); return was.every((x) => blank(x) || have.has(stable(x))); }
    return false;
  };
  const SKIP = new Set(["id", "updatedAt", "soapNotes"]);
  function fieldDiffs(was, now) {
    const out = [];
    for (const field of Object.keys(was)) {
      if (SKIP.has(field) || blank(was[field]) || covered(was[field], now[field])) continue;
      out.push({ field, was: was[field], now: now[field], lost: blank(now[field]) });
    }
    return out;
  }
  /** 回傳每一筆舊病例的結果;kind:same / missing / partial。 */
  function compare(oldCases, cloudCases) {
    const cloud = new Map(cloudCases.map((c) => [c.id, c]));
    return oldCases.map((was) => {
      const now = cloud.get(was.id);
      if (!now) return { kind: "missing", was };
      const notes = new Map((now.soapNotes || []).map((n) => [n.id, n]));
      const fields = fieldDiffs(was, now), missingNotes = [], noteDiffs = [];
      for (const n of was.soapNotes || []) {
        const there = notes.get(n.id);
        if (!there) { missingNotes.push(n); continue; }
        const d = fieldDiffs(n, there);
        if (d.length) noteDiffs.push({ note: n, fields: d });
      }
      return { kind: fields.length || missingNotes.length || noteDiffs.length ? "partial" : "same", was, now, fields, missingNotes, noteDiffs };
    });
  }
  /** 現在的格式不認得的舊欄位會被 normalize 丟掉;有內容就掛回來,讓它出現在差異裡。 */
  function withExtras(one, raw) {
    const add = (to, from) => { for (const k of Object.keys(from)) if (!(k in to) && !blank(from[k])) to[k] = from[k]; };
    add(one, raw);
    const notes = new Map((one.soapNotes || []).map((n) => [n.id, n]));
    (raw.soapNotes || []).forEach((n) => { const to = notes.get(String(n.id)); if (to) add(to, n); });
    return one;
  }
  /** 從這台裝置把舊病例簿讀出來。讀不懂的不猜,列進 unreadable。 */
  function readOld(storage, normalize) {
    const raws = {}, unreadable = [], seen = new Map();
    for (const key of BOOK_KEYS) {
      const raw = storage.getItem(key);
      if (raw === null) continue;
      raws[key] = raw;
      try {
        const v = JSON.parse(raw), list = Array.isArray(v) ? v : v && v.cases;
        if (!Array.isArray(list)) throw new Error("shape");
        for (const c of list) {
          if (!c || typeof c !== "object" || !c.id || (c.soapNotes || []).some((n) => !n || !n.id)) throw new Error("no-id");   // 沒有編號就對不起來
          const one = withExtras(normalize(c), c), mark = one.id + stable(one);
          if (!seen.has(mark)) seen.set(mark, one);
        }
      } catch (_) { unreadable.push(key); }
    }
    const pointer = storage.getItem(POINTER);
    if (pointer !== null) raws[POINTER] = pointer;
    return { raws, cases: [...seen.values()], unreadable };
  }
  const api = { BOOK_KEYS, POINTER, compare, readOld, covered };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  /* ---------- 畫面 ---------- */
  const d = global.document, NOTICE_ID = "acuting-old-casebook", LATER_KEY = "acuting-old-casebook-later", LATER_DAYS = 7;
  const tr = (zh, en) => modeText(zh, en);
  const el = (tag, text, attrs) => { const e = d.createElement(tag); if (text) e.textContent = text; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
  const button = (text, act, cls) => { const b = el("button", text, { type: "button", class: cls || "ghost" }); b.addEventListener("click", act); return b; };
  const cloudOpen = () => { const b = global.AcuTingClinicalBackend, st = b && b.state(); return st && st.kind === "sqlite" && st.backend === "d1" && !st.authLost ? b : null; };
  const anyOld = () => BOOK_KEYS.some((k) => global.localStorage.getItem(k) !== null);

  /** 直接讀雲端的原文,不經過 store.load():那會改掉存檔用的樂觀鎖基準。 */
  function readCloud() {
    const b = cloudOpen();
    if (!b) return null;
    try {
      b.refresh();
      const list = b.readKey(POINTER) === "v2" ? JSON.parse(b.readKey(BOOK_KEYS[1])).cases : JSON.parse(b.readKey(BOOK_KEYS[0]));
      return Array.isArray(list) && list.length ? list.map(normalizeClinicalCase) : null;
    } catch (_) { return null; }
  }
  function look() {
    const cloud = readCloud();
    if (!cloud) return null;
    const old = readOld(global.localStorage, normalizeClinicalCase), rows = compare(old.cases, cloud);
    return { old, rows, mark: JSON.stringify([old.raws, rows]) };
  }
  const labelOf = (form, field) => {
    const input = form.querySelector(`[name="${field}"]`), label = input && input.closest("label");
    const text = label && [...label.childNodes].filter((n) => n.nodeType === 3 || (n.matches && n.matches("span"))).map((n) => n.textContent.trim()).find(Boolean);
    return text || field;
  };
  const show = (v) => (typeof v === "object" ? JSON.stringify(v, (k, x) => (blank(x) ? undefined : x), 1).replace(/[{}[\]"]/g, "").replace(/\n\s*\n/g, "\n").trim() : String(v));
  const nameOf = (c) => [c.displayCode || c.patientCode, c.caseTitle, c.startDate].filter(Boolean).join(" · ") || tr("沒有標題的病例", "Untitled case");
  const visit = (n) => `SOAP ${n.visitDate || tr("沒有日期", "no date")}${n.visitNumber ? ` #${n.visitNumber}` : ""}`;
  function dump(form, record) {
    const box = el("dl");
    for (const [k, v] of Object.entries(record)) if (!SKIP.has(k) && !blank(v)) box.append(el("dt", labelOf(form, k)), el("dd", show(v)));
    return box;
  }
  function diffList(form, fields) {
    const box = el("dl");
    for (const f of fields) box.append(el("dt", labelOf(form, f.field)), el("dd", `${tr("舊的:", "Old: ")}${show(f.was)}`), el("dd", f.lost ? tr("雲端:沒有內容", "Cloud: empty") : `${tr("雲端:", "Cloud: ")}${show(f.now)}`));
    return box;
  }
  const fold = (title, ...body) => { const x = el("details"); x.append(el("summary", title), ...body); return x; };
  function rowView(r) {
    if (r.kind === "missing") return fold(nameOf(r.was), dump(caseForm, r.was), ...(r.was.soapNotes || []).map((n) => fold(visit(n), dump(soapForm, n))));
    const x = fold(nameOf(r.was));
    if (r.fields.length) x.append(diffList(caseForm, r.fields));
    r.missingNotes.forEach((n) => x.append(fold(tr(`雲端沒有這一診:${visit(n)}`, `Not in the cloud: ${visit(n)}`), dump(soapForm, n))));
    r.noteDiffs.forEach((n) => x.append(fold(visit(n.note), diffList(soapForm, n.fields))));
    return x;
  }
  function download(name, text) {
    const a = el("a", "", { download: `${name}-${localDateISO()}.json` });
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const PLAIN = () => tr("下載的檔案沒有加密,裡面有病人資料。要下載嗎?", "The file is not encrypted and contains patient data. Download it?");

  function openCompare() {
    const box = el("dialog", "", { class: "old-casebook", "aria-labelledby": "oldCasebookTitle" });
    const close = () => { box.close(); box.remove(); };
    box.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    const draw = (note) => {
      box.textContent = "";
      const seen = look();
      box.append(el("h2", tr("這台裝置的舊病例簿", "Old casebook on this device"), { id: "oldCasebookTitle" }));
      if (note) box.append(el("p", note, { class: "old-warn", role: "alert" }));
      if (!seen) { box.append(el("p", tr("現在讀不到雲端的病例(或雲端是空的),沒辦法比對,所以不能清除。登入並確認網路後再試。", "The cloud cases cannot be read right now (or the cloud is empty), so nothing can be compared or cleared. Sign in, check your connection and try again.")), button(tr("關閉", "Close"), close)); return; }
      const { old, rows } = seen, by = (k) => rows.filter((r) => r.kind === k), missing = by("missing"), partial = by("partial"), open = missing.length + partial.length + old.unreadable.length;
      box.append(el("p", tr(`比對了 ${rows.length} 筆:${by("same").length} 筆雲端都有,${missing.length} 筆雲端沒有,${partial.length} 筆有不同。`, `Compared ${rows.length}: ${by("same").length} fully in the cloud, ${missing.length} not in the cloud, ${partial.length} with differences.`)));
      if (missing.length) box.append(el("h3", tr("雲端沒有的病例", "Not in the cloud")), el("p", tr("可能是你後來刪掉的,也可能是漏了。要留就先下載,再到病例頁用「匯入 → 合併」放回去。", "You may have deleted these later, or they may have been missed. To keep them, download them, then use Import and choose Merge on the Cases page.")), ...missing.map(rowView),
        button(tr(`下載這 ${missing.length} 筆`, `Download these ${missing.length}`), () => { if (global.confirm(PLAIN())) download("acuting-old-missing", JSON.stringify(v1ExportEnvelope(missing.map((r) => r.was)), null, 2)); }));
      if (partial.length) box.append(el("h3", tr("內容不同的病例", "Different content")), el("p", tr("多半是你在雲端改過。要留的字請先抄回病例。", "Usually you edited these in the cloud later. Copy anything you want to keep into the case first.")), ...partial.map(rowView));
      if (old.unreadable.length) box.append(el("h3", tr("讀不懂的部分", "Unreadable")), el("p", tr(`有 ${old.unreadable.length} 份格式不對,沒辦法比對。清除前請先下載整份。`, `${old.unreadable.length} could not be read or compared. Download everything before clearing.`)));
      const bar = el("div", "", { class: "old-actions" }), clear = button(tr("清除這台裝置的舊病例簿", "Clear the old casebook from this device"), () => {
        if (!global.confirm(tr("清除之後就找不回來。雲端的病例不受影響。確定清除?", "This cannot be undone. Cloud cases are not affected. Clear it?"))) return;
        const again = look();
        if (!again || again.mark !== seen.mark) { draw(tr("剛才又有變動,什麼都沒清。請重新看一次。", "Something changed in the meantime, so nothing was cleared. Please review again.")); return; }
        [...BOOK_KEYS, POINTER].forEach((k) => global.localStorage.removeItem(k));
        const left = anyOld();
        box.textContent = "";
        box.append(el("h2", left ? tr("沒有清乾淨", "Not fully cleared") : tr("已清除", "Cleared"), { id: "oldCasebookTitle" }), el("p", left ? tr("有部分清不掉,請重新整理後再試。", "Some of it could not be removed. Reload and try again.") : tr("這台裝置不再有沒加密的舊病例簿。其他裝置要各自清。", "This device no longer holds the unencrypted old casebook. Clear other devices separately.")), button(tr("關閉", "Close"), close, "primary"));
        renderNotice();
      }, "ghost danger");
      if (open) {
        const label = el("label", "", { class: "old-ack" }), tick = el("input", "", { type: "checkbox" });
        clear.disabled = true;
        tick.addEventListener("change", () => { clear.disabled = !tick.checked; });
        label.append(tick, el("span", tr("上面的我都看過了,不用留在這台裝置", "I have reviewed all of the above and do not need it on this device")));
        box.append(label);
      }
      bar.append(button(tr("先不要", "Not now"), close, "primary"), button(tr("下載整份舊病例簿", "Download the whole old casebook"), () => { if (global.confirm(PLAIN())) download("acuting-old-casebook", JSON.stringify(old.raws, null, 2)); }), clear);
      box.append(bar);
    };
    draw(); d.body.append(box); box.showModal();
  }

  function renderNotice() {
    const was = d.getElementById(NOTICE_ID), main = d.querySelector("main");
    if (was) was.remove();
    if (!main || !cloudOpen() || !anyOld() || Date.now() - Number(global.localStorage.getItem(LATER_KEY) || 0) < LATER_DAYS * 864e5) return;
    const box = el("section", "", { id: NOTICE_ID, "aria-label": tr("舊病例簿", "Old casebook") });
    box.append(el("p", tr("這台裝置還留著搬上雲端之前的舊病例簿,沒有加密。先跟雲端比對,再決定要不要清除。", "This device still holds the unencrypted casebook from before the move to the cloud. Compare it with the cloud, then decide whether to clear it.")),
      button(tr("跟雲端比對", "Compare with the cloud"), openCompare, "primary"),
      button(tr(`${LATER_DAYS} 天後再說`, `Remind me in ${LATER_DAYS} days`), () => { global.localStorage.setItem(LATER_KEY, String(Date.now())); box.remove(); }));
    main.prepend(box);
  }
  const shown = global.AcuTingClinicalSqliteBackend.CLINICAL_WORKSPACES.map((w) => `body[data-active-ws="${w}"] #${NOTICE_ID}`).join(",");
  d.head.append(el("style", `#${NOTICE_ID}{display:none}${shown}{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 16px;padding:12px 16px;border:1px solid #d97706;border-radius:12px;background:#fffbeb;color:#451a03}
    #${NOTICE_ID} p{flex:1 1 260px;margin:0} #${NOTICE_ID} button{min-height:44px;width:auto;padding:6px 14px}
    dialog.old-casebook{width:min(720px,calc(100vw - 24px));max-height:calc(100vh - 32px);box-sizing:border-box;overflow:auto;padding:20px;border:0;border-radius:14px;background:#fff;color:#0f172a}
    dialog.old-casebook::backdrop{background:rgba(15,23,42,.7)}
    dialog.old-casebook h2{margin:0 0 8px;font-size:19px} dialog.old-casebook h3{margin:16px 0 4px;font-size:16px} dialog.old-casebook .old-warn{color:#b91c1c;font-weight:600}
    dialog.old-casebook details{margin:6px 0;padding:0 10px;border:1px solid #cbd5e1;border-radius:9px} dialog.old-casebook summary{min-height:44px;line-height:1.5;padding:10px 0;box-sizing:border-box;cursor:pointer}
    dialog.old-casebook dl{margin:0 0 10px} dialog.old-casebook dt{font-weight:600;margin-top:8px} dialog.old-casebook dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
    dialog.old-casebook button{min-height:44px;width:auto;padding:6px 14px} dialog.old-casebook button:disabled{opacity:.5;cursor:not-allowed}
    .old-ack{display:flex;gap:10px;align-items:center;min-height:44px;margin-top:16px} .old-ack input{width:22px;height:22px;flex:none}
    .old-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}`));
  global.AcuTingOldCasebook = { ...api, openCompare, renderNotice };
  renderNotice();
  d.addEventListener("acuting:content-mode", renderNotice);
  d.addEventListener("acuting:auth-lost", renderNotice);
  d.addEventListener("acuting:auth-ok", renderNotice);
})(typeof window !== "undefined" ? window : globalThis);
