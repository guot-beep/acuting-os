/**
 * router.js — workspace switcher for AcuTing OS.
 *
 * The page is organized into workspaces via section[data-workspace]:
 *   home | lookup | cases | patients | quality | sources | learn
 *
 * Rules:
 * - #ws/<name>            → activate that workspace, scroll to top.
 * - #point/<CODE>         → activate lookup (app.js renders the detail).
 * - #<sectionId>          → activate the workspace containing that element,
 *                           then scroll it into view (keeps all old anchors,
 *                           library cards, and quicknav links working).
 * - no hash               → home.
 *
 * This file deliberately does not touch app.js internals.
 */
(function () {
  // symptom 是白名單制的 —— 不在這個陣列裡的 hash 會被導回 home,所以新增
  // workspace 一定要同時改這裡,否則 section 與 nav 都在、點了卻回首頁。
  const WORKSPACES = ["home", "acu", "channels", "formula", "herb", "pharm", "symptom", "condition", "comparison", "preshift", "cases", "patients", "herbinv", "outreach", "journal", "study", "learn", "quality", "sources"];
  const DEFAULT_WS = "home";
  const sections = Array.from(document.querySelectorAll("section[data-workspace]"));
  const navLinks = Array.from(document.querySelectorAll(".workspace-nav a[data-ws]"));

  let activeWs = null;

  function activate(ws) {
    if (!WORKSPACES.includes(ws)) ws = DEFAULT_WS;
    if (ws === activeWs) return;
    activeWs = ws;
    document.body.setAttribute("data-active-ws", ws);
    sections.forEach((el) => {
      const show = el.getAttribute("data-workspace") === ws;
      el.hidden = !show;
      // A section can be wrapped in a collapsible module drawer; the drawer
      // belongs to whatever workspace its section does, so hide/show it too.
      const drawer = el.closest("details.module-drawer");
      if (drawer) drawer.hidden = !show;
    });
    navLinks.forEach((a) => {
      a.classList.toggle("active", a.getAttribute("data-ws") === ws);
    });
    // a11y (2026-08-23): hashchange 後鍵盤/讀屏焦點仍停在舊的導覽連結上,
    // 使用者會「看到」新內容但 Tab 起點還在別處。把焦點帶到新 workspace 的
    // 第一個標題;tabindex=-1 讓標題可程式聚焦但不進 Tab 順序,
    // preventScroll 保留既有的捲動行為不被 focus 搶走。
    const heading = document.querySelector(`section[data-workspace="${ws}"] h2, section[data-workspace="${ws}"] h1`);
    if (heading) {
      if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
      try { heading.focus({ preventScroll: true }); } catch (e) { /* focus 失敗不致命 */ }
    }
  }

  function workspaceForElement(el) {
    const host = el.closest("section[data-workspace]");
    return host ? host.getAttribute("data-workspace") : null;
  }

  // Anchors (home library chips, quicknav links, related-point jumps) may point
  // at content that now lives inside a collapsed drawer. Open every drawer
  // ancestor so the target is actually visible after we scroll to it.
  function openDrawersFor(el) {
    let d = el.closest("details.module-drawer");
    while (d) {
      d.open = true;
      d = d.parentElement ? d.parentElement.closest("details.module-drawer") : null;
    }
  }

  function route() {
    const hash = window.location.hash || "";

    if (hash.startsWith("#ws/")) {
      activate(hash.slice(4));
      window.scrollTo({ top: 0 });
      return;
    }
    if (hash.startsWith("#point/")) {
      activate("acu");
      requestAnimationFrame(() => {
        const detail = document.getElementById("detailCard");
        if (detail) detail.scrollIntoView({ block: "start" });
      });
      return;
    }
    if (hash.length > 1) {
      const id = decodeURIComponent(hash.slice(1));
      const target = document.getElementById(id);
      if (target) {
        const ws = workspaceForElement(target) || activeWs || DEFAULT_WS;
        activate(ws);
        openDrawersFor(target);
        requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
        return;
      }
    }
    activate(DEFAULT_WS);
  }

  window.addEventListener("hashchange", route);
  // Re-click on the already-active nav item should still scroll to top.
  navLinks.forEach((a) =>
    a.addEventListener("click", () => {
      if (a.classList.contains("active")) window.scrollTo({ top: 0 });
    })
  );

  // --- Slide-out navigation panel (the top-right ☰ menu) ---------------
  const navToggle = document.getElementById("navToggle");
  const navPanel = document.getElementById("navPanel");
  const navScrim = document.getElementById("navScrim");
  const navClose = document.getElementById("navClose");

  function setNav(open) {
    document.body.classList.toggle("nav-open", open);
    if (navToggle) navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (navToggle) navToggle.addEventListener("click", () => setNav(!document.body.classList.contains("nav-open")));
  if (navClose) navClose.addEventListener("click", () => setNav(false));
  if (navScrim) navScrim.addEventListener("click", () => setNav(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("nav-open")) setNav(false);
  });
  // Any navigation click inside the panel closes it (the hash change routes).
  if (navPanel) {
    navPanel.addEventListener("click", (e) => {
      if (e.target.closest("a")) setNav(false);
    });
  }

  // --- Floating action buttons (touch-friendly) ------------------------
  const fabMenu = document.getElementById("fabMenu");
  const fabSearch = document.getElementById("fabSearch");
  const fabHistory = document.getElementById("fabHistory");
  if (fabMenu) fabMenu.addEventListener("click", () => setNav(true));
  if (fabSearch) {
    fabSearch.addEventListener("click", () => {
      if (window.location.hash !== "#ws/home") window.location.hash = "#ws/home";
      requestAnimationFrame(() => {
        const box = document.getElementById("homeSearch");
        if (box) { box.scrollIntoView({ block: "center" }); box.focus(); }
      });
    });
  }
  if (fabHistory) fabHistory.addEventListener("click", () => window.history.back());
  // D13(Ting 2026-09-09 選 a):375×812 手機上病例入口在 offsetTop 4,166,要滑 4.4 個螢幕;
  // FAB 群加一顆「新增病例」—— 切到病例 workspace,再按既有的 #newCaseBtn(唯一的新增入口,
  // 唯讀保護 / 通行碼那些守門都在它後面,這裡不另開路)。
  const fabNewCase = document.getElementById("fabNewCase");
  if (fabNewCase) {
    fabNewCase.addEventListener("click", () => {
      if (window.location.hash !== "#ws/cases") window.location.hash = "#ws/cases";
      // setTimeout 而不是 requestAnimationFrame:背景分頁 / 隱藏視窗不跑 rAF,按了就沒反應;
      // hashchange 是一個 task,排在它後面的 timer 一定看得到 router 已切好的 workspace。
      setTimeout(() => {
        const btn = document.getElementById("newCaseBtn");
        if (btn) { btn.scrollIntoView({ block: "center" }); btn.click(); }
      }, 60);
    });
  }

  route();
})();

