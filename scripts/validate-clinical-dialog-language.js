/* Playwright CLI run-code --filename=../scripts/validate-clinical-dialog-language.js
 * Static localhost only. Fake locked response, empty submit, synthetic AVS.
 * Never supply a credential, transmit a case or execute a draft/final write.
 */
async page=>{
  const p=await page.context().newPage(), errors=[], results=[];
  const base="http://127.0.0.1:18441/";
  let setup=false;
  const han=/[\u3400-\u9fff]/;
  const mode=lang=>p.evaluate(lang=>setContentMode(lang),lang);
  const check=(value,what)=>{if(!value)throw Error(what);};
  try {
    p.on("pageerror",e=>errors.push(e.name));
    p.on("dialog",d=>d.dismiss());
    await p.route("**/*",r=>{
      const url=new URL(r.request().url());
      if(url.origin!==base.slice(0,-1))return r.abort();
      if(url.pathname==="/__clinical/ping"&&r.request().method()==="GET")
        return r.fulfill({status:401,json:{service:"acuting-clinical-sqlite",backend:"d1",error:"auth_required",auth_mode:"passphrase",setup_required:setup}});
      if(url.pathname.startsWith("/__clinical/")||r.request().method()!=="GET"){
        errors.push("Unexpected request");return r.abort();
      }
      return r.continue();
    });
    await p.goto(base+"#ws/cases",{waitUntil:"domcontentloaded",timeout:90000});
    const lock=p.locator("#acuting-passphrase-prompt");
    const avs=p.locator("#avsCheckoutDialog");
    const labels=el=>el.evaluate(n=>{
      const list=[];
      const walk=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);
      while(walk.nextNode()){
        const t=walk.currentNode;
        if(!t.parentElement.closest("textarea")&&/[\u3400-\u9fff]/.test(t.data))list.push(t);
      }
      for(const a of n.querySelectorAll("input,textarea,button,select"))for(const k of ["placeholder","aria-label","title"])
        if(/[\u3400-\u9fff]/.test(a.getAttribute(k)||""))list.push(a);
      return list.length;
    });
    const capture=async (kind,width)=>{
      if([390,1280].includes(width))await p.screenshot({path:"output/playwright/c11-"+kind+"-after-"+width+".png"});
    };
    for(const width of [390,1280,375,768,1440]){
      await p.setViewportSize({width,height:840});
      if(!await lock.count())await p.locator("#acuting-clinical-lock-bar button").click();
      await mode("bilingual");
      check(han.test(await lock.innerText()),"Lock bilingual");
      await mode("english");
      const prompt=await labels(lock);
      check(!prompt&&!han.test(await lock.ariaSnapshot()),"Prompt labels "+prompt);
      await capture("lock",width);
      await lock.locator("button[type=submit]").click();
      check(await lock.locator("[data-err]").innerText()==="Enter your passphrase.","Empty field message");
      await p.keyboard.press("Escape");
      check(!await lock.count()&&!!await p.evaluate(()=>window.__acutingBootIntegrityError),"Lock changed");
      check(!han.test(await p.locator("#acuting-clinical-lock-bar").innerText()),"Read-only notice");
      await p.evaluate(()=>{
        const snap={id:"fx-draft",status:"draft",version:3,modalitySource:"inferred",todayCare:["Fixture care"],
          followUpSnapshot:"",patientObservationPromptsSnapshot:["Fixture prompt"],
          medicationInstructionsSnapshot:[{name:"Fixture",dose:"—",freq:"—"}],
          renderedAdvice:[{category:"diet",selected:false,text_zh:"原文保留",sourceRefs:[],matchedTriggers:["fixture"],evidenceType:"practice_standard"}],
          clinicianAddedAdvice:[{category:"aftercare",text_zh:"原始草稿"}]};
        clinicalCases=[{id:"fixture-case",patientCode:"FX-TEST-01",agentExposures:[{status:"unknown",nameText:"Fixture A"},{status:"current"},{status:"prn",nameText:"Fixture B"}],
          soapNotes:[{id:"fixture-note",visitDate:"2026-12-01",followUp:"Internal fixture only",avsSnapshots:[
            {id:"v1",version:1,status:"superseded"},{id:"v2",version:2,status:"finalized"},snap]}]}];
        selectedCaseId="fixture-case";
        openAvsCheckout("fixture-note");
      });
      const draft=await labels(avs);
      check(!draft,"Draft UI "+draft);
      check(await avs.locator(".avs-co-med-exclusions p").count()===3,"Missing medication warnings");
      check((await avs.locator(".avs-co-warn").first().innerText()).includes("inferred"),"Source warning");
      check(await avs.locator("[data-avs-followup]").inputValue()==="","Internal SOAP copied");
      for (const id of ["avsRegenBtn","avsDiscardBtn","avsSaveDraftBtn","avsPreviewBtn","avsFinalizeBtn"]) {
        const label=avs.locator("#"+id+" [data-mode-text]");
        check(await label.isVisible() && (await label.innerText()).trim(),"Hidden action "+id);
      }
      check(await avs.evaluate(n=>[n,n.querySelector("#avsCheckoutBody")].every(el=>el.scrollWidth<=el.clientWidth+1)),"Checkout overflow "+width);
      await capture("checkout",width);
      await avs.locator("#avsDiscardBtn").click();
      check(await avs.locator("#avsDiscardBtn").isVisible(),"Dismissed confirmation discarded the draft");
      await avs.locator("[data-avs-text]").fill("修改中");
      await avs.locator("[data-avs-why]").click();
      await mode("bilingual");
      check(han.test(await avs.locator("#avsFinalizeBtn").innerText()),"Bilingual checkout");
      await mode("english");
      check(await avs.locator("[data-avs-text]").inputValue()==="修改中" &&
        await avs.locator("[data-avs-custom-text]").inputValue()==="原始草稿" &&
        await avs.locator("[data-avs-custom-cat]").inputValue()==="aftercare" &&
        !await avs.locator("[data-avs-sel]").isChecked() &&
        await avs.locator("[data-avs-why-panel]").isVisible(),"Draft, selection or open panel changed");
      check(await p.evaluate(()=>clinicalCases[0].soapNotes[0].avsSnapshots[2].renderedAdvice[0].text_zh==="原文保留"),"Saved draft altered");
      await p.evaluate(()=>{avsWorkingDraft=null;renderAvsCheckout();});
      const history=await labels(avs);
      check(!history && await avs.locator(".avs-co-history-row").count()===2,"History labels");
      await p.keyboard.press("Escape");
      results.push({width,prompt,draft,history});
    }
    setup=true;
    await p.reload({waitUntil:"domcontentloaded",timeout:90000});
    await mode("english");
    check(await lock.locator("input").count()===3&&!await labels(lock),"Setup language");
    check(!han.test(await lock.ariaSnapshot()),"Setup accessible names");
    await p.evaluate(()=>{document.querySelector("#acuting-passphrase-prompt [data-err]").textContent="試太多次了,請等 7 分鐘再試。";});
    check(await lock.locator("[data-err]").innerText()==="Too many attempts. Wait 7 min before trying again.","Retry time lost");
    await mode("bilingual");
    check(await lock.locator("[data-err]").innerText()==="試太多次了,請等 7 分鐘再試。","Retry time not restored");
    await mode("english");
    await lock.locator("button[type=submit]").click();
    check(await lock.locator("[data-err]").innerText()==="Paste your setup code first.","Setup error");
    await lock.locator("[data-dismiss]").click();
    if(errors.length)throw Error(errors.join(","));
    return results;
  }finally{await p.close();}
}
