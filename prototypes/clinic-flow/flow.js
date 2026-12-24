/* 精簡流程原型(C11 T5)。只有練習站的 ?flow=short 會載入;正式的 index.html 沒有它。
 * 全部走原本的函式與按鈕:結帳視窗、定稿、確認視窗、寫入前的備份都還在,一個都沒跳過。
 * 改的只有「在哪裡按」和「先看到什麼」:
 *   1. 當日紀錄旁邊直接「結帳」,做完留在診前單
 *   2. 「定稿並列印」一顆(確認視窗照跳)
 *   3. 定稿存好後,這一位自動打勾完成(可以自己取消)
 *   4. 當天沒排人 → 貼上排程直接攤開,貼上就出預覽(加入仍要自己按)
 *   5. 診前單上直接「匯入就診交接」
 *   6. 上次交代的追問移到病例重點下面(原本在最下面) */
(() => {
  "use strict";
  const app = document.querySelector("#preshiftApp");
  const dialog = document.querySelector("#avsCheckoutDialog");
  if (!app || !dialog) return;
  const t = (zh, en) => document.body.dataset.contentMode === "english" ? en : zh;
  const button = (zh, en, act, cls = "") => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.dataset.flow = "1"; b.textContent = t(zh, en); b.addEventListener("click", act); return b; };
  let entryId = "";   // 從診前單開的結帳是哪一位;從病例頁開的不管

  const finalized = () => { const { kase, note } = avsCheckoutContext(); return !!(kase && note && AcuTingAVS.latestFinalized(note.avsSnapshots || [])); };
  function checkout(card, edit) {
    entryId = card.dataset.psEntry;
    selectedCaseId = edit.dataset.psCase;   // 結帳視窗認「目前選取的病例」;不換頁
    openAvsCheckout(edit.dataset.psEditVisit);
  }
  function tick() {
    const box = entryId && app.querySelector(`[data-ps-done="${CSS.escape(entryId)}"]`);
    if (box && !box.checked) box.click();
  }
  // 定稿成功的判準是「病例裡真的有定稿版本」,不是「按過按鈕」。取消確認或存檔失敗 → 不列印、不打勾。
  function finalizeAndPrint() {
    document.querySelector("#avsFinalizeBtn").click();
    const print = document.querySelector("#avsCheckoutBody [data-avs-print]");
    if (print && finalized()) print.click();
  }

  function decorate() {
    for (const edit of app.querySelectorAll("[data-ps-edit-visit]")) {
      if (edit.nextElementSibling?.dataset.flow) continue;
      const card = edit.closest("[data-ps-entry]");
      edit.after(button("結帳 · Checkout", "Checkout", () => checkout(card, edit)));
    }
    for (const card of app.querySelectorAll(".ps-card")) {
      const follow = card.querySelector(".cb-followup"), core = card.querySelector(".cb-tcm-core");
      if (follow && core && follow.nextElementSibling !== core) core.before(follow);
    }
    const manage = app.querySelector(".ps-manage"), area = app.querySelector("#psImpText");
    if (manage && area && !area.dataset.flow) {
      area.dataset.flow = "1";
      if (!app.querySelector("[data-ps-entry]")) { const box = area.closest("details"); box.open = true; manage.before(box); }
      area.addEventListener("paste", () => setTimeout(() => app.querySelector("#psImpPreview")?.click(), 0));
    }
    if (manage && !app.querySelector("[data-flow-import]")) {
      const b = button("匯入就診交接", "Import visits", () => {
        const file = document.querySelector("#importHandoffFile");
        file.addEventListener("change", () => { location.hash = "#ws/cases"; }, { once: true });   // 預覽畫面在病例頁
        file.click();
      }, "ghost");
      b.dataset.flowImport = "1"; manage.before(b);
    }
  }
  function decorateCheckout() {
    const fin = document.querySelector("#avsFinalizeBtn");
    if (fin && !fin.nextElementSibling?.dataset.flow) { fin.classList.add("ghost"); fin.after(button("定稿並列印 Finalize & print", "Finalize & print", finalizeAndPrint)); }
    if (dialog.open && entryId && finalized() && !avsWorkingDraft) tick();
  }
  new MutationObserver(decorate).observe(app, { childList: true, subtree: true });
  new MutationObserver(decorateCheckout).observe(document.querySelector("#avsCheckoutBody"), { childList: true });
  dialog.addEventListener("close", () => {
    const card = entryId && app.querySelector(`[data-ps-entry="${CSS.escape(entryId)}"]`);
    entryId = "";
    card?.querySelector("[data-ps-done]")?.focus();
  });
  decorate();
})();
