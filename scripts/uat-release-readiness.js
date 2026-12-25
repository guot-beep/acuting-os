// 學習中心與診前閱讀的十項上線驗收(C10,2026-12-23)。只用虛構資料、只連自己開的本機站,不碰 D1。
// 期望值從正本 JSON 算,不拿畫面自己的數字當答案。沒接進 CI:repo 沒有 playwright 依賴。
// 用法:PLAYWRIGHT_DIR=... node scripts/uat-release-readiness.js <要驗的工作樹> [截圖資料夾]
// 只跑幾項:UAT_ONLY=1,8。一次只跑一份:兩份同時跑會吃光 16 GB 記憶體(12/23 發生過)。
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
let pw;
try { pw = require(process.env.PLAYWRIGHT_DIR || "playwright"); }
catch (_) { console.error("NOT_TESTED:找不到 playwright。設 PLAYWRIGHT_DIR=<node_modules/playwright 的路徑>。"); process.exit(2); }
const launch = () => pw.chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXE || undefined });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const serve = (root) => new Promise((ok, no) => {
  const base = path.resolve(root);
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split("?")[0]), f = path.join(base, u === "/" ? "index.html" : u);
    if (!f.startsWith(base + path.sep) || u.includes("/__clinical") || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": (TYPES[path.extname(f)] || "application/octet-stream") + ";charset=utf-8", "cache-control": "no-store" });
    fs.createReadStream(f).pipe(r);
  });
  s.on("error", no); s.listen(0, "127.0.0.1", () => ok(s));
});
// 只准連自己開的本機站;病例 API 與所有外部網址一律擋掉。
const guard = (p, port) => { p.on("dialog", (d) => d.dismiss()); return p.route("**/*", (r) => { const u = r.request().url(); return u.startsWith("http://127.0.0.1:" + port + "/") && !u.includes("/__clinical/") ? r.continue() : r.abort(); }); };
const root = path.resolve(process.argv[2] || path.join(__dirname, "..")), shots = process.argv[3] || "";

