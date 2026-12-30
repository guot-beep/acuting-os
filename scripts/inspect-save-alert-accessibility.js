// Run from the repository root with PLAYWRIGHT_DIR and optional CHROMIUM_EXE.
// Synthetic validation only. DOM mutations are not a screen reader speech transcript.
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require(process.env.PLAYWRIGHT_DIR);
(async()=>{
const {start,memoryCore}=await import('../prototypes/clinic-flow/server.mjs');
const {seed}=await import('../prototypes/clinic-flow/seed.mjs');
const core=memoryCore(seed({todayVisits:false})), rev=await core.revision();
const server=await start(0,{core}), base='http://localhost:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXE});
try{
const page=await browser.newPage({viewport:{width:390,height:900}});
await page.route('**/*',async r=>{
const u=new URL(r.request().url());if(u.origin!==base)return r.abort();
if(u.pathname==='/'&&r.request().isNavigationRequest()){
 const resp=await r.fetch(),body=(await resp.text()).replace(/<script\b[^>]*src="(?:data\/generated\/patient_education|js\/patient-education-(?:ui|checkout|contract))\.js"[^>]*><\/script>/g,'');
 return r.fulfill({response:resp,body});
}return r.continue();
});
await page.goto(base+'/#ws/cases',{waitUntil:'domcontentloaded',timeout:120000});
await page.waitForFunction(()=>typeof clinicalCases!=='undefined'&&clinicalCases.length>0);
const results=[];
for(const f of ['case','soap']){
 await page.evaluate(f=>{selectedCaseId='demo-shoulder';if(f==='case')openCaseEditor();else openSoapEditor();},f);
 const form=page.locator('#'+f+'Form'), error=page.locator('#'+f+'SaveError');
 const field=form.locator(f==='case'?'[name=caseTitle]':'[name=subjective]');
 await field.evaluate(n=>{n.required=true;n.value='';});
 await form.evaluate(n=>n.requestSubmit());
 const snap=await error.ariaSnapshot();
 assert.match(snap,/alert/);
 const message=await error.innerText();
 assert.ok(message.trim());
 const mutations=await error.evaluate((n,id)=>{
  const observer=new MutationObserver(()=>{});
  observer.observe(n,{childList:true,characterData:true,subtree:true,attributes:true});
  document.getElementById(id).requestSubmit();
  const records=observer.takeRecords().map(r=>r.type+':'+(r.attributeName||''));
  observer.disconnect();return records;
 },f+'Form');
 assert.equal(await error.innerText(),message);
 assert.deepEqual(mutations,[],f+" alert changed after identical invalid submit");
 await field.fill('Synthetic correction');
 assert.equal(await error.isVisible(),false);
 await field.fill('');
 await form.evaluate(n=>n.requestSubmit());
 assert.match(await error.ariaSnapshot(),/alert/);
 assert.equal(await error.innerText(),message);
 await page.locator('#'+f+'Dialog').evaluate(n=>n.close());
 results.push({form:f,ax:snap,repeatDomMutations:mutations,clearsOnInput:true});
}
assert.equal(await core.revision(),rev);
fs.mkdirSync('tmp',{recursive:true});fs.writeFileSync('tmp/a11y-save-alerts.json',JSON.stringify({sha:require('child_process').execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),results,revisionUnchanged:true,screenReader:'NOT_TESTED'},null,2));console.log(JSON.stringify(results));
}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
