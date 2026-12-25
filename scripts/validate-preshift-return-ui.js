/* Playwright CLI run-code --filename=scripts/validate-preshift-return-ui.js.
 * Ephemeral browser fixture; blocks clinical routes and all external traffic.
 */
async page => {
  const p=await page.context().newPage();
  try{
    p.on("dialog",d=>d.dismiss());
    await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:18441/")&&!r.request().url().includes("/__clinical/")?r.continue():r.abort());
    await p.goto("http://127.0.0.1:18441/#ws/preshift",{waitUntil:"domcontentloaded"});
    const results=[];
    await p.evaluate(()=>{
      const day=localDateISO(), prior="2026-11-20";
      clinicalCases=[
        normalizeClinicalCase({id:"fixture-followup",patientCode:"FX-TEST-01",caseTitle:"Synthetic follow-up",chiefComplaint:"Fixture complaint",historyPresent:"Fixture history",soapNotes:[{id:"fixture-visit",visitDate:prior,subjective:"Fixture prior symptoms",tcmPattern:"Fixture diagnosis",pointsUsed:"Set 1: 10 mins\nLI-4 / 合谷 (L)\nST-36 (B)",modalities:"Fixture electroacupuncture parameters",outcomes:"Fixture response",followUp:"Fixture question",formulaHerbs:"Fixture original text",formulaLinks:["formula.gui_zhi_tang","formula.missing_fixture"],herbLinks:["herb.gui_zhi"]}]}),
        normalizeClinicalCase({id:"fixture-new",patientCode:"FX-TEST-02",caseTitle:"Synthetic intake",historyPresent:"Fixture intake history",soapNotes:[]})
      ];
      const data={days:{[day]:{entries:[{id:"fixture-a",caseId:"fixture-followup",time:"9:00"},{id:"fixture-b",caseId:"fixture-new",time:"10:00"}]}},notes:[]};
      const mock=window.AcuTingClinicalBackend;
      mock.readKey=key=>key===window.AcuTingPreshift.STORAGE_KEY?JSON.stringify(data):null;
      mock.writeKey=()=>{throw Error("Fixture is read-only");};
      mock.refresh=()=>{};
      window.AcuTingPreshiftUI.reload();
      window.AcuTingPreshiftUI.render();
    });
    for (const width of [390,1280,375,768,1440]){
      await p.setViewportSize({width,height:900});
      await p.locator('[data-ps-select="fixture-a"]').first().evaluate(b=>b.click());
      const active=p.locator('[data-ps-entry="fixture-a"]');
      const cb=active.locator(".clinical-brief");
      const link=cb.locator('a[href="#point/LI4"]').first();
      const metrics=await cb.evaluate(n=>{
        const top=n.closest(".ps-card").getBoundingClientRect().top;
        const offset=el=>Math.round(el.getBoundingClientRect().bottom-top);
        const follow=[...n.querySelectorAll("*")].find(el=>el.innerText==="Fixture question");
        if(!follow?.getClientRects().length)throw Error("Follow-up hidden");
        return {points:offset(n.querySelector(".cb-acupuncture")),followUp:offset(follow)};
      });
      if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error("Overflow "+width);
      if(await cb.locator("[data-cb-reference]").count()!==2)throw Error("Exact links only");
      await cb.locator("[data-ps-followup]").click();
      if(!await cb.locator(".cb-followup").evaluate(n=>n===document.activeElement))throw Error("Follow-up jump");
      await cb.locator("[data-ps-acupuncture]").click();
      if(!await cb.locator(".cb-acupuncture").evaluate(n=>n===document.activeElement))throw Error("Acupuncture jump");
      for(const kind of ["formula","herb"]){
        const btn=cb.locator('[data-cb-reference="'+kind+'"]');
        await btn.click();
        if(!await p.locator("#knowledgeDetailDialog").isVisible())throw Error("Missing "+kind);
        await p.keyboard.press("Escape");
        if(!await btn.evaluate(b=>b===document.activeElement) || !p.url().endsWith("#ws/preshift"))throw Error("Focus drift");
      }
      await cb.locator('[data-cb-set="clinical"]').click();
      await cb.locator(".cb-acupuncture details").first().evaluate(d=>d.open=true);
      await link.scrollIntoViewIfNeeded();
      const initial=await link.evaluate(n=>n.getBoundingClientRect().top);
      await p.screenshot({path:"output/playwright/c3-"+width+".png"});
      await link.click();
      await p.waitForURL("**/#point/LI4");
      await p.waitForFunction(()=>document.body.dataset.activeWs==="acu" && document.body.classList.contains("point-detail-mode"));
      await p.goBack();
      await p.waitForURL("**/#ws/preshift");
      await p.waitForFunction(()=>document.body.dataset.activeWs==="preshift" && document.querySelector('[data-ps-entry="fixture-a"] .clinical-brief')?.dataset.cbDepth==="clinical",null,{timeout:10000}).catch(async()=>{
        throw Error("Reading state lost at "+width+" "+await p.evaluate(()=>[document.body.dataset.activeWs,!!caseKnowledgeVisit,document.querySelector(".ps-card.is-active")?.dataset.psEntry]));
      });
      await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
      if(await cb.getAttribute("data-cb-depth")!=="clinical" || !await cb.locator(".cb-acupuncture details").first().evaluate(d=>d.open))throw Error("Reading state lost");
      const final=await link.evaluate(n=>n.getBoundingClientRect().top);
      if(Math.abs(initial-final)>60)throw Error("Scroll drift "+Math.abs(initial-final));
      await p.locator('[data-ps-select="fixture-b"]').first().evaluate(b=>b.click());
      if(!await p.locator('[data-ps-entry="fixture-b"]').getByText("Fixture intake history",{exact:true}).isVisible())throw Error("Intake not visible");
      if(await p.locator('[data-ps-entry="fixture-b"] [data-cb-reference]').count())throw Error("Cross-case links");
      results.push({width,...metrics,scrollDrift:Math.round(Math.abs(initial-final))});
    }
    return results;
  }finally{await p.close();}
}