const rd=f=>JSON.parse(fs.readFileSync(path.join(root,f),"utf8"));
(async()=>{const s=await serve(root),port=s.address().port,b=await launch(),out=[];
  const rec=(id,ok,msg)=>out.push([id,ok===null?"INFO":ok?"PASS":"FAIL",msg]);
  const open=async(hash,vp={width:1280,height:900},q="")=>{const c=await b.newContext({viewport:vp}),p=await c.newPage();p.errs=[];p.on("pageerror",e=>p.errs.push(e.message));await guard(p,port);await p.goto(`http://127.0.0.1:${port}/${q}${hash}`,{waitUntil:"load"});return p;};
  const mode=(p,m)=>p.evaluate(m=>setContentMode(m),m);const ws=(p,w)=>p.waitForFunction(w=>document.body.dataset.activeWs===w,w,{timeout:15000});
  const han=/[\u3400-\u9fff]/;
  const T={
  async t1(){const p=await open("#ws/home");const n=await p.locator('a[href="#ws/study"]').count();
    const top=p.locator(".workspace-shortcuts a",{hasText:/^學習$/}),side=p.locator('.workspace-nav a[data-ws="learn"]');
    rec(1,n===1,`連到 #ws/study 的連結 ${n} 個(唯一入口);頂部「學習」指向 ${await top.getAttribute("href")},側選單「學習佇列」指向 ${await side.getAttribute("href")}`);
    const lit=q=>p.evaluate(q=>{const g=e=>getComputedStyle(e).backgroundColor,e=document.querySelector(q);return e?g(e)!==g(document.querySelector('.workspace-shortcuts a[href="#ws/acu"]')):null;},q);
    for(const [w,h] of [[1280,900],[375,812]])for(const m of ["bilingual","english"]){const t=await open("#ws/home",{width:w,height:h});await mode(t,m);const l=t.locator(".workspace-shortcuts a",{hasText:m==="english"?/^Learning$/:/^學習$/});
      let ok=await l.isVisible();if(ok){await l.click();ok=await ws(t,"study").then(()=>t.locator("#studyBody .study-lab").isVisible(),()=>false);}
      rec(1,ok&&!t.errs.length,`${w}px ${m}:點頂部「${m==="english"?"Learning":"學習"}」到學習中心,頁面錯誤 ${t.errs.length}`);}
    await p.evaluate(()=>location.hash="ws/study");await ws(p,"study");await p.mouse.move(640,600);rec(1,await p.locator("#studyBody .study-lab").isVisible()&&await lit('.workspace-shortcuts a[href="#ws/study"]')===true,"在學習中心時頂部「學習」有標示目前位置");
    await p.goBack();await ws(p,"home");rec(1,await lit('.workspace-shortcuts a[href="#ws/study"]')===false,"返回今日後標示消失");
    await p.evaluate(()=>location.hash="ws/study");await ws(p,"study");const q=p.locator('section[data-workspace="study"] a[href="#ws/learn"]').first();await q.click();rec(1,await ws(p,"learn").then(()=>p.locator("#learnApp").isVisible(),()=>false),"從學習中心可到學習佇列");
    await p.evaluate(()=>location.hash="ws/home");await ws(p,"home");await p.locator("#fabMenu").click();await side.click({timeout:5000});rec(1,await ws(p,"learn").then(()=>p.locator("#learnApp").isVisible(),()=>false),"按 ☰ 打開側選單、點「學習佇列」仍到學習佇列");
    const p2=await open("#ws/learn",undefined,"?preview=study");rec(1,await p2.locator("#learnApp").isVisible()&&!await p2.locator("#studyBody").isVisible(),"舊的 ?preview=study 不再開第二個學習入口");},
  async t2(){const p=await open("#ws/study");await ws(p,"study");const tx=await p.locator("#studyBody").innerText();const links=await p.locator('#studyBody a[href^="https://boardprep"]').evaluateAll(a=>a.map(x=>x.innerText.replace(/\s+/g," ").trim()+" => "+x.getAttribute("href")));
    rec(2,/CH Appendix A/.test(tx)&&/校內課程與考試/.test(tx),"國考附錄與校內課程分成兩區");rec(2,null,"外連 "+links.join(" ; "));
    const names=rd("data/exams/school_exam_scope.json").domains.map(x=>[x.title_zh,x.title_en]);if(names.some(n=>!n[0]||!n[1]))throw Error("校內範圍正本缺名稱");
    for(const m of ["bilingual","english"]){await mode(p,m);const back=p.locator('#studyBody [data-go="overview"]').first();if(await back.count())await back.click();
      await p.locator('#studyBody [data-go="school"]').first().click();await p.locator('#studyBody [data-go="topics"]').first().click();
      const s=await p.locator("#studyBody").innerText(),miss=names.filter(n=>!s.includes(m==="english"?n[1]:n[0]));
      rec(2,names.length===17&&!miss.length,`${m}:學習中心 → 入診考課件 → 按課件類別,校內範圍 ${names.length-miss.length}/${names.length} 類看得到${miss.length?" 缺 "+miss.map(x=>x[0]).join("、"):""}`);}},
  async t3(){const tags=rd("data/exams/board_tags.json").records;const want=(pre,node)=>new Set(tags.filter(r=>r.id.startsWith(pre)&&r.tags.some(t=>t.node===node&&t.exam==="CH")).map(r=>r.id));
    for(const [k,node] of [["herb","CH Appendix A"],["formula","CH Appendix C"]]){const p=await open("#ws/study");await ws(p,"study");await p.locator(`#studyBody [data-go="${k}"]`).click();await ws(p,k);
      const got=new Set(await p.locator(`#${k}Grid article[data-record-id]`).evaluateAll(a=>a.map(x=>x.dataset.recordId))),w=want(k+".",node);
      const miss=[...w].filter(x=>!got.has(x)),extra=[...got].filter(x=>!w.has(x));rec(3,!miss.length&&!extra.length,`${node}:正本 ${w.size} 張,畫面 ${got.size} 張,少 ${miss.length} 多 ${extra.length}`);
      await p.goBack();await ws(p,"study");rec(3,await p.locator("#studyBody .study-lab").isVisible(),`${k} 清單返回學習中心`);}
    const p=await open("#ws/study");await ws(p,"study");await p.locator('#studyBody [data-go="outline"]').click();const opts=await p.locator("#studyAppendix option").allTextContents();
    await p.locator("#studyAppendix").selectOption("ACPL Appendix A");const n=await p.locator("#studyEntries .study-entry").count(),l=await p.locator('#studyEntries a[href^="#point/"]').count();
    rec(3,n>0&&l>0,`穴位 ACPL Appendix A:${n} 條,可直達 ${l} 條;附錄選單 ${opts.join("/")}`);
    const h=await p.locator('#studyEntries a[href^="#point/"]').first().getAttribute("href");await p.locator('#studyEntries a[href^="#point/"]').first().click();await ws(p,"acu");await p.goBack();await ws(p,"study");rec(3,await p.locator("#studyEntries").count()===1,`查穴 ${h} 後返回仍在附錄清單`);
    await p.evaluate(()=>location.hash="ws/acu");await ws(p,"acu");rec(3,null,"穴位頁本身的考綱篩選控制項:"+await p.locator('section[data-workspace="acu"] [id*="Board" i]').count()+" 個");},
  async t4b(){const p=await open("#ws/study");await ws(p,"study");for(const m of ["bilingual","english"]){await mode(p,m);if(await p.locator('#studyBody [data-go="browse"]').count())await p.locator('#studyBody [data-go="browse"]').first().click();
      const ids=await p.locator("#studyResults [data-exam]").evaluateAll(a=>a.map(x=>x.dataset.exam));let bad=[];
      for(const id of ids){const r=await p.evaluate(id=>{ACUTING_KNOWLEDGE_API.openExam(id);const x=ACUTING_KNOWLEDGE.clinicalExams.records.find(r=>r.id===id),d=document.querySelector("dialog[open]"),t=d?.textContent||"";const en=document.body.dataset.contentMode==="english";const need=en?["name_en","positive_finding_en"]:["name_zh","positive_finding_zh","cautions_zh"];const miss=need.filter(k=>x[k]&&!t.includes(String(x[k]).slice(0,24)));if(en&&x.cautions_en&&!t.includes(x.cautions_en.slice(0,24)))miss.push("cautions_en");if(!d?.querySelector('[data-exam-guidance]'))miss.push("guidance");const link=!!d?.querySelector('a[href^="http"]');d?.close();return {miss,link,src:JSON.stringify(x).includes("http")};},id);if(r.miss.length||(r.src&&!r.link))bad.push(id+":"+r.miss.join("+")+(r.src&&!r.link?"+nosource":""));}
      rec(4,ids.length===50&&!bad.length,`${m}:逐張開 ${ids.length} 張,缺內容 ${bad.length} 張 ${bad.slice(0,4).join(" ")}`);}},
  async t5(){const p=await open("#ws/home");for(const [q,re] of [["黃耆",/黃耆/],["合谷",/LI-?4/],["四物湯",/四物湯/],["頭痛",/頭痛/]]){await p.evaluate(()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());location.hash="ws/home";});await ws(p,"home");await p.locator("#homeSearch").fill(q);await p.waitForTimeout(250);await p.locator("#homeSearch").press("Enter");await p.waitForTimeout(700);
      const st=await p.evaluate(()=>({h:location.hash,d:document.querySelector("dialog[open]")?.innerText||"",m:document.body.innerText}));const t=st.d||st.m;rec(5,re.test(t),`搜尋「${q}」→ ${st.h}${st.d?" 開卡":""}`);
      if(st.d){let k=0;while(k<3&&await p.evaluate(()=>!!document.querySelector("dialog[open]"))){await p.keyboard.press("Escape");k++;await p.waitForTimeout(400);}const shut=!await p.evaluate(()=>!!document.querySelector("dialog[open]"));rec(5,shut,`「${q}」按 ${k} 次 Esc 關卡`+(k>1?"(app.js:1288 第一次先清搜尋下拉;main 相同)":""));}
      if(st.h!=="#ws/home"){await p.goBack();await p.waitForTimeout(500);rec(5,(await p.evaluate(()=>location.hash))==="#ws/home",`「${q}」上一頁回首頁`);}}rec(5,!p.errs.length,"頁面錯誤 "+p.errs.length+" "+p.errs.slice(0,2).join("|"));},
  async t6(){for(const width of [390,1280]){const p=await open("#ws/preshift",{width,height:900});const before=await p.evaluate(()=>{const day=localDateISO();clinicalCases=[normalizeClinicalCase({id:"fx1",patientCode:"FX-TEST-01",caseTitle:"Synthetic",historyPresent:"h",soapNotes:[{id:"v1",visitDate:"2026-11-20",subjective:"s",tcmPattern:"d",pointsUsed:"Set 1: 10 mins\nLI-4 / 合谷 (L)",followUp:"q"}]})];const data={days:{[day]:{entries:[{id:"a",caseId:"fx1",time:"9:00"}]}},notes:[]};window.__w=0;const m=AcuTingClinicalBackend;m.readKey=k=>k===AcuTingPreshift.STORAGE_KEY?JSON.stringify(data):null;m.writeKey=()=>{window.__w++;};m.refresh=()=>{};AcuTingPreshiftUI.reload();AcuTingPreshiftUI.render();return JSON.stringify(clinicalCases);});
      const set=p.locator('[data-ps-entry="a"] [data-cb-set="clinical"]');await set.click();const l=p.locator('[data-ps-entry="a"] a[href="#point/LI4"]').first();await p.evaluate(()=>document.querySelectorAll('[data-ps-entry="a"] .cb-acupuncture details').forEach(d=>d.open=true));await l.scrollIntoViewIfNeeded();const y=await l.evaluate(n=>n.getBoundingClientRect().top);
      await l.click();await ws(p,"acu");const read=await p.locator("#detail, .point-article").first().isVisible().catch(()=>false);await p.goBack();await ws(p,"preshift");await p.waitForTimeout(400);
      const depth=await p.locator('[data-ps-entry="a"] .clinical-brief').getAttribute("data-cb-depth"),y2=await l.evaluate(n=>n.getBoundingClientRect().top);const after=await p.evaluate(()=>[JSON.stringify(clinicalCases),window.__w]);
      rec(6,depth==="clinical"&&Math.abs(y-y2)<=60&&after[0]===before&&after[1]===0,`${width}px:返回後閱讀深度 ${depth}、位移 ${Math.round(Math.abs(y-y2))}px、病例資料不變 ${after[0]===before}、寫入 ${after[1]} 次`);}},
  async t7(){const p=await open("#ws/study");await ws(p,"study");await mode(p,"english");const t=await p.locator("#studyBody").innerText();const lines=t.split("\n").filter(x=>han.test(x));rec(7,!lines.length,`Public EN 學習中心含中文的行 ${lines.length} ${lines.slice(0,3).join(" | ")}`);
      await p.locator('#studyBody [data-go="browse"]').first().click();const t2=(await p.locator("#studyBody").innerText()).split("\n").filter(x=>han.test(x));rec(7,!t2.length,`Public EN 檢查清單含中文的行 ${t2.length}`);
      await p.reload();rec(7,(await p.evaluate(()=>document.body.dataset.contentMode))==="english","重新整理後保留英文模式");await mode(p,"bilingual");rec(7,han.test(await p.locator("#studyBody").innerText()),"切回中英模式有中文");},
  async t8(){for(const [w,h] of [[375,812],[768,1024],[1280,900]]){const p=await open("#ws/study",{width:w,height:h});await ws(p,"study");const o=await p.evaluate(()=>({x:document.documentElement.scrollWidth-innerWidth,small:[...document.querySelectorAll("#studyBody button,#studyBody a")].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height<40).length}));rec(8,o.x<=1,`${w}px 學習中心橫向溢出 ${Math.max(0,o.x)}px;高度不到 40px 的按鈕 ${o.small} 個`);if(shots)await p.screenshot({path:path.join(shots,`study-${w}.png`)});}},
  async t9(){const p=await open("#ws/acu");for(const m of ["bilingual","english"]){await mode(p,m);const r=await p.evaluate(()=>{const o={};for(const c of ["SI14","GB22","GB23","CV16","BL10","GV1","CV14"]){const x=points.find(q=>q.code===c);renderDetail(x);const t=detailCard.textContent;o[c]={conflict:needlingDepthConflict(x)||"",perp:(t.match(/直刺\s*\d[^。;]{0,12}|perpendicular[^.;]{0,30}/gi)||[]).slice(0,2)};}
        const d=points.filter(q=>[].concat(q.dangerLines||[]).length);let shown=0;for(const x of d){renderDetail(x);const t=detailCard.textContent.replace(/\s+/g," ");if([].concat(x.dangerLines).every(l=>t.includes(String(l).replace(/\s+/g," ").trim().slice(0,30))))shown++;}return {o,d:d.length,shown};});
        rec(9,r.d>0&&r.shown===r.d,`${m}:逐穴危險句 ${r.shown}/${r.d} 穴印出`);rec(9,Object.values(r.o).every(v=>v.conflict),`${m}:7 穴針法矛盾守門 `+Object.entries(r.o).map(([c,v])=>c+"="+(v.conflict||"未攔")).join(" "));}
      const p2=await open("#ws/condition");await p2.waitForFunction(()=>document.querySelectorAll("#conditionGrid article").length>100,null,{timeout:60000});const f=await p2.evaluate(()=>{const K=ACUTING_KNOWLEDGE.conditionCanon.records.filter(r=>(r.red_flags_zh||[]).length||(r.red_flag_record_ids||[]).length);const has=K.filter(r=>/red flag|紅旗/i.test(document.querySelector(`#conditionGrid [data-record-id="${r.id}"]`)?.textContent||""));return [has.length,K.length,document.getElementById("conditionGrid").textContent.includes("[object Object]")];});rec(9,f[0]===f[1]&&!f[2],`病症卡紅旗區 ${f[0]}/${f[1]} 張印出,[object Object] ${f[2]?"有":"無"}`);},
  async t10(){const idx=fs.readFileSync(path.join(root,"index.html"),"utf8");const p=await open("#ws/cases",undefined,"?preview=education");const g=await p.evaluate(()=>Object.keys(window).filter(k=>/education/i.test(k)));const t=await p.evaluate(()=>document.body.textContent);
      rec(10,!/patient-education/.test(idx)&&!g.length&&!/Mode B|衛教選擇/.test(t),`R4 腳本未載入、全域物件 ${g.length}、?preview=education 無效果`);
      const d=(fs.readFileSync(path.join(root,"DECISIONS.md"),"utf8").replace(/\r/g,"").split(/^## /m).find(x=>/^D41 /.test(x))||"");rec(10,/Production Authorization = NOT_GRANTED/.test(d)&&/不含:.*正式開放給病人.*Mode B/.test(d),`DECISIONS D41:${(d.match(/ACCEPTED|PROPOSED/)||["找不到"])[0]},正式開放給病人與 Mode B 仍未授權`);}
  };
  const only=(process.env.UAT_ONLY||"").split(",").filter(Boolean),q=Object.entries(T).filter(([n])=>!only.length||only.includes(n.replace(/\D/g,"")));
  const asked=q.map(([n])=>+n.replace(/\D/g,""));
  await Promise.all([0,1,2,3].map(async()=>{while(q.length){const [n,f]=q.shift();try{await Promise.race([f(),new Promise((_,no)=>setTimeout(()=>no(Error("90s limit")),90000).unref())]);}catch(e){rec(+n.replace(/\D/g,""),false,"腳本中斷:"+String(e.message).split("\n")[0].slice(0,240));}}}));
  // 點名要跑卻沒留下紀錄 = 沒驗到,不准當成沒事(12/25 第 4 項就這樣被跳過一次)。
  for(const n of only.length?only.map(Number):asked)if(!out.some(r=>r[0]===n))rec(n,false,"這一項沒有留下任何紀錄,等於沒驗");
  out.sort((a,b)=>a[0]-b[0]);for(const r of out)console.log(r.join("\t"));const bad=out.filter(r=>r[1]==="FAIL").length;console.log(`PASS ${out.filter(r=>r[1]==="PASS").length} · FAIL ${bad} · INFO ${out.filter(r=>r[1]==="INFO").length}`);await b.close();s.close();process.exit(bad?1:0);})();
