/* clinical-sqlite-backend.js — 把 AcuTingClinicalStore 的 backend 插座接到 /__clinical 病例服務:
 *   - 本機 SQLite 服務(scripts/clinical-sqlite-service.js;已實作、未採用)
 *   - Cloudflare Worker + D1(src/worker.mjs;D33,手機與電腦同一本病例簿)
 * 兩者是同一份 HTTP 契約,adapter 不分家。
 *
 * 何時探測(兩個條件任一):
 *   (a) index.html 有 <meta name="acuting-clinical-backend" content="d1">:這份部署**宣告**自己帶病例服務,
 *       所以在任何主機名上都探測,而且探測失敗 = 毒丸(唯讀),**絕不**退回 localStorage ——
 *       meta 與 Worker 在同一個 commit 出貨,不會出現「宣告了卻沒有」的正常狀態。
 *   (b) 沒有宣告時,只在 loopback 主機名探測(本機服務情境);線上純靜態部署一個請求都不發。
 * 服務回 401/503 但帶服務標記 = 「服務在、拒絕我們」(沒登入 / Access 沒設定)→ 毒丸,不是「沒服務」。
 *
 * 同步 XHR(刻意):store 的 read()/write() 是同步契約,app 的存檔路徑靠 write() 拋錯
 *   來回滾記憶體狀態(persistClinicalCases → snapshot)。改成 async 會讓「存檔失敗」變成
 *   事後通知,那正是要避免的靜默遺失。loopback 上一趟 < 1 ms。若哪天瀏覽器真的拿掉
 *   同步 XHR,改動面只有這一個檔。
 *
 * 讀:啟動時一次抓完整快照到記憶體鏡像;之後讀鏡像。別的分頁寫入 → BroadcastChannel
 *   通知 → 鏡像標記過期 → 下一次讀之前重抓。所以 store 的樂觀鎖(rawNow 比對)看得到
 *   別的分頁的寫入,行為與 localStorage 版相同。分頁切回前景也標過期(保險)。
 * 寫:PUT 帶 If-Match(上次看到的 revision);409 → 先把被拒的內容備份到
 *   acuting-clinical-conflict-backup(強制寫,不帶 If-Match),再拋錯讓 app 回滾 + 提示。
 * 服務有標記卻讀不到快照 → 裝上一個每個方法都拋錯的 backend(毒丸),store.load() 會拋,
 *   app 走既有的唯讀保護。**絕不**靜默退回 localStorage —— 那會讓她在一本空簿上建新病例,
 *   幾天後才發現兩本簿子。
 *
 * UI 凍結(D32)聲明:左下角徽章的用途是讓人一眼知道「這個分頁正在寫哪一個儲存」——
 *   兩本簿子並存的期間,這是安全資訊,不是功能。沒有通行證時,徽章與病例類頁面頂端的橫條
 *   是重新叫出通行碼輸入框的入口(2026-12-23 修 bug:輸入框原本關不掉,把公開的知識庫也蓋住)。 */
