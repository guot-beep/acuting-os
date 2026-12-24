/* Playwright CLI run-code --filename=scripts/validate-workspace-display.js
 * Local static preview, empty browser context. No remote API or private data.
 * Han counts are candidates only (names, original records and citations included).
 * The AX sample counts exposed control names independently of the DOM sample.
 */
async page => {
  const p=await page.context().newPage(), errors=[], routes=[], diagnostics={}, overflow=[];
  const base="http://127.0.0.1:18441/";
  try {
    p.on("dialog", d=>d.dismiss());
    p.on("pageerror", e=>{if(!errors.includes(e.message)) errors.push(e.message);});
    await p.route("**/*",r=>r.request().url().startsWith(base)&&!r.request().url().includes("/__clinical/")?r.continue():r.abort());
    await p.goto(base+"?preview=condition#ws/home",{waitUntil:"domcontentloaded"});
    routes.push(...await p.evaluate(()=>[...new Set(Array.from(document.querySelectorAll("section[data-workspace]"),s=>s.dataset.workspace))]));
    if(routes.length<18)throw Error("Missing workspace");
    let checks=0;
    for(const width of [375,390,768,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const lang of ["bilingual","english"]){
        await p.evaluate(lang=>document.getElementById(lang==="english"?"modeEnglishBtn":"modeBilingualBtn").click(),lang);
        for(const route of routes){
          await p.evaluate(r=>location.hash="ws/"+r,route);
          await p.waitForFunction(r=>document.body.dataset.activeWs===r,route);
          const diff=await p.evaluate(async()=>{
            await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
            return document.documentElement.scrollWidth-innerWidth;
          });
          if(diff>1)overflow.push({route,width,lang,diff});
          checks++;
          if(width===375 && lang==="english"){
            const hosts=p.locator('section[data-workspace="'+route+'"]');
            const dom=await hosts.evaluateAll(nodes=>{
              const els=nodes.flatMap(h=>Array.from(h.querySelectorAll('button,a,summary,label,input,select,h1,h2,h3,h4,legend,[aria-label],[title]')));
              const names=els.filter(n=>n.getClientRects().length&&getComputedStyle(n).visibility!=="hidden")
                .map(n=>[n.tagName==="SELECT"?n.selectedOptions[0]?.textContent:n.innerText,n.placeholder,n.title,n.getAttribute("aria-label")].filter(Boolean).join(" ").trim())
                .filter(s=>/[\u3400-\u9fff]/.test(s));
              return {visible:names.length,sample:[...new Set(names)].slice(0,4).map(s=>s.slice(0,60))};
            });
            let ax=0;
            for(const host of await hosts.all())if(await host.isVisible()){
              const snapshot=await host.ariaSnapshot();
              ax+=snapshot.split("\n").filter(s=>/- (button|link|searchbox|textbox|combobox|heading|tab) /.test(s)&&/[\u3400-\u9fff]/.test(s)).length;
            }
            diagnostics[route]={...dom,ax};
          }
        }
      }
    }
    if(errors.length||overflow.length)throw Error(JSON.stringify({errors,overflow,diagnostics}));
    return {checks,diagnostics};
  }finally{await p.close();}
}
