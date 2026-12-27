/* Playwright CLI run-code --filename=scripts/validate-condition-preview.js.
 * Static server on 127.0.0.1:18441; public bundle only.
 */
async page => {
  const p=await page.context().newPage();
  try {
    p.on("dialog",d=>d.dismiss());
    await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:18441/")&&!r.request().url().includes("/__clinical/")?r.continue():r.abort());
    await p.goto("http://127.0.0.1:18441/?preview=condition#ws/condition",{waitUntil:"domcontentloaded"});
    const picker=p.locator("[data-dx-select]");
    const card=p.locator(".dx-reader .kv-page article");
    const id="cond.tension_headache";
    await p.evaluate(id=>ACUTING_KNOWLEDGE_API.openConditionPreview(id),id);
    if(await card.getAttribute("data-record-id")!==id) throw Error("Exact route");
    const safety=await card.locator(".k-condition-flags").first().isVisible();
    if(!safety) throw Error("Safety absent");
    const outcomes=[];
    for(const width of [375,390,768,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const lang of ["english","bilingual"]){
        await p.evaluate(lang=>document.getElementById(lang==="english"?"modeEnglishBtn":"modeBilingualBtn").click(),lang);
        if(await card.getAttribute("data-record-id")!==id) throw Error("Selection lost");
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
        if(overflow)throw Error("Horizontal overflow "+width+" "+lang);
        outcomes.push([width,lang]);
      }
    }
    await p.evaluate(()=>location.hash="ws/home");
    await p.waitForFunction(()=>document.body.dataset.activeWs==="home");
    await p.goBack();
    await p.waitForFunction(()=>document.body.dataset.activeWs==="condition");
    if(await card.getAttribute("data-record-id")!==id)throw Error("Back lost selection");
    await p.locator("#conditionFilter").fill("headache");
    const options=await picker.locator("option").count();
    if(options!==28)throw Error("Search result drift "+options);
    await picker.selectOption({index:1});
    const selected=await picker.inputValue();
    if(await card.getAttribute("data-record-id")!==selected)throw Error("Select");
    await p.goto("http://127.0.0.1:18441/#ws/condition",{waitUntil:"domcontentloaded"});
    if(await p.locator("#conditionGrid .dx-reader").count())throw Error("Preview leaked");
    return {outcomes,options,originalRendererPreserved:true};
  }finally{await p.close();}
}
