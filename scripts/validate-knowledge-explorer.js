"use strict";
const assert = require("node:assert/strict");
for (const shard of ["core","ref","dx","pat","rx","mm"]) require("../data/generated/knowledge_"+shard+".js");
require("../data/generated/points_361.js");
require("../data/generated/app_data.js");
require("../js/knowledge-explorer.js");
const {AcuTingExplorer:E, ACUTING_KNOWLEDGE:K, ACUTING_APP_DATA:app, ACUTING_POINTS_361:points} = globalThis;
const graph = E.graph(K,[...points,...app.extraPoints]);
for (const kind of ["symptom","comparison"]) {
  const {rows,groups} = E.catalog(K,kind);
  const ids = new Set(rows.map(r=>r.id));
  const mapped = new Set([...groups.values()].flatMap(g=>[...g.ids]));
  assert.equal(ids.size,rows.length);
  assert.deepEqual(mapped,ids);
  for (const id of ids) assert.equal(graph.nodes.get(id).kind,kind);
  console.log(kind, mapped.size+"/"+ids.size, "categories",groups.size);
}
const dummy = {id:"sym.fixture",taxonomy_ids:["missing"],differentiation_zh:[{points_to:["pattern.fixture"]}]};
const test = {...K,symptoms:{records:[dummy]}};
assert(E.catalog(test,"symptom").groups.get("system/other").ids.has(dummy.id));
const trial=E.graph(test,[]);
assert(trial.gaps.get(dummy.id).has("pattern.fixture"));
assert(!trial.edges.get(dummy.id).has("pattern.fixture"));
let directed=0;
for(const [from,near] of graph.edges) {
  for(const [to,source] of near){
    assert(graph.nodes.has(to));
    assert.equal(graph.edges.get(to).get(from),source);
    assert(source.startsWith(from+" · ")||source.startsWith(to+" · "));
    directed++;
  }
}
for(const s of K.symptoms.records){
  for(const id of (s.differentiation_zh||[]).flatMap(d=>d.points_to||[])){
    assert(graph.edges.get(s.id).has(id)||graph.gaps.get(s.id)?.has(id));
  }
}
assert(graph.edges.get("sym.headache").has("pattern.liver_yang_rising"));
assert(graph.edges.get("pattern.heart_kidney_not_communicating").has("point/EX-HN16"));
assert(!graph.edges.get("sym.headache").has("point/EX-HN16"));
console.log("Direct record pairs",directed/2,"unresolved", [...graph.gaps].map(([id,s])=>[id,...s]));
console.log("Zero direct links",K.symptoms.records.filter(s=>!graph.edges.get(s.id).size).map(s=>s.id));

/* 症狀樹:每一層的每一筆都要是 graph 裡真有的直接關聯;治療知識沒選證型不給;未解析引用不得變多 */
const has=(a,b)=>graph.edges.get(a)?.has(b);
let steps=0;
for(const [id,{kind}] of graph.nodes) {
  if(!E.LAYERS[kind]) { assert.equal(E.walk(K,graph,id),null); continue; }
  const w=E.walk(K,graph,id);
  assert.deepEqual(w.layers,E.LAYERS[kind]);
  assert.equal(w.treatment.length>0&&kind!=="pattern",false,id+" 沒選證型就給了治療知識");
  if(kind==="point"||kind==="formula") assert.equal(w.symptom.length+w.condition.length,0,id+" 沒選證型就列了症狀或病症");
  const picks=[{},...w.condition.slice(0,3).map(x=>({condition:x.to})),...w.pattern.slice(0,3).map(x=>({pattern:x.to})),{condition:"cond.not_here",pattern:"pattern.not_here"}];
  for(const pick of picks) {
    const v=E.walk(K,graph,id,pick);
    for(const layer of ["condition","exam","pattern","treatment","symptom","herb","tdis","differ"]) for(const x of v[layer]) {
      assert(graph.nodes.has(x.to)); if(x.to===id)continue;
      assert(x.via&&has(x.via,x.to),[id,layer,x.to,"不是直接關聯"].join(" ")); steps++;
    }
    for(const x of v.treatment) assert(has(v.chosenPattern,x.to));
    if(pick.condition==="cond.not_here") assert.equal(v.chosenCondition+(kind==="pattern"?"":v.chosenPattern),"");
    if(kind==="symptom"&&(K.symptoms.records.find(s=>s.id===id).red_flags_zh||[]).length) assert(v.flags.some(x=>x.to===id),id+" 的警訊不見了");
  }
}
const shoulder=E.walk(K,graph,"sym.shoulder_pain");
assert(shoulder.condition.length&&shoulder.exam.length&&shoulder.flags.length&&shoulder.pattern.length&&!shoulder.treatment.length);
const unresolved=[...graph.gaps.values()].reduce((n,s)=>n+s.size,0);
assert(unresolved<=5,"未解析引用 "+unresolved+" 筆,超過 5");
console.log("Symptom path links checked",steps,"unresolved",unresolved);
