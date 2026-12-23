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
