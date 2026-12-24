/* Playwright CLI run-code --filename=scripts/validate-language-render.js
 * Requires isolated local static preview at 127.0.0.1:18441.
 * All external and clinical API requests are blocked. No private fixtures.
 */
async page => {
  const p = await page.context().newPage();
  try {
    await p.route("**/*", route => {
      const url = route.request().url();
      return url.startsWith("http://127.0.0.1:18441/") && !url.includes("/__clinical/") ? route.continue() : route.abort();
    });
    p.on("dialog", dialog => dialog.dismiss());
    await p.goto("http://127.0.0.1:18441/#ws/condition", {waitUntil:"domcontentloaded"});
    const mode = async value => p.evaluate(value => document.getElementById(value==="english"?"modeEnglishBtn":"modeBilingualBtn").click(),value);
    const routeTo = async ws => {
      await p.evaluate(ws=>location.hash="ws/"+ws,ws);
      await p.waitForFunction(ws=>document.body.dataset.activeWs===ws,ws);
    };
    const han = /[\u3400-\u9fff]/;
    await mode("bilingual");
    await mode("english");
    const heading = await p.locator("#conditionRecords > .mini-heading").innerText();
    const types = await p.locator("#dxTypeBar").ariaSnapshot();
    if (!heading.includes("Diagnosis") || han.test(heading+types)) throw Error("Diagnosis heading or types not translated");
    await p.locator("#conditionFilter").fill("fixture-not-a-diagnosis");
    if (await p.locator("#conditionGrid").innerText() !== "No matching diagnosis.") throw Error("Empty state");
    await routeTo("symptom");
    await p.locator("#symptomFilter").fill("Headache");
    const before = await p.locator("#symptomRecords article").getAttribute("data-record-id");
    for (const language of ["bilingual","english"]) {
      await mode(language);
      if (await p.locator("#symptomRecords article").getAttribute("data-record-id") !== before) throw Error("Card selection lost");
    }
    for (const selector of ["#symptomFilter", "#symptomRecords [data-pick]", "#symptomRecords .kv-switch button"]) {
      const names = await p.locator(selector).evaluateAll(nodes=>nodes.map(n=>[n.getAttribute("aria-label"),n.getAttribute("placeholder")]));
      if (han.test(JSON.stringify(names))) throw Error("English accessibility label "+selector);
    }
    await p.reload({waitUntil:"domcontentloaded"});
    if (await p.locator("#symptomRecords article").getAttribute("data-record-id")!==before) throw Error("Reload lost card");
    await routeTo("learn");
    if (han.test(await p.locator(".lq-tabs,.lq-kinds").allTextContents().then(a=>a.join("")))) throw Error("Learning navigation");
    await routeTo("cases");
    const caseLabel = await p.locator("#caseSearch").getAttribute("aria-label");
    if (caseLabel !== "Search cases") throw Error("Case search label");
    const state=await p.evaluate(()=>{
      // Exercise the same display with an unavailable store, a loaded empty list and a synthetic case.
      const snapshot=()=>{
        renderClinicalCases();
        renderHomeQuickGrid();
        return [caseResultCount.innerText,caseList.innerText,document.querySelector('.home-library-link[href="#ws/cases"] span')?.firstChild.textContent.trim()];
      };
      const blocked=snapshot();
      if(!window.__acutingBootIntegrityError) throw Error("Expected blocked static backend");
      window.__acutingBootIntegrityError=null;
      const empty=snapshot();
      clinicalCases=[normalizeClinicalCase({id:"synthetic-case",patientCode:"FX-TEST-01",caseTitle:"Synthetic case",soapNotes:[]})];
      const loaded=snapshot();
      return {blocked:blocked[0],empty:empty[0],loaded:loaded[0],tiles:[blocked[2],empty[2],loaded[2]]};
    });
    if(!state.blocked.includes("unavailable") || !state.empty.includes("0 cases") || !state.loaded.includes("1 case") || state.tiles.join(",")!=="—,0,1")throw Error(JSON.stringify(state));
    for (const [route,selector] of [["acu","#cards h3"],["channels","#channelsQuickLauncher"],["quality","#knowledgeLineMatrix"],["pharm","#pharmFilter"],["patients","#patientSearch"],["cases","#patientSystem"],["sources","#sourceRegistry .mini-heading"]]) {
      await routeTo(route);
      await mode("bilingual");
      await mode("english");
      const labels=await p.locator(selector).evaluateAll(list=>list.map(n=>[n.innerText,n.placeholder,n.getAttribute("aria-label")].join(" ")));
      if(!labels.length||han.test(labels.join(""))) throw Error("Untranslated "+selector+" "+labels.filter(s=>han.test(s)).length);
    }
    await p.evaluate(()=>{
      clinicalCases=[normalizeClinicalCase({id:"fixture-questions",patientCode:"FX-TEST-01",caseTitle:"Synthetic case",
        soapNotes:["one","two"].map(id=>({id,visitDate:"2026-11-20",referralOrSupervisorQuestion:"Synthetic question"}))})];
    });
    await routeTo("learn");
    const item=p.locator(".lq-item").first();
    await item.locator(".lq-a").fill("Synthetic unsaved answer");
    await mode("bilingual");
    await mode("english");
    if(await item.locator(".lq-a").inputValue()!=="Synthetic unsaved answer")throw Error("Draft lost");
    if(han.test(await item.ariaSnapshot())||han.test(await item.innerText()))throw Error("Question controls");
    for(const kind of ["herb","formula","pharm"]){
      await routeTo(kind);
      const first=p.locator("#"+kind+"Grid article").first();
      if(han.test(await first.locator("header").innerText()))throw Error("Card header "+kind);
      await first.locator(".k-open-detail").click();
      if(han.test(await p.locator("#knowledgeDetailDialog h2").first().innerText()))throw Error("Dialog title "+kind);
      await p.keyboard.press("Escape");
    }
    for(const [route,root,label] of [["preshift","preshiftApp","Pre-shift"],["outreach","outreachApp","Events"],["journal","journalApp","Journal"],["herbinv","herbInvApp","Inventory"]]){
      await routeTo(route);
      const title=p.locator("#"+root+" [role=alert] :is(b,strong)").first();
      await title.waitFor({timeout:3500});
      await mode("bilingual");
      if(!han.test(await title.innerText()))throw Error("Missing bilingual alert "+route);
      await mode("english");
      if(await title.innerText()!==label+" unavailable")throw Error("Missing English alert "+route);
    }
    await routeTo("preshift");
    const preference=await p.evaluate(()=>{
      const day=localDateISO(),data={days:{[day]:{entries:[{id:"fixture-a",caseId:clinicalCases[0].id,time:"09:00"}]}},notes:[]};
      const backend=window.AcuTingClinicalBackend;
      backend.readKey=key=>key===AcuTingPreshift.STORAGE_KEY?JSON.stringify(data):null;
      backend.writeKey=()=>{throw Error("Read-only fixture");};
      backend.refresh=()=>{};
      AcuTingPreshiftUI.reload();
      AcuTingPreshiftUI.render();
      return AcuTingClinicalBriefUI.labelMode();
    });
    await p.locator("#psDayNote").fill("Synthetic draft");
    await p.locator("#psHandoffExport summary").click();
    await p.locator("[data-ps-export-case]").uncheck();
    await p.locator("[data-ps-export-preview]").click();
    const controls=p.locator(".ps-head,#psHandoffExport,.ps-roster,.ps-primary-action,.ps-daynote");
    await mode("bilingual");
    if(!han.test(await p.locator(".ps-head").ariaSnapshot()))throw Error("Bilingual shift labels");
    await mode("english");
    const shiftText=await controls.evaluateAll(nodes=>nodes.map(n=>n.innerText).join(" "));
    if(han.test(shiftText)||!shiftText.includes("Select a case first.")||!shiftText.includes("Read-only handoff"))throw Error("Shift labels or warning");
    for(const area of await controls.all())if(han.test(await area.ariaSnapshot()))throw Error("Shift control labels");
    if(await p.locator("#psDayNote").inputValue()!=="Synthetic draft"||await p.locator("[data-ps-export-case]").isChecked()||preference!==await p.evaluate(()=>AcuTingClinicalBriefUI.labelMode()))throw Error("Shift draft, selection or clinical language changed");
    return {checks:33,selected:before,state};
  } finally { await p.close(); }
}