// Late-rendered workspace chrome outside the data-mode-* templates. Keep form
// nodes and listeners intact. Never match a translation against record bodies.
(function workspaceLanguage() {
  const labels = {
    "需要補貨 · 依可用量": "Reorder · based on available stock",
    "已過期 · 不扣用": "Expired · excluded from usage",
    "手動補貨點優先。自動門檻依日均用量與備貨天數計算。": "Manual reorder points take precedence. Automatic thresholds use average daily usage and lead time.",
    "方劑 + 單味": "Formulas and single herbs",
    "單味藥": "Single herbs",
    "所有購買地": "All suppliers",
    "台灣帶回": "Taiwan",
    "加拿大": "Canada",
    "百家中藥行": "Bai Jia Herbal Shop",
    "美國網購": "US online",
    "其他": "Other",
    "尚未有病人。": "No patients yet.",
    "先在「病例 Cases」建立第一筆病例。": "Create the first record in Cases.",
    "選一位病人查看跨病例總覽（頭卡、Case 清單、警訊聚合、用藥總帳）。": "Select a patient to see the profile, cases, safety flags and medication ledger.",
    "★ 價值": "★ Teaching value",
    "★ 重要教學": "★ Key teaching case",
    "✨ 明顯療效": "✨ Marked improvement",
    "☆ 一般": "☆ Routine",
    "未標(再按一次已選的那顆 = 取消)": "Unmarked. Select the active tag again to clear it.",
    "🌙 進度": "🌙 Progress",
    "🌑 初診": "🌑 First visit",
    "🌓 治療中": "🌓 In treatment",
    "🌙 待追蹤": "🌙 Follow-up due",
    "🌕 結案": "🌕 Closed",
    "未確認 —— 不顯示月亮": "Unconfirmed · no moon indicator",
    "情境": "Context",
    "無": "None",
    "編輯標籤": "Edit tags",
    "Edit profile · 編輯資料": "Edit profile",
    "結帳 Checkout": "Checkout",
    "舌質 Tongue body": "Tongue body", "舌苔 Coating": "Coating", "脈象 Pulse": "Pulse", "留針 Retention": "Retention", "進針數 Needles": "Needles",
    "醫囑 Advice": "Advice", "下次追蹤 Follow-up": "Follow-up", "HPI · 現病史": "HPI", "PMH · 既往史": "PMH", "Goals · 就診目標": "Goals",
    "用藥與補充劑 Meds & Supplements": "Meds & Supplements", "+ 新增 Add": "+ Add", "未結構化(intake 原文) Unstructured (from intake)": "Unstructured (from intake)",
    "上次治療 Last treatment": "Last treatment", "留針/手法": "Retention / technique", "效果維持": "Effect lasted", "醫囑": "Advice",
    "上次以來的不良事件": "Adverse events since last visit", "病人今日優先事項": "Patient's priority today", "病程泳道 Timeline": "Timeline", "已在今天名單 →": "On today's list →", "尚無就診": "No visits yet", "採用": "Use",
    "主觀 Subjective": "Subjective",
    "客觀 Objective": "Objective",
    "評估 Assessment": "Assessment",
    "計畫 Plan": "Plan",
    "手法 Modalities": "Modalities",
    "方藥 Formula / Herbs": "Formula / Herbs",
    "生命徵象 Vitals": "Vitals",
    "療效 Outcomes": "Outcomes",
    "證型 Pattern": "Pattern",
    "證型/病機記錄 Dx notes": "Diagnosis notes",
    "病機 Pathomechanism": "Pathomechanism",
    "治法 Tx principle": "Treatment principle",
    "鑑別考量 Differential": "Differential",
    "按語 Reflection": "Reflection",
    "用穴 Points": "Points",
    "轉介／督導問題 Referral": "Referral or supervisor question",
    "Visit Brief · 上次以來": "Visit brief · since last visit",
    "初診，沒有前次紀錄": "First visit. No prior record.",
    "CARE 2013 + STRICTA 2010(v0 對映,docs/CARE_READINESS_MAP_v0.md)": "CARE 2013 + STRICTA 2010 (v0 mapping, docs/CARE_READINESS_MAP_v0.md)",
    "產生草稿 Generate draft ⚠️ 含 PHI": "Generate draft ⚠️ Contains PHI",
    "下載一份含 PHI 的 .md 草稿(未去識別,下載前會再確認一次)": "Download a Markdown draft containing identifiable PHI. Confirmation required before download.",
    "草稿照錄病歷原文與精確日期,屬於 PHI export。檔名不含病例標題、檔內不含病人代碼,其餘照錄 —— 投稿前必須人工去識別。": "PHI export. The draft retains the original record and exact dates. The filename omits the case title and the file omits the patient code. All other details remain. Manually de-identify the draft before submission.",
    "○ 缺": "○ Missing",
    "△ 部分": "△ Partial",
    "Ask preceptor · 問醫師": "Ask preceptor",
    "全部資料點齊備 —— 可著手 CARE 草稿。": "All fields present. You can start a CARE draft.",
    "5a 基本資料": "5a Demographics",
    "5b 主訴": "5b Chief complaint",
    "5c 既往史": "5c Medical history",
    "5c 生活/心理社會": "5c Lifestyle and psychosocial history",
    "5c 目前用藥": "5c Current medications",
    "5d 過往治療": "5d Prior treatment",
    "6 客觀所見": "6 Objective findings",
    "7 Timeline(≥2 診)": "7 Timeline (≥2 visits)",
    "8c 診斷(西/中)": "8c Diagnosis (biomedical/TCM)",
    "8b 鑑別思路": "8b Differential reasoning",
    "9a 治療內容": "9a Treatment",
    "9b 方藥細節": "9b Formula and herb details",
    "9c 治療調整軌跡": "9c Treatment changes",
    "10a 結構化 outcome": "10a Structured outcomes",
    "10a 療效判定": "10a Response assessment",
    "10d 不良事件": "10d Adverse events",
    "12 病人視角": "12 Patient perspective",
    "13 發表同意": "13 Publication consent",
    "2a 進針數": "2a Needle count",
    "2c 深度": "2c Depth",
    "2d 得氣": "2d Deqi",
    "2e 刺激方式": "2e Stimulation",
    "2f 留針": "2f Retention",
    "2g 針具": "2g Needle type",
    "本機副本讀不懂,唯讀保護中": "Local copy unreadable. Read-only protection active.",
    "同步模組沒有載入,這次沒有存": "Sync unavailable. Changes were not saved.",
    "新增病例 New case": "New case",
    "編輯病例": "Edit case",
    "就診歷程": "Visit history",
    "EN + 繁中": "English + Traditional Chinese",
    "繁體中文": "Traditional Chinese",
    "這筆內容看過了嗎？": "Reviewed this record?",
    "這筆內容已標記": "Reviewed",
    "✓ 內容正確": "✓ Correct",
    "! 有問題": "! Report issue",
    "取消標記": "Clear review",
    "取消": "Cancel",
    "匯出審查結果": "Export reviews",
    "哪裡有問題？（會存進審查結果，之後照著改）": "Describe the issue for the review log.",
    "例如：組成缺一味、劑量怪怪的、這個主治不對…": "Describe the missing or incorrect information…",
    "記下來": "Save note",
    "雲端中醫 CloudTCM ↗": "CloudTCM ↗",
    "索引頁": "Index",
    "★ 考點": "★ Key point",
    "★★ 考試重點": "★★ High yield",
    "課件標記 ★ 考試重點 (board key point)": "Course mark ★ Board key point",
    "課件標記 ★★ 重點中的重點 (board high-yield)": "Course mark ★★ Board high yield",
    "相關穴道與常用配穴": "Related points and combinations",
    "沒有符合條件的穴位。可以調整搜尋，或新增一筆資料。": "No matching points. Adjust your search or add a record.",
    "待補": "Pending",
    "待補 / Content pending source review": "Content pending source review",
    "組成待補 / Composition pending": "Composition pending",
    "Wikimedia Commons 圖像 ↗": "Wikimedia Commons image ↗",
    "外部圖文只作藥材辨識與學習參考；同名藥、炮製品與混淆品仍須核對來源。": "External references are for study and identification. Verify sources for shared names, processed forms and lookalikes.",
    "工作區 Workspaces": "Workspaces",
    "主要工作區": "Main workspaces",
    "匯入穴位資料(不是病例;病例請到病例頁的「⋯ 更多 → 匯入病例」)": "Import point data only. To import cases, use Cases → More → Import cases.",
    "My Clinical Notes · 筆記進出": "Clinical notes transfer",
    "快速操作 Quick actions": "Quick actions",
    "搜尋 Search": "Search",
    "上一頁 Back": "Back",
    "選單 Menu": "Menu",
    "鑑別表格子 Comparison cells": "Comparison cells",
    "GB93 Candidate Links / 耳穴候選查證": "GB93 candidate links",
    "候選碼只用於查證，不是正式穴位資料。確認名稱、耳區、定位圖與來源後再升級為 index record。": "Candidate codes are for verification only. Verify the name, ear region, location diagram and source before indexing.",
    "代碼已確認": "Code confirmed",
    "中文名已確認": "Chinese name confirmed",
    "英文名/翻譯已補": "English name or translation supplied",
    "耳區已確認": "Ear region confirmed",
    "圖源 URL 已檢查": "Diagram URL checked",
    "臨床細節未查前維持 index_only": "Keep index_only until clinical details are verified",
    "正本在 SQLite;投影表在第一次存檔後建立": "SQLite is authoritative. Projection tables are created on first save.",
    "⛔ 病例服務無法使用 — 唯讀保護中(重新整理;持續的話把訊息貼給 Claude)": "⛔ Clinical service unavailable — read-only protection active. Refresh and report persistent errors.",
    "顯示代號": "Display code",
    "病人編號(還沒設顯示代號)": "Patient ID (no display code)",
    "病人編號(永久、系統用)": "Permanent system patient ID",
    "用穴": "Points used",
    "病例總覽": "Overview",
    "臨床學習": "Clinical learning",
    "心得": "Reflection",
    "Write reflection · 寫臨床心得": "Write reflection",
    "+ 加入今天診前單": "+ Add to today's roster",
    "+ 就診": "+ Visit",
    "新增一筆 SOAP;日期預設今天,可帶入上次治療": "Add SOAP for today with optional prior treatment",
    "更多": "More",
    "Overview 病例總覽": "Overview",
    "TCM diagnosis 中醫辨證": "TCM diagnosis",
    "Acupuncture records 針灸紀錄": "Acupuncture records",
    "Case sections 病例區域": "Case sections",
    "Reading depth 閱讀層級": "Reading depth",
    "★ 未標": "★ Unmarked",
    "🌙 進度未確認": "🌙 Progress unconfirmed",
    "❤️ 未分類": "❤️ Unclassified",
    "標籤 ▾": "Tags ▾",
    "完整病例資料": "Full case details",
    "尚未記錄的區塊": "Sections without entries",
    "尚未記錄": "Not documented",
    "+ 用藥與補充劑": "+ Medications and supplements",
    "+ 環境暴露": "+ Environmental exposure",
    "成效追蹤": "Outcome tracking",
    "在 SOAP 的「數值指標」填分數後,這一區會出現": "Enter scores in SOAP metrics to show this section.",
    "Visit History 歷史 SOAP": "Visit history",
    "Sort visits · 就診排序": "Sort visits",
    "Undated · 未填日期": "Undated",
    "Longitudinal review · 病程回顧與照護完整度": "Longitudinal review",
    "Clinical Learning 中西醫臨床學習": "Clinical learning",
    "中西醫臨床學習": "Clinical learning",
    "臨床心得": "Clinical reflection",
    "學習與原記鑑別推理，非確診或治療醫囑；來源未標 AI／醫師時不自行歸因。": "Learning and recorded differential reasoning only. No confirmed diagnosis or treatment order. Unspecified authorship stays unattributed.",
    "Learning queue · 查看學習佇列 →": "Learning queue →",
    "My Notes 臨床心得": "My notes",
    "語言 Language": "Language",
    "發表同意 Consent: 未詢問 Not asked": "Publication consent: Not asked",
    "跨 case 警訊聚合 Safety flags": "Safety flags across cases",
    "Case 清單": "Cases",
    "用藥/補充劑總帳 Meds & Supplements ledger": "Medications and supplements ledger",
    "尚未記錄用藥或補充劑。": "No medications or supplements documented.",
    "前一天": "Previous day",
    "後一天": "Next day",
    "診前日期 Shift date": "Shift date",
    "回今天": "Today",
    "班表工具": "Roster",
    "Schedule 今日班表": "Schedule",
    "班表": "Schedule",
    "Patients 班表病例": "Patients",
    "這天還沒有排病人。可從「班表工具」加入病例，時間可稍後填寫。": "No patients scheduled. Add a case in Roster tools. You can set the time later.",
    "當天心得": "Shift notes",
    "當天心得 Shift notes": "Shift notes",
    "有空檔或下班後寫一下今天的整體心得(會加上時間;只加不改)": "Write your shift reflection. Entries are timestamped and append-only.",
    "存當天心得": "Save shift notes",
    "列印整天": "Full day",
    "+ 新增活動": "+ New event",
    "存在:本機病例服務": "Storage: local clinical service",
    "存在:雲端(與病例同一本)": "Storage: clinical cloud",
    "現場紅旗 Red flags — 做到什麼程度、之後給什麼建議": "On-site red flags — care limits and follow-up advice",
    "還沒有活動。按「+ 新增活動」或匯入活動檔。": "No events yet. Create or import an event.",
    "匯入活動檔 Import": "Import event",
    "下一場活動的口述框架 Framework": "Dictation guide for the next event",
    "系統依就診日期現算,只是計數,不判斷療效好壞": "Counts by visit date. No judgment of treatment effectiveness.",
    "就診": "Visits",
    "病人": "Patients",
    "新病人": "New patients",
    "回診病人": "Returning patients",
    "病人數": "Patients",
    "還沒寫": "No entry yet",
    "Reminders for next month — 下個月打開時會排在最上面讓你勾": "Reminders appear at the top of next month’s journal",
    "這個月的數字": "This month",
    "看診地點": "Sites",
    "❤️ 類別": "❤️ Categories",
    "最常用的穴位": "Most used points",
    "方劑": "Formulas",
    "證型": "Patterns",
    "處置": "Interventions",
    "地點未填": "Site not recorded",
    "未分類": "Unclassified",
    "沒有結構化記錄": "No structured records",
    "未填": "Not recorded",
    "未選": "Not selected",
    "記錄數字": "Documentation",
    "有寫療效 / 變化": "Response or change documented",
    "有治療前後分數(結構化指標)": "Structured pre/post scores",
    "有療效判定": "Outcome assessed",
    "有按語 / 若無效的下一步(反省)": "Reflection or next step if ineffective",
    "有衛教 / 注意事項": "Education or precautions",
    "用穴是結構化的(算得進排行)": "Structured points included in ranking",
    "我寫的": "My writing",
    "開始寫這個月": "Write this month’s entry",
    "編輯": "Edit",
    "搜尋所有月份 Search my journal": "Search my journal",
    "每個月怎麼寫 Framework": "Monthly writing guide",
    "這個月還沒有有日期的就診。": "No dated visits this month.",
    "藥櫃功能": "Inventory tools",
    "庫存": "Stock",
    "開藥紀錄": "Prescriptions",
    "記用量": "Log usage",
    "入庫": "Receive",
    "採購清單": "Shopping list",
    "數據": "Analytics",
    "半年回顧": "Six-month review",
    "設定": "Settings",
    "搜尋藥櫃": "Search inventory",
    "搜尋藥名、品牌、編號、產地…": "Name, brand, code or origin…",
    "種類": "Type",
    "在哪裡買": "Supplier",
    "只看要處理的": "Needs attention",
    "看封存的": "Archived",
    "藥櫃還是空的": "Inventory is empty",
    "先到「入庫」建立第一個品項並入一批;之後用量、開方、補貨提醒都會從這裡算。": "Receive the first batch to start tracking usage, prescriptions and reorder reminders.",
    "去入庫": "Receive stock",
    "選擇清單中的藥品，查看批次或記用量。": "Select an item to view batches or log usage.",
    "藥品細節": "Item details",
    "藥櫃讀不到": "Inventory unavailable",
    "病例服務沒連上或通行碼過期時會這樣;重新整理頁面。這時不會寫入任何東西。": "Service unavailable or session expired. Refresh the page. Writes are blocked.",
    "需要補貨 · 低於補貨點": "Reorder · below threshold",
    "開封過久 · 超過開封後期限": "Beyond the open-container limit",
    "半年開藥回顧 · 還沒做過": "Six-month review · not started",
    "半年開藥回顧 · 到期了": "Six-month review · due",
    "去看": "Review",
    "這次先不要": "Not now",
    "病例也讀不到的話,先在病例頁輸入通行碼。": "If cases are unavailable, sign in on the Cases page first.",
  };

  const shell = ".data-missing-banner,.workspace-shortcuts,.nav-panel__body,[data-english='Import points JSON'],.fab-stack,.fab,.fab__label,#notesTransferPanel .eyebrow,#acuting-sqlite-badge,.rx-review-banner span,.rx-review-banner button";
  const chrome = {
    quality: "#progressMatrix small,.health-quality-grid article > strong,#knowledgeLineMatrix small,#healthComparisonTables,#healthComparisonTables + small,.mini-heading strong,.mini-heading span,#gb93NextBatchText,.gb93-checklist span",
    cases: ".case-tag-key,.case-tier-btn,.case-tag-empty,#editCaseTagsInline,#caseSecInfo > button,.case-actions > button,.soap-block-sub,.brief-last-label,.brief-last .brief-row > small,.agent-exposure-unstructured > small,.case-suggest > button,.swimlane-panel svg text," +
      ".clinical-mini-grid > div > small,.tcm-dx-row > div > small,.soap-reflection-view > div > small,.timeline-head strong,.timeline-date,.brief-last-empty,.care-readiness-head small,.care-readiness-head button,.care-row > small,.care-row > span,.cb-row dt," +
      "#caseBackToList,[data-case-acupuncture],[data-reflection-edit],.cl-code,.patient-row-when,.undated,.case-permanent-id,.case-reading-tools summary,.case-reading-tools button,.case-jump a,.case-jump button,.case-sum-chip,.case-tag-summary-edit,.case-notyet,.case-notyet span,.case-notyet small,.case-visit-meta,.case-visit-header select,.case-region-title small,.case-region > a,.cb-full > summary,.cb-source,.case-empty,#addSoapInline,#addAgentExposureInline,#addEnvironmentalExposureInline",
    patients: ".case-empty p,.case-list-item small,.case-meta,.timeline-head strong,.case-empty,.cb-full > summary,h3",
    preshift: ".ps-datebar button,#psDate,.ps-stats span,.ps-manage summary,.ps-roster,.ps-roster h4,.ps-roster-list,.case-empty,.ps-daynote,.ps-daynote h4,#psDayNote,#psSaveDayNote,.note.warn",
    herbinv: ".hi-panel h3,.hi-error b,.hi-error p,.hi-alert span,.hi-tabs,.hi-tabs button,#hiQ,#hiSource,#hiKind,#hiKind option,#hiSource option,.hi-hint,.hi-empty b,.hi-empty p,.hi-empty button",
    journal: ".mj-title,.mj-block h4,.mj-block h5,.mj-block small,.mj-table td:first-child,.mj-tabs small,.mj-head button,.mj-empty,.mj-warn,.mj-block .note,.mj-search summary,.mj-framework summary,p.note",
    outreach: ".or-warn,.or-toolbar button,.or-redflags summary,.or-import summary,.or-framework summary,.or-empty,p.note",
    learn: ".lq-where,.lq-msg"
  };
  const common = "select[data-cb-language] option,.case-jump,.cb-reading-modes,.cb-section,.cb-acupuncture,.ps-language,#caseSecKey,#caseSecSoap,#caseSecLearning,#caseSecMyNotes";
  const english = () => document.body.dataset.contentMode === "english";
  const saved = new WeakMap();
  const replacements = [
    [/^今天(?= · (?:共|\d))/, "Today"], [/^建議 (\S+)$/, "Suggested $1"],
    [/^即將過期 · (\d+) 天內$/, "Expiring within $1 days"],
    [/^(\d{4}-\d\d-\d\d)\(首診\)$/, "$1 (first visit)"],
    [/^已標記 (\d+) 筆$/, "Reviewed: $1"],
    [/^全部可查點 (\d+)；標準經穴 (\d+)$/, "Searchable points $1 · Standard points $2"],
    [/^(\d+) 完成 · (\d+) 部分 · (\d+) 空$/, "$1 complete · $2 partial · $3 empty"],
    [/^先查證 (.+)，確認名稱、耳區、圖源後再升級為 index record。$/, "Verify $1 first. Confirm name, region and diagram source before indexing."],
    [/^(\d+\/\d+) 有內容 · cells 有字 (\d+) · cells 空 (\d+)（Ting 專屬,模型不代填）$/, "$1 with content · $2 filled · $3 empty (Ting only, no AI entries)"],
    [/^(\d+\/\d+) template-grade；其餘舊卡待重修$/, "$1 template-grade · legacy cards need revision"],
    [/^(.+) · 本地卡 (\d+) 張；source_checked 仍按本地卡計$/, "$1 · based on $2 local cards"],
    [/^NCBAHM (\d+) · 本地卡 (\d+)（NCBAHM 覆蓋為 ([-\d]+) 快照）$/, "NCBAHM $1 · $2 local cards (coverage as of $3)"],
    [/^(\d+\/\d+) NCBAHM 覆蓋 · 缺 (\d+)（NCBAHM 覆蓋為 ([-\d]+) 快照）$/, "$1 NCBAHM coverage · $2 missing (as of $3)"],
    [/^(.+) · Reasoning & preceptor questions 推理與督導問題$/, "$1 · Reasoning & preceptor questions"],
    [/^最近就診 Last visit /,"Last visit "], [/ · 最近就診 /," · Last visit "],
    [/^尚無過往或當日就診/,"No past or current visit"], [/^(\d+) 天前/,"$1 days ago"],
    [/ · 共 (\d+) 診/," · Visits: $1"], [/(\d+) 筆未來紀錄/,"Future records: $1"], [/(\d+) 筆未填日期/,"Undated: $1"],
    [/^(\d{4}) 年 (\d+) 月$/, "$1 / $2"], [/^(\d+) 診( · 未寫)?$/, (_,n,p)=> "Visits: "+n+(p?" · No entry":"")],
    [/^(\d+) 位$/, "Patients: $1"],
    [/^另有 (\d+) 診的用穴只寫在自由文字,沒有算進穴位排行。$/, "Visits with free-text points excluded from rankings: $1."],
    [/^自我評估可以參考;分母 = 這個月 (\d+) 診$/, "Denominator: $1 visits this month"],
    [/^全部病歷裡有 (\d+) 診沒有就診日期,算不進任何一個月 —— 補上日期,月誌的數字才完整。$/, "Undated visits excluded from all monthly totals: $1. Add dates for complete totals."],
    [/^常用藥快用完 · 低於 ([\d.]+) g$/, "Frequent items · below $1 g"],
    [/^即將 \/ 已過期 · (\d+) 天內$/, "Expired or due within $1 days"],
    [/^久未使用 · (\d+) 天沒用$/, "Unused for $1 days"],
    [/^庫存價值 · 近 30 天用 (.*)$/, "Stock value · 30-day usage $1"],
    [/^補貨點 = 日均用量 × \(補貨要多久 (\d+) 天 \+ 安全天數 (\d+) 天\);★ 常用的低於 ([\d.]+) g 另外提醒。$/, "Reorder point = daily average × ($1 lead days + $2 safety days). Frequent items also alert below $3 g."],
    [/^🗓 (可以做第一次半年開藥回顧了|半年開藥回顧到了):這半年接觸的病例、有開藥的病例、開了哪些方,以及科中大約要買幾罐。$/, "Six-month review due. Review cases, prescriptions, formulas and estimated supply needs."],
    [/^(今天 · )?週([日一二三四五六])$/, (_,today,day)=>(today?"Today · ":"")+["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]["日一二三四五六".indexOf(day)]],
    [/^讀不到診前單:/,"Pre-shift unavailable: "], [/^讀不到月誌:/,"Journal unavailable: "], [/^讀不到活動記錄:/,"Events unavailable: "],
    [/。已進入唯讀保護 —— 重新整理;若持續,把這段貼給 Claude。/, ". Read-only protection active. Refresh and report persistent errors."],
    [/^⚠ 資料檔未載入:(.+?)。在修好之前.*$/, "⚠ Data files unavailable: $1. A clean result may indicate missing data. Verify the local files and refresh with Ctrl+F5."],
    [/雲端讀不到\(/,"Cloud read failed ("], [/這個部署宣告有病例服務\(([\w-]+)\),但探測不到\(/,"Configured clinical service ($1) unreachable ("]
  ];
  function translate(value) {
    const key = value.trim();
    if (!/[\u3400-\u9fff]/.test(key)) return value;
    if (/^\d/.test(key) && key.includes("、") && key.split("、").every(k=>Object.hasOwn(labels,k))) {
      return key.split("、").map(k=>labels[k]).join(", ");
    }
    const label = Object.hasOwn(labels,key) ? labels[key] : replacements.reduce((s,[re,en])=>s.replace(re,en),key);
    return value.replace(key,()=>label);
  }

  function update(node, attr, localize = translate) {
    const value = attr ? node.getAttribute(attr) : node.data;
    if (value == null) return;
    const cache = saved.get(node);
    let next;
    if (english()) {
      next = localize(value);
      if (next === value) return;
      const state = cache || new Map();
      state.set(attr, {value,next});
      saved.set(node,state);
    } else {
      const prev = cache?.get(attr);
      if (!prev || prev.next !== value) return;
      next = prev.value;
      cache.delete(attr);
    }
    if (attr) node.setAttribute(attr,next);
    else node.data = next;
  }
  function apply(root, selectors) {
    for (const el of root.querySelectorAll(selectors)) {
      for (const attr of ["placeholder","aria-label","title"]) update(el,attr);
      if (el.hasAttribute("data-mode-text")) {
        const label = english() ? el.dataset.english : el.dataset.bilingual;
        if (label && el.textContent !== label) el.textContent = label;
        continue;
      }
      if (el.matches("input,select,textarea,section,nav,aside,.cb-reading-modes")) continue;
      for (const n of el.childNodes) if (n.nodeType === 3) update(n,null);
    }
  }
  // The legacy search renderer already supplies stable keys. Keep its ranking,
  // event targets and search terms. Only replace the visible knowledge labels.
  const collections = {herb:"herbs",formula:"formulas",symptom:"symptoms",comparison:"comparisons",
    condition:"conditionCanon",pharm:"pharmDrugs",pattern:"patternLibrary"};
  function searchLabels(root) {
    const k = window.ACUTING_KNOWLEDGE;
    if (!k || !english()) return;
    for (const item of root.querySelectorAll(".gr-item:not([data-kind='case'])")) {
      const {kind, id, code} = item.dataset;
      const name = item.querySelector(".gr-item__name");
      const sub = item.querySelector(".gr-item__sub");
      const record = k[collections[kind]]?.records?.find(r => r.id === id);
      if (!name || !hasHan(name.textContent + (sub?.textContent || ""))) continue;
      const label = record?.name_en || record?.title_en || record?.pinyin ||
        (kind === "point" && name.querySelector("small")?.textContent);
      if (label) {
        const star = name.querySelector(".exam-star-mark");
        if (name.textContent !== (star?.textContent || "") + label) {
          name.replaceChildren(...(star ? [star] : []), label);
        }
      }
      if (sub && label) {
        const secondary = kind === "point" ? code : [record?.pinyin,record?.category_en,
          ...(kind === "pharm" && Array.isArray(record.brand_names_en) ? record.brand_names_en : [])]
          .filter(v => v && v !== label).join(" · ");
        if (secondary && secondary !== code && sub.textContent !== secondary) sub.textContent = secondary;
        else if (!secondary && sub.textContent === label) sub.textContent = "";
      }
    }
  }

  const hasHan = value => /[\u3400-\u9fff]/.test(value);
  // Retain mixed citations, point names and unavailable translations verbatim.
  // One cue per source block, never inside an input, saved note or clinical record.
  function markSources(root, selector) {
    if (!english()) return;
    for (const block of root.querySelectorAll(selector)) {
      if (!hasHan(block.textContent) || block.querySelector(".source-language") ||
          block.textContent.includes("Original text: Chinese")) continue;
      const cue = document.createElement("small");
      cue.className = "source-language";
      cue.lang = "en";
      cue.textContent = "Includes Chinese source text · ";
      block.prepend(cue);
    }
  }
  const review = ".rv-label,.rv-btn,.rv-count,.rv-link,.rv-note,.rv-note-input";
  function refreshCard(dialog) {
    apply(dialog, review + ",.k-src-link,.k-src-note,.k-detail-note,.k-source-citations a,.k-detail-empty,.k-source-citations strong");
    markSources(dialog, ".k-song-text,.k-exam-scope,.k-exam-pearl,.k-exam-badge,.k-formula-song .k-detail-note,.k-pair-meaning," +
      ".kf-change,.kf-ind,.k-fcompare li,.kr-table td small,.k-dose-role,.k-source-citations > *," +
      ".k-detail-section > p,.k-detail-section > .k-chip-cloud,.k-detail-list > li,.k-herb-mechanism summary," +
      ".k-herb-mechanism p,.k-classic,.k-classic-quote,.k-detail-panel > div[style],.k-detail-section > blockquote");
  }
  // The point heading is rendered again by the app on mode changes.
  // Resolve by code only and keep the original if the bundle has no English name.
  function pointHeading(detail) {
    if (!english()) return;
    const title = detail.querySelector(".point-hero-top h2");
    const code = detail.querySelector(".hero-badges span:nth-child(2)")?.textContent.trim();
    if (!code || !title || !hasHan(title.textContent)) return;
    const data = window.ACUTING_APP_DATA;
    const sets = [window.ACUTING_POINTS_361, data?.extraPoints, data?.auricularPoints,
      window.ACUTING_TUNG_INDEX?.points, window.ACUTING_AURICULAR_GB93?.points];
    const point = sets.map(rows => rows?.find(p => p.code === code)).find(Boolean);
    const name = point?.english || point?.nameEn || point?.name_en || point?.pinyin;
    if (!name || hasHan(name)) return;
    const toolbar = detail.querySelector(".point-page-toolbar > span");
    if (toolbar) toolbar.textContent = code;
    title.textContent = name;
    const subtitle = title.nextElementSibling;
    if (subtitle?.matches("p")) {
      subtitle.textContent = subtitle.textContent.split(" · ").filter(part => part !== name).join(" · ");
    }
  }
  function refreshLegacy(ws) {
    const results = document.querySelector("#globalResults");
    if (results && ws === "home") {
      searchLabels(results);
      apply(results, ".exam-star-mark");
      markSources(results, ".gr-item:not([data-kind='case']) .gr-item__name,.gr-item:not([data-kind='case']) .gr-item__sub");
      watch(results);
    }
    const dialog = document.querySelector("#knowledgeDetailDialog");
    if (dialog?.open) {
      refreshCard(dialog);
      watch(dialog);
    }
    if (ws === "acu") {
      const detail = document.getElementById("detailCard");
      if (detail) {
        pointHeading(detail);
        apply(detail, review + ",.point-sidebar,.exam-star,.exam-star-mark,.src-chip,.empty-detail");
        markSources(detail, ".point-page-toolbar > span,.point-hero-top h2,.study-copy,.pep-scope,.pcmp-row,.hero-fact-grid article,.point-tag:not(:has(.pt-en))");
        watch(detail);
      }
      const cards = document.getElementById("cards");
      if (cards) { markSources(cards, ".card > p"); watch(cards); }
    }
    if (ws === "outreach") markSources(document, ".or-redflags,.or-framework");   // 分流表沒有核准的英譯:標明原文是中文
    if (ws === "channels") markSources(document, "#channelsWorkspace :is(.elotus-banner-subtitle,.special-point-box,.point-badge,em,.rich-bullet-item)");
    if (ws === "sources") markSources(document,"#sourceSection .source-card strong");
  }
  function watch(target) {
    if (english()) observer.observe(target,{childList:true,subtree:true});
  }
  // These fixed strings belong only to the lock UI. Never walk an input value,
  // clinical record, response payload or patient document to translate it.
  const lockLabels = {
    "輸入病例通行碼":"Enter your case passphrase",
    "這台裝置第一次開病例才要輸入,之後 30 天內免打。":"Enter it once to access cases on this device for 30 days.",
    "知識庫(穴位、方劑、中藥)不需要通行碼。":"You can browse points, formulas and herbs without a passphrase.",
    "妳訂的那句話":"Your passphrase",
    "進入病例":"Open cases",
    "先看知識庫":"Browse the knowledge base",
    "設定病例通行碼(只做這一次)":"Set up a case passphrase (once)",
    "先貼一次設定碼,然後訂一句妳自己記得住的話。之後所有裝置都用那句話進病例,設定碼就作廢了。":"Paste the one-time setup code, then choose a memorable passphrase. Use this passphrase on all devices. The setup code expires after use.",
    "設定碼":"Setup code",
    "妳要訂的通行碼":"New passphrase",
    "例如:白虎湯加石膏四十克":"Choose a memorable phrase",
    "再打一次確認":"Confirm your passphrase",
    "中文一個字算 2 分、其他算 1 分,總分至少 16、字數至少 8。不要用生日、電話、診所名字。":"Use at least 8 characters and 16 points. Chinese characters count as 2 points each, others as 1. Avoid birthdays, phone numbers and clinic names.",
    "設定並進入病例":"Set passphrase and open cases",
    "還沒貼設定碼。":"Paste your setup code first.",
    "兩次打的通行碼不一樣。":"The passphrases do not match.",
    "還沒訂通行碼。":"Choose a passphrase first.",
    "設定中…":"Setting up…",
    "設定好了,重新載入…":"Passphrase set. Reloading…",
    "設定碼不對。整段貼上,連字號也要。":"Invalid setup code. Paste the entire code including hyphens.",
    "通行碼強度不夠,再想長一點的。":"The passphrase is too weak. Try a longer phrase.",
    "這個病例庫已經設定過了。用妳訂的通行碼登入,重新整理頁面。":"Setup is already complete. Refresh and sign in with your passphrase.",
    "還沒輸入。":"Enter your passphrase.",
    "檢查中…":"Checking…",
    "通行碼不對。注意大小寫與空白。":"Incorrect passphrase. Check capitalization and spaces.",
    "好了,重新載入…":"Signed in. Reloading…",
    "瀏覽器不讓我存通行證(無痕模式?)。換一般視窗再試。":"The browser blocked session storage. Try again in a regular window.",
    "試太多次了,等一下再試。":"Too many attempts. Try again later.",
    "連不上伺服器,檢查網路後再試。":"Server unavailable. Check your connection and try again.",
    "設定通行碼":"Set passphrase",
    "輸入通行碼":"Enter passphrase",
    "🔒 病例鎖著(唯讀) — 設定通行碼":"🔒 Cases locked (read-only) — Set passphrase",
    "🔒 病例鎖著(唯讀) — 輸入通行碼":"🔒 Cases locked (read-only) — Enter passphrase",
    "🔒 病例庫還沒設定通行碼。這一頁現在看不到病例資料,也不會存檔。":"🔒 No passphrase set. Cases cannot be viewed or saved on this page.",
    "🔒 病例鎖著,不是空的。輸入通行碼之前,這一頁看不到資料,也不會存檔。":"🔒 Cases are locked. Enter your passphrase to view or save records. The case count is unknown.",
    "需要通行碼才能開病例。輸入之後這台裝置 30 天內免再打。":"A passphrase is required to access cases on this device for 30 days.",
    "這個病例庫還沒設定通行碼。用設定碼完成第一次設定。":"Set a passphrase with the one-time setup code to access cases."
  };
  function lockText(value) {
    if (Object.hasOwn(lockLabels,value)) return lockLabels[value];
    return value
      .replace(/^試太多次了,請等 (\d+) 分鐘再試。$/, "Too many attempts. Wait $1 min before trying again.")
      .replace(/^伺服器回了非預期的結果\(HTTP (\d+)\)。把這個數字告訴 Claude。$/, "Unexpected response (HTTP $1). Report this code to Claude.")
      .replace(/^通行碼強度不足\(中文一字算 2、其餘算 1,需要 (\d+);目前 (\d+),字數 (\d+)\/(\d+)\)。建議用一句自己記得住的話,例如「白虎湯加石膏四十克」或四五個英文詞加空格。$/,
        "Passphrase too weak. Score $2 of $1 required. Characters $3 of $4 required. Chinese characters count as 2 points each, others as 1. Try four or five words separated by spaces.");
  }
  function refreshLock() {
    const prompt = document.getElementById("acuting-passphrase-prompt");
    const bar = document.getElementById("acuting-clinical-lock-bar");
    const badge = document.getElementById("acuting-sqlite-badge");
    if (badge?.querySelector("button")) update(badge,"title",lockText);
    for (const root of [bar,badge,prompt]) {
      if (!root) continue;
      for (const el of root.querySelectorAll("h2,p,button,label,span")) {
        for (const n of el.childNodes) if (n.nodeType===3) update(n,null,lockText);
      }
    }
    if (!prompt) return;
    const heading = prompt.querySelector("h2");
    if (heading) {
      heading.id = "acuting-passphrase-title";
      prompt.setAttribute("aria-labelledby",heading.id);
    }
    prompt.querySelector("[data-err]")?.setAttribute("role","alert");
    for (const input of prompt.querySelectorAll("input")) {
      update(input,"placeholder",lockText);
      const label = input.hasAttribute("data-code") ? "設定碼" : input.hasAttribute("data-p1") ? "妳要訂的通行碼" :
        input.hasAttribute("data-p2") ? "再打一次確認" : "輸入病例通行碼";
      input.setAttribute("aria-label",english() ? lockText(label) : label);
    }
  }
  // The prompt is appended again on unlock attempts. Only observe direct body
  // children for that mount, then the prompt for transient status text.
  const lockObserver = new MutationObserver(syncLock);
  function syncLock() {
    lockObserver.disconnect();
    refreshLock();
    const prompt = document.getElementById("acuting-passphrase-prompt");
    if (prompt) lockObserver.observe(prompt,{childList:true,subtree:true});
  }
  const lockMount = new MutationObserver(changes=>{
    if (changes.some(c=>[...c.addedNodes,...c.removedNodes].some(n=>n.id==="acuting-passphrase-prompt"))) syncLock();
  });
  lockMount.observe(document.body,{childList:true});
  syncLock();
  document.addEventListener("acuting:content-mode",syncLock);
  // Observe only mounted legacy chrome. Don't re-render a form on language change.
  const observer = new MutationObserver(refresh);
  function refresh() {
    observer.disconnect();
    if (!english()) document.querySelectorAll(".source-language").forEach(cue => cue.remove());
    apply(document,shell);
    const ws = document.body.dataset.activeWs;
    refreshLegacy(ws);
    if (chrome[ws]) for (const section of document.querySelectorAll('section[data-workspace="'+ws+'"]')) {
      apply(section,chrome[ws]+","+common);
      if (english()) observer.observe(section,{childList:true,subtree:true});
    }
  }
  document.addEventListener("toggle", event => {
    if (event.target.id === "knowledgeDetailDialog") refresh();
  }, true);
  document.addEventListener("acuting:content-mode",()=>queueMicrotask(refresh));
  document.addEventListener("DOMContentLoaded",refresh);
  window.addEventListener("hashchange",()=>queueMicrotask(refresh));
  window.addEventListener("load",refresh);
})();
