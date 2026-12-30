/* supplement-card.js — 補充劑小卡(唯讀)。搜尋找到補充劑之後要有東西可開(2026-12-29,SOL 派工 CLAUDE-ARCH-NEXT-01)。
 * 只印有出處的安全提醒、常見劑型與來源;**不印劑量**(卡片全數是骨架,劑量沒經過審核),並直說劑量在這裡沒有顯示。
 * 沒有中文的提醒照印英文並標明,不留空、不代譯。render 是純函式,scripts/test-unified-search.js 會跑。 */
(function (global) {
  "use strict";
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const link = (s) => !s ? "" : /^https:\/\//.test(s.url || "")
    ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name || s.url)}</a>` : esc(s.name || "");
  /** t(zh, en) = app.js 的 modeText;english = 是不是英文模式。 */
  function render(r, t, english) {
    const name = english ? r.name_en || r.name_zh : [r.name_zh, r.name_en].filter(Boolean).join(" · ");
    const forms = (!english && r.common_forms_zh && r.common_forms_zh.length ? r.common_forms_zh : r.common_forms_en) || [];
    const notes = (r.key_safety_notes || []).map((n) => {
      const text = english ? n.note_en || n.note_zh : n.note_zh || n.note_en;
      const untranslated = !english && !n.note_zh ? ` <small>${esc(t("(原文英文,尚無中文)", ""))}</small>` : "";
      return `<li>${esc(text)}${untranslated} <small>${link(n.source)}</small></li>`;
    }).join("");
    return `<form method="dialog"><button>${esc(t("返回", "Back"))}</button></form>
      <h2>${esc(name)}</h2>
      <p><strong>${esc(t("骨架卡,內容尚未經臨床審核。", "Skeleton card. Content has not been clinically reviewed."))}</strong></p>
      <h3>${esc(t("安全提醒", "Safety notes"))}</h3>
      <div class="kv-alert">${notes ? `<ul>${notes}</ul>` : esc(t("這張卡沒有安全提醒資料,不代表安全。", "No safety notes are recorded on this card. This does not mean it is safe."))}</div>
      <h3>${esc(t("常見劑型", "Common forms"))}</h3><p>${esc(forms.join(" · ") || "—")}</p>
      <p>${esc(t("劑量尚未審核,這裡不顯示。", "Dosage has not been reviewed and is not shown here."))}</p>
      <small>${esc(r.review_status || "")} · ${esc(r.id)}</small>`;
  }
  function open(id, t, english) {
    const r = ((((global.ACUTING_KNOWLEDGE || {}).supplementRecords) || {}).records || []).find((x) => x.id === id);
    if (!r) return false;
    const dialog = document.createElement("dialog");
    dialog.className = "kv-exam";
    dialog.setAttribute("aria-label", english ? r.name_en : r.name_zh || r.name_en);
    dialog.innerHTML = render(r, t, english);
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.showModal();
    return true;
  }
  const api = { render, open };
  global.AcuTingSupplementCard = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