(function (global) {
  "use strict";
  const API = "/__clinical";
  const MARKER = "acuting-clinical-sqlite";
  const STORAGE_KEY = "acuting-clinical-cases-v1";
  const CONFLICT_BACKUP_KEY = "acuting-clinical-conflict-backup";
  const CHANNEL = "acuting-clinical-sqlite";
  const BADGE_ID = "acuting-sqlite-badge";
  /* 通行碼模式(Ting 2026-09-02 裁定,取代 Cloudflare Access):
   * 這裡存的是伺服器發的**通行證**,不是通行碼 —— 通行碼永遠不進瀏覽器儲存、不進網址、不進 log。
   * 通行證只證明「曾經打對過」,有到期日,換通行碼時伺服器把版本 +1 就全部失效。 */
  const TOKEN_KEY = "acuting-clinical-auth-token";
  const PROMPT_ID = "acuting-passphrase-prompt";
  const SEED_ID = "acuting-seed-prompt";
  const LOCK_BAR_ID = "acuting-clinical-lock-bar";
  const readToken = () => { try { return global.localStorage.getItem(TOKEN_KEY) || ""; } catch (_) { return ""; } };
  let byPassphrase = false;                                // 這個分頁用通行碼登入過:別的分頁登出把通行證拿掉之後,仍然知道要請她輸入通行碼
  const writeToken = (t) => { try { global.localStorage.setItem(TOKEN_KEY, t); return true; } catch (_) { return false; } };
  const clearToken = () => { try { global.localStorage.removeItem(TOKEN_KEY); } catch (_) { /* */ } };

  const isLoopback = (h) => h === "127.0.0.1" || h === "localhost" || h === "[::1]";

  function xhrTransport(method, path, body, headers) {
    const x = new global.XMLHttpRequest();
    try {
      x.open(method, path, false);
      x.setRequestHeader("X-Requested-With", "XMLHttpRequest");   // Access 對 XHR 傾向回 401 而不是 302 到登入頁
      const tok = readToken();
      if (tok) x.setRequestHeader("X-AcuTing-Auth", tok);          // 通行碼模式的通行證;Access 模式下伺服器忽略它
      for (const k in (headers || {})) x.setRequestHeader(k, headers[k]);
      x.send(body === undefined ? null : body);
    } catch (e) {
      return { status: 0, text: "", error: String((e && e.message) || e) };
    }
    return { status: x.status, text: x.responseText || "" };
  }

  function makeBackend(transport, hooks) {
    hooks = hooks || {};
    const mirror = new Map();
    let revision = 0, stale = false, projection = null, dbName = "", backendKind = "sqlite", email = null, authLost = false;
    const state = () => ({ kind: "sqlite", backend: backendKind, email: email, authLost: authLost, revision, projection, db: dbName, keys: mirror.size });
    // 寫入一律帶自訂標頭:逼出 CORS 預檢、而服務不回任何 CORS 標頭 → 跨站帶 cookie 的寫入到不了服務(CSRF)。
    const WRITE_HEADERS = { "X-AcuTing-Client": "clinical-store", "X-AcuTing-Case-Fields": "d41" };   // 第二個:這一版認得衛教四欄,不會把它們丟掉
    const onChange = () => { try { if (hooks.onChange) hooks.onChange(state()); } catch (_) { /* 徽章壞了不能害存檔 */ } };

    function refresh() {
      const r = transport("GET", API + "/kv");
      if (r.status !== 200) {
        throw new Error("SQLite 服務有回應但讀不到資料(HTTP " + r.status + (r.error ? ",  " + r.error : "") + ")。" +
          "已進入唯讀保護 —— 重新載入本頁;若持續,看服務視窗印的錯誤。");
      }
      let j;
      try { j = JSON.parse(r.text); } catch (_) { throw new Error("SQLite 服務回了不是 JSON 的內容,拒絕載入(唯讀保護)。"); }
      if (!j || typeof j.keys !== "object" || j.keys === null || !Number.isSafeInteger(j.revision)) {
        throw new Error("SQLite 服務快照形狀不對,拒絕載入(唯讀保護)。");
      }
      mirror.clear();
      for (const k in j.keys) mirror.set(k, String(j.keys[k]));
      revision = j.revision;
      projection = j.projection || null;
      stale = false;
      onChange();
    }
    const ensureFresh = () => { if (stale) refresh(); };
    const get = (k) => { ensureFresh(); return mirror.has(k) ? mirror.get(k) : null; };

    function failure(r, what) {
      if (r.status === 0) {
        return new Error("SQLite 服務沒有回應 —— 這次" + what + "**沒有**寫入。\n" +
          "確認服務的黑色視窗還開著(標題 acuting-clinical-sqlite),然後重新載入本頁再做一次。" +
          (r.error ? "\n(" + r.error + ")" : ""));
      }
      if (r.status === 401 && byPassphrase) {               // 打到一半登入過期:字還在,登入完再按一次就好
        authLost = true; onChange();
        return new Error(tr("登入過期了,這次" + what + "**沒有**寫入(HTTP 401)。\n內容還在表單上:按「輸入通行碼」登入,再按一次儲存。", "Your sign-in has expired, so nothing was saved (HTTP 401).\nYour text is still on the form: sign in with \"Enter passcode\", then press Save again."));
      }
      let msg = "";
      try { const j = JSON.parse(r.text); msg = j.message || j.error || ""; } catch (_) { /* 非 JSON */ }
      return new Error("SQLite 服務拒絕" + what + "(HTTP " + r.status + (msg ? ":" + msg : "") + ")。零寫入。");
    }
    /* 病例家族的鍵(acuting-clinical-*)沿用原本那一格;其他鍵(藥櫃)各有自己的一格 ——
     * 原本全部共用一格、後寫的贏:藥櫃一次 409 就會把還沒救回來的病例衝突備份蓋掉。 */
    const stashKeyFor = (k) => (String(k).indexOf("acuting-clinical-") === 0 ? CONFLICT_BACKUP_KEY : String(k) + "-conflict-backup");
    function stash(k, v, why) {
      try {
        let parsed = null, cases = null;
        try { parsed = JSON.parse(v); } catch (_) { /* 不是 JSON 也照樣備份 */ }
        if (Array.isArray(parsed)) cases = parsed;
        else if (parsed && Array.isArray(parsed.cases)) cases = parsed.cases;
        const payload = JSON.stringify({ stashed_at: new Date().toISOString(), reason: why, key: k, cases: cases, raw: cases ? undefined : v });
        const r = transport("PUT", API + "/kv/" + encodeURIComponent(stashKeyFor(k)), payload, { "Content-Type": "text/plain; charset=utf-8", ...WRITE_HEADERS });
        return r.status === 200 && !!parseWriteAck(r.text);   // 200 + 登入頁 HTML 不算備份成功
      } catch (_) { return false; }
    }
    /** 寫入的 ack 必須是 JSON 且帶整數 revision;其他一律視為沒寫進去。 */
    function parseWriteAck(text) {
      try { const j = JSON.parse(text); return (j && Number.isSafeInteger(j.revision)) ? j : null; } catch (_) { return null; }
    }
    /* 修 bug(STATE-04):沒收到成功的回應,不代表沒寫進去 —— 寫完之後才斷線,她會被告知「沒有寫入」,再存一次就撞衝突或多一筆。
     * 去讀回那一格:跟剛才送的一字不差就是寫進去了(內容含時間戳,不會碰巧相同)。讀不到回 null = 不知道。 */
    function landed(k, s) {
      const r = transport("GET", API + "/kv/" + encodeURIComponent(k));
      if (r.status === 404) return false;
      if (r.status !== 200) return null;
      try { const j = JSON.parse(r.text); return Number.isSafeInteger(j.revision) ? j.value === s : null; } catch (_) { return null; }
    }
    /** 已經寫進去:整本重讀。revision 是整個庫共用的,只抄號碼會讓其他鍵的舊內容看起來是新的。 */
    function settle(k, s) {
      mirror.set(k, s);
      try { refresh(); } catch (_) { stale = true; }
      announce(); onChange();
    }
    function put(k, v) {
      ensureFresh();
      const s = String(v);
      const r = transport("PUT", API + "/kv/" + encodeURIComponent(k), s,
        { "Content-Type": "text/plain; charset=utf-8", "If-Match": String(revision), ...WRITE_HEADERS });
      if (r.status === 200) {
        /* 200 不等於寫進去了:Access 登入過期時,同步 XHR 會跟著 302 跑到登入頁,拿回 200 + HTML。
         * 只有 JSON 且帶整數 revision 才算成功;否則當失敗拋出,app 才會回滾並提示,不會把沒存到的當存到。 */
        const j = parseWriteAck(r.text);
        if (!j && landed(k, s)) return settle(k, s);
        if (!j) throw new Error("病例服務的回應不是預期格式(最常見:登入已過期,回的是登入頁)—— 這次" + "寫入" + "**沒有**寫入。\n重新整理頁面重新登入,再把剛才的修改做一次。");
        mirror.set(k, s);
        revision = j.revision;
        announce(); onChange();
        return;
      }
      const there = r.status === 409 || r.status === 0 || r.status >= 500 ? landed(k, s) : false;
      if (there) return settle(k, s);
      if (r.status === 409) {
        const ok = stash(k, s, "另一個分頁(或匯入工具)在本分頁上次讀取之後寫入過(SQLite revision 衝突)");
        try { refresh(); } catch (_) { /* 已在錯誤路徑上 */ }
        throw new Error("拒絕寫入:另一個分頁(或匯入工具)在這之後存過檔,直接寫入會蓋掉它的內容。\n" +
          "本分頁的內容" + (ok ? "已備份到 SQLite 的 " + stashKeyFor(k) + "(沒有遺失)" : "**備份也失敗了**") + "。\n" +
          "做法:重新載入本頁(會看到最新內容),再把剛才的修改補一次。");
      }
      if (there === null) throw new Error("連線中斷,**不確定**這次有沒有寫進去。\n內容還在表單上:先確認網路,再按一次儲存。如果其實已經存過,系統會認出是同一筆,不會多一筆。");
      throw failure(r, "寫入");
    }
    function del(k) {
      ensureFresh();
      const r = transport("DELETE", API + "/kv/" + encodeURIComponent(k), undefined, { "If-Match": String(revision), ...WRITE_HEADERS });
      if (r.status === 200) {
        const j = parseWriteAck(r.text);
        if (!j) throw new Error("病例服務的回應不是預期格式(最常見:登入已過期)—— 這次刪除**沒有**執行。重新整理頁面重新登入後再試。");
        mirror.delete(k);
        revision = j.revision;
        announce(); onChange();
        return;
      }
      if (r.status === 409) {
        try { refresh(); } catch (_) { /* */ }
        throw new Error("拒絕刪除:另一個分頁在這之後寫過檔。重新載入本頁後再試。");
      }
      throw failure(r, "刪除");
    }

    let bc = null;
    try {
      if (typeof global.BroadcastChannel === "function") {
        bc = new global.BroadcastChannel(CHANNEL);
        bc.onmessage = () => { stale = true; };
        // Node 也有全域 BroadcastChannel,而且它會撐住 event loop(測試 PASS 之後不退出)。
        // 瀏覽器沒有 unref,這行在那裡是 no-op。
        if (typeof bc.unref === "function") bc.unref();
      }
    } catch (_) { bc = null; }
    const announce = () => { try { if (bc) bc.postMessage({ revision: revision }); } catch (_) { /* */ } };
    try {
      if (global.document && global.document.addEventListener) {
        global.document.addEventListener("visibilitychange", () => { if (!global.document.hidden) stale = true; });
      }
    } catch (_) { /* */ }

    return {
      read: () => get(STORAGE_KEY),
      write: (s) => put(STORAGE_KEY, s),
      readKey: get,
      writeKey: put,
      removeKey: del,
      refresh: refresh,
      markStale: () => { stale = true; },
      state: state,
      setDbName: (n) => { dbName = String(n || ""); },
      setInfo: (i) => {
        if (!i) return;
        if (i.backend) backendKind = String(i.backend);
        if (i.email !== undefined) email = i.email;
        if (i.authLost !== undefined) authLost = !!i.authLost;
      },
    };
  }

  /* 通行碼輸入框 / 第一次設定框。知識庫是公開的(D33 附記),所以兩種框都關得掉:按「先看知識庫」或 Esc。
   * 關掉的只是框 —— 毒丸 backend 已經裝好,病例照樣讀不到、寫不進。
   * 真正的危險是「看到一本空簿子」(病例頁會寫 0 筆病例),所以關掉之後由 renderLockEntry 接手:
   * 每一頁的左下徽章、病例類頁面頂端的橫條,都說「鎖著」並且能再把框叫出來。 */
  /* 這支檔比 app.js 早跑,語言直接讀她存的設定(同 app.js 的 CONTENT_MODE_KEY);讀不到就用中文。 */
  function tr(zh, en) {
    try { return global.localStorage.getItem("acuting-content-mode-v1") === "english" ? en : zh; } catch (_) { return zh; }
  }
  const dismissButton = (label) => '<button type="button" data-dismiss style="margin-top:8px;width:100%;padding:11px;font-size:16px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#0f172a;cursor:pointer;">' + (label || tr("先看知識庫", "Browse the knowledge base")) + '</button>';
  /* 病例表單是原生 <dialog>,開著的時候蓋住一切;要在它上面登入,框也得是 <dialog>。 */
  function mountPrompt(wrap, inPlace) {
    const d = global.document;
    if (!inPlace) { d.body.appendChild(wrap); return; }
    const host = d.createElement("dialog");
    host.setAttribute("data-auth-host", "");
    host.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;";
    host.appendChild(wrap);
    d.body.appendChild(host);
    host.addEventListener("cancel", (ev) => { ev.preventDefault(); unmountPrompt(wrap); });
    host.showModal();
  }
  function unmountPrompt(wrap) {
    const host = wrap.parentNode;
    if (host && host.hasAttribute && host.hasAttribute("data-auth-host")) { host.close(); host.remove(); } else wrap.remove();
  }
  /** 登入成功、要重新載入之前:鎖著的時候打的字只在記憶體,先拿鑰匙存成密文。 */
  function reloadKeepingDrafts(transport) {
    const go = () => { try { global.location.reload(); } catch (_) { /* */ } };
    const V = global.AcuTingDraftVault;
    if (!V || !V.report().unsaved) { go(); return; }
    V.seal(draftKeyGetter(transport)).then(() => V.retry()).then(() => {
      if (!V.report().unsaved || global.confirm(tr("有草稿還沒備份成功,重新載入就會不見。還是要載入嗎?", "Some drafts could not be backed up and will be lost on reload. Reload anyway?"))) go();
    });
  }
  const draftKeyGetter = (transport) => () => {
    const r = transport("GET", API + "/draft-key");
    if (r.status !== 200) return null;
    try { const j = JSON.parse(r.text); return j && j.service === MARKER && j.key ? { owner: j.owner, key: j.key } : null; } catch (_) { return null; }
  };
  function makeDismissible(wrap) {
    const d = global.document;
    const before = d.activeElement;
    const close = () => {
      d.removeEventListener("keydown", onKey, true);
      unmountPrompt(wrap);                                 // 打到一半的通行碼跟著 DOM 一起丟掉
      try { if (before && before !== d.body && before.focus) before.focus({ preventScroll: true }); } catch (_) { /* */ }
    };
    const onKey = (ev) => {
      if (ev.key !== "Escape") return;
      if (ev.isComposing || ev.keyCode === 229) return;    // 中文輸入法的 Esc 是取消選字,不是關框
      ev.preventDefault();
      ev.stopPropagation();                                // 不要順手把底下的選單 / 搜尋結果也關掉
      close();
    };
    wrap.querySelector("[data-dismiss]").addEventListener("click", close);
    d.addEventListener("keydown", onKey, true);
  }

  /* 需要病例(通行碼後面的資料)才有意義的 workspace;名字與 js/router.js 的 WORKSPACES 相同。 */
  const CLINICAL_WORKSPACES = ["cases", "patients", "preshift", "herbinv", "outreach", "journal"];

  /** 鎖著的時候再叫出輸入框的兩個入口:沿用左下徽章(每一頁都有)+ 病例類頁面頂端的橫條。 */
  function renderLockEntry(needsSetup, open) {
    const d = global.document;
    if (!d || !d.body) return;
    const action = () => (needsSetup ? tr("設定通行碼", "Set a passcode") : tr("輸入通行碼", "Enter passcode"));
    const labels = [];                                     // 切換語言時重寫這幾句
    const say = (el, words) => { const put = () => { el.textContent = words(); }; put(); labels.push(put); };
    d.addEventListener("acuting:content-mode", () => labels.forEach((put) => put()));
    const badge = d.getElementById(BADGE_ID);
    if (badge) {
      badge.textContent = "";
      badge.style.padding = "0";
      const b = d.createElement("button");
      b.type = "button";
      b.style.cssText = "display:block;min-height:44px;padding:8px 14px;border:0;border-radius:8px;background:transparent;color:#fff;font:600 14px/1.4 system-ui,sans-serif;text-align:left;cursor:pointer;";
      say(b, () => tr("🔒 病例鎖著(唯讀) — ", "🔒 Cases locked (read-only) — ") + action());
      b.addEventListener("click", open);
      badge.appendChild(b);
    }
    const main = d.querySelector("main");
    if (!main || d.getElementById(LOCK_BAR_ID)) return;
    // 只靠 body[data-active-ws](router.js 設的)決定顯示,不必監聽換頁
    const css = d.createElement("style");
    css.textContent = "#" + LOCK_BAR_ID + "{display:none}" +
      CLINICAL_WORKSPACES.map((w) => 'body[data-active-ws="' + w + '"] #' + LOCK_BAR_ID).join(",") +
      "{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;margin:0 0 16px;padding:12px 16px;" +
      "border-radius:12px;background:#7f1d1d;color:#fff;font:15px/1.6 system-ui,-apple-system,'Noto Sans TC',sans-serif}";
    d.head.appendChild(css);
    const bar = d.createElement("div");
    bar.id = LOCK_BAR_ID;
    bar.setAttribute("role", "note");
    const text = d.createElement("span");
    say(text, () => (needsSetup
      ? tr("🔒 病例庫還沒設定通行碼。這一頁現在看不到病例資料,也不會存檔。", "🔒 No passcode has been set for the case library yet. This page cannot show case data and will not save.")
      : tr("🔒 病例鎖著,不是空的。輸入通行碼之前,這一頁看不到資料,也不會存檔。", "🔒 Cases are locked, not empty. Until you enter the passcode, this page cannot show data and will not save.")));
    const go = d.createElement("button");
    go.type = "button";
    go.style.cssText = "min-height:44px;width:auto;padding:8px 18px;border:0;border-radius:9px;background:#fff;color:#7f1d1d;font-weight:600;font-size:15px;cursor:pointer;";
    say(go, action);
    go.addEventListener("click", open);
    bar.appendChild(text);
    bar.appendChild(go);
    main.insertBefore(bar, main.firstChild);
  }

  /* 第一次設定:整個部署還沒有人訂過通行碼(伺服器回 setup_required)。
   * 要設定碼是因為這個 repo 公開 —— git 裡只能放高熵的一次性碼,
   * 她記得住的那句通行碼在這裡才第一次產生,雜湊直接寫進 D1。 */
  function renderSetupPrompt(transport, opts) {
    const d = global.document;
    if (!d || !d.body || d.getElementById(PROMPT_ID)) return;
    const wrap = d.createElement("div");
    wrap.id = PROMPT_ID;
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.92);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;";
    wrap.innerHTML =
      '<form style="background:#fff;max-width:430px;width:100%;border-radius:14px;padding:22px 20px;box-shadow:0 18px 50px rgba(0,0,0,.35);font:15px/1.6 system-ui,-apple-system,&quot;Noto Sans TC&quot;,sans-serif;color:#0f172a;">' +
      '<h2 style="margin:0 0 6px;font-size:19px;">' + tr("設定病例通行碼(只做這一次)", "Set the case passcode (one time only)") + '</h2>' +
      '<p style="margin:0 0 14px;color:#475569;font-size:13.5px;">' + tr("先貼一次設定碼,然後訂一句妳自己記得住的話。之後所有裝置都用那句話進病例,設定碼就作廢了。",
        "Paste the setup code once, then choose a phrase you will remember. Every device will use that phrase to open cases, and the setup code stops working.") + '</p>' +
      '<label style="display:block;font-size:13px;color:#334155;margin-bottom:4px;">' + tr("設定碼", "Setup code") + '</label>' +
      '<input data-code type="text" autocapitalize="off" autocorrect="off" spellcheck="false" ' +
      'style="width:100%;box-sizing:border-box;padding:11px 12px;font-size:16px;border:1px solid #cbd5e1;border-radius:9px;font-family:ui-monospace,monospace;" placeholder="xxxx-xxxx-xxxx-xxxx">' +
      '<label style="display:block;font-size:13px;color:#334155;margin:12px 0 4px;">' + tr("妳要訂的通行碼", "Your new passcode") + '</label>' +
      '<input data-p1 type="password" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" ' +
      'style="width:100%;box-sizing:border-box;padding:11px 12px;font-size:16px;border:1px solid #cbd5e1;border-radius:9px;" placeholder="' + tr("例如:白虎湯加石膏四十克", "Example: a sentence only you would think of") + '">' +
      '<input data-p2 type="password" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" ' +
      'style="width:100%;box-sizing:border-box;margin-top:8px;padding:11px 12px;font-size:16px;border:1px solid #cbd5e1;border-radius:9px;" placeholder="' + tr("再打一次確認", "Type it again to confirm") + '">' +
      '<p style="margin:8px 0 0;color:#64748b;font-size:12.5px;">' + tr("中文一個字算 2 分、其他算 1 分,總分至少 16、字數至少 8。不要用生日、電話、診所名字。",
        "Each Chinese character counts 2 points, anything else 1. You need at least 16 points and 8 characters. Do not use birthdays, phone numbers or the clinic name.") + '</p>' +
      '<p data-err style="margin:10px 0 0;color:#b91c1c;font-size:13.5px;min-height:1.2em;"></p>' +
      '<button type="submit" style="margin-top:12px;width:100%;padding:11px;font-size:16px;border:0;border-radius:9px;background:#1d4ed8;color:#fff;cursor:pointer;">' + tr("設定並進入病例", "Set passcode and open cases") + '</button>' +
      dismissButton() +
      "</form>";
    const form = wrap.querySelector("form");
    const code = wrap.querySelector("[data-code]");
    const p1 = wrap.querySelector("[data-p1]");
    const p2 = wrap.querySelector("[data-p2]");
    const err = wrap.querySelector("[data-err]");
    const btn = wrap.querySelector('button[type="submit"]');
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (!code.value.trim()) { err.textContent = tr("還沒貼設定碼。", "Paste the setup code first."); return; }
      // 兩次不一致就在這裡擋掉:打錯字卻設定成功,等於當場把自己鎖在門外
      if (p1.value !== p2.value) { err.textContent = tr("兩次打的通行碼不一樣。", "The two passcodes do not match."); return; }
      if (!p1.value) { err.textContent = tr("還沒訂通行碼。", "Choose a passcode first."); return; }
      btn.disabled = true; btn.textContent = tr("設定中…", "Setting up…"); err.textContent = "";
      let r;
      try {
        r = transport("POST", API + "/auth/setup", JSON.stringify({ setup_code: code.value.trim(), passphrase: p1.value }),
          { "Content-Type": "application/json; charset=utf-8", "X-AcuTing-Client": "clinical-store" });
      } catch (e) { r = { status: 0, text: "", error: String((e && e.message) || e) }; }
      btn.disabled = false; btn.textContent = tr("設定並進入病例", "Set passcode and open cases");
      let j = null;
      try { j = JSON.parse(r.text); } catch (_) { j = null; }
      if (r.status === 200 && j && typeof j.token === "string" && j.token) {
        code.value = ""; p1.value = ""; p2.value = "";     // 不留在 DOM 裡
        if (!writeToken(j.token)) { err.textContent = tr("瀏覽器不讓我存通行證(無痕模式?)。換一般視窗再試。", "The browser will not store the access pass (private window?). Try a normal window."); return; }
        btn.textContent = tr("設定好了,重新載入…", "Done. Reloading…");
        reloadKeepingDrafts(transport);
        return;
      }
      if (r.status === 400) { err.textContent = tr((j && j.message) || "通行碼強度不夠,再想長一點的。", "That passcode is not accepted. Try a longer one."); return; }
      if (r.status === 401) { err.textContent = tr("設定碼不對。整段貼上,連字號也要。", "Wrong setup code. Paste all of it, including the hyphens."); return; }
      if (r.status === 410) { err.textContent = tr("這個病例庫已經設定過了。用妳訂的通行碼登入,重新整理頁面。", "A passcode has already been set. Reload the page and sign in with it."); return; }
      if (r.status === 429) { err.textContent = tr((j && j.message) || "試太多次了,等一下再試。", "Too many attempts. Wait a while, then try again."); return; }
      if (r.status === 0) { err.textContent = tr("連不上伺服器,檢查網路後再試。", "Cannot reach the server. Check your connection and try again."); return; }
      err.textContent = tr("伺服器回了非預期的結果(HTTP " + r.status + ")。把這個數字告訴 Claude。", "Unexpected server response (HTTP " + r.status + "). Give this number to Claude.");
    });
    makeDismissible(wrap);
    d.body.appendChild(wrap);
    try { code.focus(); } catch (_) { /* */ }
    if (opts && opts.onRendered) opts.onRendered(wrap);
  }

  function renderPassphrasePrompt(transport, opts) {
    const d = global.document;
    const inPlace = !!(opts && opts.onSignedIn);          // 打到一半過期:登入後接著寫,不重新載入
    if (!d || !d.body || d.getElementById(PROMPT_ID)) return;
    const wrap = d.createElement("div");
    wrap.id = PROMPT_ID;
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.92);display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto;";
    wrap.innerHTML =
      '<form style="background:#fff;max-width:420px;width:100%;border-radius:14px;padding:22px 20px;box-shadow:0 18px 50px rgba(0,0,0,.35);font:15px/1.6 system-ui,-apple-system,&quot;Noto Sans TC&quot;,sans-serif;color:#0f172a;">' +
      '<h2 style="margin:0 0 6px;font-size:19px;">' + tr("輸入病例通行碼", "Enter the case passcode") + '</h2>' +
      '<p style="margin:0 0 14px;color:#475569;font-size:13.5px;">' + (inPlace ? tr("登入過期了。輸入通行碼就能接著寫,剛才打的字都還在。", "Your sign-in has expired. Enter the passcode to carry on. Everything you typed is still here.") : tr("這台裝置第一次開病例才要輸入,之後 30 天內免打。<br>知識庫(穴位、方劑、中藥)不需要通行碼。",
        "You only need this the first time you open cases on this device. After that it lasts 30 days.<br>The knowledge base (points, formulas, herbs) needs no passcode.")) + '</p>' +
      '<input type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" ' +
      'style="width:100%;box-sizing:border-box;padding:11px 12px;font-size:16px;border:1px solid #cbd5e1;border-radius:9px;" placeholder="' + tr("妳訂的那句話", "The phrase you chose") + '">' +
      '<p data-err style="margin:10px 0 0;color:#b91c1c;font-size:13.5px;min-height:1.2em;"></p>' +
      '<button type="submit" style="margin-top:12px;width:100%;padding:11px;font-size:16px;border:0;border-radius:9px;background:#1d4ed8;color:#fff;cursor:pointer;">' + tr("進入病例", "Open cases") + '</button>' +
      dismissButton(inPlace ? tr("先不要", "Not now") : "") +
      '</form>';
    const form = wrap.querySelector("form");
    const input = wrap.querySelector("input");
    const err = wrap.querySelector("[data-err]");
    const btn = wrap.querySelector('button[type="submit"]');
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const pass = input.value;
      if (!pass) { err.textContent = tr("還沒輸入。", "Enter the passcode first."); return; }
      btn.disabled = true; btn.textContent = tr("檢查中…", "Checking…"); err.textContent = "";
      let r;
      try {
        r = transport("POST", API + "/auth", JSON.stringify({ passphrase: pass }),
          { "Content-Type": "application/json; charset=utf-8", "X-AcuTing-Client": "clinical-store" });
      } catch (e) { r = { status: 0, text: "", error: String((e && e.message) || e) }; }
      btn.disabled = false; btn.textContent = tr("進入病例", "Open cases");
      let j = null;
      try { j = JSON.parse(r.text); } catch (_) { j = null; }
      if (r.status === 200 && j && typeof j.token === "string" && j.token) {
        input.value = "";                                  // 通行碼不留在 DOM 裡
        if (!writeToken(j.token)) { err.textContent = tr("瀏覽器不讓我存通行證(無痕模式?)。換一般視窗再試。", "The browser will not store the access pass (private window?). Try a normal window."); return; }
        if (inPlace) { unmountPrompt(wrap); opts.onSignedIn(); return; }
        btn.textContent = tr("好了,重新載入…", "Done. Reloading…");
        reloadKeepingDrafts(transport);
        return;
      }
      if (r.status === 429) { err.textContent = tr((j && j.message) || "試太多次了,等一下再試。", "Too many attempts. Wait a while, then try again."); return; }
      if (r.status === 401) { err.textContent = tr("通行碼不對。注意大小寫與空白。", "Wrong passcode. Check capital letters and spaces."); return; }
      if (r.status === 0) { err.textContent = tr("連不上伺服器,檢查網路後再試。", "Cannot reach the server. Check your connection and try again."); return; }
      err.textContent = tr("伺服器回了非預期的結果(HTTP " + r.status + ")。把這個數字告訴 Claude。", "Unexpected server response (HTTP " + r.status + "). Give this number to Claude.");
    });
    makeDismissible(wrap);
    mountPrompt(wrap, inPlace);
    try { input.focus(); } catch (_) { /* */ }
    if (opts && opts.onRendered) opts.onRendered(wrap);
  }

  /* 切換到雲端的第一天:雲端是空的,而這台裝置的 localStorage 還躺著她之前的病例。
   * 要她去「匯出 JSON → 找檔案 → 匯入」是三個可以出錯的步驟(選錯檔、選到舊檔、選到別台的檔)。
   * 這裡直接把「這台裝置有 N 筆、雲端 0 筆」講出來,按一下就上傳。
   *
   * 三條安全規則:
   *   1. **只在雲端主槽不存在或是空陣列時**出現 —— 雲端已經有東西就絕不覆蓋。
   *   2. 用 If-Match 帶當下 revision:上傳的瞬間若別台先寫了,伺服器擋下(409),不會蓋掉對方。
   *   3. localStorage 那份**一個字都不刪** —— 它從此是回滾錨。上傳成功也不清。 */
  function localBookSummary() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw || !raw.trim()) return null;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || !arr.length) return null;
      return { raw, count: arr.length };
    } catch (_) { return null; }
  }

  function renderSeedPrompt(backend, onDone) {
    const d = global.document;
    if (!d || !d.body || d.getElementById(SEED_ID)) return;
    const local = localBookSummary();
    if (!local) return;
    let cloud = null;
    try { cloud = backend.read(); } catch (_) { return; }
    const cloudEmpty = cloud === null || !String(cloud).trim() || String(cloud).trim() === "[]";
    if (!cloudEmpty) return;                      // 雲端已經有病例 → 這個框根本不該出現

    const wrap = d.createElement("div");
    wrap.id = SEED_ID;
    wrap.setAttribute("role", "dialog");
    wrap.style.cssText = "position:fixed;inset:0;z-index:99998;background:rgba(15,23,42,.9);display:flex;align-items:center;justify-content:center;padding:20px;";
    wrap.innerHTML =
      '<div style="background:#fff;max-width:440px;width:100%;border-radius:14px;padding:22px 20px;box-shadow:0 18px 50px rgba(0,0,0,.35);font:15px/1.6 system-ui,-apple-system,&quot;Noto Sans TC&quot;,sans-serif;color:#0f172a;">' +
      '<h2 style="margin:0 0 6px;font-size:19px;">把這台裝置的病例上傳到雲端?</h2>' +
      '<p style="margin:0 0 6px;color:#334155;font-size:14px;">這台裝置有 <b>' + local.count + '</b> 筆病例,雲端目前是空的。</p>' +
      '<p style="margin:0 0 14px;color:#64748b;font-size:13px;">上傳之後手機和電腦看到的就是同一本。' +
      '這台裝置原本那份不會被刪除,留著當備份。</p>' +
      '<p data-err style="margin:0 0 10px;color:#b91c1c;font-size:13.5px;min-height:1.2em;"></p>' +
      '<div style="display:flex;gap:8px;">' +
      '<button data-skip style="flex:1;padding:11px;font-size:15px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;cursor:pointer;">先不要</button>' +
      '<button data-go style="flex:2;padding:11px;font-size:15px;border:0;border-radius:9px;background:#1d4ed8;color:#fff;cursor:pointer;">上傳 ' + local.count + ' 筆</button>' +
      "</div></div>";
    const err = wrap.querySelector("[data-err]");
    const go = wrap.querySelector("[data-go]");
    wrap.querySelector("[data-skip]").addEventListener("click", () => { wrap.remove(); if (onDone) onDone({ seeded: false }); });
    go.addEventListener("click", () => {
      go.disabled = true; go.textContent = "上傳中…"; err.textContent = "";
      try {
        backend.write(local.raw);                 // 走既有的 If-Match 路徑;別台先寫就會 409
        wrap.remove();
        if (onDone) onDone({ seeded: true, count: local.count });
        try { global.location.reload(); } catch (_) { /* */ }
      } catch (e) {
        go.disabled = false; go.textContent = "再試一次";
        err.textContent = String((e && e.message) || e).split("\n")[0];
      }
    });
    d.body.appendChild(wrap);
  }

  function poisonBackend(message) {
    const boom = () => { throw new Error(message); };
    return { read: boom, write: boom, readKey: boom, writeKey: boom, removeKey: boom, state: () => ({ kind: "sqlite-unavailable", message: message }) };
  }

  let saidLost = false;
  function renderBadge(st) {
    const d = global.document;
    if (!d || !d.body) return;
    if (!!st.authLost !== saidLost) {                      // 表單上的提示由 draft-vault-ui.js 畫
      saidLost = !!st.authLost;
      try { d.dispatchEvent(new global.CustomEvent(saidLost ? "acuting:auth-lost" : "acuting:auth-ok")); } catch (_) { /* 測試用的假 DOM */ }
    }
    let el = d.getElementById(BADGE_ID);
    if (!el) {
      el = d.createElement("div");
      el.id = BADGE_ID;
      el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99999;font:12px/1.4 system-ui,sans-serif;" +
        "padding:6px 10px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.25);max-width:min(440px,90vw);color:#fff;";
      d.body.appendChild(el);
    }
    const paint = (text, label, act) => {
      const mark = text + "|" + label;
      if (el.badgeMark === mark && el.querySelector("button")) return;   // 每 10 秒會重畫:沒變就不動,焦點才不會掉
      el.badgeMark = mark;
      el.textContent = text;
      const b = d.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.style.cssText = "margin-left:8px;min-height:32px;width:auto;padding:4px 12px;border:1px solid rgba(255,255,255,.7);border-radius:7px;background:transparent;color:#fff;font:600 12px/1.4 system-ui,sans-serif;cursor:pointer;";
      b.addEventListener("click", act);
      el.appendChild(b);
    };
    if (st.kind === "sqlite-unavailable") {
      el.style.background = "#7f1d1d";
      el.textContent = "⛔ 病例服務無法使用 — 唯讀保護中(重新整理;持續的話把訊息貼給 Claude)";
      el.title = st.message || "";
      return;
    }
    if (st.authLost) {
      el.style.background = "#7f1d1d";
      if (byPassphrase && global.AcuTingClinicalBackend && global.AcuTingClinicalBackend.signIn) {   // 修 bug(STAB-02 G3):原本叫她重新整理,沒備份的字會不見
        paint(tr("⛔ 登入已過期(現在不會寫入)", "⛔ Sign-in expired (nothing will be saved)"), tr("輸入通行碼", "Enter passcode"), () => global.AcuTingClinicalBackend.signIn());
        el.title = "";
        return;
      }
      el.textContent = "⛔ 登入已過期 — 重新整理頁面重新登入(現在不會寫入)";
      el.title = "病例服務回 401/503;為了不把資料寫進錯的地方,存檔會被擋下直到重新登入。";
      return;
    }
    const p = st.projection;
    const bad = !!(p && p.ok === false);
    const cloud = st.backend === "d1";
    el.style.background = bad ? "#78350f" : (cloud ? "#1e3a8a" : "#14532d");
    const words = (cloud ? "☁ D1" : "🗄 SQLite") + " · " + (st.db || "") + " · rev " + st.revision +
      (cloud && st.email ? " · " + st.email : "") + (bad ? " · ⚠ 查詢表未更新" : "");
    if (cloud && readToken() && global.AcuTingDraftUI) paint(words, tr("登出", "Sign out"), () => global.AcuTingDraftUI.signOut());
    else el.textContent = words;
    el.title = cloud
      ? "病例正本在 Cloudflare D1(手機與電腦是同一本);登入身分:" + (st.email || "?")
      : (bad
        ? "正本已存好。查詢用的投影表最近一次重建失敗:\n" + ((p && p.summary) || []).slice(-8).join("\n")
        : (p ? "投影表最近重建:" + p.at + "(" + p.cases + " 筆病例)" : "正本在 SQLite;投影表在第一次存檔後建立"));
  }

  function install(opts) {
    opts = opts || {};
    const transport = opts.transport || xhrTransport;
    const store = global.AcuTingClinicalStore;
    const loc = opts.location || global.location;
    const onChange = opts.onChange || renderBadge;
    if (!store || !loc) return { installed: false, why: "no-store-or-location" };
    // 部署有沒有「宣告」自己帶病例服務(index.html 的 meta,與 Worker 同一個 commit 出貨)
    const declared = (() => {
      try {
        const m = global.document && global.document.querySelector && global.document.querySelector('meta[name="acuting-clinical-backend"]');
        return m ? String(m.getAttribute("content") || "").trim() : "";
      } catch (_) { return ""; }
    })();
    const expectService = opts.expectService !== undefined ? !!opts.expectService : (declared === "d1" || declared === "sqlite");
    if (!expectService && !opts.force && !isLoopback(loc.hostname)) return { installed: false, why: "not-loopback" };

    const vault = global.AcuTingDraftVault;
    const poisonNow = (msg) => {
      if (vault) vault.seal(null);                         // 鎖著:草稿不准落地成明文
      const poison = poisonBackend(msg);
      store.setBackend(poison);
      global.AcuTingClinicalBackend = poison;
      try { onChange(poison.state()); } catch (_) { /* */ }
      return { installed: true, poisoned: true, why: msg };
    };

    const p = transport("GET", API + "/ping");
    let ping = null;
    try { ping = JSON.parse(p.text); } catch (_) { ping = null; }
    const hasMarker = !!(ping && ping.service === MARKER);
    if (p.status !== 200 || !hasMarker) {
      if (hasMarker) {
        /* 通行碼模式且尚未持證 → 跳輸入框(而不是只留一個看不懂的錯誤)。
         * 同時仍然裝毒丸:在她打對之前,病例一律唯讀 —— 絕不讓 app 退回 localStorage 開一本空簿子。 */
        if (p.status === 401 && ping.auth_mode === "passphrase") {
          if (ping.error === "auth_invalid") clearToken();   // 舊證過期或被換過通行碼:丟掉,免得每次都拿它去撞
          /* setup_required:整個部署還沒有人訂過通行碼 → 跳「設定」框(要設定碼),不是登入框。
           * 跳錯框的代價不是難看而是走不下去 —— 她會對著一個沒有正確答案的欄位一直打。 */
          const needsSetup = ping.setup_required === true;
          const res = poisonNow(needsSetup
            ? "這個病例庫還沒設定通行碼。用設定碼完成第一次設定。"
            : "需要通行碼才能開病例。輸入之後這台裝置 30 天內免再打。");
          if (!needsSetup) global.AcuTingClinicalBackend.signedOut = true;   // 沒有有效通行證(不是斷線):js/cloud-mirror.js 據此清本機明文副本
          const openPrompt = () => (needsSetup ? renderSetupPrompt : renderPassphrasePrompt)(transport, opts);
          try {
            renderLockEntry(needsSetup, openPrompt);       // 先放好「再叫出來」的入口,再跳框
            openPrompt();
            /* 框真的跳出來了才記:app.js 開機讀病例時會撞到同一句 msg,看到這個就不用再跳一次警告。
             * 框畫不出來就不記 —— 那時警告是使用者唯一看得到的說明。唯讀保護與此無關,兩種情況都照樣鎖。 */
            global.AcuTingClinicalBackend.passphrasePromptFor = res.why;
          } catch (e) { try { console.error("通行碼輸入框無法顯示:", e && e.message); } catch (_) { /* */ } }
          res.needsPassphrase = true;
          res.needsSetup = needsSetup;
          return res;
        }
        // 服務在、但拒絕我們(401 沒登入 / 503 設定不全):唯讀,不退回 localStorage
        return poisonNow("病例服務拒絕連線(HTTP " + p.status + "):" + (ping.message || ping.error || "") +
          "\n重新整理頁面重新登入;若持續,把這段貼給 Claude。");
      }
      if (expectService) {
        if (p.status === 401 || p.status === 403) {
          return poisonNow("尚未登入或登入已過期(HTTP " + p.status + ")。重新整理頁面完成 Access 登入;在那之前病例唯讀。");
        }
        return poisonNow("這個部署宣告有病例服務(" + (declared || "expected") + "),但探測不到(HTTP " + p.status + (p.error ? ", " + p.error : "") + ")。" +
          "已進入唯讀保護 —— 重新整理;若持續,把這段貼給 Claude。");
      }
      return { installed: false, why: "no-service" };
    }

    // 從這裡開始,服務確定存在:任何失敗都是毒丸,不是退回 localStorage。
    let backend;
    try {
      backend = makeBackend(transport, { onChange: onChange });
      backend.setDbName(ping.db || "");
      backend.setInfo({ backend: ping.backend || "sqlite", email: ping.email || null });
      backend.refresh();
    } catch (e) {
      return poisonNow((e && e.message) || String(e));
    }
    byPassphrase = !!readToken();
    store.setBackend(backend);
    global.AcuTingClinicalBackend = backend;
    if (vault) vault.seal(draftKeyGetter(transport));
    backend.signIn = () => renderPassphrasePrompt(transport, { onSignedIn: () => {
      backend.setInfo({ authLost: false }); backend.markStale(); onChange(backend.state());
      if (vault) vault.seal(draftKeyGetter(transport)).then(() => vault.retry());   // 修 bug(STAB-P1-01):剛登入就重新拿鑰匙,不等上次失敗的 5 秒
    } });
    try { onChange(backend.state()); } catch (_) { /* */ }
    // 切換第一天:雲端空的、這台裝置有病例 → 問一句要不要上傳(見 renderSeedPrompt 的三條安全規則)
    if (opts.seedPrompt !== false) { try { renderSeedPrompt(backend, opts.onSeed); } catch (_) { /* 上傳提示壞掉不能害 app 起不來 */ } }
    // 每 10 秒 ping 一次更新徽章(投影狀態 / 別台裝置的 revision / 登入是否過期);不碰鏡像內容。
    try {
      if (global.setInterval && global.document) {
        const check = () => {
          if (global.document.hidden) return;
          const r = transport("GET", API + "/ping");
          let j = null;
          try { j = JSON.parse(r.text); } catch (_) { j = null; }
          if (r.status !== 200) {
            if (j && j.service === MARKER && (r.status === 401 || r.status === 503)) { backend.setInfo({ authLost: true }); onChange(backend.state()); }
            return;
          }
          if (!j || j.service !== MARKER) {
            // 200 但不是我們的 JSON = 被 Access 轉去登入頁(登入過期)。先亮紅徽章;下一次寫入會被 parseWriteAck 擋下。
            backend.setInfo({ authLost: true }); onChange(backend.state());
            return;
          }
          backend.setInfo({ authLost: false, email: j.email !== undefined ? j.email : backend.state().email });
          if (vault && vault.report().unsaved) vault.retry();   // 剛才斷線或拿不到鑰匙:連上就補寫
          const st = backend.state();
          st.projection = j.projection || st.projection;
          if (Number.isSafeInteger(j.revision) && j.revision !== st.revision) backend.markStale();
          onChange(st);
        };
        const t = global.setInterval(check, 10000);
        if (t && t.unref) t.unref();
        // 切回這一頁、按上一頁叫回凍結的整頁:馬上查,不要讓過期的病例再露 10 秒
        global.document.addEventListener("visibilitychange", check);
        global.addEventListener("pageshow", (e) => { if (e.persisted) check(); });
      }
    } catch (_) { /* */ }
    return { installed: true, revision: backend.state().revision, db: ping.db, backend: ping.backend || "sqlite", email: ping.email || null };
  }

  global.AcuTingClinicalSqliteBackend = { install, makeBackend, poisonBackend, clearToken, renderBadge, renderPassphrasePrompt, renderSetupPrompt, renderSeedPrompt, localBookSummary, MARKER, API, CONFLICT_BACKUP_KEY, TOKEN_KEY, SEED_ID, CLINICAL_WORKSPACES };

  // 瀏覽器裡自動安裝(script 是 defer,store 已在前面載好)。Node 測試環境只匯出,不自動跑。
  if (global.document && global.XMLHttpRequest && global.location) {
    try { install(); }
    catch (e) {
      // install 內部已把「服務存在之後」的失敗全收成毒丸;會走到這裡只剩探測階段本身炸掉
      // (例如瀏覽器擋同步 XHR)。宣告了雲端的部署**不准**因此退回 localStorage(那是兩本簿子的入口);
      // 沒宣告的(本機服務情境)才維持 localStorage 並在 console 說一聲。
      const msg = String((e && e.message) || e);
      let declared = false;
      try { declared = !!global.document.querySelector('meta[name="acuting-clinical-backend"]'); } catch (_) { declared = false; }
      if (declared && global.AcuTingDraftVault) global.AcuTingDraftVault.seal(null);
      if (declared && global.AcuTingClinicalStore) {
        const poison = poisonBackend("雲端病例連接器啟動失敗(" + msg + ")—— 唯讀保護。重新整理;若持續,把這段貼給 Claude。");
        global.AcuTingClinicalStore.setBackend(poison);
        global.AcuTingClinicalBackend = poison;
        try { renderBadge(poison.state()); } catch (_) { /* */ }
      } else {
        try { console.error("clinical-sqlite-backend: 探測失敗,維持 localStorage:", msg); } catch (_) { /* */ }
      }
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
