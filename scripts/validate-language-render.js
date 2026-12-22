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
    return {checks:9,selected:before};
  } finally { await p.close(); }
}
