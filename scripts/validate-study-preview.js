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
        // 入診考首頁:八個入口、範圍聲明、與國考分開
        if(await host.locator(".cee-tile").count()!==8)throw Error("Clinic entry tiles");
        const scope=await host.locator(".cee").innerText();
        if(!(language==="english"?/Not the official school exam scope/i:/非學校官方考試範圍/).test(scope))throw Error("Scope statement");
        const go=(act,val)=>host.locator('[data-cee="'+act+'"]'+(val?'[data-val="'+val+'"]':"")).first();
        if(width===390 || width===1280) for(const page of ["tree","compare","safety","swcs","ddx","patterns","cards"]) {
          await go("page",page).click();
          if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("Exam page overflow "+page+" "+width);
          await go("page","dash").click();
          if(await host.locator(".cee-tile").count()!==8)throw Error("Back from "+page);
        }
        if(width===390 || width===1440) {
          await host.locator('[data-go="browse"]').click();
          const select = (key,value)=>host.locator("#study"+key).selectOption(value);
          const missingLinks=await host.locator("[data-exam] small").allTextContents();
          if(missingLinks.filter(t=>/疾病尚缺症狀連結|No linked symptom via condition/.test(t)).length!==8)throw Error("Missing indirect symptom links");
          await select("Condition","unlinked");
          if(await host.locator("[data-exam]").count()!==12)throw Error("Unlinked exams");
          await select("Region","lumbar");
          await select("Symptom","sym.weakness");
          await select("Condition","cond.lumbar_disc_herniation");
          await select("Method","physical_test");
          const ids=await host.locator("[data-exam]").evaluateAll(rows=>rows.map(n=>n.dataset.exam).sort());
          if(ids.join()!=="exam.slump_test,exam.straight_leg_raise")throw Error("Exam relations "+ids);
          await p.evaluate(lang=>document.getElementById(lang==="english"?"modeBilingualBtn":"modeEnglishBtn").click(),language);
          if(await host.locator("#studySymptom").inputValue()!=="sym.weakness" || await host.locator("[data-exam]").count()!==2)throw Error("Exam filters lost");
          await p.evaluate(lang=>document.getElementById(lang==="english"?"modeEnglishBtn":"modeBilingualBtn").click(),language);
          if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("Exam filter overflow");
          await host.locator('[data-exam="exam.straight_leg_raise"]').click();
          if(!await p.locator(".kv-exam [data-exam-guidance]").isVisible())throw Error("Filtered original missing");
          await p.keyboard.press("Escape");
          if(await host.locator("#studyCondition").inputValue()!=="cond.lumbar_disc_herniation")throw Error("Exam return");
          await host.locator('[data-go="clear"]').click();
          if(await host.locator("[data-exam]").count()!==50)throw Error("Filter reset");
          await host.locator('[data-go="school"]').click();
        }
        await host.locator('[data-go="topics"]').click();
        if(await host.locator('[data-school-domain]').count()!==17)throw Error("School domains");
        if(await host.locator(".cee .study-courses a").count()!==3)throw Error("Missing SWCS links");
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
        await p.waitForFunction(()=>document.body.dataset.activeWs==="channels" && location.hash==="#ws/channels" && document.querySelector('.meridian-pill-btn.active[data-ch-code="Du"]'),null,{timeout:5000});
        await p.goBack();
        await p.waitForFunction(()=>document.activeElement?.dataset.schoolCard==="Du",null,{timeout:5000});
        await host.locator('[data-school-domain="cee.physical_exam"]').click();
        await host.locator('[data-school-card]').first().click();
        if(!await p.locator(".kv-exam [data-exam-guidance]").isVisible())throw Error("Original exam unavailable");
        await p.keyboard.press("Escape");
        await host.locator('[data-go="school"]').click();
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
    // Resolve the prompt against its source card and deliberately select a distractor.
    await host.locator('[data-go="overview"]').click();
    await host.locator('[data-go="school"]').click();
    await host.locator('[data-go="start"]').click();
    await p.evaluate(()=>document.getElementById("modeEnglishBtn").click());
    const expected = await p.evaluate(()=>{
      const question = document.querySelector(".study-quiz h3").textContent;
      return ACUTING_KNOWLEDGE.clinicalExams.records.find(r=>r.positive_finding_en===question)?.id;
    });
    if (!expected) throw Error("Quiz source not resolved");
    await host.locator('[data-answer]:not([data-answer="'+expected+'"])').first().click();
    const source = host.locator('.study-quiz [data-exam]');
    if(await source.getAttribute("data-exam")!==expected)throw Error("Wrong source after miss");
    await source.click();
    if(!await p.locator(".kv-exam [data-exam-guidance]").isVisible())throw Error("Quiz original unavailable");
    await p.keyboard.press("Escape");
    for(let i=0;i<5;i++){
      if(i) await host.locator("[data-answer]").first().click();
      await host.locator('[data-go="next"]').click();
    }
    await host.locator('[data-go="retry"]').click();
    if(!await host.locator('.study-quiz [data-answer]').first().isVisible())throw Error("Missed questions unavailable");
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
