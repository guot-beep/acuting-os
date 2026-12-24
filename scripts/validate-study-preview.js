/* Playwright CLI run-code --filename=scripts/validate-study-preview.js */
async page=>{
  const p=await page.context().newPage();
  try{
    p.on("dialog",d=>d.dismiss());
    await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:18441/")&&!r.request().url().includes("/__clinical/")?r.continue():r.abort());
    const base="http://127.0.0.1:18441/";
    await p.goto(base+"#ws/study",{waitUntil:"domcontentloaded"});
    const host=p.locator("#studyBody"),counts=[];
    for(const width of [390,1280,375,768,1440]){
      await p.setViewportSize({width,height:900});
      for(const language of ["bilingual","english"]){
        await p.evaluate(lang=>document.getElementById(lang==="english"?"modeEnglishBtn":"modeBilingualBtn").click(),language);
        if(await host.locator(".study-preview-nav section").count()!==4)throw Error("Study groups");
        for(const [kind,ratio,count] of [["herb","304/304",305],["formula","181/181",181]]){
          const button=host.locator('[data-go="'+kind+'"]');
          const label=await button.innerText();
          if(!label.includes(ratio)||!label.includes(String(count)))throw Error("CH entries "+label);
        }
        if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("Overview overflow "+width);
        if(language==="english" && [390,1280].includes(width)){
          await host.evaluate(h=>h.scrollIntoView({block:"start"}));
          await p.screenshot({path:"output/playwright/c4-study-"+width+".png"});
        }
        // Verify the additional school tree without treating it as a board appendix.
        await host.locator('[data-go="school"]').click();
        if(await host.locator('[data-school-domain]').count()!==17)throw Error("School domains");
        await host.locator('[data-school-domain="cee.cnt_safety"]').click();
        if(await host.locator("[data-school-card]").count() || !await host.locator(".cee-gap").isVisible())throw Error("CNT scope gap");
        await host.locator('[data-school-domain="cee.location_needling"]').click();
        if(await host.locator("[data-school-card]").count()!==16)throw Error("School pagination");
        await host.locator("#ceeQuery").fill("ST36");
        const point=host.locator('[data-school-card="ST36"]');
        if(await point.getAttribute("href")!=="#point/ST36")throw Error("School point reference");
        if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("Coursework overflow "+width);
        if(language==="english" && [390,1280].includes(width)){
          await host.locator(".cee-detail").evaluate(n=>n.scrollIntoView({block:"center"}));
          await p.screenshot({path:"output/playwright/p11-school-"+width+".png"});
        }
        await point.press("Enter");
        await p.waitForFunction(()=>document.body.dataset.activeWs==="acu" && location.hash==="#point/ST36");
        await p.goBack();
        await p.waitForFunction(()=>document.activeElement?.dataset.schoolCard==="ST36",null,{timeout:5000});
        if(await host.locator("#ceeQuery").inputValue()!=="ST36")throw Error("School search lost");
        await host.locator('[data-school-domain="cee.channels_extra"]').click();
        await host.locator('[data-school-card="Du"]').click();
        await p.waitForFunction(()=>document.querySelector('.meridian-pill-btn.active[data-ch-code="Du"]'),null,{timeout:5000});
        await p.goBack();
        await p.waitForFunction(()=>document.activeElement?.dataset.schoolCard==="Du",null,{timeout:5000});
        await host.locator('[data-school-domain="cee.physical_exam"]').click();
        await host.locator('[data-school-card]').first().click();
        if(!await p.locator(".kv-exam [data-exam-guidance]").isVisible())throw Error("Original exam unavailable");
        await p.keyboard.press("Escape");
        await host.locator('[data-go="overview"]').click();
        await host.locator('[data-go="browse"]').first().click();
        await host.locator("#studyRegion").selectOption("shoulder");
        const n=await host.locator("[data-exam]").count();
        if(n!==6)throw Error("Region filter "+n);
        await host.locator("#studyRegion").selectOption("");
        if(await host.locator("[data-exam]").count()!==50)throw Error("50 exams");
        if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("Directory overflow");
        await host.locator("[data-exam]").first().click();
        if(!await p.locator(".kv-exam [data-exam-guidance]").isVisible())throw Error("Missing referral context");
        await p.keyboard.press("Escape");
        await host.locator('[data-go="overview"]').click();
        counts.push({width,language,shoulder:n,exams:50});
      }
    }
    for(const [kind,n] of [["herb",305],["formula",181]]){
      await host.locator('[data-go="'+kind+'"]').click();
      await p.waitForFunction(k=>document.body.dataset.activeWs===k,kind);
      const cards=p.locator("#"+kind+"Grid article");
      if(await cards.count()!==n)throw Error("CH filter "+kind+" "+await cards.count());
      if(kind==="formula" && await cards.locator('xpath=self::*[@data-record-id="formula.juan_bi_tang"]').count()!==1)throw Error("Juan Bi Tang mapping");
      await cards.first().locator(".k-open-detail").click();
      if(!await p.locator("#knowledgeDetailContent .k-board-mark").isVisible())throw Error("Original "+kind+" card");
      await p.keyboard.press("Escape");
      await p.goBack();
      await p.waitForFunction(()=>document.body.dataset.activeWs==="study");
    }
    await host.locator('[data-go="start"]').click();
    for(let i=0;i<5;i++){
      await host.locator("[data-answer]").first().click();
      await host.locator('[data-go="next"]').click();
    }
    const paths=await p.evaluate(()=>{
      const K=ACUTING_KNOWLEDGE,G=AcuTingExplorer.graph(K,[...ACUTING_POINTS_361,...ACUTING_APP_DATA.extraPoints]);
      const choose=(id,kind)=>[...G.edges.get(id).keys()].filter(to=>G.nodes.get(to).kind===kind);
      const find=(root,kinds)=>{
        const walk=(id,i)=>i===kinds.length?[id]:choose(id,kinds[i]).map(next=>walk(next,i+1)).filter(Boolean).map(path=>[id,...path])[0];
        return walk(root,0);
      };
      return [find("sym.headache",["pattern","formula","herb"]),find("sym.weakness",["condition","exam"])];
    });
    for (const path of paths) {
      if(!path)throw Error("No direct relationship path");
      await p.evaluate(()=>location.hash="ws/symptom");
      await p.waitForFunction(()=>document.body.dataset.activeWs==="symptom");
      await p.locator("#symptomFilter").fill(path[0]);
      await p.locator("#symptomRecords .kv-map > summary").first().click();
      for(const id of path.slice(1)){
        const kind=id.startsWith("cond.")?"condition":id.startsWith("exam.")?"exam":id.split(".")[0];
        await p.locator(`#symptomRecords .kv-network [data-kv="branch"][value="${kind}"]`).click();
        await p.locator(`#symptomRecords .kv-network [data-kv="node"][value="${id}"]`).click();
      }
      await p.locator("#symptomRecords .kv-network [data-kv=back]").focus();
      await p.keyboard.press("Enter");
    }
    await p.goto("http://127.0.0.1:18441/#ws/learn",{waitUntil:"domcontentloaded"});
    if(await host.isVisible()||!await p.locator("#learnApp").isVisible())throw Error("Queue isolation");
    return {counts,paths};
  }finally{await p.close();}
}
