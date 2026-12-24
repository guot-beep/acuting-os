/* Read-only candidate inventory for UI fields known to have paired content.
 * Print record_id, field and locale only. No clinical case or staging access.
 * A candidate is absence/length mismatch; it needs content-team confirmation.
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
  pharmDrugs:["indications","contraindications","mechanism","warnings","monitoring"],
  clinicalExams:["screens_for","procedure","positive_finding","limitations","cautions"]
};
const has=v=>Array.isArray(v)?v.some(has):typeof v==="object"&&v!==null?Object.values(v).some(has):typeof v==="string"?v.trim().length>0:false;
const rows=new Set();
for(const [collection,fields] of Object.entries(pairs)){
  for(const r of K[collection]?.records||[]){
    if(r.review_status==="deprecated")continue;
    for(const field of fields){
      const z=r[field+"_zh"],e=r[field+"_en"];
      const report=locale=>rows.add([r.id,field,locale].join("\t"));
      if(has(z)&&!has(e))report("en");
      if(has(e)&&!has(z))report("zh-Hant");
      if(Array.isArray(z)&&Array.isArray(e)&&has(z)&&has(e)&&z.length!==e.length)report(z.length<e.length?"zh-Hant":"en");
    }
  }
}
console.log("record_id\tfield\tlocale");
for(const key of [...rows].sort())console.log(key);
