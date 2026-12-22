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
        normalizeClinicalCase({id:"fixture-followup",patientCode:"FX-TEST-01",caseTitle:"Synthetic follow-up",chiefComplaint:"Fixture complaint",historyPresent:"Fixture history",soapNotes:[{id:"fixture-visit",visitDate:prior,subjective:"Fixture prior symptoms",tcmPattern:"Fixture diagnosis",pointsUsed:"Set 1: 10 mins\nLI-4 / 合谷 (L)\nST-36 (B)",modalities:"Fixture electroacupuncture parameters",outcomes:"Fixture response",followUp:"Fixture question"}]}),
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
    for (const width of [390,1280]){
      await p.setViewportSize({width,height:900});
      await p.locator('[data-ps-select="fixture-a"]').first().evaluate(b=>b.click());
      const active=p.locator('[data-ps-entry="fixture-a"]');
      const cb=active.locator(".clinical-brief");
      const link=cb.locator('a[href="#point/LI4"]').first();
      await cb.locator('[data-cb-set="clinical"]').click();
      await cb.locator(".cb-acupuncture details").first().evaluate(d=>d.open=true);
      await link.scrollIntoViewIfNeeded();
      const initial=await link.evaluate(n=>n.getBoundingClientRect().top);
      await p.screenshot({path:"output/playwright/c3-"+width+".png"});
      await link.click();
      await p.waitForURL("**/#point/LI4");
      await p.goBack();
      await p.waitForURL("**/#ws/preshift");
      await p.waitForTimeout(400);
      if(await cb.getAttribute("data-cb-depth")!=="clinical" || !await cb.locator(".cb-acupuncture details").first().evaluate(d=>d.open))throw Error("Reading state lost");
      const final=await link.evaluate(n=>n.getBoundingClientRect().top);
      if(Math.abs(initial-final)>60)throw Error("Scroll drift "+Math.abs(initial-final));
      await p.locator('[data-ps-select="fixture-b"]').first().evaluate(b=>b.click());
      if(!await p.locator('[data-ps-entry="fixture-b"]').getByText("Fixture intake history",{exact:true}).isVisible())throw Error("Intake not visible");
      results.push({width,scrollDrift:Math.round(Math.abs(initial-final))});
    }
    return results;
  }finally{await p.close();}
}
