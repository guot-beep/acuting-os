const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_DIR||'playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'tmp/UIUX05');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {start,memoryCore}=await import(pathToFileURL(path.join(root,'prototypes/clinic-flow/server.mjs')));
 const {seed}=await import(pathToFileURL(path.join(root,'prototypes/clinic-flow/seed.mjs')));
 const core=memoryCore(seed()),revision=await core.revision(),server=await start(0,{core}),base='http://localhost:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXE||undefined}),rows=[];
 const stops=()=>{const m=document.getElementById('patternDetailModalOverlay');return [...m.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&n.getClientRects().length&&!n.closest('[hidden],[inert]'))};
 try{
  for(const [width,height]of [[1440,900],[1280,900],[390,844],[360,800]])for(const mode of ['bilingual','english']){
   const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block'}),errors=[];
   await p.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   p.on('pageerror',e=>errors.push(e.name));p.on('dialog',d=>d.dismiss());
   await p.goto(base+'/#ws/condition',{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(()=>document.querySelector('[data-open-big-pattern]'));
   await p.evaluate(m=>document.getElementById(m==='english'?'modeEnglishBtn':'modeBilingualBtn').click(),mode);
   const trigger=p.locator('[data-open-big-pattern]').first(),id=await trigger.getAttribute('data-open-big-pattern');
   await trigger.scrollIntoViewIfNeeded();await trigger.focus();await p.keyboard.press('Enter');
   const modal=p.locator('#patternDetailModalOverlay');await modal.waitFor({state:'visible'});
   assert.equal(await modal.getAttribute('role'),'dialog');assert.equal(await modal.getAttribute('aria-modal'),'true');
   assert.ok((await p.locator('#patternBigCardTitle').innerText()).trim());
   await p.keyboard.press('Tab');
   assert(await p.evaluate(()=>document.activeElement===document.querySelector('#patternModalCloseBtn')),'Initial Tab reaches close');
   await p.keyboard.press('Shift+Tab');
   assert(await p.evaluate('document.activeElement === ('+stops.toString()+')().at(-1)'),'Reverse wrap');
   await p.keyboard.press('Tab');
   assert(await p.evaluate('document.activeElement === ('+stops.toString()+')()[0]'),'Forward wrap');
   const focusVisible=await p.evaluate(()=>{const s=getComputedStyle(document.activeElement);return parseFloat(s.outlineWidth)>0&&s.outlineStyle!=='none'||s.boxShadow!=='none'});
   assert(focusVisible,'Visible keyboard focus');await p.screenshot({path:path.join(out,'keyboard-'+width+'-'+mode+'.png')});
   await p.keyboard.press('Escape');assert(!(await modal.evaluate(n=>n.classList.contains('is-open'))));
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.openBigPattern),id,'Return to actual trigger');
   const layout=[];
   for(const ws of ['home','cases','study','acu']){
    await p.evaluate(w=>{location.hash='ws/'+w;if(w==='cases'){selectedCaseId='demo-shoulder';render();}document.documentElement.style.fontSize='200%'},ws);
    await p.waitForTimeout(200);const initial=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(200);
    const scrolled=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.equal(initial,0,ws+' initial');assert.equal(scrolled,0,ws+' scrolled');layout.push({ws,initial,scrolled});
   }
   assert.deepEqual(errors,[]);rows.push({width,mode,forwardWrap:true,reverseWrap:true,focusVisible,focusReturned:true,layout});
   await p.close();console.log('PASS keyboard/mobile',width,mode);
  }
  assert.equal(await core.revision(),revision);
  fs.writeFileSync(path.join(out,'keyboard-mobile.json'),JSON.stringify({rows,clinicalWrites:0},null,2));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
