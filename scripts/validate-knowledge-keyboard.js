async page=>{
  const p=await page.context().newPage(),base="http://127.0.0.1:18441/";
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  const results=[];
  try{
    await p.route("**/*",r=>r.request().url().startsWith(base)&&!r.request().url().includes("/__clinical/")?r.continue():r.abort());
    await p.goto(base+"#ws/symptom",{waitUntil:"domcontentloaded",timeout:120000});
    for(const width of [390,768,1440])for(const language of ["english","bilingual"]){
      await p.setViewportSize({width,height:900});
      await p.evaluate(l=>document.getElementById(l==="english"?"modeEnglishBtn":"modeBilingualBtn").click(),language);
      const filter=p.locator("#symptomFilter"), query="sym.headache";
      await filter.fill(query);
      await filter.press("Tab");
      assert(await p.evaluate(()=>document.activeElement!==document.body),"Tab focus lost");
      const map=p.locator("#symptomRecords .kv-map").first();
      await map.locator("summary").press("Enter");
      const chain=["pattern.liver_yang_rising","formula.tian_ma_gou_teng_yin","herb.tian_ma"];
      const btn=(a,v)=>map.locator('[data-kv="'+a+'"]'+(v?'[value="'+v+'"]':'')).first();
      for(const id of chain){await btn("branch",id.split(".")[0]).press("Enter");await btn("node",id).press("Enter");}
      await btn("open",chain[2]).press("Enter");
      const dialog=p.locator("#knowledgeDetailDialog");
      await dialog.waitFor();
      await p.keyboard.press("Tab");
      assert(await dialog.evaluate(d=>d.contains(document.activeElement)),"focus escaped dialog");
      await p.keyboard.press("Escape");
      await dialog.waitFor({state:"hidden"});
      assert(await btn("open",chain[2]).evaluate(n=>n===document.activeElement),"Escape failed to restore card trigger");
      for(const id of [...chain.slice(0,2).reverse(),query]){
        await btn("back").press("Enter");
        const center=map.locator(".kv-root");
        await center.locator('[data-kv="open"][value="'+id+'"]').waitFor();
        assert(await center.evaluate(n=>n===document.activeElement),"Back did not restore map focus");
        assert(await filter.inputValue()===query,"search query changed");
      }
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"viewport overflow");
      results.push({width,language,chain,back:3,keyboard:"Tab / Enter / Escape"});
    }
    return results;
  }finally{await p.close();}
}
