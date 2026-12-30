// Test a router proposal in memory. Never writes app.js, router.js or the vault.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require(process.env.PLAYWRIGHT_DIR||'playwright');
const root=path.resolve(__dirname,'..');
function proposal(){
 const original=fs.readFileSync(path.join(root,'js/router.js'),'utf8').split('\n');
 const patch=fs.readFileSync(path.join(root,'proposals/STATE01-route-guard.patch'),'utf8').split('\n');
 let cursor=0,inHunk=false,result=[];
 for(const line of patch){
  const h=line.match(/^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/);
  if(h){const at=+h[1]-1;assert(at>=cursor);result.push(...original.slice(cursor,at));cursor=at;inHunk=true;continue;}
  if(!inHunk||line==='\\ No newline at end of file')continue;
  if(line[0]===' '||line[0]==='-'){assert.equal(original[cursor],line.slice(1),'Proposal matches source');cursor++;}
  if(line[0]===' '||line[0]==='+')result.push(line.slice(1));
 }
 result.push(...original.slice(cursor));const source=result.join('\n');new Function(source);return source;
}
(async()=>{
 const {start,memoryCore}=await import(pathToFileURL(path.join(root,'prototypes/clinic-flow/server.mjs')));
 const {seed}=await import(pathToFileURL(path.join(root,'prototypes/clinic-flow/seed.mjs')));
 const core=memoryCore(seed()),revision=await core.revision(),server=await start(0,{core}),base='http://localhost:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXE||undefined}),router=proposal(),results=[];
 try{
  for(const width of [1440,390])for(const failure of [false,true])for(const kind of ['case','soap']){
   const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'}),errors=[];
   await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==base)return r.abort();if(u.pathname==='/js/router.js')return r.fulfill({body:router,contentType:'application/javascript'});return r.continue()});
   p.on('pageerror',e=>errors.push(e.name));p.on('dialog',d=>d.dismiss());
   await p.goto(base+'/#ws/cases',{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>typeof clinicalCases!=='undefined'&&clinicalCases.length&&AcuTingDraftVault.report().open);
   const open=()=>p.evaluate(k=>{selectedCaseId='demo-shoulder';const c=clinicalCases.find(c=>c.id==='demo-shoulder');if(k==='soap')openSoapEditor(c.soapNotes[0]);else openCaseEditor(c);},kind);
   await open();
   if(failure)await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===AcuTingDraftVault.VAULT_KEY)throw new DOMException('Synthetic quota failure','QuotaExceededError');return set.call(this,k,v)}});
   const marker='SYNTHETIC_STATE05_'+kind+'_'+width+'_'+failure;
   const field='#'+kind+'Form [name="'+(kind==='soap'?'subjective':'caseTitle')+'"]';
   await p.locator(field).fill(marker);
   await p.evaluate(()=>location.hash='ws/acu');
   if(failure){
    await p.locator('[data-route-draft-error]').waitFor();
    assert(await p.locator('#'+kind+'Dialog').evaluate(n=>n.open));
    assert.equal(await p.locator(field).inputValue(),marker);
    assert.equal(await p.evaluate(()=>location.hash),'#ws/cases');
   }else{
    await p.waitForFunction(k=>document.body.dataset.activeWs==='acu'&&!document.getElementById(k+'Dialog').open,kind);
    await p.evaluate(()=>location.hash='ws/cases');
    await p.waitForFunction(()=>document.body.dataset.activeWs==='cases');
    await open();
    await p.locator('#'+kind+'DraftBanner [data-draft-restore]').click();
    assert.equal(await p.locator(field).inputValue(),marker);
   }
   assert.deepEqual(errors,[]);results.push({width,kind,syntheticQuotaFailure:failure,verdict:'PASS',delivery:'PROTOTYPE_ONLY'});
   await p.close();console.log('PASS STATE-01 proposal',width,kind,failure);
  }
  assert.equal(await core.revision(),revision);
  fs.mkdirSync(path.join(root,'tmp/UIUX05'),{recursive:true});
  fs.writeFileSync(path.join(root,'tmp/UIUX05/state01-proposal.json'),JSON.stringify({results,clinicalWrites:0,sourceRouterUnchanged:true},null,2));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
