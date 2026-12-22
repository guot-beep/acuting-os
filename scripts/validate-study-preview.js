/* Playwright CLI run-code --filename=scripts/validate-study-preview.js */
async page=>{
  const p=await page.context().newPage();
  try{
    p.on("dialog",d=>d.dismiss());
    await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:18441/")&&!r.request().url().includes("/__clinical/")?r.continue():r.abort());
    await p.goto("http://127.0.0.1:18441/?preview=study#ws/learn",{waitUntil:"domcontentloaded"});
    const host=p.locator("#studyPreview");
    const counts=[];
    for(const width of [390,1280]){
      await p.setViewportSize({width,height:900});
      await p.locator("[data-study-node]").selectOption("CH Appendix A");
      if(await host.locator("[data-study-open]").count()!==305)throw Error("CH A cards");
      if(!(await host.locator("[data-study-board]").innerText()).includes("304/304"))throw Error("CH A entries");
      await p.locator("[data-study-node]").selectOption("CH Appendix C");
      if(await host.locator("[data-study-open]").count()!==180)throw Error("CH C cards");
      if(!(await host.locator("[data-study-board]").innerText()).includes("180/181"))throw Error("CH C entries");
      await host.locator("[data-study-open]").first().click();
      if(!await p.locator("#knowledgeDetailContent .k-board-mark").isVisible())throw Error("Original formula card");
      await p.keyboard.press("Escape");
      await host.locator("[data-study-region]").selectOption("shoulder");
      const n=await host.locator("[data-study-pick] option").count();
      if(!n||n>=50)throw Error("Region filter");
      await host.locator("[data-study-region]").selectOption("");
      if(await host.locator("[data-study-pick] option").count()!==50)throw Error("50 exams");
      await host.locator("[data-study-pick]").selectOption({index:1});
      const expected=await host.locator("[data-study-pick]").inputValue();
      if(await host.locator("[data-study-exam]").getAttribute("data-study-exam")!==expected)throw Error("Exam selection");
      await p.evaluate(()=>document.getElementById("modeEnglishBtn").click());
      if(await host.locator("[data-study-pick]").inputValue()!==expected)throw Error("Language lost exam");
      if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("Overflow "+width);
      await host.locator(".study-preview-nav").scrollIntoViewIfNeeded();
      await p.screenshot({path:"output/playwright/c4-study-"+width+".png"});
      counts.push({width,shoulder:n,exams:50,boardA:305,boardC:180});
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
      await p.locator("#symptomRecords .kv-network [data-kv=back]").click();
    }
    await p.goto("http://127.0.0.1:18441/#ws/learn",{waitUntil:"domcontentloaded"});
    if(await host.isVisible())throw Error("Preview leaked");
    return {counts,paths};
  }finally{await p.close();}
}
