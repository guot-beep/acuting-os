#!/usr/bin/env node
// PLAYWRIGHT_DIR and CHROMIUM_EXE may point to an existing local installation.
// Optional SOL_BASE_SHA replays the UI assets from that revision against the same fixtures.
"use strict";
const fs = require("node:fs"), path = require("node:path"), url = require("node:url");
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright");
const root = path.resolve(__dirname, ".."), out = path.join(root, "tmp/output/playwright/sol-c517");
const sha = process.env.SOL_BASE_SHA;
const assets = new Map(), phase = sha ? "before" : "after";
if (sha) {
  assert.match(sha, /^[0-9a-f]{40}$/);
  for (const file of ["app.js","js/knowledge-explorer.js","js/knowledge.js","js/study-hub.js","js/study-cee.js","styles.css"])
    assets.set("/"+file, require("node:child_process").execFileSync("git", ["show", sha+":"+file], {cwd:root,maxBuffer:4000000}));
}
fs.mkdirSync(out, {recursive:true});
const gaps = [
  ["pattern.stone_lin","formula.shi_wei_san"], ["pattern.qi_lin_excess","formula.chen_xiang_san"],
  ["pattern.cloudy_lin","formula.bi_xie_fen_qing_yin"], ["pattern.fatigue_lin","formula.wu_bi_shan_yao_wan"],
  ["formula.zi_xue_dan","herb.qing_mu_xiang"]
];
(async () => {
  const mod = f => import(url.pathToFileURL(path.join(root,"prototypes/clinic-flow",f)).href);
  const { start, memoryCore } = await mod("server.mjs"), {seed} = await mod("seed.mjs");
  const core = memoryCore(seed({todayVisits:false})), revision = await core.revision();
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXE || undefined});
  const server = await start(0,{core}), base = "http://localhost:"+server.address().port;
  const reports = [], errors = [];
  try {
    const context = await browser.newContext({serviceWorkers:"block"});
    await context.route("**/*", async route => {
      const u = new URL(route.request().url());
      if (u.origin !== base) return route.abort();
      // Isolate the synthetic browser only. Leave Claude's production checkout and the prototype untouched.
      if (u.pathname==="/" && route.request().isNavigationRequest()) {
        const response=await route.fetch();
        const html=(await response.text()).replace(/<script\b[^>]*src="(?:data\/generated\/patient_education|js\/patient-education-(?:ui|checkout|contract))\.js"[^>]*><\/script>/g,"");
        return route.fulfill({response,body:html});
      }
      if (u.pathname==="/js/patient-education-checkout.js" || u.pathname==="/data/generated/patient_education.js"){
        errors.push("Unexpected production education request");
        return route.abort();
      }
      if (assets.has(u.pathname)) return route.fulfill({body:assets.get(u.pathname),contentType:u.pathname.endsWith(".css")?"text/css":"application/javascript"});
      return route.continue();
    });
    const page = await context.newPage();
    page.on("dialog", d => d.dismiss());
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(20000);
    page.setDefaultNavigationTimeout(120000);
    const loc = s=>page.locator(s), click = s=>loc(s).first().click();
    const english = async value=>page.evaluate(v=>document.querySelector(v?"#modeEnglishBtn":"#modeBilingualBtn").click(),value);
    const main = async tab=>{
      await page.goto(base+"/#ws/"+tab,{waitUntil:"domcontentloaded"});
      await page.waitForFunction(t=>location.hash==="#ws/"+t,tab);
      await page.waitForFunction(()=>typeof clinicalCases!=="undefined" && clinicalCases.some(c=>c.id==="demo-shoulder"));
      assert.equal(await loc('script[src*="patient-education-ui"]').count(),0);
      assert.equal(await page.evaluate(()=>typeof window.AcuTingPatientEducation),"undefined");
    };
    let width;
    async function capture(name,selector,offset=12) {
      const el = loc(selector).first();
      await el.waitFor({state:"visible"});
      await el.evaluate((n,y)=>{
        if(n.closest("dialog"))n.scrollIntoView({block:"center",behavior:"instant"});
        else window.scrollTo({top:n.getBoundingClientRect().top+scrollY-y-(document.querySelector(".backup-reminder-banner")?.offsetHeight||0),behavior:"instant"});
      },offset);
      await page.evaluate(()=>document.fonts.ready);
      const overflow = await el.evaluate(n=>Math.max(document.documentElement.scrollWidth-innerWidth,n.scrollWidth-n.clientWidth));
      reports.push({width,name,overflow});
      await page.screenshot({path:path.join(out,[phase,name,width].join("-")+".png"),animations:"disabled"});
      if(overflow>1) errors.push(name+" "+width+" overflow "+overflow);
    }
    for (width of [375,390,768,1280,1440]) {
      await page.setViewportSize({width,height:900});
      await main("symptom");
      await loc(".kv-walk").first().waitFor();
      await english(true);
      for(const [source,target] of gaps){
        const kind=source.split(".")[0];
        await click('[data-kv="entry"][value="'+kind+'"]');
        await loc("[data-kv-find]").fill(source);
        await click('[data-kv="start"][value="'+source+'"]');
        await click('.kv-walk [data-kv="layer"][value="'+(kind==="formula"?"herb":"treatment")+'"]');
        if(!sha){
          assert.ok((await loc(".kv-walk .kv-missing").first().textContent()).includes(target),source);
          assert.equal(await loc('.kv-walk button[value="'+target+'"]').count(),0);
        }
        if(source===gaps[0][0]||kind==="formula")await capture(kind,".kv-walk");
      }
      await click('[data-kv="entry"][value="symptom"]');
      await loc("#symptomFilter").evaluate(n=>n.dispatchEvent(new CustomEvent("knowledge-select",{detail:"sym.lumbar_soreness"})));
      if(!sha)await loc(".kv-walk .kv-island").waitFor();
      await capture("island",".kv-walk");
      if(!sha){
        await click(".kv-map summary");
        await loc(".kv-network .kv-island").waitFor();
        await click('.kv-walk [data-kv="search"]');
        assert.ok(await loc("#symptomFilter").evaluate(n=>n===document.activeElement));
        for(const detail of ["sym.myalgia","sym.nonexistent"]){
          await loc("#symptomFilter").evaluate((n,detail)=>n.dispatchEvent(new CustomEvent("knowledge-select",{detail})),detail);
          await loc(detail==="sym.myalgia"?".kv-walk .kv-island":".kv-unavailable").waitFor();
        }
        await loc(".kv-walk .kv-island").waitFor();
      }
      if(width===390||width===1280){
        const detail = async (kind,id)=>page.evaluate(([k,id])=>ACUTING_KNOWLEDGE_API.openDetail(k,id),[kind,id]);
        const close = ()=>page.evaluate(()=>document.querySelector("#knowledgeDetailDialog").close());
        await detail("herb","herb.fu_xiao_mai");
        const section=loc(".k-detail-section").filter({has:loc("h3").filter({hasText:"Strict contraindications"})}).first();
        await section.waitFor();
        assert.ok((await section.textContent()).includes("Avoid use in patients with known wheat allergy"));
        if(!sha){
          assert.equal(await section.locator(".k-translation-alert").count(),0);
          await close();
          // 浮小麥現在中英都有。只在這個用完即丟的頁面遮掉英文,確認缺譯時有警示、中文原文還在。
          await page.evaluate(()=>{
            const r=ACUTING_KNOWLEDGE.herbs.records.find(r=>r.id==="herb.fu_xiao_mai"), prior=r.contraindications_en, nested=r.safety?.contraindications_en;
            if(!prior?.length)throw new Error("fu_xiao_mai has no English contraindications to mask");
            try{r.contraindications_en=[];if(nested)r.safety.contraindications_en=[];ACUTING_KNOWLEDGE_API.openDetail("herb",r.id);}
            finally{r.contraindications_en=prior;if(nested)r.safety.contraindications_en=nested;}
          });
          assert.match(await section.locator(".k-translation-alert").innerText(),/English translation unavailable/);
          // 藥名會變成連結、後面附拼音小字;去掉小字後兩條中文原句要逐字都在。
          const shown=await section.locator("li").evaluateAll(items=>items.map(li=>{const c=li.cloneNode(true);c.querySelectorAll("small").forEach(n=>n.remove());return c.textContent;}));
          const zh=await page.evaluate(()=>ACUTING_KNOWLEDGE.herbs.records.find(r=>r.id==="herb.fu_xiao_mai").contraindications_zh);
          assert.ok(zh.length>=2);
          assert.deepEqual(shown,zh);
        }
        await capture("safety",".k-detail-section:has(h3:text('Strict contraindications'))");
        await close();
        await english(false);
        await detail("pharm","drug.losartan");
        const warning=loc(".k-detail-section").filter({has:loc("h3").filter({hasText:"Warnings & precautions"})}).first();
        assert.equal(await warning.locator(".k-translation-alert").count(),0);
        assert.equal(await warning.locator("li").count(),4);
        await close();
        if(!sha){
          // Mask a field only in this disposable browser page. Restore it immediately.
          await page.evaluate(()=>{
            const r=ACUTING_KNOWLEDGE.pharmDrugs.records.find(r=>r.id==="drug.losartan"), prior=r.warnings_zh;
            try{r.warnings_zh=[];ACUTING_KNOWLEDGE_API.openDetail("pharm",r.id);}finally{r.warnings_zh=prior;}
          });
          assert.match(await warning.innerText(),/Chinese translation unavailable/);
          assert.equal(await warning.locator("li").count(),4);
          await close();
          await detail("herb","herb.ai_ye");
          assert.match(await loc("#knowledgeDetailContent").innerText(),/Chinese translation unavailable/);
          await close();
          await detail("formula","formula.gui_zhi_tang");
          assert.match(await loc("#knowledgeDetailContent").innerText(),/Lists differ/);
          await close();
        }
        await english(true);
        const ear=await page.evaluate(()=>{
          const mixed=ACUTING_APP_DATA.auricularPoints.filter(p=>/[一-鿿]/.test(p.locationEn));
          return {total:mixed.length,unchanged:mixed.filter(p=>/[一-鿿]/.test(pointLocationArticle(p).split("\n")[1])).length};
        });
        reports.push({width,name:"auricular",...ear});
        assert.equal(ear.total,174);
        assert.equal(ear.unchanged,sha?174:0);
      }
      if(!sha){
        // D42: even a mislabeled extension colliding with a lab slot must not displace Core.
        await page.evaluate(()=>{
          const records=ACUTING_KNOWLEDGE.clinicalExams.records;
          const sample={...records[0],tier:"clinical_extension",id:"exam.synthetic_extension",name_en:"Synthetic extension"};
          records.unshift(sample);
          records.push({...sample,id:"exam.synthetic_51",curriculum_refs:["swcs2_lab#51"]});
        });
      }
      await main("study");
      await english(false);
      await capture("study","#studyBody");
      await click('#studyBody [data-go="school"]');
      await click('[data-cee="page"][data-val="swcs"]');
      await capture("swcs",".cee");
      assert.equal(await loc(".cee-regions button").count(),10);
      assert.doesNotMatch(await loc(".cee").innerText(),/["']>|undefined|\[object Object\]/);
      if(!sha)assert.equal(await loc(".cee-regions").getAttribute("aria-label"),"身體部位 · Body region");
      await english(true);
      await capture("english",".cee");
      if(!sha){
        const coreButton=loc('[data-cee="tier"][data-val="core"]');
        const extButton=loc('[data-cee="tier"][data-val="extension"]');
        assert.match(await coreButton.innerText(),/Core Examination — 50/);
        assert.equal(await coreButton.locator("progress").getAttribute("max"),"50");
        assert.doesNotMatch(await loc(".cee").innerText(),/[\u3400-\u9fff]/);
        await extButton.click();
        const locked = await extButton.innerText();
        const extCount=await page.evaluate(()=>ACUTING_KNOWLEDGE.clinicalExams.records.filter(r=>r.tier==="clinical_extension").length);
        assert.ok(extCount>2, "only synthetic extension cards found");
        assert.ok(locked.includes("Clinical Extension — "+extCount), locked);
        assert.doesNotMatch(await loc(".cee").innerText(),/awaiting approval|Not open/i);
        assert.equal(await loc('.cee [data-go],.cee [data-exam],.cee [data-cee="deal"],.cee [data-cee="region"],.cee a').count(),0);
        await capture("extension",".cee");
        await english(false);
        assert.match(await extButton.innerText(),/臨床延伸/);
        assert.match(await extButton.innerText(),/Clinical Extension/);
        await coreButton.click();
        await click('.cee [data-go="browse"]');
        assert.equal(await loc("#studyBody [data-exam]").count(),50);
        assert.equal(await loc('#studyBody [data-exam^="exam.synthetic"]').count(),0);
        await click('[data-go="school"]');
        await click('.cee [data-go="start"]');
        await click("[data-answer]");
        await click('[data-go="school"]');
        await extButton.click();
        await english(true);
        assert.equal(await extButton.innerText(),locked);
        assert.match(await coreButton.innerText(),/Session correct \/ answered\s+[01] \/ 1/);
        await coreButton.click();
        await click('.cee [data-cee="region"][data-val="shoulder"]');
        await click('.cee [data-cee="step"][data-val="exam"]');
        await click('.cee [data-cee="deal"]');
        await click('.cee [data-cee="flip"]');
        await click('.cee [data-cee="know"]');
        await click('#studyBody [data-go="overview"]');
        assert.ok(Number(await coreButton.locator("progress").getAttribute("value"))>=1);
        await extButton.click();
        assert.equal(await extButton.innerText(),locked);
      }
      await page.goto(base+"/prototypes/patient-education/index.html");
      await loc("#app button").first().waitFor();
      assert.equal(await loc("#simulate").isChecked(),false);
      assert.match(await loc("#app").innerText(),/fictional patients/i);
      await capture("prototype","#app",90);
      await main("cases");
      await english(true);
      await page.evaluate(()=>{selectedCaseId="demo-shoulder";openAvsCheckout("demo-shoulder-2");});
      await loc("#avsSafetyReview").waitFor({state:"attached"});
      await loc("#avsDraftWarnings").waitFor({state:"attached"});
      assert.doesNotMatch(await loc("#closeAvsCheckout").innerText(),/[一-鿿]/);
      await capture("checkout","#avsCheckoutDialog");
      await click("#closeAvsCheckout");
      assert.equal(await loc("#avsCheckoutDialog").isVisible(),false);
      assert.equal(await core.revision(),revision);
      await page.evaluate(()=>{localStorage.removeItem("acuting-study-progress-v1");sessionStorage.removeItem("acuting-v3-path");});
      console.log(phase,width,"ok");
    }
    assert.deepEqual(errors,[]);
  } finally {
    fs.writeFileSync(path.join(out,phase+".json"),JSON.stringify({phase,sha,revision,reports,errors},null,2));
    await browser.close(); server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
