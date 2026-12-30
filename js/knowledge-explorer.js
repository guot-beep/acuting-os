/* Read-only index for the two pilot workspaces. No clinical state or inferred links. */
(function (root) {
  "use strict";
  const arr = value => Array.isArray(value) ? value : [];
  const unique = values => [...new Set(values.filter(Boolean))];
  const records = data => arr(data?.records).filter(r => r.review_status !== "deprecated" && r.status !== "retired");
  const byId = list => new Map(list.map(r => [r.id, r]));
  const variants = s => [...arr(s.differentiation_zh), ...arr(s.differentiation_en)];
  const pointsTo = s => unique(variants(s).flatMap(v => arr(v.points_to)));

  function catalog(K, kind) {
    const symptoms = records(K.symptoms), comparisons = records(K.comparisons);
    const patterns = byId(records(K.patternLibrary)), formulas = byId(records(K.formulas));
    const rows = kind === "symptom" ? symptoms : comparisons;
    const categories = byId(arr(K.symptomTaxonomy.categories));
    const families = byId(records(K.patternFamilyVocabulary));
    const groups = new Map();
    function put(axis, key, zh, en, row) {
      const id = axis + "/" + key;
      if (!groups.has(id)) groups.set(id, { id, axis, zh, en, ids: new Set() });
      groups.get(id).ids.add(row.id);
    }
    for (const row of rows) {
      if (kind === "symptom") {
        const tags = arr(row.taxonomy_ids).map(id => categories.get(id)).filter(Boolean);
        if (!tags.length) put("system", "other", "未分類", "Unclassified", row);
        tags.forEach(t => put("system", t.id, t.name_zh, t.name_en, row));
        const modes = { patient_reported:["病人自述","Patient reported"], examiner_observed:["檢查觀察","Examiner observed"] };
        for (const mode of unique([...arr(row.observation_modes), row.primary_mode])) {
          put("observation", mode, ...(modes[mode] || [mode,mode]), row);
        }
      } else if (row.type === "formula_comparison") {
        const tags = unique(row.compares.map(id => formulas.get(id)?.category));
        for (const tag of tags.length ? tags : ["未分類 / Unclassified"]) {
          const [zh,en] = tag.split(" / ");
          put("formula", tag, zh, en || zh, row);
        }
      } else if (row.type !== "comparison") {
        put("family","other","未分類","Unclassified",row);
      }
      const ids = kind === "symptom" ? pointsTo(row) : row.compares;
      const tags = unique(arr(ids).map(id => families.get(patterns.get(id)?.pattern_family)));
      tags.forEach(t => put("family", t.id, t.name_zh, t.name_en, row));
      if (!tags.length && row.type === "comparison") put("family","other","未分類","Unclassified",row);
    }
    return { groups, rows, symptoms, comparisons, patterns, formulas };
  }

  // 檢查卡的別名欄叫 aliases,不是 aliases_zh/en;手機鍵盤打出來的是彎引號
  const foldQuotes = s => s.replace(/[’‘]/g,"'");
  const searchText = r => foldQuotes([r.id,r.name_zh,r.name_en,r.pinyin,...arr(r.aliases),...arr(r.aliases_zh),...arr(r.aliases_en)].filter(Boolean).join(" ").toLowerCase());

  function graph(K, points) {
    const nodes = new Map(), edges = new Map(), gaps = new Map();
    function register(kind, list) {
      for (const r of list) {
        nodes.set(r.id,{ kind, r });
        edges.set(r.id,new Map());
      }
    }
    for (const [kind, key] of Object.entries({
      symptom:"symptoms", comparison:"comparisons", pattern:"patternLibrary", formula:"formulas",
      condition:"conditionCanon", tdis:"tdisRegistry", exam:"clinicalExams", herb:"herbs",
      pharm:"pharmDrugs", alert:"redFlagRegistry"
    })) register(kind, records(K[key]));
    register("legacy", records(K.conditions));
    register("legacyDisease", arr(K.conditions?.eastern_diseases));
    register("point", arr(points).map(p => ({id:"point/"+p.code, name_zh:p.code+" "+(p.chinese||p.nameZh||""), name_en:p.code+" "+(p.english||p.nameEn||"")})));
    register("flag", arr(K.safetyFlagVocabulary.flags).map(f => ({...f, id:"flag/"+f.id})));
    function link(from, id, field) {
      if (!id || from === id) return;
      if (!nodes.has(id)) {
        if (!gaps.has(from)) gaps.set(from,new Set());
        gaps.get(from).add(id);
        return;
      }
      const source = from+" · "+field;
      edges.get(from).set(id,source);
      edges.get(id).set(from,source);
    }
    for (const [id, {kind,r}] of nodes) {
      const connect = (field, ids=r[field]) => arr(ids).forEach(to => link(id, to, field));
      if (kind === "symptom") {
        connect("differentiation.points_to",pointsTo(r));
        connect("safety_flags",arr(r.safety_flags).map(f => "flag/"+f));
      } else if (kind === "comparison") {
        connect("compares");
        link(id,r.source_condition_id,"source_condition_id");
      } else if (kind === "legacy") {
        connect("related_tcm_patterns"); connect("related_eastern_diseases");
      } else if (kind === "condition") {
        connect("sign_symptom_ids"); connect("related_patterns"); connect("red_flag_record_ids");
      } else if (kind === "tdis") {
        connect("key_manifestation_ids"); connect("related_patterns");
      } else if (kind === "pattern") {
        connect("typical_formulas"); connect("typical_points",arr(r.typical_points).map(code => "point/"+code));
        connect("differential_patterns",arr(r.differential_patterns).map(d => d.pattern_id));
      } else if (kind === "formula") {
        connect("composition.herb_id",arr(r.composition).map(h => h.herb_id));
        connect("tcm_pattern_ids");
      } else if (kind === "exam") connect("supports_condition_ids");
      else if (kind === "pharm") connect("indication_condition_ids");
    }
    return {nodes,edges,gaps};
  }

  /* ── 症狀樹 ── 一次只展開一層。每一層只讀 graph() 已有的直接關聯:沒有就說沒有,不推論、不補反向連結。
   * pick 是走到這裡之前選的那一個(病症 / 證型),選了才往下看它的內容。回傳純資料,畫面在 mount()。 */
  const LAYERS = {
    symptom:["region","condition","exam","reading","flags","pattern","treatment"],
    condition:["symptom","exam","reading","flags","pattern","treatment"],
    pattern:["symptom","condition","tdis","differ","treatment"],
    point:["pattern","symptom","condition"],
    formula:["herb","pattern","symptom","condition"],
    exam:["region","reading","condition","flags","pattern","treatment"]
  };
  function walk(K,G,start,pick={}) {
    const node=G.nodes.get(start);
    if(!node||!LAYERS[node.kind])return null;
    const near=(id,kind)=>[...(G.edges.get(id)||[])].filter(([to])=>G.nodes.get(to).kind===kind).map(([to,source])=>({to,source,via:id}));
    const once=rows=>[...new Map(rows.map(x=>[x.to,x])).values()];
    const self=kind=>node.kind===kind?[{to:start}]:null;
    const usesPattern=node.kind==="point"||node.kind==="formula";
    const pattern=self("pattern")||once([...near(start,"pattern"),...(pick.condition&&!usesPattern?near(pick.condition,"pattern"):[])]);
    const chosenPattern=node.kind==="pattern"?start:pattern.some(x=>x.to===pick.pattern)?pick.pattern:"";
    // 穴位與方劑卡自己沒有症狀、病症欄:先選一個證型,才列那個證型卡寫的
    const from=usesPattern?chosenPattern:start;
    const condition=self("condition")||(from?near(from,"condition"):[]);
    const chosen=condition.some(x=>x.to===pick.condition)?condition.filter(x=>x.to===pick.condition):condition;
    const exam=self("exam")||once(chosen.flatMap(x=>near(x.to,"exam")));
    const treatment=chosenPattern?[...near(chosenPattern,"formula"),...near(chosenPattern,"point")]:[];
    return {kind:node.kind,layers:LAYERS[node.kind],needsPattern:usesPattern&&!chosenPattern,chosenPattern,chosenCondition:chosen.length===1&&chosen[0].to===pick.condition?pick.condition:"",
      condition,exam,reading:exam,pattern,treatment,symptom:self("symptom")||(from?near(from,"symptom"):[]),herb:near(start,"herb"),tdis:near(start,"tdis"),
      differ:node.kind==="pattern"?near(start,"pattern"):[],flags:[...(node.kind==="symptom"?[{to:start}]:[]),...chosen.map(x=>({to:x.to}))].filter(({to})=>{
        const c=G.nodes.get(to).r;return arr(c.red_flags_zh).length||arr(c.red_flags_en).length||near(to,"alert").length;}),
      region:unique(exam.map(x=>G.nodes.get(x.to).r.region)),system:arr(node.r.taxonomy_ids)};
  }

  // Select only after the hash router and the lazy reader have both mounted.
  function navigate(kind,id) {
    const hash="#ws/"+kind;
    const pick=()=>{
      if(location.hash===hash)document.getElementById(kind+"Filter")
        .dispatchEvent(new CustomEvent("knowledge-select",{detail:id}));
    };
    if(location.hash===hash) return pick();
    root.addEventListener("hashchange",pick,{once:true});
    location.hash=hash;
  }
  function readerText(esc,english) {
    const hasChinese = value => /[\u3400-\u9fff]/.test(value);
    const tr = (z,e) => english() ? (e || (hasChinese(z) ? "Original text: Chinese · " + z : z)) : [z,e!==z?e:""].filter(Boolean).join(" · ");
    // Missing names stay visibly unlabelled, never turn an internal slug into a diagnosis.
    const name = r => tr(r.name_zh||r.title_zh||r.trigger_zh, r.name_en||r.title_en||r.trigger_en) ||
      tr("名稱未登錄","Name unavailable")+" · "+r.id;
    const pair = (z,e) => {
      const line = v => arr(v).length ? v.join(" · ") : typeof v==="string" ? v : "";
      const zh=line(z), en=line(e);
      if (!zh && !en) return `<span class="kv-gap">${esc(tr("無資料","Not recorded"))}</span>`;
      return (hasChinese(zh) && english() && !en ? '<strong class="kv-gap">Original text: Chinese</strong> ' : "") +
        (zh && (!english()||!en) ? `<span lang="zh-Hant">${esc(zh)}</span>` : "") +
        (en && (english() || zh!==en) ? `<span lang="en">${english() && hasChinese(en) ? '<strong class="kv-gap">Includes Chinese source text</strong> ' : ""}${esc(en)}</span>` : "");
    };
    const both = (r,k) => {
      const z=r[k+"_zh"],e=r[k+"_en"];
      const mismatch=Array.isArray(z)&&Array.isArray(e)&&z.length!==e.length;
      if(["cautions","red_flags","limitations","text"].includes(k) && (!String(z||"").trim()||!String(e||"").trim()||mismatch)){
        return `<strong class="k-translation-alert">${esc(tr("安全資料或譯文不完整，請核對原文。","Safety information or translation incomplete. Check the source."))}</strong>`
          + pair(z,mismatch?"":e)+(mismatch&&e.length?pair("",e):"");
      }
      return pair(z,e);
    };
    return {tr,name,pair,both};
  }
  function referenceDialog(type,r,K,esc,english) {
    const {tr,name,both}=readerText(esc,english);
    const dialog=document.createElement("dialog");
    dialog.className="kv-exam";
    const intro=`<form method="dialog"><button>${esc(tr("返回","Back"))}</button></form>`;
    dialog.innerHTML=type!=="exam"?intro+`<h2>${esc(name(r))}</h2>
      ${type==="legacy"?`<div class="kv-alert">${both(r,"red_flags")}</div>`:esc(r.classical_category)}
      <p>${esc(arr(r.common_documentation_topics).join(" · "))}</p><small>${esc(r.review_status)} · ${esc(r.id)}</small>`:intro+`
      <h2>${esc(name(r))}</h2>${["cautions","screens_for","procedure","positive_finding","limitations"].map((k,i)=>`<h3>${esc(tr(...[["注意事項","Cautions"],["篩檢目的","Screens for"],["操作","Procedure"],["陽性發現","Positive finding"],["限制","Limitations"]][i]))}</h3><p class="${i?"":"kv-alert"}">${both(r,k)}</p>`).join("")}
      <small>${esc(r.review_status)} · ${esc(arr(r.curriculum_refs).join(" · "))}</small>`;
    if(type==="exam"){
      const ip=r.if_positive, tier=K.clinicalExams?.action_tier_vocabulary?.[ip?.action_tier];
      const guidance=ip ? `${both(ip,"context")}${both(ip,"text")}<p>${esc(tier ? tr(tier.zh,tier.en) : tr("來源未列轉介時效","Referral timing unspecified in the source"))}</p>` :
        esc(tr("轉診條件未查證，來源未列陽性後續步驟。","Referral criteria unverified. No sourced next step on this card."));
      dialog.querySelector(".kv-alert").insertAdjacentHTML("afterend",`<section data-exam-guidance><h3>${esc(tr("陽性時","If positive"))}</h3>${guidance}</section>`);
    }
    if(type==="exam" && root.AcuTingExamCheck){
      const sources=unique([...Object.values(r.field_sources||{}).flatMap(v=>arr(v).map(ref=>ref.source)),
        r.accuracy?.source,...arr(r.if_positive?.sources)]);
      const refs=sources.map(key=>root.AcuTingExamCheck.resolveSource(K.clinicalExams,key));
      const links=refs.map(ref=>/^https:\/\//.test(ref.url)
        ? `<a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">${esc(ref.label)}</a>`
        : esc(ref.label)).join(" · ");
      if(links)dialog.insertAdjacentHTML("beforeend",`<p>${links}</p>`);
    }
    document.body.append(dialog);
    dialog.addEventListener("close",()=>dialog.remove(),{once:true});
    return dialog.showModal();
  }
  function openDiagnosis(type,id) {
    if(root.ACUTING_KNOWLEDGE_API?.openConditionPreview?.(id))return;
    root.addEventListener("hashchange",()=>{
      if (location.hash !== "#ws/condition") return;
      const f=document.getElementById("conditionFilter");
      f.value=id;
      document.querySelector('[data-dx-type="'+(type==="condition"?"cond":"tdis")+'"]').click();
      const target=document.querySelector('[data-record-id="'+CSS.escape(id)+'"]');
      target?.closest("details")?.setAttribute("open","");
      requestAnimationFrame(()=>target?.scrollIntoView({block:"start"}));
    },{once:true});
    location.hash="ws/condition";
  }
  let index;
  function mount({K,kind,host,input,render,esc,english,search}) {
    const model = catalog(K,kind);
    const {rows,groups,patterns,formulas,symptoms} = model;
    const isSym = kind === "symptom", key = "acuting-v3-"+kind;
    const {tr,name,pair,both}=readerText(esc,english);
    const labels = {system:["部位與系統","System"],observation:["觀察方式","Observation"],family:["辨證體系","Pattern family"],formula:["方劑分類","Formula class"]};
    const types = {symptom:["症狀","Symptoms"],comparison:["鑑別","Comparisons"],condition:["西醫疾病","Conditions"],tdis:["中醫病名","TCM diseases"],pattern:["證型","Patterns"],exam:["理學檢查","Exams"],point:["穴位","Points"],formula:["方劑","Formulas"],herb:["中藥","Herbs"],pharm:["西藥","Drugs"],alert:["紅旗","Red flags"],flag:["安全規則","Safety flags"]};
    types.legacy=["西醫主題","Clinical topics"];
    types.legacyDisease=["中醫主題","TCM topics"];
    let saved;
    try { saved=JSON.parse(sessionStorage.getItem(key)); } catch {}
    let selected=saved?.id, group=groups.get(saved?.group), history=[], filter="", choices=[], current;
    const expanded=new Set(arr(saved?.expanded));
    const save=()=>{try{sessionStorage.setItem(key,JSON.stringify({id:selected,group:group?.id,expanded:[...expanded],choices}));}catch{}};
    // Only card ids and navigation preferences are saved. Search terms never leave the input.
    const words = new Map(rows.map(r=>[r.id,search(r).toLowerCase()]));
    const section=input.closest("section[data-workspace]");
    section.classList.add("kv-section");
    const heading=section.querySelector(".section-heading");
    heading.append(isSym ? input.closest(".k-toolbar") : input);
    if(isSym) document.getElementById("symptomSummary").hidden=true;
    host.classList.add("kv-layout");
    host.innerHTML=(isSym?'<div class="kv-starts"></div>':"")+`<details class="kv-index"><summary></summary><nav></nav></details><div class="kv-page"></div>`;
    const tree=host.querySelector(".kv-index"), page=host.querySelector(".kv-page");
    const compact=matchMedia("(max-width: 850px)");
    tree.open=!compact.matches;
    compact.addEventListener("change",()=>{tree.open=!compact.matches;});
    const button=(action,value,label,extra="")=>`<button type="button" data-kv="${action}" value="${esc(value)}" ${extra}>${esc(label)}</button>`;
    const options=(list,id)=>list.map(r=>`<option value="${esc(r.id)}" ${r.id===id?"selected":""}>${esc(name(r))}</option>`).join("");
    const graphData=()=>index ||= graph(K,[...arr(root.ACUTING_POINTS_361),...arr(root.ACUTING_APP_DATA?.extraPoints)]);
    function drawTree(hits,q) {
      const axes=unique([...groups.values()].map(g=>g.axis));
      const list=hits.map(r=>button("choose",r.id,name(r),r.id===selected?'aria-current="true"':"")).join("");
      tree.querySelector("summary").textContent=tr("分類","Browse")+" · "+hits.length+"/"+rows.length;
      const nav=tree.querySelector("nav"), top=nav.scrollTop;
      nav.innerHTML=button("all","",tr("全部","All")+" · "+rows.length,!group&&!q?'aria-current="true"':"")+
        axes.map(axis=>{
          const buckets=[...groups.values()].filter(g=>g.axis===axis);
          const total=new Set(buckets.flatMap(g=>[...g.ids])).size;
          return `<details data-axis="${axis}" ${expanded.has(axis)?"open":""}><summary>${esc(tr(...labels[axis]))} · ${total}</summary>
            ${buckets.map(g=>button("group",g.id,tr(g.zh,g.en)+" · "+g.ids.size,
              g===group?'aria-current="true"':g.ids.has(selected)?'class="kv-path"':"")).join("")}</details>`;
        }).join("")+`<div class="kv-result-list">${list}</div>`;
      nav.scrollTop=top;
    }
    function show(id) {
      input.setAttribute("aria-label",isSym?tr("搜尋症狀","Search symptoms"):tr("搜尋鑑別表","Search comparisons"));
      const q=input.value.trim().toLowerCase();
      const hits=rows.filter(r=>q?words.get(r.id).includes(q):!group||group.ids.has(r.id));
      if (q) {
        const exact = r => [r.id,r.name_zh,r.name_en,r.title_zh,r.title_en,...arr(r.aliases_zh),...arr(r.aliases_en)]
          .some(v=>v?.toLowerCase()===q);
        const match = hits.find(exact);
        if(match) {
          hits.splice(hits.indexOf(match),1);
          hits.unshift(match);
          if(!id)id=match.id;
        }
      }
      current=hits.find(r=>r.id===(id||selected))||hits[0];
      selected=current?.id;
      drawTree(hits,q);
      if(isSym) document.getElementById("symptomSummary").textContent=hits.length+" / "+rows.length;
      if(!current) {
        page.innerHTML=`<p role="status">${esc(tr("找不到符合的卡片","No matches"))}</p>${button("all","",tr("清除","Clear"))}`;
        return;
      }
      const pos=hits.indexOf(current);
      const trail=[...groups.values()].filter(g=>g.ids.has(selected));
      page.innerHTML=`<div class="kv-switch">
        <select data-pick aria-label="${esc(tr("選擇卡片","Choose card"))}">${options(hits,selected)}</select>
        <small role="status" aria-live="polite">${pos+1}/${hits.length}</small>
        ${button("choose",hits[pos-1]?.id||"","‹",`aria-label="${esc(tr("上一張","Previous card"))}" `+(!pos?"disabled":""))}
        ${button("choose",hits[pos+1]?.id||"","›",`aria-label="${esc(tr("下一張","Next card"))}" `+(pos===hits.length-1?"disabled":""))}
        </div>
        ${render([current])}`;
      history=[];filter="";
      const card=page.querySelector("article");
      card.insertAdjacentHTML("beforeend", `<details class="kv-trail"><summary>${esc(tr("定位分類","Locate in tree"))} · ${trail.length}</summary>${trail.map(g=>button("locate",g.id,tr(g.zh,g.en))).join("")}</details>`);
      const map=document.createElement("details");
      map.className="kv-map";
      map.innerHTML=`<summary>${esc(tr("關聯地圖","Knowledge map"))}</summary><div class="kv-network"></div>`;
      map.addEventListener("toggle",()=>{if(map.open && !history.length){history=[selected];drawMap();}});
      const reader=root.AcuTingReaderText, fieldName=k=>reader?reader.label(k,english()):k, sourceText=s=>reader?reader.source(s,{english:english()}):s;
      if(isSym) {
        const extras=Object.entries(current.clinical_attributes||{}).filter(([,v])=>v.diagnostic_note_zh||v.diagnostic_note_en);
        const notes=extras.map(([k,v])=>`<p>${esc(fieldName(k))} · ${both(v,"diagnostic_note")}</p>`).join("");
        const sources=arr(current.sources).map(s=>`<li>${esc(sourceText(s))}</li>`).join("")+
          Object.entries(current.field_sources||{}).map(([k,v])=>`<li>${esc(fieldName(k))} · ${esc(sourceText(typeof v==="string"?v:arr(v).join("；")||JSON.stringify(v)))}</li>`).join("");
        const walkBox=document.createElement("section");
        walkBox.className="kv-walk";
        card.querySelector(".kv-caption").before(walkBox,map);
        if(path.at(0)?.start!==selected)path=[{start:selected,pick:{},open:""}];
        drawWalk();
        if(notes||sources)card.insertAdjacentHTML("beforeend",`<details><summary>${esc(tr("進階與來源","Notes & sources"))}</summary>${notes}<ul>${sources}</ul></details>`);
      } else {
        const table=card.querySelector(".k-comparison-scroll");
        const ids=current.compares.filter(id=>patterns.has(id));
        if(ids.length>=2){
          choices=selected===saved?.id && arr(saved.choices).length===2 && saved.choices.every(id=>patterns.has(id)) ? saved.choices : ids.slice(0,2);
          const box=document.createElement("div");
          box.className="kv-pair";
          table.before(box,map);
          drawPair(box);
          const original=document.createElement("details");
          original.innerHTML=`<summary>${esc(tr("原始對照表","Original comparison"))} · ${current.compares.length}</summary>`;
          table.before(original);
          const note=card.querySelector(".k-auto-legend + p");
          original.append(table,card.querySelector(".k-auto-legend"));
          if(note)original.append(note);
          box.before(original);
        }else table.after(map);
      }
      save();
      saved={id:selected,choices};
    }

    /* ── 症狀樹的畫面 ── */
    const ENTRIES=["symptom","condition","pattern","point","formula","exam"];
    const LAYER_NAMES={region:["部位","Region"],condition:["可能的病症","Possible conditions"],exam:["相關理學檢查","Physical exams"],reading:["檢查判讀","Interpretation"],
      flags:["警訊","Red flags"],pattern:["中醫證型","TCM patterns"],treatment:["既有治療知識","Existing treatment knowledge"],symptom:["症狀","Symptoms"],tdis:["中醫病名","TCM diseases"],differ:["鑑別證型","Differential patterns"],herb:["組成藥材","Herbs"]};
    const FIELD_NAMES={"differentiation.points_to":["辨證鑑別","Differentiation"],sign_symptom_ids:["症狀欄","Signs & symptoms"],related_patterns:["相關證型","Related patterns"],supports_condition_ids:["支持的病症","Supported conditions"],
      typical_formulas:["常用方","Typical formulas"],typical_points:["常用穴","Typical points"],"composition.herb_id":["組成","Composition"],tcm_pattern_ids:["適用證型","Patterns"],key_manifestation_ids:["主要表現","Key manifestations"],"differential_patterns":["鑑別證型","Differential patterns"]};
    let entry="symptom", path=[], find="", bucket="", restore=null;
    const pathKey="acuting-v3-path";
    try {
      const v=JSON.parse(sessionStorage.getItem(pathKey));
      if(isSym && ENTRIES.includes(v?.entry)){
        entry=v.entry; bucket=v.bucket||"";
        const G=graphData();
        for(const step of arr(v.path)){
          const kind=G.nodes.get(step?.start)?.kind;
          if(!LAYERS[kind] || (!path.length && kind!==entry))break;
          const pick={};
          for(const key of ["condition","pattern"]){
            const id=step.pick?.[key];
            if(id && walk(K,G,step.start,pick)[key].some(x=>x.to===id))pick[key]=id;
          }
          path.push({start:step.start,pick,open:LAYERS[kind].includes(step.open)?step.open:""});
        }
      }
    }catch{}
    const savePath=()=>{try{sessionStorage.setItem(pathKey,JSON.stringify({entry,bucket,path}));}catch{}};
    const regionName=id=>tr(...(root.AcuTingStudyHub?.regions?.[id]||[id,id.replaceAll("_"," ")]));
    /* 「記在哪張卡的哪一欄」:用卡名與欄位名,不印內部代號 */
    const recorded=source=>{const [id,field]=String(source||"").split(" · "),n=graphData().nodes.get(id);const [z,e]=FIELD_NAMES[field]||[field,field];return n?(english()?"Recorded on "+name(n.r)+" · "+e:"記在「"+(n.r.name_zh||name(n.r))+"」的"+z):"";};
    function groupsOf(kind){
      const out=new Map(),put=(k,label,id)=>{if(!out.has(k))out.set(k,{label,ids:[]});out.get(k).ids.push(id);};
      const cats=byId(arr(K.conditionCategoryVocabulary?.categories||K.conditionCategoryVocabulary?.records)),families=byId(records(K.patternFamilyVocabulary));
      const pts=new Map([...arr(root.ACUTING_POINTS_361),...arr(root.ACUTING_APP_DATA?.extraPoints)].map(p=>["point/"+p.code,p]));
      for(const [id,{kind:k,r}] of graphData().nodes){
        if(k!==kind)continue;
        if(k==="condition"){const c=cats.get(r.category);put(r.category||"other",c?tr(c.name_zh,c.name_en):tr("未分類","Unclassified"),id);}
        else if(k==="pattern"){const c=families.get(r.pattern_family);put(r.pattern_family||"other",c?tr(c.name_zh,c.name_en):tr("未分類","Unclassified"),id);}
        else if(k==="exam")put(r.region,regionName(r.region),id);
        else if(k==="formula"){const [z,e]=String(r.category||"").split(" / ");put(r.category||"other",z?tr(z,e||z):tr("未分類","Unclassified"),id);}
        else if(k==="point"){const p=pts.get(id);put(p?.channel_en||p?.channel_zh||"extra",p?.channel_zh||p?.channel_en?tr(p.channel_zh||"",p.channel_en||p.channel_zh):tr("經外奇穴","Extra points"),id);}
      }
      return out;
    }
    function drawEntry(){
      if(!isSym)return;
      host.querySelector(".kv-starts").innerHTML=`<span>${esc(tr("從哪裡開始","Start from"))}</span>`+ENTRIES.map(k=>button("entry",k,tr(...types[k]),`aria-pressed="${k===entry}"`)).join("");
      const other=entry!=="symptom";
      tree.hidden=other;host.classList.toggle("kv-solo",other);input.closest(".k-toolbar").classList.toggle("kv-off",other);
      if(!other)return;
      if(path.length&&graphData().nodes.has(path[0].start)){page.innerHTML=`<section class="kv-walk"></section>`;drawWalk();return;}
      const all=groupsOf(entry),q=foldQuotes(find.trim().toLowerCase());
      const hits=q?[...graphData().nodes].filter(([,n])=>n.kind===entry&&searchText(n.r).includes(q)).map(([id])=>id):null;
      const list=ids=>`<div class="kv-list">${ids.slice(0,60).map(id=>button("start",id,name(graphData().nodes.get(id).r))).join("")}</div>${ids.length>60?`<p class="kv-caption">${esc(tr("只列前 60 筆,請再縮小搜尋","First 60 shown. Refine the search"))} · ${ids.length}</p>`:""}`;
      page.innerHTML=`<label class="kv-find">${esc(tr("搜尋","Search"))} · ${esc(tr(...types[entry]))}<input type="search" data-kv-find value="${esc(find)}" autocomplete="off"></label>
        <div data-kv-results>${hits?(hits.length?list(hits):`<p role="status">${esc(tr("找不到符合的卡片","No matches"))}</p>`):[...all].map(([k,g])=>button("bucket",k,(bucket===k?"− ":"+ ")+g.label+" · "+g.ids.length,`class="kv-layer" aria-expanded="${bucket===k}"`)+(bucket===k?list(g.ids):"")).join("")}</div>`;
    }
    const lines=(r,k)=>{
      const z=arr(r[k+"_zh"]),e=arr(r[k+"_en"]);
      if(!z.length || z.length!==e.length)return both(r,k);
      return `<ul>${z.map((v,i)=>`<li>${pair(v,e[i])}</li>`).join("")}</ul>`;
    };
    function availability(id){
      const {nodes,edges,gaps}=graphData(), refs=[...(gaps.get(id)||[])];
      if(refs.length){
        const missing=refs.map(ref=>`<code>${esc(ref)}</code>`).join(" · ");
        return `<div class="kv-missing" role="status"><strong>${esc(tr("找不到引用的卡片","Referenced card unavailable"))}</strong>
          ${missing}<br>${esc(tr("保留原引用，不代換方藥。可返回原卡查看。","Reference preserved. No substitution. Check the source card."))}</div>`;
      }
      if(nodes.get(id)?.kind==="symptom" && !edges.get(id)?.size)
        return `<div class="kv-island" role="status">${esc(tr("症狀卡已收錄，尚未建立直接關聯。","Symptom card available. No direct links recorded yet."))}
          ${button("search","",tr("搜尋其他症狀","Search other symptoms"))}</div>`;
      return "";
    }
    function unavailable(){
      page.querySelector(".kv-unavailable")?.remove();
      page.insertAdjacentHTML("afterbegin",`<p class="kv-unavailable kv-missing" role="status" tabindex="-1">${esc(tr("無法開啟這張卡，請返回搜尋或選擇其他卡片。","Card unavailable. Return to search or choose another card."))}</p>`);
      page.firstElementChild.focus();
    }
    function layerBody(id,w){
      const G=graphData(),get=x=>G.nodes.get(x).r,gap=(z,e)=>`<p class="kv-gap">${esc(tr(z,e))}</p>`;
      const row=(x,next="")=>`<div class="kv-step">${openButton(x.to)}${next}${x.source?`<small>${esc(recorded(x.source))}</small>`:""}</div>`;
      const go=(x,kind)=>button("walk",x.to,tr("從這裡看","Go from here")+" ›",`data-kind="${kind}" class="kv-next" aria-label="${esc(tr("從這裡看","Go from here")+" · "+name(get(x.to)))}"`);
      const pickBtn=(x,key,on,zh,en)=>button("pick",x.to,on?"✓ "+tr("已選","Selected"):tr(zh,en)+" ›",`data-pick-kind="${key}" class="kv-next" aria-pressed="${on}" aria-label="${esc(tr(zh,en)+" · "+name(get(x.to)))}"`);
      const list=w[id],needs=w.needsPattern&&["symptom","condition"].includes(id);
      if(needs)return gap("這張卡沒有直接寫症狀或病症。先在「中醫證型」選一個,再看那個證型寫了什麼。","This card lists no symptoms or conditions. Pick a pattern first.");
      if(id==="region"){
        const tags=w.system.map(t=>arr(K.symptomTaxonomy.categories).find(c=>c.id===t)).filter(Boolean).map(t=>tr(t.name_zh,t.name_en));
        return (tags.length?`<p>${esc(tr("症狀分類","Symptom category"))}: ${esc(tags.join(" / "))}</p>`:"")+(w.region.length?`<p>${esc(tr("相關檢查的部位","Regions of the linked exams"))}: ${esc(w.region.map(regionName).join(" / "))}</p>`:gap("沒有接得到部位的理學檢查","No linked exam gives a region"));
      }
      if(id==="condition")return (list.length?`<p class="kv-caption">${esc(tr("卡片寫到的關聯,不等於診斷。","Related on the card. Not a diagnosis."))}</p>`:gap("沒有直接關聯的病症卡","No directly linked condition"))+
        list.map(x=>row(x,w.kind==="condition"?"":w.layers.includes("exam")?pickBtn(x,"condition",x.to===w.chosenCondition,"只看這個","Focus on this"):go(x,"condition"))).join("");
      if(id==="exam")return list.length?list.map(x=>row(x,go(x,"exam"))).join(""):gap("沒有接到理學檢查","No linked physical exam");
      if(id==="reading")return list.length?list.map(x=>{const e=get(x.to);return `<div class="kv-step kv-text"><h5>${openButton(x.to)}</h5><b>${esc(tr("陽性發現","Positive finding"))}</b>${both(e,"positive_finding")}<b>${esc(tr("限制","Limitations"))}</b>${both(e,"limitations")}</div>`;}).join(""):gap("沒有接到理學檢查,所以沒有判讀","No linked exam to interpret");
      if(id==="flags")return list.length?list.map(x=>{const n=G.nodes.get(x.to);
        const rows=n.kind==="symptom"?`<div class="kv-alert">${lines(n.r,"red_flags")}</div>`:root.ACUTING_KNOWLEDGE_API?.redFlagsHtml?.(n.r)||`<div class="kv-alert">${lines(n.r,"red_flags")}</div>`;
        return `<div class="kv-step kv-text"><h5>${openButton(x.to)}</h5>${rows.replace(/^\s*<details/,"<details open")}</div>`;}).join(""):gap("這幾張卡沒有登錄警訊。沒有登錄不代表沒有危險。","No red flags recorded on these cards. That does not mean there is no danger.");
      if(id==="pattern")return list.length?list.map(x=>row(x,pickBtn(x,"pattern",x.to===w.chosenPattern,w.layers.includes("treatment")?"看治療知識":"選這個證型",w.layers.includes("treatment")?"Treatment knowledge":"Choose this pattern"))).join(""):gap("沒有直接關聯的證型卡","No directly linked pattern");
      if(id==="treatment"){
        if(!w.chosenPattern)return gap("先在「中醫證型」選一個。","Pick a pattern first.");
        const of=k=>list.filter(x=>G.nodes.get(x.to).kind===k).map(x=>row(x)).join("")||
          ([...(G.gaps.get(w.chosenPattern)||[])].some(ref=>ref.startsWith(k+".")) ? gap("引用的卡片目前無法開啟","Referenced card unavailable") : gap("這張證型卡沒有寫","Not recorded on this pattern card"));
        return `<p class="kv-warn">${esc(tr("以下是證型卡上的學習知識,不是這位病人的處方。","Study knowledge from the pattern card. Not a prescription for a patient."))}</p>
          <p><b>${esc(name(get(w.chosenPattern)))}</b></p><h5>${esc(tr("方劑","Formulas"))}</h5>${of("formula")}<h5>${esc(tr("穴位","Points"))}</h5>${of("point")}`;
      }
      if(id==="herb" && !list.length && G.gaps.get(path.at(-1).start)?.size)return gap("引用的藥材卡目前無法開啟","Referenced herb card unavailable");
      const target={symptom:"symptom",differ:"pattern"}[id];
      return list.length?list.map(x=>row(x,target?go(x,target):"")).join(""):gap("沒有直接關聯","No direct link");
    }
    function drawWalk(){
      const box=page.querySelector(".kv-walk"),at=path.at(-1);
      if(!box||!at)return;
      const w=walk(K,graphData(),at.start,at.pick);
      if(!w)return;
      const count=id=>({region:w.region.length+w.system.length,treatment:w.chosenPattern?w.treatment.length:"—"})[id]??(w.needsPattern&&["symptom","condition"].includes(id)?"—":w[id].length);
      const trail=path.map(p=>name(graphData().nodes.get(p.start).r)+(p.pick.condition?" › "+name(graphData().nodes.get(p.pick.condition).r):"")+(p.pick.pattern?" › "+name(graphData().nodes.get(p.pick.pattern).r):""));
      const back=path.length>1||entry!=="symptom"||at.pick.condition||at.pick.pattern;
      box.innerHTML=`<h4>${esc(tr("症狀樹","Symptom path"))}</h4>${back?button("walk-back","","← "+tr("上一層","Back")):""}
        <p class="kv-trailline" role="status">${esc(trail.at(-1))}</p>${path.length>1||entry!=="symptom"?`<p>${openButton(at.start)}</p>`:""}
        ${availability(at.start)}${w.chosenPattern && w.chosenPattern!==at.start ? availability(w.chosenPattern) : ""}
        ${w.layers.map((id,i)=>button("layer",id,(i+1)+". "+tr(...LAYER_NAMES[id])+" · "+count(id),`class="kv-layer${id==="flags"?" kv-layer-alert":""}" aria-expanded="${at.open===id}"`)+(at.open===id?`<div class="kv-layer-body">${layerBody(id,w)}</div>`:"")).join("")}`;
      savePath();
    }
    const focusOn=(action,value)=>{const b=[...host.querySelectorAll(`[data-kv="${action}"]`)].find(x=>x.value===value);if(b){b.focus({preventScroll:true});b.scrollIntoView({block:"nearest"});}};
    function walkAction(kind,b){
      const v=b.value,at=path.at(-1);
      if(kind==="entry"){entry=v;path=[];find="";bucket="";savePath();if(v==="symptom")show();drawEntry();return focusOn("entry",v);}
      if(kind==="bucket"){bucket=bucket===v?"":v;savePath();drawEntry();return focusOn("bucket",v);}
      if(kind==="start"){path=[{start:v,pick:{},open:""}];drawEntry();return page.querySelector(".kv-walk button")?.focus();}
      if(kind==="layer")at.open=at.open===v?"":v;
      if(kind==="pick"){
        const key=b.dataset.pickKind,on=at.pick[key]===v,pick={...at.pick};
        if(on)delete pick[key];else pick[key]=v;
        if(key==="condition")delete pick.pattern;
        const order=LAYERS[graphData().nodes.get(at.start).kind];
        at.pick=pick;if(!on)at.open=key==="condition"?"exam":order.includes("treatment")?"treatment":"symptom";
        drawWalk();return focusOn("layer",at.open);
      }
      if(kind==="walk"){path.push({start:v,pick:{},open:""});drawWalk();return page.querySelector(".kv-walk button")?.focus();}
      if(kind==="walk-back"){
        if(at.pick.pattern){const p=at.pick.pattern;delete at.pick.pattern;at.open="pattern";drawWalk();return focusOn("pick",p);}
        if(at.pick.condition){const c=at.pick.condition;delete at.pick.condition;at.open="condition";drawWalk();return focusOn("pick",c);}
        const from=path.pop();
        if(path.length){drawWalk();return focusOn("walk",from.start);}
        savePath();drawEntry();return focusOn("start",from.start);
      }
      drawWalk();return focusOn(kind,v);
    }
    /* 點去原卡再返回:回到同一層、同一個按鈕、同一個捲動位置 */
    if(isSym){
      host.addEventListener("click",e=>{const b=e.target.closest('.kv-walk [data-kv="open"], .kv-walk a');if(b)restore={y:scrollY,v:b.value||b.getAttribute("href")};},true);
      root.addEventListener("hashchange",()=>{
        if(location.hash!=="#ws/symptom"||!restore)return;
        const {y,v}=restore;restore=null;
        setTimeout(()=>{scrollTo({top:y,behavior:"instant"});[...host.querySelectorAll('.kv-walk [data-kv="open"], .kv-walk a')].find(x=>(x.value||x.getAttribute("href"))===v)?.focus({preventScroll:true});},60);
      });
      host.addEventListener("input",e=>{if(!e.target.matches("[data-kv-find]"))return;find=e.target.value;const at=e.target.selectionStart;drawEntry();const n=page.querySelector("[data-kv-find]");n.focus();n.setSelectionRange(at,at);});
    }

    const openButton = id => {
      const node=graphData().nodes.get(id);
      if (!node) return `<span class="kv-gap">${esc(id)} · ${esc(tr("缺卡","Missing"))}</span>`;
      const label=name(node.r);
      return node.kind==="point" ? `<a href="#${esc(id)}">${esc(label)}</a>` : button("open",id,label);
    };
    function drawPair(box) {
      const pairRows=choices.map(id=>patterns.get(id));
      const pool=unique([...current.compares,...patterns.keys()]).map(id=>patterns.get(id)).filter(Boolean);
      const axes={cold:"寒",heat:"熱",excess:"實",deficiency:"虛",neutral:"平",mixed:"混合",mixed_deficiency_excess:"虛實夾雜",hot:"熱"};
      const axis=(p,field)=>{
        const val=p.eight_principles?.[field];
        return val?pair(axes[val],val.replaceAll("_"," ")):"—";
      };
      const shared=symptoms.filter(s=>choices.every(id=>pointsTo(s).includes(id)));
      const common=["zh","en"].map(lang=>{
        const field="key_signs_"+lang;
        return arr(pairRows[0][field]).filter(x=>arr(pairRows[1][field]).includes(x));
      });
      const cue = p => arr(p.differential_patterns).find(d=>d.pattern_id===choices.find(id=>id!==p.id));
      const linked = (p,k) => arr(p[k]).map(id=>openButton(k==="typical_points"?"point/"+id:id)).join(" ") || "—";
      const fields=[
        ["關鍵鑑別","Direct comparison",p=>cue(p)?both(cue(p),"distinguishing"):"—"],
        ["主症","Key signs",p=>both(p,"key_signs")],
        ["寒熱","Cold / heat",p=>axis(p,"cold_heat")],
        ["虛實","Deficiency / excess",p=>axis(p,"deficiency_excess")],
        ["舌象","Tongue",p=>both(p,"tongue")],
        ["脈象","Pulse",p=>both(p,"pulse")],
        ["病機","Mechanism",p=>both(p,"mechanism")],
        ["治則","Principle",p=>both(p,"treatment_principle")],
        ["方劑","Formulas",p=>linked(p,"typical_formulas")],
        ["穴位","Points",p=>linked(p,"typical_points")]
      ];
      const sharedLinks=shared.map(s=>openButton(s.id)).join(" ");
      const missing=tr("無直接記載","No direct record");
      const tableMatches=choices.every(id=>current.compares.includes(id));
      const clue=tableMatches && current.dimensions.find(d=>["主症","Chief pattern cue / 主辨證線索"].includes(d));
      if(clue && choices.some(id=>current.cells?.[id]?.[clue])) {
        fields.unshift(["原表主症","Original cues",p=>pair(current.cells[p.id]?.[clue],"")]);
      }
      const interview=shared.map(s=>`<details><summary>${esc(name(s))}</summary>
        ${pairRows.map(p=>{
          const rows=lang=>arr(s["differentiation_"+lang]).filter(v=>arr(v.points_to).includes(p.id))
            .map(v=>[v.variant,v.distinguishing].filter(Boolean).join(" · "));
          return `<strong>${esc(name(p))}</strong><p>${pair(rows("zh"),rows("en"))}</p>`;
        }).join("")}
        ${openButton(s.id)}</details>`).join("");
      box.innerHTML=`<div class="kv-pickers">${pairRows.map((r,i)=>`<label>${i?"B":"A"}
          <select data-side="${i}">${options(pool.filter(p=>p.id!==choices[1-i]),r.id)}</select></label>`).join("")}</div>
        <p class="kv-caption">${esc(tableMatches?tr("以下引用證型卡，原表另列","From pattern cards · original below"):tr("自選組合，原表僅供另查","Custom pair · separate from original table"))}</p>
        <div class="kv-shared"><strong>${esc(tr("共同症狀","Shared signs"))}</strong>
        ${common.some(a=>a.length)?pair(...common):esc(tr("主症無同字記載","No exact key-sign match"))}
        <p>${esc(tr("同時列入鑑別的症狀","Both listed in differential"))} · ${sharedLinks||esc(missing)}</p></div>
        <div class="kv-matrix" role="table" aria-label="${esc(tr("辨證比較","Pattern comparison"))}">
        <div role="row" class="kv-head">${pairRows.map(p=>`<div role="columnheader">${openButton(p.id)}</div>`).join("")}</div>
        ${fields.map(([zh,en,read])=>`<div role="row"><strong role="rowheader">${esc(tr(zh,en))}</strong>${pairRows.map(p=>`<div role="cell">${read(p)}</div>`).join("")}</div>`).join("")}
        </div>
        <details><summary>${esc(tr("鑑別問診","Inquiry"))}</summary>
          ${interview || esc(missing)}
        </details>
        <details><summary>${esc(tr("氣血津液、矛盾與證據缺口","Qi, blood, fluids & evidence gaps"))}</summary>
          <p>${esc(tr("— 表示該欄缺資料。氣血津液及矛盾未獨立標記，請核對病機、鑑別與原表。","A dash means missing data. Qi, blood, fluids and conflicting findings have no dedicated fields. Check the mechanisms and original table."))}</p>
          ${pairRows.map(p=>`<strong>${esc(name(p))}</strong><p>${esc(cue(p)?.source || missing)}</p>`).join("")}
        </details>`;
    }

    function drawMap() {
      const {nodes,edges,gaps}=graphData(), id=history.at(-1);
      const {kind:type,r}=nodes.get(id), adjacent=edges.get(id);
      const buckets=new Map();
      for(const [to,source] of adjacent){
        const target=nodes.get(to);
        if(!buckets.has(target.kind)) buckets.set(target.kind,[]);
        buckets.get(target.kind).push({to,source,label:name(target.r)});
      }
      const branch=filter || buckets.keys().next().value;
      const list=buckets.get(branch)||[];
      const absent=Object.keys(types).filter(k=>!buckets.has(k) && ![...(gaps.get(id)||[])].some(ref=>ref.startsWith(k+".")) && k!==type);
      const central=type==="flag"||type==="alert" ? esc(name(r)) : openButton(id);
      const detail=type==="alert"?esc(r.tier||""):type==="symptom" && id!==selected && (arr(r.red_flags_zh).length||arr(r.red_flags_en).length)?both(r,"red_flags"):"";
      page.querySelector(".kv-network").innerHTML=`<div class="kv-root">
        ${history.length>1 ? button("back","",tr("← 上一節點","← Back")):""}
        <strong>${esc(tr(...types[type]))}</strong> ${central}</div>
        ${availability(id)}
        ${detail?`<div class="kv-alert">${detail}</div>`:""}
        <div class="kv-branches">${[...buckets].map(([k,values])=>button("branch",k,tr(...types[k])+" · "+values.length,`aria-pressed="${branch===k}"`)).join("")}</div>
        <div class="kv-leaves">${list.map(x=>`<div>${button("node",x.to,x.label)}<small>${esc(x.source)}</small></div>`).join("")}</div>
        ${adjacent.size && absent.length ? `<p class="kv-caption">${esc(tr("未有直接連結","No direct links"))} · ${esc(absent.map(k=>types[k][english()?1:0]).join(" / "))}</p>` : ""}`;
    }

    function open(id) {
      const {kind:type,r}=graphData().nodes.get(id);
      const api=root.ACUTING_KNOWLEDGE_API;
      if(["pattern","formula","herb","pharm"].includes(type)){
        if(!api?.hasRecord?.(type,id))return unavailable();
        if(type==="pattern"){if(!api.openPattern?.(id))unavailable();return;}
        if(!api.openDetail || api.openDetail(type,id)===false)unavailable();
        return;
      }
      if(type==="legacy" || type==="legacyDisease" || type==="exam") {
        return referenceDialog(type,r,K,esc,english);
      }
      if(type===kind) return choose(id);
      if(type!=="condition" && type!=="tdis")return navigate(type,id);
      openDiagnosis(type,id);
    }
    function choose(id){
      if(!rows.some(r=>r.id===id))return unavailable();
      if(group&&!group.ids.has(id))group=null;
      if(input.value&&!words.get(id).includes(input.value.trim().toLowerCase()))input.value="";
      if(compact.matches)tree.open=false;
      show(id);
      page.querySelector(".kv-switch").scrollIntoView({block:"nearest"});
    }
    tree.addEventListener("toggle",e=>{
      const axis=e.target.dataset.axis;
      if(!axis||!tree.contains(e.target))return;
      if(e.target.open) expanded.add(axis);else expanded.delete(axis);
      save();
    },true);
    host.addEventListener("click",e=>{
      const b=e.target.closest("button[data-kv]");
      if(!b)return;
      const v=b.value;
      if(["start","pick","walk","open","node"].includes(b.dataset.kv) && !graphData().nodes.has(v))return unavailable();
      if(b.dataset.kv==="search"){
        entry="symptom";path=[];drawEntry();input.value="";group=null;show(selected);input.focus();return;
      }
      if(["entry","bucket","start","layer","pick","walk","walk-back"].includes(b.dataset.kv))return walkAction(b.dataset.kv,b);
      switch(b.dataset.kv){
        case "all":case "group":
          group=groups.get(v);input.value="";
          if(compact.matches)tree.open=false;
          show();break;
        case "choose":choose(v);break;
        case "locate":{
          tree.open=true;
          const axis=groups.get(v).axis;
          const d=tree.querySelector('[data-axis="'+axis+'"]');
          d.open=true;
          const target=[...d.querySelectorAll("button")].find(x=>x.value===v);
          target.focus();target.scrollIntoView({block:"nearest"});break;
        }
        case "open":open(v);break;
        case "node":history.push(v);filter="";drawMap();break;
        case "branch":filter=v;drawMap();break;
        case "back":history.pop();filter="";drawMap();break;
      }
      if(["node","back","branch"].includes(b.dataset.kv)){
        const center=page.querySelector(".kv-root");
        center.tabIndex=-1;
        center.focus({preventScroll:true});
        center.scrollIntoView({block:"nearest"});
      }
    });
    host.addEventListener("change",e=>{
      if(e.target.hasAttribute("data-pick"))choose(e.target.value);
      if(e.target.hasAttribute("data-side")){
        choices[Number(e.target.dataset.side)]=e.target.value;
        drawPair(page.querySelector(".kv-pair"));
        save();
      }
    });
    input.addEventListener("input",()=>{group=null;show();});
    input.addEventListener("knowledge-select",e=>{input.value="";group=null;if(isSym&&entry!=="symptom"){entry="symptom";path=[];drawEntry();}choose(e.detail);});
    return ()=>{if(!isSym||entry==="symptom")show();drawEntry();};
  }
  root.AcuTingExplorer={mount,catalog,graph,searchText,foldQuotes,walk,LAYERS,navigate,referenceDialog,openDiagnosis};
})(globalThis);
