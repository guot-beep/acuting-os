/* Read-only candidate inventory for UI fields known to have paired content.
 * Print record_id, field and locale only. No clinical case or staging access.
 * --rendered follows the card fallbacks and includes protocol sources. --reasons adds a fourth column.
 * A candidate is absence, mixed script or length mismatch. Check names and citations manually.
 */
"use strict";
const {loadKnowledge}=require("./lib/load-knowledge");
const K=loadKnowledge();
if(!K)throw Error("Knowledge bundle not loaded");
const pairs={
  symptoms:["definition","patient_words","inquiry","differentiation","red_flags"],
  conditionCanon:["summary","red_flags","acupuncture_scope","risk_factors","western_pathology","western_context"],
  patternLibrary:["key_manifestations","key_signs","supporting_signs","mechanism","common_causes","progression","tongue","pulse","treatment_principle","red_flags"],
  tdisRegistry:["definition"],
  formulas:["actions","pattern_indications","symptoms","modifications","contraindications","preparation"],
  herbs:["functions","indications","contraindications","part_used","pao_zhi_notes"],
  pharmDrugs:["indications","contraindications","mechanism","warnings","monitoring","gap_note"],
  clinicalExams:["screens_for","procedure","positive_finding","limitations","cautions"]
};
const has=v=>Array.isArray(v)?v.some(has):typeof v==="object"&&v!==null?Object.values(v).some(has):typeof v==="string"?v.trim().length>0:false;
const rows=new Map();
const rendered=process.argv.includes("--rendered");
const reasons=process.argv.includes("--reasons");
function check(id,field,z,e,zhField=field){
  if (!id) throw Error("Record id missing for "+field);
  const report=(locale,reason)=>{
    const key=[id,locale==="en"?field:zhField,locale].join("\t");
    if(!rows.has(key))rows.set(key,new Set());
    rows.get(key).add(reason);
  };
  if(has(z)&&!has(e))report("en","missing");
  if(has(e)&&!has(z))report("zh-Hant","missing");
  if(has(e)&&mixed(e))report("en","mixed");
  if((rendered||zhField===field)&&Array.isArray(z)&&Array.isArray(e)&&has(z)&&has(e)&&z.length!==e.length)report(z.length<e.length?"zh-Hant":"en","length");
}
const mixed=value=>/[\u3400-\u9fff]/.test(JSON.stringify(value));
for(const [collection,fields] of Object.entries(pairs)){
  for(const r of K[collection]?.records||[]){
    if(r.review_status==="deprecated")continue;
    for(const field of fields){
      let z=r[field+"_zh"],e=r[field+"_en"];
      if(rendered && collection==="herbs"){
        const props=r.tcm_properties||{};
        if(field==="functions"){
          if(!has(z)) z=r.traditional_functions_zh;
          e=r.actions_en;
        }
        if(field==="part_used") z=props.part_used_zh||z;
        if(field==="contraindications"){
          const safety=r.safety_info||{};
          if(has(safety.contraindications_zh))z=safety.contraindications_zh;
          if(has(safety.contraindications_en))e=safety.contraindications_en;
        }
      }
      check(r.id,field,z,e);
    }
    if(rendered && collection==="conditionCanon" && r.acupoint_protocol_evidence){
      const ev=r.acupoint_protocol_evidence;
      for(const f of ["evidence_note","point_rationale","condition_specific_cautions","referral_red_flags",
        "sensory_loss_safety","local_needling_contraindications"]){
        check(r.id,"acupoint_protocol_evidence."+f,ev[f+"_zh"],ev[f+"_en"]);
      }
    }
  }
}
const bundle={};
bundle.window=bundle;
for(const name of ["generated/points_361","generated/app_data","tung/point_index","auricular/gb93_index"]){
  const file=require("path").join(__dirname,"../data",name+".js");
  require("vm").runInNewContext(require("fs").readFileSync(file,"utf8"),bundle);
}
const pointSets=[bundle.ACUTING_POINTS_361,bundle.ACUTING_APP_DATA.extraPoints,
  bundle.ACUTING_APP_DATA.auricularPoints,bundle.ACUTING_TUNG_INDEX.points,bundle.ACUTING_AURICULAR_GB93.points];
for(const records of pointSets)for(const r of records){
  if(r.review_status==="deprecated")continue;
  const fields=records===bundle.ACUTING_APP_DATA.auricularPoints || records===bundle.ACUTING_APP_DATA.extraPoints
    ? [["location","locationEn"],["functions","functionsEn"]]
    : [["location_zh","location_en"],["functions_zh","functions_en"],["traditional_functions_zh","traditional_functions_en"],["indications_zh","indications_en"]];
  for(const [zh,en] of fields){
    check(r.id||r.code,en,r[zh],r[en],zh);
  }
}
for(const r of K.herbs.records){
  if(r.review_status==="deprecated")continue;
  const props=r.tcm_properties||{};
  if(rendered){
    const z=[props.meridian_tropism_zh,r.channels_zh,r.channels_entered].find(has);
    const e=[props.meridian_tropism_en,r.channels_en].find(has);
    check(r.id,"channels",z,e);
  }else if(has(r.channels_zh)&&!has(r.channels_en)&&!has(props.meridian_tropism_en))check(r.id,"channels",r.channels_zh,null);
}
console.log("record_id\tfield\tlocale"+(reasons?"\treason":""));
for(const key of [...rows.keys()].sort())console.log(key+(reasons?"\t"+[...rows.get(key)].join(","):""));
