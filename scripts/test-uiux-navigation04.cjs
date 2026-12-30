const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_DIR||'playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'tmp/UIUX_BEFORE_AFTER');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {start,memoryCore}=await import(pathToFileURL(path.join(root,'prototypes/clinic-flow/server.mjs')));
 const {seed}=await import(pathToFileURL(path.join(root,'prototypes/clinic-flow/seed.mjs')));
 const core=memoryCore(seed()),rev=await core.revision(),server=await start(0,{core});
 const origin='http://localhost:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXE||undefined});
 const before=process.env.UIUX_BASE_SHA,assets=new Map(),results=[],layouts=[];
 if(before){assert.match(before,/^[a-f0-9]{40}$/);for(const f of ['app.js','js/knowledge.js','styles.css'])assets.set('/'+f,execFileSync('git',['show',before+':'+f],{cwd:root,maxBuffer:4e6}));}
 try{
  for(const [width,height] of [[1440,900],[1280,900],[390,844],[360,800]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'}),errors=[];
   await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(assets.has(u.pathname))return r.fulfill({body:assets.get(u.pathname),contentType:u.pathname.endsWith('.css')?'text/css':'application/javascript'});return r.continue()});
   page.on('pageerror',e=>errors.push(e.name));page.on('dialog',d=>d.dismiss());
   await page.goto(origin+'/#ws/condition',{waitUntil:'domcontentloaded',timeout:120000});
   await page.waitForFunction(()=>window.ACUTING_KNOWLEDGE_API?.openPattern);
   for(const lang of ['bilingual','english']){
    await page.evaluate(l=>document.getElementById(l==='english'?'modeEnglishBtn':'modeBilingualBtn').click(),lang);
    const id=await page.evaluate(()=>{
     const api=ACUTING_KNOWLEDGE_API;
     return ACUTING_KNOWLEDGE.patternLibrary.records.find(p=>(p.primary_formula_ids||p.typical_formulas||[]).some(f=>api.hasRecord('formula',f)))?.id;
    });assert(id,'Need a canonical pattern with a valid formula');
    await page.evaluate(id=>ACUTING_KNOWLEDGE_API.openPattern(id),id);
    const modal=page.locator('#patternDetailModalOverlay');await modal.waitFor({state:'visible'});
    await page.screenshot({path:path.join(out,`${before?'before':'after'}-pattern-${width}-${lang}.png`)});
    await page.keyboard.press('Escape');
    const escaped=!(await modal.evaluate(n=>n.classList.contains('is-open')));
    await page.evaluate(id=>ACUTING_KNOWLEDGE_API.openPattern(id),id);
    const link=modal.locator('[data-pattern-ref="formula"]').first();
    let linked=false;
    if(await link.count()){
     await link.click();await page.locator('#knowledgeDetailDialog[open]').waitFor();linked=true;
     await page.keyboard.press('Escape');
    }
    await page.evaluate(id=>ACUTING_KNOWLEDGE_API.openPattern(id),id);
    await page.evaluate(()=>location.hash='ws/acu');await page.waitForTimeout(250);
    const closed=!(await modal.evaluate(n=>n.classList.contains('is-open')));
    await page.goBack();await page.waitForTimeout(250);
    const backClosed=!(await modal.evaluate(n=>n.classList.contains('is-open')));
    if(!before){assert(escaped,'Escape');assert(closed,'Hash change');assert(backClosed,'Back');assert(linked,'Exact formula detail');assert.deepEqual(errors,[]);}
    results.push({width,lang,escaped,closed,backClosed,linked,errors:[...errors]});
    for(const workspace of ['home','cases','study','acu']){
     await page.evaluate(ws=>{document.documentElement.style.fontSize='';location.hash='ws/'+ws;if(ws==='cases'){selectedCaseId='demo-shoulder';render();}},workspace);
     await page.waitForTimeout(200);
     await page.screenshot({path:path.join(out,`${before?'before':'after'}-${workspace}-${width}-${lang}.png`)});
     await page.evaluate(()=>document.documentElement.style.fontSize='200%');
     await page.waitForTimeout(100);
     const initial=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(200);
     const scrolled=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
     layouts.push({width,lang,workspace,initialOverflowPx:initial,scrolledOverflowPx:scrolled});
     await page.screenshot({path:path.join(out,`${before?'before':'after'}-${workspace}-zoom200-${width}-${lang}.png`)});
     await page.evaluate(()=>{document.documentElement.style.fontSize='';window.scrollTo(0,0)});
    }
    await page.evaluate(()=>location.hash='ws/cases');await page.waitForTimeout(100);
    await page.evaluate(()=>{selectedCaseId='demo-shoulder';openSoapEditor(clinicalCases.find(c=>c.id==='demo-shoulder').soapNotes[0]);});
    await page.screenshot({path:path.join(out,`${before?'before':'after'}-soap-${width}-${lang}.png`)});
    await page.keyboard.press('Escape');
    await page.evaluate(()=>location.hash='ws/condition');await page.waitForTimeout(100);
   }
   await page.close();
  }
  assert.equal(await core.revision(),rev,'No clinical writes');
  fs.writeFileSync(path.join(out,(before?'before':'after')+'-navigation.json'),JSON.stringify({results,layouts,clinicalWrites:0},null,2));
  console.log(before?'BASELINE':'PASS',results.length,'navigation cells, clinical writes 0');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
