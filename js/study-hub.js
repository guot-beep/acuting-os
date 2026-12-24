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
  let exams, pool, round, outline;
  let node = "ACPL Appendix A", filter = "";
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
  // Only the reviewed appendix index supplies exam membership. Group multiple
  // examples under the original heading and keep partial mappings visible.
  function indexOutline() {
    const tags = K.boardTags;
    const groups = new Map();
    const rows = new Map([...(K.conditionCanon?.records || []), ...(K.supplementRecords?.records || []), ...(K.symptoms?.records || []),
      ...(globalThis.ACUTING_APP_DATA?.extraPoints || [])].map(r => [r.id,r]));
    function group(key, entry) {
      if (!groups.has(key)) groups.set(key,new Map());
      const entries = groups.get(key);
      if (!entries.has(entry)) entries.set(entry,{entry, links:[]});
      return entries.get(entry);
    }
    for (const r of tags.records || []) {
      for (const t of r.tags || []) {
        if (!["ACPL","BIO"].includes(t.exam) || t.basis !== "appendix_listed" ||
            !t.node?.startsWith(t.exam+" Appendix ") || !t.entry) continue;
        const card = rows.get(r.id);
        const g = group(t.node,t.entry);
        if (!card || card.review_status === "deprecated") { g.missing = true; continue; }
        g.links.push({card,example:t.example_of});
      }
    }
    for (const item of tags.unmatched || []) {
      if (!["ACPL","BIO"].includes(item.exam)) continue;
      const g = group(item.node,item.entry);
      g.missing = item.heading_unmatched;
      g.examples = item.examples_unmatched;
    }
    for (const entry of tags.category_only?.["BIO Appendix B"] || []) group("BIO Appendix B",entry);
    return groups;
  }
  function boardResults() {
    const categories = node === "BIO Appendix B";
    const groups = [...outline.get(node).values()].filter(g => [g.entry,...g.links.flatMap(({card,example}) =>
      [example,card.name_zh,card.name_en,card.nameZh,card.nameEn,card.pinyin,card.code])]
      .some(value => value?.toLowerCase().includes(filter.trim().toLowerCase())));
    return `<p role="status">${groups.length} / ${outline.get(node).size} · ${categories ?
      text("僅列藥物分類，未指定個別藥物","Categories only, no individual drugs") :
      text("附錄節選，範圍不限於此","Illustrative, not exhaustive")}</p>` +
      groups.map(g => `<div class="study-entry"><strong lang="en">${esc(g.entry)}</strong>
        ${g.links.map(({card,example}) => {
          const label = (example ? esc(text("括號舉例","Example"))+" · "+esc(example)+" — " : "") +
            pair(card.name_zh || card.nameZh,card.name_en || card.nameEn);
          if (card.id.startsWith("ex.")) return `<a href="#point/${encodeURIComponent(card.code)}">${label} →</a>`;
          if (card.id.startsWith("cond.")) return `<button data-cond="${esc(card.id)}">${label} →</button>`;
          if (card.id.startsWith("sym.")) return `<button data-sym="${esc(card.id)}">${label} →</button>`;
          // Supplements have no standalone reader. Show the mapped name without a dead link.
          return `<p>${label}</p>`;
        }).join("")}
        ${/* 類別名(Thyroid disorders)沒有專屬卡是正常的;底下已連到卡時不說「尚未配對」 */
          g.missing ? `<p>${g.links.length ? text("類別名稱，已對到的是上面的舉例","Category heading, linked through the examples above") : text("條目尚未配對","Heading not mapped")}</p>` : ""}
        ${g.examples?.length ? `<p>${text("未配對舉例","Unmapped examples")} · ${esc(g.examples.join(", "))}</p>` : ""}
      </div>`).join("");
  }
  function boardStudy() {
    if (!outline) outline = indexOutline();
    if (!outline.has(node)) node = outline.keys().next().value;
    if (!node) return text("尚無附錄資料","No appendix data");
    return `<div class="study-search"><select id="studyAppendix" aria-label="NCBAHM">
      ${[...outline.keys()].sort().map(k => `<option${node===k?" selected":""}>${esc(k)}</option>`).join("")}</select>
      <input id="studyTerm" type="search" aria-label="${text("搜尋附錄","Search appendix")}"
      placeholder="${text("搜尋附錄、卡名","Search appendix or card")}" value="${esc(filter)}"></div>
      <div id="studyEntries">${boardResults()}</div>`;
  }
  // School coursework is separate from boardTags. Resolve membership against
  // the loaded collections only. Never synthesize missing curriculum material.
  const school = {domain:"",group:"",term:"",page:0,returnTo:""};
  const schoolDomains = () => K.schoolExamScope?.domains || [];
  const live = row => row && row.status !== "retired" && row.review_status !== "deprecated";
  const sectionNames = {
    acupoints:["經穴","Standard points"], extra_points:["經外奇穴","Extra points"],
    symptoms:["症狀","Symptoms"], patterns:["證型","Patterns"], comparisons:["鑑別","Comparisons"]
  };
  function schoolGroups(domain) {
    const m = domain.members;
    if (!m) return [];
    const app = globalThis.ACUTING_APP_DATA;
    const points = globalThis.ACUTING_POINTS_361 || [];
    const groups = [];
    function add(key,kind,labels,records) {
      const rows = (records || []).filter(live).filter(r => kind==="point" || kind==="channel" ? r.code : r.id);
      groups.push({key,kind,labels,rows});
    }
    for (const key of m.point_categories || []) {
      const category = app?.pointCategoryVocabulary?.categories?.find(c=>c.id===key);
      add(key,"point",[category?.label_zh || key,category?.label_en || key],
        points.filter(r=>r.point_categories?.includes(key)));
    }
    if (m.channels) add("channels","channel",["循行","Pathways"],
      m.channels.map(code=>K.channelsAndCharts?.find(c=>c.code===code)));
    if (m.exam_refs) add("exam","exam",["理學檢查","Exams"],
      exams.filter(r=>r.curriculum_refs.some(ref=>ref.startsWith(m.exam_refs))));
    const collections = {
      acupoints:["point",points], extra_points:["point",app?.extraPoints],
      symptoms:["symptom",K.symptoms?.records], patterns:["pattern",K.patternLibrary?.records],
      comparisons:["comparison",K.comparisons?.records]
    };
    for (const key of m.collections || []) {
      if (!Object.hasOwn(collections,key)) continue;
      const [kind,rows] = collections[key];
      add(key,kind,sectionNames[key],rows);
    }
    return groups;
  }
  const schoolPageSize = 16;
  function schoolList(group) {
    const {kind,rows} = group;
    const term = school.term.trim().toLowerCase();
    const matches = rows.filter(r=>!term || [r.code,r.nameZh,r.nameEn,r.name_zh,r.name_en,r.title_zh,r.title_en,r.pinyin]
      .filter(Boolean).join(" ").toLowerCase().includes(term));
    const pages = Math.ceil(matches.length/schoolPageSize);
    school.page = Math.max(0,Math.min(school.page,pages-1));
    const start = school.page*schoolPageSize;
    const cards = matches.slice(start,start+schoolPageSize).map(r=>{
      const key = kind==="channel" || kind==="point" ? r.code : r.id;
      const zh = r.nameZh || r.name_zh || r.title_zh;
      const en = r.nameEn || r.name_en || r.title_en || r.pinyin;
      const title = english() && !en && zh ? "Chinese original · "+esc(zh) : pair(zh||"",en||"");
      const label = r.code || (kind==="exam" ? "SWCS 2 · "+number(r) : text(...group.labels));
      const body = `<small>${esc(label)} <span aria-hidden="true">↗</span></small><strong>${title || esc(key)}</strong>`;
      const attrs = `data-school-card="${esc(key)}" data-kind="${kind}"`;
      return kind==="point" ? `<a ${attrs} href="#point/${encodeURIComponent(key)}">${body}</a>` :
        `<button type="button" ${attrs}>${body}</button>`;
    }).join("");
    return `<div class="cee-pages">
      <span role="status">${matches.length ? `${start+1}–${Math.min(start+schoolPageSize,matches.length)} / ${matches.length}` :
        (rows.length ? text("找不到符合的卡片","No matching cards") : text("此組資料未載入","Group unavailable"))}</span>
      ${pages>1 ? `<button type="button" data-school-page="-1" ${school.page===0?"disabled":""}>${text("上一頁","Previous")}</button>
      <button type="button" data-school-page="1" ${school.page===pages-1?"disabled":""}>${text("下一頁","Next")}</button>` : ""}
      </div><div class="cee-cards">${cards}</div>`;
  }
  function schoolDetail(d) {
    const groups = schoolGroups(d);
    const current = groups.find(g=>g.key===school.group) || groups[0];
    const gap = d.gap_zh ? `<p class="cee-gap">${english() ? "Chinese original · " : ""}<span lang="zh-Hant">${esc(d.gap_zh)}</span></p>` : "";
    const sources = (d.course_sources||[]).map(path=>`<li>${esc(path.split("/").pop())}</li>`).join("");
    return `<section class="cee-detail" tabindex="-1">
      <h4>${pair(d.title_zh,d.title_en)}</h4>
      ${current ? `<div class="cee-groups">${groups.length>1 ? groups.map(g=>`<button type="button" data-school-group="${esc(g.key)}" aria-pressed="${current===g}">${pair(...g.labels)} · ${g.rows.length}</button>`).join("") : ""}</div>
        <label>${text("查這一組","Search this group")} <input id="ceeQuery" type="search" autocomplete="off" value="${esc(school.term)}"></label>
        <div id="ceeResults">${schoolList(current)}</div>` :
        `<strong>${text("尚無可核對的卡片","No linked study cards")}</strong>${gap}`}
      ${sources ? `<details><summary>${text("課件來源","Course sources")} · ${d.course_sources.length}</summary><ul>${sources}</ul></details>` : ""}
    </section>`;
  }
  function schoolStudy() {
    const domains = schoolDomains();
    const linked = domains.filter(d=>d.members).length;
    return `<section class="cee">
      <h3>${pair("入診考","Clinic Entry Exam")}</h3>
      <p>${pair("依課件整理，非學校官方範圍","Based on coursework. Not the official school exam outline.")}</p>
      <p class="cee-key">${text("有卡片","Linked")} ${linked} / ${domains.length} · ${text("缺口","Gaps")} ${domains.length-linked}</p>
      ${domains.map(d=>`<div class="cee-domain">
        <button type="button" data-school-domain="${esc(d.id)}" aria-expanded="${school.domain===d.id}">
          <span>${pair(d.title_zh,d.title_en)}</span>
          <small>${d.members ? "" : text("缺口","Gap")} ${school.domain===d.id?"−":"+"}</small>
        </button>${school.domain===d.id ? schoolDetail(d) : ""}
      </div>`).join("")}
    </section>`;
  }
  function schoolAction(button) {
    const {schoolCard:key,kind,schoolDomain,schoolGroup,schoolPage} = button.dataset;
    if (key) {
      if (kind==="exam") return api.openExam(key);
      if (kind==="pattern") return api.openPattern(key);
      school.returnTo=key;
      if (kind==="point") return; // Native point deep link.
      if (kind==="channel") {
        window.addEventListener("hashchange",()=>{
          if(location.hash==="#ws/channels") document.querySelector(`.meridian-pill-btn[data-ch-code="${CSS.escape(key)}"]`)?.click();
        },{once:true});
        location.hash="ws/channels";
        return;
      }
      return globalThis.AcuTingExplorer.navigate(kind,key);
    }
    if (schoolDomain || schoolGroup) {
      if (schoolDomain) school.domain=school.domain===schoolDomain?"":schoolDomain;
      Object.assign(school,{group:schoolGroup||"",term:"",page:0});
    } else school.page+=Number(schoolPage);
    render();
    const focus = schoolDomain ? host.querySelector(`[data-school-domain="${CSS.escape(schoolDomain)}"]`) :
      schoolGroup ? host.querySelector('[data-school-group][aria-pressed="true"]') :
      host.querySelector("[data-school-card]");
    focus?.focus({preventScroll:true});
    focus?.scrollIntoView({block:"nearest"});
  }
  function overview() {
    const gap = K.boardTags?.unmatched?.filter(item => item.exam === "CH" && item.node === "CH Appendix C");
    const groups=[
      [["從表現查起","Start from symptoms"],[["symptom","症狀與紅旗","Symptoms & red flags"],["condition","病症與證型","Conditions & patterns"],["comparison","鑑別","Comparisons"]]],
      [["查方藥","Medicines"],[["formula","方劑","Formulas"],["herb","中藥","Herbs"],["pharm","西藥","Pharmacology"]]],
      [["查經穴","Channels & points"],[["channels","經絡","Channels"],["acu","穴位","Acupoints"]]],
      [["複習","Review"],[["learn","學習佇列","Clinical queue"],["preshift","診前單","Pre-shift"]]]
    ];
    return `<nav class="study-preview-nav" aria-label="${text("學習路徑","Study paths")}">
      ${groups.map(([title,items])=>`<section><h3>${pair(...title)}</h3>${items.map(([ws,z,e])=>`<a href="#ws/${ws}">${pair(z,e)}</a>`).join("")}</section>`).join("")}
    </nav><div class="study-columns">
      <div class="study-list">
        <h3>${pair("主動回想","Active recall")}</h3>
        ${link("browse","按部位找檢查","Browse exams by region")}
        ${link("pharm","西藥遮答自測","Pharmacology recall")}
        <p>${text("先回想操作、陽性發現與限制，再開原卡核對。","Recall the procedure, positive finding and limitations before opening the card.")}</p>
      </div>
      <div class="study-list">
        <h3>${pair("國考附錄","NCBAHM 2026")}</h3>
        ${appendix("herb","A","中藥","Herbs · CH Appendix A")}
        ${appendix("formula","C","方劑","Formulas · CH Appendix C")}
        ${gap?.length ? `<details><summary>${text("附錄 C 未連到卡片","Unlinked Appendix C entries")} (${gap.length})</summary>${gap.map(item=>`<p>${esc(item.entry)}</p>`).join("")}</details>` : ""}
        ${K.boardTags?.coverage?.["ACPL Appendix A"] ? link("outline","針灸與生醫","ACPL · BIO") : ""}
        <h3>${pair("校內課程與考試","Coursework & exams")}</h3>
        ${schoolDomains().length ? link("school","入診考課件分類","Clinic Entry Exam coursework",String(schoolDomains().length)) : ""}
        ${link(board,"入診考與國考","Clinic Entry Exam · Board Exam", "Board Prep")}
        <p>${text("在 Board Prep 選入診考練中醫基礎，或選國考看進度與弱項。","In Board Prep, choose Clinic Entry Exam for foundations or Board Exam for progress and weak topics.")}</p>
        <div class="study-courses">
          ${link(board+"#swcs1","西醫臨床一","SWCS 1")}
          ${link(board+"#swcs2-final","西醫二期末","SWCS 2 Final")}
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
      ${answer ? `<div role="status" tabindex="-1">
        ${answer === row.id ? "" : `<p>${text("你的選擇","Your choice")} · ${name(options.find(r => r.id === answer))}</p>`}
        <strong>${answer === row.id ? text("答對","Correct") : text("原卡答案","Card answer")} · ${name(row)}</strong>
        ${row.cautions_zh || row.cautions_en ? `<p class="kv-alert">${pair(row.cautions_zh,row.cautions_en)}</p>` : ""}
        <p>${pair(row.limitations_zh,row.limitations_en)}</p></div>
        <button data-exam="${esc(row.id)}">${text("檢查原卡與來源","Card & sources")}</button>
        <button data-go="next">${round.index+1===total ? text("看結果","Results") : text("下一題","Next")}</button>` :
        `<div class="study-options">${options.map(r =>
          `<button data-answer="${esc(r.id)}">${name(r)}</button>`).join("")}</div>`}
    </div>`;
  }
  function render(focus = false) {
    if (!exams) init();
    const ready = pool.length >= 5;
    const resume = round && round.index < round.questions.length;
    if (view==="school") {
      host.innerHTML = `<button type="button" data-go="overview">← ${text("學習總覽","Overview")}</button>
        <div class="study-view" tabindex="-1">${schoolStudy()}</div>`;
      if (focus) {
        const title = host.querySelector(".study-view");
        title.focus({preventScroll:true});
        title.scrollIntoView({block:"start"});
      }
      return;
    }
    host.innerHTML = `<div class="study-lab">
      <div><p class="eyebrow">SWCS 2　/　LAB</p><h3>${pair("理學檢查","Physical examination")}</h3>
      <p>${text("本頁已練","Practiced here")} ${seen.size} / ${pool.length}　·　${text("重整後清除","Resets on reload")}</p></div>
      <div class="study-actions">
        ${ready && view !== "quiz" ? `<button data-go="start">${resume ? text("繼續自測","Resume") : text("自測 5 題","5 questions")}</button>` : ""}
        ${view === "browse" ? "" : `<button data-go="browse">${text("速查","Browse")} ${exams.length}</button>`}
        ${missed.size && !resume ? `<button data-go="retry">${text("重練錯題","Retry")} ${missed.size}</button>` : ""}
      </div></div>
      ${view !== "overview" ? `<button data-go="overview">← ${text("學習總覽","Overview")}</button>` : ""}
      <div class="study-view" tabindex="-1">${({overview,browse:directory,quiz,outline:boardStudy})[view]()}</div>`;
    if (focus) {
      const target = host.querySelector('.study-quiz [role="status"]') || host.querySelector(".study-view");
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"start"});
    }
  }
  host.addEventListener("click", e => {
    const schoolButton = e.target.closest("[data-school-domain],[data-school-group],[data-school-page],[data-school-card]");
    if (schoolButton && !schoolButton.disabled) return schoolAction(schoolButton);
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const {exam, go, answer, cond, sym} = b.dataset;
    if (cond) return globalThis.AcuTingExplorer.openDiagnosis("condition",cond);
    if (sym) return globalThis.AcuTingExplorer.navigate("symptom",sym);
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
    if (e.target.id==="ceeQuery") {
      school.term=e.target.value;
      school.page=0;
      const groups=schoolGroups(schoolDomains().find(d=>d.id===school.domain));
      host.querySelector("#ceeResults").innerHTML=schoolList(groups.find(g=>g.key===school.group)||groups[0]);
      return;
    }
    if (e.target.id === "studyAppendix" || e.target.id === "studyTerm") {
      if (e.target.id === "studyAppendix") {
        node = e.target.value;
        filter = host.querySelector("#studyTerm").value = "";
      } else filter = e.target.value;
      host.querySelector("#studyEntries").innerHTML = boardResults();
      return;
    }
    if (e.target.id !== "studyQuery" && e.target.id !== "studyRegion") return;
    if (e.target.id === "studyQuery") query = e.target.value;
    else region = e.target.value;
    host.querySelector("#studyResults").innerHTML = results();
  });
  function activate() {
    if (document.body.dataset.activeWs !== "study") return;
    render();
    if (view==="school" && school.returnTo) {
      const card=host.querySelector(`[data-school-card="${CSS.escape(school.returnTo)}"]`);
      school.returnTo="";
      card?.focus({preventScroll:true});
      card?.scrollIntoView({block:"nearest"});
    }
  }
  window.addEventListener("hashchange", activate);
  document.addEventListener("acuting:content-mode", activate);
  activate();
})();
