// Read-only study workspace. The five-question quiz lives in this page's memory; learned / review marks go through js/study-cee.js (this device only).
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
  globalThis.AcuTingStudyHub = { regions }; // 部位名稱只有這一份,症狀樹也用
  let exams, pool, round, outline;
  let node = "ACPL Appendix A", filter = "";
  let view = "overview", query = "", fromSchool = false, cee = null;
  const missed = new Set(), seen = new Set();
  const stats = {answered:0, correct:0};
  const lab = r => r.curriculum_refs?.find(ref => /^swcs2_lab#(?:[1-9]|[1-4]\d|50)$/.test(ref));
  const number = r => Number(lab(r).split("#")[1]);
  function init() {
    const slots = new Set(), ids = new Set();
    exams = (K.clinicalExams?.records || []).filter(r => {
      const ref=lab(r);
      if(!ref || !r.id || (r.tier && r.tier!=="core_exam") || r.review_status==="deprecated" || r.status==="retired" || slots.has(ref) || ids.has(r.id))return false;
      slots.add(ref); ids.add(r.id);
      return true;
    }).sort((a,b) => number(a)-number(b));
    pool = exams.filter(r => r.positive_finding_en && r.positive_finding_zh && r.name_en && r.name_zh);
    cee = globalThis.AcuTingCee?.create({ K, api, english, text, esc, pair, exams:()=>exams, courses,
      quizStats:()=>({...stats,ready:pool.length>=5}) }) || null;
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
    return `<section class="cee-detail" tabindex="-1" aria-label="${esc(text(d.title_zh,d.title_en))}">
      ${current?.rows.length ? `<div class="cee-groups">${groups.length>1 ? groups.map(g=>`<button type="button" data-school-group="${esc(g.key)}" aria-pressed="${current===g}">${pair(...g.labels)} · ${g.rows.length}</button>`).join("") : ""}</div>
        <label>${text("查這一組","Search this group")} <input id="ceeQuery" type="search" autocomplete="off" value="${esc(school.term)}"></label>
        <div id="ceeResults">${schoolList(current)}</div>` :
        `<strong>${text("尚無可核對的卡片","No linked study cards")}</strong>${gap}`}
      ${sources ? `<details><summary>${text("課件來源","Course sources")} · ${d.course_sources.length}</summary><ul>${sources}</ul></details>` : ""}
    </section>`;
  }
  function courses() {
    return `<div class="study-courses">
          ${link(board+"#swcs1","西醫臨床一","SWCS 1")}
          ${link(board+"#swcs2-final","西醫二期末","SWCS 2 Final")}
          ${link(board+"#swcs3","西醫臨床三","SWCS 3")}
        </div>`;
  }
  function schoolStudy() {
    const domains = schoolDomains();
    // Count a card once within each topic, even if it belongs to two point groups.
    const counts = new Map(domains.map(d=>{
      const cards = new Set();
      for (const {kind,rows} of schoolGroups(d)) {
        for (const r of rows) cards.add(kind+"|"+(kind==="channel"||kind==="point" ? r.code : r.id));
      }
      return [d.id,cards.size];
    }));
    const available = new Set(domains.filter(d=>counts.get(d.id)).map(d=>d.id));
    const headings = {
      "cee.five_shu": ["特定穴","Special points"],
      "cee.channels_primary": ["經絡與定位","Channels & location"],
      "cee.cnt_safety": ["安全與理學檢查","Safety & physical examination"],
      "cee.point_selection_ddx": ["臨床推理","Clinical reasoning"]
    };
    return `<section class="cee">
      <h3>${pair("入診考","Clinic Entry Exam")}</h3>
      <p>${pair("依課件整理，非學校官方範圍","Based on coursework. Not the official school exam outline.")}</p>
      <div class="study-list">
        <h4>${pair("西醫臨床課程","SWCS courses")} · Board Prep ↗</h4>
        ${courses()}
        ${!available.has("cee.swcs1_skills") && !available.has("cee.swcs3_labs") ?
          `<p>${pair("本站尚未收錄 SWCS 1 技能與 SWCS 3 檢驗判讀卡。","SWCS 1 skills and SWCS 3 lab interpretation cards are not available here yet.")}</p>` : ""}
        ${link("browse","按部位、症狀或疾病找檢查","Browse by region, symptom or condition",String(exams.length))}
        ${pool.length>=5 ? link("start","理學檢查自測","Physical exam quiz",round && round.index<round.questions.length ? text("繼續","Resume") : "5") : ""}
        ${missed.size && !(round && round.index<round.questions.length) ? link("retry","重練錯題","Retry missed questions",String(missed.size)) : ""}
      </div>
      <p class="cee-key">${text("有卡片的課件類別","Topics with linked cards")} ${available.size} / ${domains.length} · ${text("缺口","Gaps")} ${domains.length-available.size}</p>
      ${domains.map(d=>`${headings[d.id] ? `<h4 class="cee-topic-heading">${pair(...headings[d.id])}</h4>` : ""}
      <div class="cee-domain">
        <button type="button" data-school-domain="${esc(d.id)}" aria-expanded="${school.domain===d.id}">
          <span>${pair(d.title_zh,d.title_en)}</span>
          <small>${available.has(d.id) ? counts.get(d.id) : text("缺口","Gap")} ${school.domain===d.id?"−":"+"}</small>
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
        ${courses()}
      </div>
    </div>`;
  }
  // Follow exam → condition → symptom IDs only. A symptom must belong to
  // the selected condition, even when an exam references several conditions.
  const methods = {
    neurologic_sign:["神經學徵象","Neurologic sign"], physical_test:["理學測試","Physical test"],
    physical_sign:["理學徵象","Physical sign"], cranial_nerve_exam:["腦神經檢查","Cranial nerve exam"],
    neurologic_exam:["神經學檢查","Neurologic exam"]
  };
  const facets = {studyRegion:"",studySymptom:"",studyCondition:"",studyMethod:""};
  const lookup = list => new Map((list || []).filter(live).map(r=>[r.id,r]));
  const diagnoses = lookup(K.conditionCanon?.records);
  const symptoms = lookup(K.symptoms?.records);
  const linked = exam => (exam.supports_condition_ids || []).map(id=>diagnoses.get(id)).filter(Boolean);
  function examGap(r) {
    const ds=linked(r);
    if (!ds.length) return text("缺疾病連結","No condition link");
    if (!ds.some(d=>d.sign_symptom_ids?.some(id=>symptoms.has(id)))) {
      return text("疾病尚缺症狀連結","No linked symptom via condition");
    }
    return "";
  }
  function examPath() {
    const {studyRegion:region,studySymptom:sym,studyCondition:cond,studyMethod:method} = facets;
    const area = exams.filter(r=>!region || r.region===region);
    const relevant = d => !sym || d.sign_symptom_ids?.includes(sym);
    const conditions = area.flatMap(linked);
    const signs = conditions.flatMap(d=>d.sign_symptom_ids || []).filter(id=>symptoms.has(id));
    const rows = area.filter(r=>{
      const ds = linked(r);
      if (cond==="unlinked") return !sym && !ds.length;
      return (!sym && !cond) || ds.some(d=>relevant(d) && (!cond || d.id===cond));
    });
    return {
      regions:exams.map(r=>r.region), signs, conditions:conditions.filter(relevant).map(d=>d.id),
      unlinked:!sym && area.some(r=>!linked(r).length), types:rows.map(r=>r.exam_type),
      rows:rows.filter(r=>!method || r.exam_type===method)
    };
  }
  function results(path=examPath()) {
    const term = query.trim().toLowerCase();
    const rows = path.rows.filter(r=>[r.name_en,r.name_zh,...(r.aliases || []), "#"+number(r)]
      .some(s => s?.toLowerCase().includes(term)));
    const selected = [symptoms.get(facets.studySymptom),diagnoses.get(facets.studyCondition)].filter(Boolean);
    return (selected.length ? `<div class="study-selection">${selected.map(name).join(" → ")}</div>` : "") +
      `<p role="status">${rows.length} / ${exams.length} ${rows.length ? "" : text("查無符合的檢查","No matching exams")}</p>` + rows.map(r =>
      `<button data-exam="${esc(r.id)}"><span>${name(r)}</span><small>${examGap(r)}
        ${missed.has(r.id)?text("再練","Retry"):""} #${number(r)} →</small></button>`).join("");
  }
  function directory() {
    const path = examPath();
    const label = ([zh,en]) => english() ? en : [zh,en].filter(Boolean).join(" · ");
    const title = r => label([r.name_zh,r.name_en]);
    function select(id,all,keys,display) {
      const options = Array.from(new Set(keys), k=>[k,display(k)]).sort((a,b)=>a[1].localeCompare(b[1]));
      return `<select id="${id}" aria-label="${esc(label(all))}">
        <option value="">${esc(label(all))}</option>${options.map(([k,v])=>
          `<option value="${esc(k)}"${facets[id]===k?" selected":""}>${esc(v)}</option>`).join("")}</select>`;
    }
    return `<p>${pair("可從症狀開始。症狀依疾病卡連結，僅供查找。","Start with a symptom or region. Symptom links come from condition cards and are for navigation only.")}</p>
      <div class="study-search study-path">
      ${select("studyRegion",["全部部位","All regions"],path.regions,k=>label(regions[k] || [k,k]))}
      ${select("studySymptom",["全部症狀","All symptoms"],path.signs,k=>title(symptoms.get(k)))}
      ${select("studyCondition",["全部疾病","All conditions"],path.unlinked?[...path.conditions,"unlinked"]:path.conditions,
        k=>k==="unlinked" ? label(["缺疾病連結","No condition link"]) : title(diagnoses.get(k)))}
      ${select("studyMethod",["全部檢查方式","All exam types"],path.types,k=>label(methods[k] || [k,k]))}
      </div><div class="study-search"><input type="search" id="studyQuery" value="${esc(query)}"
      aria-label="${text("搜尋檢查","Search exams")}" placeholder="${text("檢查名稱、別名或 #編號","Test, alias or #number")}">
      <button type="button" data-go="clear">${text("清除篩選","Clear filters")}</button></div>
      <div class="study-list study-directory" id="studyResults">${results(path)}</div>`;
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
    if (!q) return `<div class="study-quiz"><h3>${pair("本輪答對","Correct this round")}　${round.score} / ${total}</h3>
      <button data-go="start">${pair("下一輪","Next round")}</button></div>`;
    const {row, options, answer} = q;
    return `<div class="study-quiz">
      <p>${round.index+1} / ${total}　·　${pair("哪張檢查卡記載了這項陽性發現？","Which test card lists this positive finding?")}</p>
      <h3>${pair(row.positive_finding_zh,row.positive_finding_en)}</h3>
      ${answer ? `<div role="status" tabindex="-1">
        ${answer === row.id ? "" : `<p>${pair("你的選擇","Your choice")} · ${name(options.find(r => r.id === answer))}</p>`}
        <strong>${answer === row.id ? pair("答對","Correct") : pair("原卡答案","Card answer")} · ${name(row)}</strong>
        ${row.cautions_zh || row.cautions_en ? `<p class="kv-alert">${pair(row.cautions_zh,row.cautions_en)}</p>` : ""}
        <p>${pair(row.limitations_zh,row.limitations_en)}</p></div>
        <button data-exam="${esc(row.id)}">${pair("檢查原卡與來源","Card & sources")}</button>
        <button data-go="next">${round.index+1===total ? pair("看結果","Results") : pair("下一題","Next")}</button>` :
        `<div class="study-options">${options.map(r =>
          `<button data-answer="${esc(r.id)}">${name(r)}</button>`).join("")}</div>`}
    </div>`;
  }
  function render(focus = false) {
    if (!exams) init();
    const ready = pool.length >= 5;
    const resume = round && round.index < round.questions.length;
    if (view==="school" || view==="topics") {
      const dashboard = cee && view==="school"; // 模組沒載入時退回課件類別,不留空白頁
      host.innerHTML = `<button type="button" data-go="${cee && view==="topics" ? "school" : "overview"}">← ${cee && view==="topics" ? text("入診考","Clinic Entry Exam") : text("學習總覽","Overview")}</button>
        <div class="study-view" tabindex="-1">${dashboard ? cee.view() : schoolStudy()}</div>`;
      if (focus) {
        const title = host.querySelector(".study-view");
        title.focus({preventScroll:true});
        title.scrollIntoView({block:"start"});
      }
      return;
    }
    host.innerHTML = `<div class="study-lab">
      <div><p class="eyebrow">SWCS 2　/　LAB</p><h3>${pair("理學檢查","Physical examination")}</h3>
      <p>${pair("本頁已練","Practiced here")} ${seen.size} / ${50}　·　${pair("重整後清除","Resets on reload")}</p></div>
      <div class="study-actions">
        ${ready && view !== "quiz" ? `<button data-go="start">${resume ? text("繼續自測","Resume") : text("自測 5 題","5 questions")}</button>` : ""}
        ${view === "browse" ? "" : `<button data-go="browse">${text("速查","Browse")} ${exams.length}</button>`}
        ${missed.size && !resume ? `<button data-go="retry">${text("重練錯題","Retry")} ${missed.size}</button>` : ""}
      </div></div>
      ${view==="overview" && cee ? cee.tiers() : ""}
      ${view !== "overview" ? `<button data-go="overview">← ${text("學習總覽","Overview")}</button>` : ""}
      ${fromSchool ? `<button type="button" data-go="school">← ${text("入診考課件","Clinic Entry Exam")}</button>` : ""}
      <div class="study-view" tabindex="-1">${({overview,browse:directory,quiz,outline:boardStudy})[view]()}</div>`;
    if (focus) {
      const target = host.querySelector('.study-quiz [role="status"]') || host.querySelector(".study-view");
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"start"});
    }
  }
  host.addEventListener("click", e => {
    const ceeButton = e.target.closest("[data-cee]");
    if (ceeButton && cee && !ceeButton.disabled) {
      if (ceeButton.dataset.cee==="tier" && view!=="school") {
        view="school"; fromSchool=false;
        cee.click(ceeButton.dataset);
        return render(true);
      }
      return ceeRender(cee.click(ceeButton.dataset));
    }
    const schoolButton = e.target.closest("[data-school-domain],[data-school-group],[data-school-page],[data-school-card]");
    if (schoolButton && !schoolButton.disabled) return schoolAction(schoolButton);
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const {exam, go, answer, cond, sym} = b.dataset;
    if (cond) return globalThis.AcuTingExplorer.openDiagnosis("condition",cond);
    if (sym) return globalThis.AcuTingExplorer.navigate("symptom",sym);
    if (exam) return api.openExam(exam);
    if (["pharm","herb","formula"].includes(go)) return api.openStudyList(go);
    if (go==="clear") {
      for (const key of Object.keys(facets)) facets[key]="";
      query="";
      return render(true);
    }
    if (go==="overview") fromSchool=false;
    if ((view==="school" || view==="topics") && !["overview","school","topics"].includes(go)) fromSchool=true;
    if (go==="school") fromSchool=false;
    if (answer) {
      const q = round.questions[round.index];
      if (q.answer || !q.options.some(r => r.id === answer)) return;
      q.answer = answer;
      seen.add(q.row.id);
      stats.answered++;
      if (answer === q.row.id) { stats.correct++; round.score++; missed.delete(q.row.id); }
      else { missed.add(q.row.id); cee?.progress.set("exam|"+q.row.id, "review"); } // 答錯的進「待複習」
    } else if (go === "next") round.index++;
    else if (go === "retry") start(true);
    else if (go === "start") {
      if (round && round.index < round.questions.length) view = "quiz";
      else start(false);
    } else view = go;
    render(true);
  });
  /* 入診考頁自己重畫。換頁回到頁首;展開、遮答案時焦點留在剛按的那顆鈕,畫面不跳。 */
  function ceeRender(result) {
    if (!result) return;
    if (result.top) return render(true);
    render();
    const target = host.querySelector(result.focus);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"nearest"});
  }
  host.addEventListener("input", e => {
    if (cee && (e.target.id==="ceeDdx" || e.target.dataset?.ceeFilter)) return ceeRender(cee.change(e.target));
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
    const id = e.target.id;
    if (id==="studyQuery") {
      query=e.target.value;
      host.querySelector("#studyResults").innerHTML=results();
    } else if (Object.hasOwn(facets,id)) {
      facets[id]=e.target.value;
      const keys=Object.keys(facets);
      for (const child of keys.slice(keys.indexOf(id)+1)) facets[child]="";
      host.querySelector(".study-view").innerHTML=directory();
      host.querySelector("#"+id).focus({preventScroll:true});
    }
  });
  function activate(event) {
    if (document.body.dataset.activeWs !== "study") return;
    // A delayed hashchange can arrive after Back. Restore only on the actual return.
    if (event?.newURL && event.newURL!==location.href) return;
    const returnKey=school.returnTo || document.activeElement?.dataset.schoolCard;
    render();
    if ((view==="school" || view==="topics") && returnKey) {
      const card=host.querySelector(`[data-school-card="${CSS.escape(returnKey)}"]`);
      school.returnTo="";
      card?.focus({preventScroll:true});
      card?.scrollIntoView({block:"nearest"});
    }
  }
  window.addEventListener("hashchange", activate);
  document.addEventListener("acuting:content-mode", activate);
  activate();
})();
