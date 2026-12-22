// Read-only study workspace. Practice state lives only in this page's memory.
(function () {
  "use strict";
  const host = document.getElementById("studyBody");
  const api = globalThis.ACUTING_KNOWLEDGE_API;
  const K = globalThis.ACUTING_KNOWLEDGE;
  if (!host || !api?.studyCount || !K) return; // Static symptom and comparison links remain.
  const english = () => document.body.dataset.contentMode === "english";
  const text = (zh, en) => english() ? en : zh;
  const esc = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const pair = (zh, en) => english() && en ? esc(en) :
    esc(zh) + (en && zh !== en ? `<span lang="en">${esc(en)}</span>` : "");
  const name = row => pair(row.name_zh, row.name_en);
  const board = "https://boardprep.acuting.com/";
  const external = ' target="_blank" rel="noopener noreferrer"';
  const regions = {
    neurologic: ["神經", "Neurology"], cranial_nerves: ["腦神經", "Cranial nerves"],
    lumbar: ["腰椎", "Lumbar"], lower_leg: ["小腿", "Lower leg"], ankle_foot: ["足踝", "Ankle & foot"],
    knee: ["膝", "Knee"], cervical: ["頸椎", "Cervical"], thoracic_outlet: ["胸廓出口", "Thoracic outlet"],
    shoulder: ["肩", "Shoulder"], elbow: ["肘", "Elbow"], wrist_hand: ["手腕與手", "Wrist & hand"],
    hip_sacroiliac: ["髖與薦髂", "Hip & sacroiliac"]
  };
  let exams, pool, round;
  let view = "overview", region = "", query = "";
  const missed = new Set(), seen = new Set();
  const lab = r => r.curriculum_refs?.find(ref => /^swcs2_lab#\d+$/.test(ref));
  const number = r => Number(lab(r).split("#")[1]);
  function init() {
    exams = (K.clinicalExams?.records || []).filter(r =>
      r.review_status !== "deprecated" && r.status !== "retired" && lab(r)).sort((a,b) => number(a)-number(b));
    pool = exams.filter(r => r.positive_finding_en && r.positive_finding_zh && r.name_en && r.name_zh);
  }
  function link(action, zh, en, hint = "") {
    const label = `<span>${pair(zh,en)}</span><small>${esc(hint)} <b aria-hidden="true">${action.startsWith("https:") ? "↗" : "→"}</b></small>`;
    if (action.startsWith("#") || action.startsWith("https:"))
      return `<a href="${action}"${action.startsWith("#") ? "" : external}>${label}</a>`;
    return `<button type="button" data-go="${action}">${label}</button>`;
  }
  function appendix(kind, key, zh, en) {
    const count = api.studyCount(kind);
    if (!count) return ""; // No verified mappings, no list shortcut or inferred badge.
    const coverage = K.boardTags?.coverage?.["CH Appendix " + key];
    const ratio = coverage ? `${coverage.matched}/${coverage.entries} ${text("條目","entries")} · ` : "";
    return link(kind, zh, en, `${ratio}${count} ${text("張卡","cards")}`);
  }
  function overview() {
    const gap = K.boardTags?.unmatched?.filter(item => item.exam === "CH" && item.node === "CH Appendix C");
    return `<div class="study-columns">
      <div class="study-list">
        <h3>${pair("從臨床問題出發","Clinical study")}</h3>
        ${link("#ws/symptom","症狀與紅旗","Symptoms & red flags")}
        ${link("#ws/comparison","並排比較證型","Compare patterns")}
        ${link("#ws/acu","針灸穴位","Acupoints")}
        ${link("#ws/condition","中西醫病症與辨證","Conditions & patterns")}
        ${link("pharm","西藥遮答自測","Pharmacology recall")}
        ${link("#ws/preshift","今日診前單","Pre-shift")}
      </div>
      <div class="study-list">
        <h3>${pair("國考附錄","NCBAHM · CH 2026")}</h3>
        ${appendix("herb","A","中藥","Appendix A · Herbs")}
        ${appendix("formula","C","方劑","Appendix C · Formulas")}
        ${gap?.length ? `<details><summary>${text("附錄 C 未連到卡片","Unlinked Appendix C entries")} (${gap.length})</summary>${gap.map(item=>`<p>${esc(item.entry)}</p>`).join("")}</details>` : ""}
        <h3>${pair("校內課程與考試","Coursework & exams")}</h3>
        ${link(board,"入診考與國考","Clinic Entry Exam · Board Exam", "Board Prep")}
        <p>${text("在 Board Prep 選入診考練中醫基礎，或選國考看進度與弱項。","In Board Prep, choose Clinic Entry Exam for foundations or Board Exam for progress and weak topics.")}</p>
        <div class="study-courses">
          ${link(board+"#swcs1","西醫臨床一","SWCS 1")}
          ${link(board+"#swcs2-final","二・期末","SWCS 2 Final")}
          ${link(board+"#swcs3","西醫臨床三","SWCS 3")}
        </div>
      </div>
    </div>`;
  }
  function results() {
    const term = query.trim().toLowerCase();
    const rows = exams.filter(r => (!region || region === r.region) &&
      [r.name_en,r.name_zh,...(r.aliases || []), "#"+number(r)].some(s => s?.toLowerCase().includes(term)));
    return `<p role="status">${rows.length} / ${exams.length}</p>` + rows.map(r =>
      `<button data-exam="${esc(r.id)}"><span>${name(r)}</span><small>${missed.has(r.id)?text("再練","Retry"):""} #${number(r)} →</small></button>`).join("");
  }
  function directory() {
    const keys = Array.from(new Set(exams.map(r => r.region)));
    return `<div class="study-search"><input type="search" id="studyQuery" value="${esc(query)}"
      aria-label="${text("搜尋檢查","Search exams")}" placeholder="${text("檢查名稱、別名或 #編號","Test, alias or #number")}">
      <select id="studyRegion" aria-label="${text("部位","Region")}"><option value="">${text("全部部位","All regions")}</option>
      ${keys.map(k => `<option value="${esc(k)}"${region === k ? " selected" : ""}>${regions[k] ? text(...regions[k]) : text("其他","Other")}</option>`).join("")}</select></div>
      <div class="study-list study-directory" id="studyResults">${results()}</div>`;
  }
  function shuffle(rows) {
    const copy = rows.slice();
    for (let i=copy.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function start(retry) {
    const pending = pool.filter(r => retry ? missed.has(r.id) : !seen.has(r.id));
    const rows = shuffle(pending.length ? pending : pool).slice(0,5);
    round = { index:0, score:0, questions:rows.map(row => ({
      row, options:shuffle([row,...shuffle(pool.filter(r => r.id !== row.id)).slice(0,2)])
    })) };
    view = "quiz";
  }
  function quiz() {
    const q = round.questions[round.index];
    const total = round.questions.length;
    if (!q) return `<div class="study-quiz"><h3>${text("本輪答對","Correct this round")}　${round.score} / ${total}</h3>
      <button data-go="start">${text("下一輪","Next round")}</button></div>`;
    const {row, options, answer} = q;
    return `<div class="study-quiz">
      <p>${round.index+1} / ${total}　·　${text("哪張檢查卡記載了這項陽性發現？","Which test card lists this positive finding?")}</p>
      <h3>${pair(row.positive_finding_zh,row.positive_finding_en)}</h3>
      <div class="study-options">${options.map(r =>
        `<button data-answer="${esc(r.id)}"${answer ? ' disabled aria-pressed="' + (answer === r.id) + '"' : ''}>${name(r)}</button>`).join("")}</div>
      ${answer ? `<div role="status"><strong>${answer === row.id ? text("答對","Correct") : text("再練一次","Review this")} · ${name(row)}</strong>
        ${row.cautions_zh || row.cautions_en ? `<p class="kv-alert">${pair(row.cautions_zh,row.cautions_en)}</p>` : ""}
        <p>${pair(row.limitations_zh,row.limitations_en)}</p></div>
        <button data-exam="${esc(row.id)}">${text("檢查原卡與來源","Card & sources")}</button>
        <button data-go="next">${round.index+1===total ? text("看結果","Results") : text("下一題","Next")}</button>` : ""}
    </div>`;
  }
  function render(focus = false) {
    if (!exams) init();
    const ready = pool.length >= 5;
    const resume = round && round.index < round.questions.length;
    host.innerHTML = `<div class="study-lab">
      <div><p class="eyebrow">SWCS 2　/　LAB</p><h3>${pair("理學檢查","Physical examination")}</h3>
      <p>${text("本頁已練","Practiced here")} ${seen.size} / ${pool.length}　·　${text("重整後清除","Resets on reload")}</p></div>
      <div class="study-actions">
        ${ready ? `<button data-go="start">${resume ? text("繼續自測","Resume") : text("自測 5 題","5 questions")}</button>` : ""}
        <button data-go="browse">${text("速查","Browse")} ${exams.length}</button>
        ${missed.size && !resume ? `<button data-go="retry">${text("重練錯題","Retry")} ${missed.size}</button>` : ""}
      </div></div>
      ${view !== "overview" ? `<button data-go="overview">← ${text("學習總覽","Overview")}</button>` : ""}
      <div class="study-view" tabindex="-1">${view==="overview" ? overview() : view==="browse" ? directory() : quiz()}</div>`;
    if (focus) host.querySelector(".study-view").focus();
  }
  host.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const {exam, go, answer} = b.dataset;
    if (exam) return api.openExam(exam);
    if (["pharm","herb","formula"].includes(go)) return api.openStudyList(go);
    if (answer) {
      const q = round.questions[round.index];
      if (q.answer || !q.options.some(r => r.id === answer)) return;
      q.answer = answer;
      seen.add(q.row.id);
      if (answer === q.row.id) { round.score++; missed.delete(q.row.id); }
      else missed.add(q.row.id);
    } else if (go === "next") round.index++;
    else if (go === "retry") start(true);
    else if (go === "start") {
      if (round && round.index < round.questions.length) view = "quiz";
      else start(false);
    } else view = go;
    render(true);
  });
  host.addEventListener("input", e => {
    if (e.target.id !== "studyQuery" && e.target.id !== "studyRegion") return;
    if (e.target.id === "studyQuery") query = e.target.value;
    else region = e.target.value;
    host.querySelector("#studyResults").innerHTML = results();
  });
  function activate() {
    if (document.body.dataset.activeWs === "study") render();
  }
  window.addEventListener("hashchange", activate);
  document.addEventListener("acuting:content-mode", activate);
  activate();
})();
