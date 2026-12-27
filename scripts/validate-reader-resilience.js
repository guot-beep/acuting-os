/* Local Playwright CLI run-code. Network delay, offline reading, long text,
 * missing safety translation, print restore, keyboard, touch and 2x CSS zoom.
 * Synthetic edits live in an isolated document only. */
async page=>{
  const base="http://127.0.0.1:18441/";
  const context=await page.context().browser().newContext({hasTouch:true,viewport:{width:390,height:844}});
  const p=await context.newPage();
  try{
    let delayed=false;
    p.on("dialog",d=>d.dismiss());
    await p.route("**/*",async r=>{
      const url=r.request().url();
      if(!url.startsWith(base)||url.includes("/__clinical/"))return r.abort();
      if(url.endsWith("knowledge_dx.js")){delayed=true;await p.waitForTimeout(800);}
      return r.continue();
    });
    await p.goto(base+"?preview=condition#ws/condition",{waitUntil:"domcontentloaded"});
    await p.locator("#modeEnglishBtn").evaluate(b=>b.click());
    await context.setOffline(true);
    await p.evaluate(()=>{
      const r=ACUTING_KNOWLEDGE.conditionCanon.records.find(r=>r.id==="cond.tension_headache");
      r.red_flags_en=[];
      r.red_flags_zh=["測試警示原文"];
      r.red_flag_record_ids=[];
      r.name_en="Synthetic"+"LongEnglishWord".repeat(20);
      ACUTING_KNOWLEDGE_API.openConditionPreview(r.id);
    });
    const flags=p.locator(".dx-reader .k-condition-flags");
    if(!delayed||!await flags.isVisible()||!(await flags.innerText()).includes("English safety translation unavailable")||!(await flags.innerText()).includes("測試警示原文"))throw Error("Original safety text");
    const summary=p.locator(".dx-reader .kv-index > summary");
    await summary.tap();
    const active=p.locator(".dx-reader [aria-current=true]");
    const color=await active.evaluate(b=>getComputedStyle(b).backgroundColor);
    if(color==="rgba(0, 0, 0, 0)")throw Error("Active marker");
    await summary.focus();
    await p.keyboard.press("Tab");
    if(!await p.evaluate(()=>document.activeElement.matches(".kv-index nav summary")))throw Error("Tab");
    await active.tap();
    if(await p.locator(".dx-reader .kv-index").evaluate(d=>d.open))throw Error("Mobile index stayed open");
    const restored=await p.evaluate(()=>{
      const items=Array.from(document.querySelectorAll(".dx-reader article details"));
      const before=items.map(d=>d.open);
      window.dispatchEvent(new Event("beforeprint"));
      const allOpen=items.every(d=>d.open);
      window.dispatchEvent(new Event("afterprint"));
      return items.length && allOpen && items.every((d,i)=>d.open===before[i]);
    });
    if(!restored)throw Error("Print lost folds");
    for(const [width,zoom] of [[390,1],[640,1],[1280,2]]){
      await p.setViewportSize({width,height:900});
      const drift=await p.evaluate(z=>{
        document.body.style.zoom=z;
        return document.documentElement.scrollWidth-innerWidth;
      },zoom);
      if(drift>1)throw Error("Long word overflow "+width+" "+drift);
    }
    return {delayed,offline:true,touch:true,keyboard:true,restored,color,zoom:2};
  }finally{await context.close();}
}
