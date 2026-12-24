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
      if (!zh && !en) return '<span class="kv-gap">—</span>';
      return (hasChinese(zh) && english() && !en ? '<strong class="kv-gap">Original text: Chinese</strong> ' : "") +
        (zh && (!english()||!en) ? `<span lang="zh-Hant">${esc(zh)}</span>` : "") +
        (en && (english() || zh!==en) ? `<span lang="en">${english() && hasChinese(en) ? '<strong class="kv-gap">Includes Chinese source text</strong> ' : ""}${esc(en)}</span>` : "");
    };
    const both = (r,k) => pair(r[k+"_zh"],r[k+"_en"]);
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
    host.innerHTML=`<details class="kv-index"><summary></summary><nav></nav></details><div class="kv-page"></div>`;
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
        card.querySelector(".kv-caption").before(map);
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
      const absent=Object.keys(types).filter(k=>!buckets.has(k) && k!==type);
      const central=type==="flag"||type==="alert" ? esc(name(r)) : openButton(id);
      const detail=type==="alert"?esc(r.tier||""):type==="symptom" && id!==selected && (arr(r.red_flags_zh).length||arr(r.red_flags_en).length)?both(r,"red_flags"):"";
      page.querySelector(".kv-network").innerHTML=`<div class="kv-root">
        ${history.length>1 ? button("back","",tr("← 上一節點","← Back")):""}
        <strong>${esc(tr(...types[type]))}</strong> ${central}</div>
        ${detail?`<div class="kv-alert">${detail}</div>`:""}
        <div class="kv-branches">${[...buckets].map(([k,values])=>button("branch",k,tr(...types[k])+" · "+values.length,`aria-pressed="${branch===k}"`)).join("")}</div>
        <div class="kv-leaves">${list.map(x=>`<div>${button("node",x.to,x.label)}<small>${esc(x.source)}</small></div>`).join("")}</div>
        <p class="kv-caption">${esc(tr("未有直接連結","No direct links"))} · ${esc(absent.map(k=>types[k][english()?1:0]).join(" / "))}</p>
        ${gaps.has(id)?`<details><summary>${esc(tr("未解析引用","Unresolved references"))} · ${gaps.get(id).size}</summary>${esc([...gaps.get(id)].join(" · "))}</details>`:""}`;
    }

    function open(id) {
      const {kind:type,r}=graphData().nodes.get(id);
      const api=root.ACUTING_KNOWLEDGE_API;
      if(type==="pattern") return api.openPattern(id);
      if(["formula","herb","pharm"].includes(type)) return api.openDetail(type,id);
      if(type==="legacy" || type==="legacyDisease" || type==="exam") {
        return referenceDialog(type,r,K,esc,english);
      }
      if(type===kind) return choose(id);
      if(type!=="condition" && type!=="tdis")return navigate(type,id);
      openDiagnosis(type,id);
    }
    function choose(id){
      if(!rows.some(r=>r.id===id))return;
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
    input.addEventListener("knowledge-select",e=>{input.value="";group=null;choose(e.detail);});
    return ()=>show();
  }
  root.AcuTingExplorer={mount,catalog,graph,navigate,referenceDialog,openDiagnosis};
})(globalThis);
