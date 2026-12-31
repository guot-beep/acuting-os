/* draft-vault-ui.js — 草稿的三個畫面(PRIV-02,Ting 2026-12-29 核准):
 *   1. 打到一半登入過期:表單上方一條,按了就地登入,不重新載入。
 *   2. 登出(左下徽章的按鈕):有草稿先問 回去存 / 鎖著保留 / 丟掉。
 *   3. 病例類頁面頂端的提醒:快到或超過 30 天的草稿、打不開的、別人的。到期也要她按過才刪。
 *   4. 登出或過期:筆記、學習佇列、知識缺口的本機明文副本清掉,沒同步的留著並說有幾筆(規則在 js/cloud-mirror.js)。
 *   5. 登入過期:病例蓋起來,只留「輸入通行碼」;登入後原樣掀開(STAB-02 G1,Ting 2026-12-31「好」)。只是看不到,不清記憶體、不重新載入,打到一半的字不會丟。
 * 存與加密在 js/draft-vault.js,這裡只有畫面。只在按鈕按下去之後才用到 app.js 的函式。 */
(function (global) {
  "use strict";
  const d = global.document, V = global.AcuTingDraftVault;
  if (!d || !V) return;
  const B = () => global.AcuTingClinicalSqliteBackend;
  const LOGOUT_KEY = "acuting-logout-at", NOTICE_ID = "acuting-draft-notice", AUTH_BAR = "data-auth-bar";
  const CASE = V.LEGACY_KEYS[0];
  const tr = (zh, en) => { try { return global.localStorage.getItem("acuting-content-mode-v1") === "english" ? en : zh; } catch (_) { return zh; } };
  const el = (tag, text, attrs) => { const e = d.createElement(tag); if (text) e.textContent = text; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
  const button = (text, act, cls) => { const b = el("button", text, { type: "button", class: cls || "ghost" }); b.addEventListener("click", act); return b; };

  const CM = global.AcuTingCloudMirror, M = CM && CM.trimAll ? CM : {   // 部署當下可能配到快取的舊版:少清一次,不能整頁壞掉
     signedOut: () => false, leftAll: () => ({ count: 0, unreadable: 0 }), trimAll() {}, syncAll() { return this.leftAll(); } };
  const leftText = (r) => [
    r.count && tr(`有 ${r.count} 筆筆記或學習紀錄還沒存到雲端,先留在這台裝置(沒加密)。登入後會自動補上去。`, `${r.count} note${r.count > 1 ? "s or learning entries have" : " or learning entry has"} not reached the cloud. Kept on this device, unencrypted, and uploaded after you sign in.`),
    r.unreadable && tr(`有 ${r.unreadable} 份筆記或學習紀錄的本機副本讀不懂,沒有清掉。`, `${r.unreadable} local cop${r.unreadable > 1 ? "ies" : "y"} of notes or learning entries could not be read and ${r.unreadable > 1 ? "were" : "was"} not cleared.`),
  ].filter(Boolean);

  /* ---------- 1. 登入過期 ---------- */
  const CASE_DIALOGS = ["caseDialog", "soapDialog", "avsCheckoutDialog", "agentExposureDialog", "environmentalExposureDialog"].map((id) => `#${id}[open]`);
  function showAuthBar() { d.querySelectorAll(CASE_DIALOGS.join()).forEach(addAuthBar); }
  function addAuthBar(open) {
    if (open.querySelector(`[${AUTH_BAR}]`)) return;
    const bar = el("div", "", { [AUTH_BAR]: "", class: "draft-banner draft-banner-error draft-auth-bar", role: "alert" });
    bar.append(el("span", tr("登入過期了,病例先蓋起來,現在存不進去。字都還在,先不要關掉或重新整理,輸入通行碼就能繼續。", "Your sign-in has expired, so cases are covered and saving is paused. Your text is still here. Do not close or refresh; enter the passcode to carry on.")),
      button(tr("輸入通行碼", "Enter passcode"), () => global.AcuTingClinicalBackend.signIn()));
    open.prepend(bar);
  }
  const hideAuthBar = () => d.querySelectorAll(`[${AUTH_BAR}]`).forEach((x) => x.remove());
  const COVER_ID = "acuting-expired-cover", COVERED = "data-auth-covered";
  let wasIn = null, wasY = 0, coveredAt = "";                             // 蓋起來之前游標在哪一欄、捲到哪裡
  function cover() {
    if (!d.body.hasAttribute(COVERED)) { wasIn = d.activeElement; wasY = global.scrollY; coveredAt = global.location.hash; }
    d.body.setAttribute(COVERED, "");
    showAuthBar();
    const old = d.getElementById(COVER_ID), box = el("section", "", { id: COVER_ID, role: "alert" });
    box.append(el("strong", tr("登入過期了,病例先蓋起來", "Your sign-in has expired, so cases are covered")),
      el("p", tr("內容都還在。輸入通行碼就會回到剛才的地方。", "Nothing was lost. Enter the passcode to return to where you were.")),
      button(tr("輸入通行碼", "Enter passcode"), () => global.AcuTingClinicalBackend.signIn(), "primary"));
    if (old) old.replaceWith(box); else d.body.append(box);
  }
  function uncover() {
    if (!d.body.hasAttribute(COVERED)) return;
    d.body.removeAttribute(COVERED); hideAuthBar();
    const box = d.getElementById(COVER_ID); if (box) box.remove();
    if (wasIn && wasIn !== d.body && wasIn.isConnected) wasIn.focus({ preventScroll: true });
    if (global.location.hash === coveredAt) global.scrollTo(0, wasY);
    wasIn = null;
  }
  // 蓋著的時候才打開的表單(例如按 ＋):也要有登入那一條,不然是一片空白
  if (global.MutationObserver) new global.MutationObserver(() => { if (d.body.hasAttribute(COVERED)) showAuthBar(); }).observe(d.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
  d.addEventListener("acuting:auth-lost", () => { cover(); M.trimAll(); renderNotice(); });
  d.addEventListener("acuting:auth-ok", () => { uncover(); M.syncAll(); renderNotice(); });

  /* ---------- 2. 登出 ---------- */
  function leave() {
    B().clearToken();
    M.trimAll();
    try { global.localStorage.setItem(LOGOUT_KEY, String(Date.now())); } catch (_) { /* 別的分頁就自己等到過期 */ }
    for (const f of d.forms) f.reset();                    // 瀏覽器重新載入時會把表單內容填回來
    V.lock();
    global.location.reload();
  }
  async function signOut() {
    await V.retry();
    const r = V.report(), left = leftText(M.syncAll());      // 還登入著:先把待補的推上去,推不上去的才留
    if (!r.own.length) { if (global.confirm([...left, ""].join("\n\n") + tr("登出這台裝置?下次開病例要再輸入通行碼。", "Sign out on this device? You will need the passcode to open cases again."))) leave(); return; }
    const box = el("dialog", "", { class: "draft-signout", "aria-labelledby": "draftSignoutTitle" });
    const close = () => { box.close(); box.remove(); };
    const n = r.own.length;
    box.append(el("h2", tr(`還有 ${n} 份草稿沒存完`, `${n} unsaved draft${n > 1 ? "s" : ""}`), { id: "draftSignoutTitle" }));
    left.forEach((x) => box.append(el("p", x)));
    if (r.unsaved) box.append(el("p", tr(`其中 ${r.unsaved} 份還沒備份成功,現在登出就會不見。`, `${r.unsaved} could not be backed up and will be lost if you sign out now.`), { class: "draft-warn" }));
    box.append(button(tr("先不登出,回去存", `Stay and finish ${n > 1 ? "them" : "it"}`), () => { close(); showAll = true; renderNotice(true); }, "primary"));
    if (!r.unsaved) box.append(button(tr("鎖著保留,登出", `Keep ${n > 1 ? "them" : "it"} locked and sign out`), () => { close(); leave(); }));
    box.append(button(tr(`丟掉這 ${n} 份,登出`, `Delete ${n > 1 ? "them" : "it"} and sign out`), () => {
      if (!global.confirm(tr(`確定丟掉 ${n} 份草稿?丟掉就找不回來。`, `Delete ${n} draft${n > 1 ? "s" : ""}? This cannot be undone.`))) return;
      r.own.forEach((x) => V.remove(x.kind, x.context)); close(); leave();
    }, "ghost danger"));
    box.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
    d.body.append(box);
    box.showModal();
  }
  // 別的分頁按了登出:這裡也鎖。還有沒備份成功的字就不重新載入,留在畫面上。
  global.addEventListener("storage", async (e) => {
    if (e.key !== LOGOUT_KEY) return;
    await V.retry();
    if (V.report().unsaved) {
      const b = global.AcuTingClinicalBackend;
      if (b && b.setInfo) { b.setInfo({ authLost: true }); B().renderBadge(b.state()); }   // 照過期處理:蓋起來、請她輸入通行碼
      return;
    }
    for (const f of d.forms) f.reset();
    V.lock(); global.location.reload();
  });

  /* ---------- 3. 提醒 ---------- */
  let showAll = false;
  function titleOf(x) {
    const [caseId, noteId] = x.kind === CASE ? [x.context] : x.context.split(":");
    const kase = clinicalCases.find((c) => c.id === caseId);
    const typed = String((x.draft.fields.caseTitle || [])[0] || "").trim();
    if (x.kind === CASE) return { name: caseId === "new" ? typed || tr("新病例", "New case") : (kase && kase.caseTitle) || typed || tr("病例", "Case"), open: caseId === "new" ? () => openCaseEditor() : kase && (() => openCaseEditor(kase)) };
    const note = kase && kase.soapNotes.find((s) => s.id === noteId);
    return { name: `SOAP · ${(kase && kase.caseTitle) || tr("病例已經不在", "case no longer exists")}`,
      open: kase && (noteId === "new" || note) && (() => { selectedCaseId = caseId; renderClinicalCases(); openSoapEditor(note || null); }) };
  }
  const when = (x) => {
    const at = new Date(x.at), day = Number.isNaN(at.getTime()) ? "" : at.toLocaleString();
    return `${day} · ${x.daysLeft > 0 ? tr(`還有 ${x.daysLeft} 天到期`, `${x.daysLeft} day${x.daysLeft > 1 ? "s" : ""} left`) : tr(`已超過 ${V.KEEP_DAYS} 天`, `older than ${V.KEEP_DAYS} days`)}`;
  };
  const discard = (x) => () => { if (global.confirm(tr("刪掉這份草稿?刪掉就找不回來。", "Delete this draft? This cannot be undone."))) V.discard(x.id); };
  function row(x) {
    const li = el("li"), t = titleOf(x);
    li.append(el("span", `${t.name} · ${when(x)}`));
    if (t.open) li.append(button(tr("打開", "Open"), t.open));
    else {                                                   // 病例已刪:沒有表單可以還原,至少讓她看得到、抄得走
      const more = el("details"); more.append(el("summary", tr("看內容", "Show text")));
      more.append(el("pre", Object.entries(x.draft.fields).filter(([k, v]) => !k.startsWith("__") && v.some((s) => s.trim())).map(([k, v]) => `${k}: ${v.join(", ")}`).join("\n")));
      li.append(more);
    }
    if (x.id) li.append(button(tr(`再留 ${V.KEEP_DAYS} 天`, `Keep ${V.KEEP_DAYS} more days`), () => V.keep(x.id)), button(tr("刪掉", "Delete"), discard(x)));
    return li;
  }
  function renderNotice(focus) {
    const r = V.report(), old = d.getElementById(NOTICE_ID);
    const own = r.own.filter((x) => showAll || x.daysLeft <= V.WARN_DAYS).sort((a, b) => a.daysLeft - b.daysLeft);
    const left = M.signedOut() ? leftText(M.leftAll()) : [];
    if (!own.length && !r.unreadable.length && !r.others && !r.plainLeft && !left.length) { showAll = false; if (old) old.remove(); return; }
    const main = d.querySelector("main");
    if (!main || typeof clinicalCases === "undefined") return;
    const box = el("section", "", { id: NOTICE_ID, "aria-label": tr("還沒存到雲端的內容", "Not yet saved to the cloud"), tabindex: "-1" });
    const list = el("ul");
    if (own.length) box.append(el("strong", showAll ? tr("沒存完的草稿", "Unsaved drafts") : tr(`有 ${own.length} 份草稿快到期或已過期。不會自動刪,由你決定。`, `${own.length} draft${own.length > 1 ? "s are" : " is"} near or past the ${V.KEEP_DAYS}-day limit. Nothing is deleted unless you choose to.`)));
    own.forEach((x) => list.append(row(x)));
    r.unreadable.forEach((x) => {
      const li = el("li"); li.append(el("span", `${tr("有一份草稿打不開", "One draft cannot be opened")} · ${when(x)}`), button(tr("刪掉", "Delete"), discard(x))); list.append(li);
    });
    if (r.others) list.append(el("li", tr(`有另一位使用者的 ${r.others} 份草稿,這裡打不開。`, `${r.others} draft${r.others > 1 ? "s belong" : " belongs"} to another user and cannot be opened here.`)));
    if (r.plainLeft) list.append(el("li", tr("有舊草稿還沒加密成功,可能是這台裝置空間不夠。內容還在。", "Some older drafts could not be encrypted, possibly because this device is out of space. They are still here.")));
    left.forEach((x) => list.append(el("li", x)));
    box.append(list);
    if (old) old.replaceWith(box); else main.prepend(box);
    if (focus) { if (!B().CLINICAL_WORKSPACES.includes(d.body.dataset.activeWs)) global.location.hash = "#ws/cases"; box.scrollIntoView({ block: "center" }); box.focus({ preventScroll: true }); }
  }
  const css = el("style", `#${NOTICE_ID}{display:none}` + B().CLINICAL_WORKSPACES.map((w) => `body[data-active-ws="${w}"] #${NOTICE_ID}`).join(",") +
    `{display:block;margin:0 0 16px;padding:12px 16px;border:1px solid #d97706;border-radius:12px;background:#fffbeb;color:#451a03}
    #${NOTICE_ID} ul{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:8px}
    #${NOTICE_ID} li{display:flex;flex-wrap:wrap;gap:8px;align-items:center;overflow-wrap:anywhere}
    #${NOTICE_ID} li>span{flex:1 1 220px}
    #${NOTICE_ID} details{flex:1 1 100%;order:9} #${NOTICE_ID} pre{white-space:pre-wrap;margin:6px 0 0;font:inherit}
    #${NOTICE_ID} button{min-height:44px;width:auto;padding:6px 14px}
    .draft-banner[hidden]{display:none}
    .draft-auth-bar{position:sticky;top:0;z-index:5}
    .draft-auth-bar button{min-height:44px;width:auto}
    dialog.draft-signout{max-width:420px;width:calc(100vw - 40px);box-sizing:border-box;padding:22px 20px;border:0;border-radius:14px;color:#0f172a;background:#fff}
    dialog.draft-signout::backdrop{background:rgba(15,23,42,.7)}
    dialog.draft-signout h2{margin:0 0 12px;font-size:19px} dialog.draft-signout .draft-warn{color:#b91c1c}
    dialog.draft-signout button{display:block;width:100%;min-height:44px;margin-top:8px}`);
  /* 蓋起來:病例類頁面和學習佇列整頁看不到;其他頁是公開的知識庫,只藏裡面帶到病例的那幾塊。用 visibility 不用 display:版面與捲動位置不動。 */
  const on = `body[${COVERED}]`, pages = [...B().CLINICAL_WORKSPACES, "learn"].map((w) => `[data-active-ws="${w}"]`).join();
  const dialogs = `${on} :is(${CASE_DIALOGS.join()}) > :not([${AUTH_BAR}])`;
  const hidden = [`${on}:is(${pages}) main > *`, `${on} dialog.old-casebook > *`, dialogs]
    .concat([".k-my-cases", ".k-case-count", ".k-case-list", ".home-tile--today", ".home-tile--continue", ".home-tile--backup", '.gr-item[data-kind="case"]'].map((x) => `${on} ${x}`));
  css.textContent += `
    ${hidden.map((x) => `${x},${x} *`).join()}{visibility:hidden!important}
    ${dialogs} .draft-banner-error:not([hidden]),${dialogs} .draft-banner-error:not([hidden]) *{visibility:visible!important}
    ${on} :is(.backup-reminder-banner,.rx-review-banner){display:none!important}
    #${COVER_ID}{display:none;position:fixed;z-index:80;left:50%;top:50%;transform:translate(-50%,-50%);box-sizing:border-box;width:min(420px,calc(100vw - 40px));padding:22px 20px;border-radius:14px;background:#fff;color:#0f172a;box-shadow:0 12px 40px rgba(15,23,42,.25);text-align:center}
    ${on}:is(${pages}) #${COVER_ID}{display:block}
    #${COVER_ID} strong{font-size:18px} #${COVER_ID} p{margin:8px 0 14px} #${COVER_ID} button{width:100%;min-height:44px}`;
  d.head.append(css);

  global.AcuTingDraftUI = { signOut, renderNotice };
  V.onChange(() => renderNotice());
  d.addEventListener("acuting:note-saved", () => renderNotice());
  d.addEventListener("acuting:content-mode", () => { renderNotice(); if (d.body.hasAttribute(COVERED)) { hideAuthBar(); cover(); } });
  // app.js 在這支之後才載入:病例讀好了再畫;徽章比這支早畫,補上登出按鈕
  d.addEventListener("DOMContentLoaded", () => {
    if (M.signedOut()) M.trimAll(); else if (M.leftAll().count) M.syncAll();
    renderNotice();
    const st = global.AcuTingClinicalBackend && global.AcuTingClinicalBackend.state();
    if (st && st.kind === "sqlite") B().renderBadge(st);   // 鎖著時徽章是「輸入通行碼」,不要洗掉
  });
})(window);
