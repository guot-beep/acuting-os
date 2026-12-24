/* Read-only candidate inventory for UI fields known to have paired content.
 * Print record_id, field and locale only. No clinical case or staging access.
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
const rows=new Set();
const mixed=value=>/[\u3400-\u9fff]/.test(JSON.stringify(value));
for(const [collection,fields] of Object.entries(pairs)){
  for(const r of K[collection]?.records||[]){
    if(r.review_status==="deprecated")continue;
    for(const field of fields){
      const z=r[field+"_zh"],e=r[field+"_en"];
      const report=locale=>rows.add([r.id,field,locale].join("\t"));
      if(has(z)&&!has(e))report("en");
      if(has(e)&&!has(z))report("zh-Hant");
      if(has(e)&&mixed(e))report("en");
      if(Array.isArray(z)&&Array.isArray(e)&&has(z)&&has(e)&&z.length!==e.length)report(z.length<e.length?"zh-Hant":"en");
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
    if(has(r[zh])&&(!has(r[en])||mixed(r[en])))rows.add([r.id||r.code,en,"en"].join("\t"));
    if(has(r[en])&&!has(r[zh]))rows.add([r.id||r.code,zh,"zh-Hant"].join("\t"));
  }
}
for(const r of K.herbs.records){
  if(r.review_status==="deprecated")continue;
  if(has(r.channels_zh)&&!has(r.channels_en)&&!has(r.tcm_properties?.meridian_tropism_en))rows.add([r.id,"channels","en"].join("\t"));
}
console.log("record_id\tfield\tlocale");
for(const key of [...rows].sort())console.log(key);
