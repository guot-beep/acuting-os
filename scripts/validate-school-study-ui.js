/* Exercise the actual school view and event handlers against the generated
 * knowledge bundle. In-memory fixtures for the DOM only. No network or storage.
 * Run node scripts/validate-school-study-ui.js after build-data.
 */
"use strict";
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const assert = require("node:assert/strict");
const K = require("./lib/load-knowledge").loadKnowledge();
const handlers = {}, opened = [], hash = {};
const target = {focus(){},scrollIntoView(){}};
const results = {};
const host = {
  addEventListener(type,fn){handlers[type]=fn;},
  querySelector(selector){return selector==="#ceeResults" ? results : target;}
};
const ctx = {
  ACUTING_KNOWLEDGE:K,
  document:{
    body:{dataset:{activeWs:"study",contentMode:"bilingual"}},
    getElementById:id=>id==="studyBody"?host:null,
    addEventListener(type,fn){handlers[type]=fn;},
    querySelector(selector){return {click(){opened.push(selector);}};}
  },
  location:hash, CSS:{escape:s=>s},addEventListener(type,fn){handlers[type]=fn;},
  ACUTING_KNOWLEDGE_API:{
    studyCount:()=>0, openExam:id=>opened.push(["exam",id]),openPattern:id=>opened.push(["pattern",id])
  },
  AcuTingExplorer:{navigate:(kind,id)=>opened.push([kind,id])}
};
ctx.window=ctx;
for(const file of ["data/generated/points_361.js","data/generated/app_data.js","js/study-hub.js"]){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..",file),"utf8"),ctx);
}
function click(dataset){
  const button={dataset};
  handlers.click({target:{closest:s=>s==="button" || !dataset.go ? button : null}});
}
const read = (key,html=host.innerHTML)=>Array.from(html.matchAll(new RegExp('data-school-'+key+'="([^"]+)"','g')), m=>m[1]);
const setDomain=schoolDomain=>click({schoolDomain});
const group=schoolGroup=>click({schoolGroup});
const search=value=>handlers.input({target:{id:"ceeQuery",value}});
const live=r=>r.review_status!=="deprecated" && r.status!=="retired";
const all = ctx.ACUTING_POINTS_361;
const collections = {acupoints:all, extra_points:ctx.ACUTING_APP_DATA.extraPoints, symptoms:K.symptoms.records,
  patterns:K.patternLibrary.records, comparisons:K.comparisons.records};
assert.match(host.innerHTML,/data-go="school"/);
click({go:"school"});
assert.match(host.innerHTML,/依課件整理，非學校官方範圍/);
assert.match(host.innerHTML,/Not the official school exam outline/);
const domains = K.schoolExamScope.domains;
assert.deepEqual(read("domain"),domains.map(d=>d.id));
assert.equal((host.innerHTML.match(/class="cee-topic-heading"/g)||[]).length,4);
for (const d of domains) {
  const label = host.innerHTML.split('data-school-domain="'+d.id+'"')[1].split('</button>')[0];
  if (!d.members) assert.match(label,/缺口|Gap/);
  else if (d.members.channels) assert.ok(label.includes("<small>"+d.members.channels.length+" "));
  else if (d.members.point_categories) {
    const codes = new Set(ctx.ACUTING_POINTS_361.filter(r=>
      r.point_categories?.some(k=>d.members.point_categories.includes(k))).map(r=>r.code));
    assert.ok(label.includes("<small>"+codes.size+" "),d.id);
  }
}
assert.equal(read("card").length,0);
let gaps=0, groups=0, checked=0;
for(const d of domains){
  setDomain(d.id);
  const m=d.members;
  if(!m){
    assert.equal(read("card").length,0);
    assert(host.innerHTML.includes(d.gap_zh));
    gaps++; continue;
  }
  const expected=new Map();
  for(const key of m.point_categories||[]) expected.set(key,all.filter(r=>r.point_categories?.includes(key)));
  if(m.channels) expected.set("channels",m.channels.map(code=>K.channelsAndCharts.find(r=>r.code===code)));
  if(m.exam_refs)expected.set("exam",K.clinicalExams.records.filter(r=>r.curriculum_refs?.some(ref=>ref.startsWith(m.exam_refs)))
    .sort((a,b)=>Number(a.curriculum_refs.find(ref=>ref.startsWith(m.exam_refs)).split("#")[1])-Number(b.curriculum_refs.find(ref=>ref.startsWith(m.exam_refs)).split("#")[1])));
  for(const key of m.collections||[]) expected.set(key,collections[key]);
  if(expected.size>1)assert.deepEqual(read("group"),[...expected.keys()]);
  for(const [key,rows] of expected) {
    if(expected.size>1) group(key);
    const ids=Array.from(rows.filter(live),r=>r.code||r.id);
    const cards=read("card");
    assert(cards.length>0 && cards.length<=16);
    for(let i=16;i<ids.length;i+=16){
      click({schoolPage:"1"});
      cards.push(...read("card"));
    }
    assert.deepEqual(cards,ids,d.id+" / "+key);
    assert.equal(new Set(cards).size,ids.length);
    checked+=cards.length;
    groups++;
  }
}
assert.equal(gaps,5);
setDomain("cee.location_needling");
search("ST36");
assert(results.innerHTML.includes('href="#point/ST36"'));
search("fixture-missing");
assert.equal(read("card",results.innerHTML).length,0);
group("extra_points");
assert.match(host.innerHTML,/href="#point\/EX-/);
ctx.document.body.dataset.contentMode="english";
handlers["acuting:content-mode"]();
assert.match(host.innerHTML,/href="#point\/EX-/);
assert(!/[\u3400-\u9fff]/.test(host.innerHTML.replace(/<details>[\s\S]*?<\/details>/g,"")));
setDomain("cee.cnt_safety");
assert.match(host.innerHTML,/Chinese original/);
for(const [schoolDomain,schoolGroup,kind] of [
  ["cee.physical_exam",null,"exam"],["cee.point_selection_ddx","symptoms","symptom"],
  [null,"patterns","pattern"],[null,"comparisons","comparison"]
]){
  if(schoolDomain)setDomain(schoolDomain);
  if(schoolGroup)group(schoolGroup);
  const key=read("card")[0];
  assert(key);
  assert(host.innerHTML.includes('data-school-card="'+key+'" data-kind="'+kind+'"'));
  click({schoolCard:key,kind});
  assert.deepEqual(opened.at(-1),[kind,key]);
}
setDomain("cee.channels_extra");
click({schoolCard:"Du",kind:"channel"});
assert.equal(hash.hash,"ws/channels");
hash.hash="#ws/channels";
handlers.hashchange();
assert.match(opened.at(-1),/data-ch-code="Du"/);
console.log({domains:domains.length,gaps,groups,checked});
