/* C4 opt-in learning/navigation preview. Reads the formal knowledge bundle. */
(function () {
  "use strict";
  if(new URLSearchParams(location.search).get("preview")!=="study")return;
  const K=globalThis.ACUTING_KNOWLEDGE, E=globalThis.AcuTingExplorer;
  if(!K || !E)return;
  const host=document.getElementById("studyPreview");
  if(!host)return;
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const tr=(zh,en)=>document.body.dataset.contentMode==="english"?en:zh+" · "+en;
  const exams=K.clinicalExams?.records||[];
  const board=K.boardTags;
  const byId=new Map([...(K.herbs?.records||[]),...(K.formulas?.records||[]),...exams].map(r=>[r.id,r]));
  const examRegions={neurologic:["神經","Neurologic"],lumbar:["腰椎","Lumbar"],lower_leg:["小腿","Lower leg"],ankle_foot:["踝足","Ankle & foot"],knee:["膝","Knee"],cranial_nerves:["腦神經","Cranial nerves"],cervical:["頸椎","Cervical"],thoracic_outlet:["胸廓出口","Thoracic outlet"],shoulder:["肩","Shoulder"],elbow:["肘","Elbow"],wrist_hand:["腕手","Wrist & hand"],hip_sacroiliac:["髖與薦髂","Hip & sacroiliac"]};
  const names=r=>document.body.dataset.contentMode==="english"?(r.name_en||r.name_zh):[r.name_zh,r.name_en].filter(Boolean).join(" · ");
  let region="",selected="",query="",boardNode="CH Appendix A";
  const pairs=[["cautions","注意事項","Cautions"],["screens_for","篩檢目的","Screens for"],["procedure","操作","Procedure"],["positive_finding","陽性發現","Positive finding"],["limitations","限制","Limitations"]];
  function textPair(r,k) {
    const en=r[k+"_en"], zh=r[k+"_zh"];
    const text=v=>Array.isArray(v)?v.join(" · "):v;
    return (en?`<p lang="en">${esc(text(en))}</p>`:"") + (zh && (document.body.dataset.contentMode!=="english"||!en)?`<p lang="zh-Hant">${esc(text(zh))}</p>`:"");
  }
  function renderResults() {
    const hits=exams.filter(r=>(!region||r.region===region)&&[r.name_en,r.name_zh,...(r.aliases||[])].join(" ").toLowerCase().includes(query.toLowerCase()));
    const chosen=hits.find(r=>r.id===selected)||hits[0];
    selected=chosen?.id||"";
    const card=chosen? `<article data-study-exam="${esc(chosen.id)}"><h3>${esc(names(chosen))}</h3>
      <p>${esc(tr("課程","Course"))} · ${esc((chosen.curriculum_refs||[]).join(", "))}</p>
      <div class="kv-alert"><h4>${esc(tr("注意事項","Cautions"))}</h4>${textPair(chosen,"cautions")}</div>
      <details><summary>${esc(tr("先回想，再看操作與判讀","Recall, then reveal procedure and findings"))}</summary>
      ${pairs.slice(1).map(([k,zh,en])=>`<h4>${esc(tr(zh,en))}</h4>${textPair(chosen,k)}`).join("")}
      ${chosen.if_positive? `<h4>${esc(tr("陽性時","If positive"))}</h4>${textPair(chosen.if_positive,"context")}${textPair(chosen.if_positive,"text")}`:""}
      ${(chosen.supports_condition_ids||[]).length?`<h4>${esc(tr("相關病症卡","Related condition cards"))}</h4>${chosen.supports_condition_ids.filter(id=>(K.conditionCanon?.records||[]).some(r=>r.id===id)).map(id=>`<button type="button" data-study-condition="${esc(id)}">${esc(names(K.conditionCanon.records.find(r=>r.id===id)))}</button>`).join("")}`:""}</details>
      <details><summary>${esc(tr("來源","Sources"))}</summary><ul>${[...new Set(Object.values(chosen.field_sources||{}).flatMap(v=>(Array.isArray(v)?v:[]).map(s=>s.source)).filter(Boolean))].map(id=>{const ref=globalThis.AcuTingExamCheck?.resolveSource(K.clinicalExams,id);return `<li>${ref?.url&&/^https:\/\//.test(ref.url)?`<a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">${esc(ref.label)}</a>`:esc(ref?.label||id)}</li>`}).join("")}</ul></details>
      </article>`:`<p>${esc(tr("無符合檢查","No matching exams"))}</p>`;
    host.querySelector("[data-study-exams]").innerHTML=`<p role="status">${hits.length}/${exams.length}</p><label>${esc(tr("檢查","Exam"))}<select data-study-pick>${hits.map(r=>`<option value="${esc(r.id)}" ${r.id===selected?"selected":""}>${esc(names(r))}</option>`).join("")}</select></label>${card}`;
    host.querySelector("[data-study-pick]")?.addEventListener("change",e=>{selected=e.target.value;renderResults();host.querySelector("[data-study-pick]")?.focus();});
  }
  function renderBoard() {
    const list=(board?.records||[]).filter(r=>byId.has(r.id)&&r.tags.some(t=>t.node===boardNode&&t.basis==="appendix_listed"));
    const coverage=board?.coverage?.[boardNode];
    host.querySelector("[data-study-board]").innerHTML=coverage?`<p>${coverage.matched}/${coverage.entries} ${esc(tr("考綱條目","Outline entries"))} · ${list.length} ${esc(tr("卡片","cards"))}</p><ul>${list.map(r=>`<li><button type="button" data-study-open="${esc(r.id)}">${esc(names(byId.get(r.id)))}</button></li>`).join("")}</ul>
      ${(board.unmatched||[]).filter(t=>t.node===boardNode).map(t=>`<p>${esc(tr("缺少對應卡","Missing card"))} · ${esc(t.entry)}</p>`).join("")}`:`<p>${esc(tr("考綱資料未載入","Outline data unavailable"))}</p>`;
  }
  const groups=[
    [["從表現查起","Start from symptoms"],[["symptom","症狀","Symptoms"],["condition","病症","Conditions"],["comparison","鑑別","Comparisons"]]],
    [["查方藥","Medicines"],[["formula","方劑","Formulas"],["herb","中藥","Herbs"],["pharm","西藥","Pharmacology"]]],
    [["查經穴","Channels & points"],[["channels","經絡","Channels"],["acu","穴位","Acupoints"]]],
    [["複習","Review"],[["learn","學習","Learning"]]]
  ];
  function render() {
    host.hidden=false;
    host.innerHTML=`<h2>${esc(tr("學習導航預覽","Study navigation preview"))}</h2><nav class="study-preview-nav">
      ${groups.map(([title,items])=>`<section><h3>${esc(tr(...title))}</h3>${items.map(([ws,z,e])=>`<a href="#ws/${ws}">${esc(tr(z,e))}</a>`).join("")}</section>`).join("")}</nav>
      <details class="study-preview-panel" open><summary>NCBAHM · ${esc(tr("正式考綱","Official outline"))}</summary>
      <label>${esc(tr("附錄","Appendix"))}<select data-study-node>
      ${["CH Appendix A","CH Appendix C"].map(n=>`<option ${n===boardNode?"selected":""}>${n}</option>`).join("")}</select></label>
      <div data-study-board></div></details>
      <details class="study-preview-panel" open><summary>SWCS2 · ${esc(tr("理學檢查複習","Physical exam review"))}</summary>
      <p>${esc(tr("Clinic Entry Exam：依現有課程檢查練習。","Clinic Entry Exam practice using existing course exam cards."))}</p>
      <label>${esc(tr("部位","Region"))}<select data-study-region><option value="">${esc(tr("全部","All"))}</option>
      ${[...new Set(exams.map(r=>r.region))].map(k=>`<option value="${esc(k)}" ${k===region?"selected":""}>${esc(tr(...(examRegions[k]||[k,k])))}</option>`).join("")}</select></label>
      <input type="search" data-study-search aria-label="${esc(tr("搜尋檢查","Search exams"))}" value="${esc(query)}">
      <div data-study-exams></div></details>`;
    renderBoard();renderResults();
    host.querySelector("[data-study-node]").addEventListener("change",e=>{boardNode=e.target.value;renderBoard();});
    host.querySelector("[data-study-region]").addEventListener("change",e=>{region=e.target.value;renderResults();});
    host.querySelector("[data-study-search]").addEventListener("input",e=>{query=e.target.value;renderResults();});
  }
  host.addEventListener("click",e=>{
    const btn=e.target.closest("[data-study-open]");
    if(btn){const id=btn.dataset.studyOpen;globalThis.ACUTING_KNOWLEDGE_API.openDetail(id.split(".")[0],id);}
    const cond=e.target.closest("[data-study-condition]");
    if(cond)openKnowledgeRecord("condition",cond.dataset.studyCondition);
  });
  document.addEventListener("acuting:content-mode",render);
  render();
})();
