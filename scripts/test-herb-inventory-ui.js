"use strict";
// Exercise the shipped inventory handlers without a browser profile, a real patient, or a storage service.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

function run(read, check) {
  const today = "2026-12-16";
  let clock = today;
  let seq = 0, writes = 0, raw, confirmed = false, adjustment;
  const id = prefix => prefix + (++seq);
  const cases = ["A", "B"].map(k => ({ id: k, patientCode: "DEMO-" + k, displayCode: "TEST-" + k, clinicSite: "home", caseTitle: "demo " + k }));
  const element = (value = "") => ({
    value, dataset: {}, addEventListener(k, fn) { this[k] = fn; },
    setCustomValidity(msg) { this.error = msg; }, reportValidity() {}, focus() {}, setSelectionRange() {},
    get valueAsNumber() { return this.value === "" ? NaN : Number(this.value); },
    closest() { return this; }, querySelector() { return null; },
    insertAdjacentHTML() { adjustment = [element(), element(), element()]; },
    querySelectorAll() { return adjustment; },
  });
  const root = {
    set innerHTML(html) {
      this.html = html;
      this.fields = [];
      for (const [tag] of html.matchAll(/<(?:input|button|select|div|tr|small|p|aside)\b[^>]*>/g)) {
        const at = Object.fromEntries(Array.from(tag.matchAll(/([\w-]+)="([^"]*)"/g), m => [m[1], m[2]]));
        const e = element(at.value || "");
        e.attrs = at;
        for (const k in at) if (k.startsWith("data-")) e.dataset[k.slice(5).replace(/-(.)/g, (_, x) => x.toUpperCase())] = at[k];
        this.fields.push(e);
      }
    },
    querySelectorAll(s) { return this.fields.filter(e => s.startsWith("#") ? e.attrs.id === s.slice(1) : s.startsWith("[") && s.slice(1,-1) in e.attrs); },
    querySelector(s) { return this.querySelectorAll(s)[0]; }
  };
  const context = vm.createContext({
    clinicalCases: cases, localDateISO: () => clock, addEventListener() {}, location: { hash: "#ws/herbinv" },
    confirm: () => confirmed, scrollY: 42, scrollTo(x, y) { this.scrollY = y; },
    document: { readyState: "loading", addEventListener() {}, getElementById: k => k === "herbInvApp" ? root : null },
    AcuTingClinicalBackend: { readKey: () => raw, writeKey(k, v) { raw = v; writes++; } }
  });
  context.window = context;
  vm.runInContext(read("herb-inventory.js"), context);
  const H = context.AcuTingHerbInventory;
  const header = "品名\t品牌\t劑型\t品牌編號\t批號\t現有克數\t價格\t效期\t購買日";
  const line = "試方\tDEMO\t科中\tG1\tAAA\t2X100\t20\t2028-01\t2026-12-01";
  const parse = (input, d = H.emptyData()) => H.parseBulk([header, ...input].join("\n"), d.products, d.lots).rows;
  const apply = (rows, d = H.emptyData(), approvals) => H.applyBulk(d, rows, id, today, null, approvals);
  const stock = d => H.stats(d, d.products[0], today).stock;
  const pair = parse([line, line]);
  const init = apply(pair).data;
  check("同表重複批次只記一次", () => pair[1].duplicate && stock(init) === 200 && init.lots.length === 1);
  const snapshot = JSON.stringify(init);
  const repeat = parse([line], init);
  check("重貼與略過預覽都不能重複進貨", () => repeat[0].duplicate && !apply(repeat, init).lots && !apply(parse([line]), init).lots);
  check("逐列確認另一次進貨，保留舊帳", () => stock(apply(repeat, init, new Set([2])).data) === 400 && snapshot === JSON.stringify(init));
  check("同品項新批號可進貨", () => stock(apply(parse([line.replace("AAA","BBB")], init), init).data) === 400);
  check("無批號的相同列也防重", () => apply(parse([line,line].map(x => x.replace("AAA","")))).lots === 1);
  const other = line.replace("科中","飲片").replace("G1","R2").replace("2X100","50");
  const both = apply(parse([line, other])).data;
  check("不同劑型各自入庫", () => both.products.length === 2 && stock(both) === 200 && H.stats(both, both.products[1], today).stock === 50);
  check("既有品項也核對劑型及編號", () => apply(parse([other], init), init).products === 1 && apply(parse([line.replace("G1","G2")], init), init).products === 1);
  check("未辨識劑型或多候選不任選第一筆", () => parse([line.replace("科中","未知")])[0].errors.length > 0 && parse([line.replace("科中","")],both)[0].errors.length > 0);
  raw = snapshot;
  vm.runInContext(read("herb-inventory-ui.js"), context);
  const get = key => root.querySelector("#" + key);
  const choose = (attr, key) => root.querySelectorAll("[data-hi-" + attr + "]").find(x => x.attrs["data-hi-" + attr] === key).click();
  const tab = key => choose("tab", key);
  const change = (key, value) => { const target = get(key); target.value = value; target.change({target}); };
  const select = key => change("hiRxCase",key);
  const items = () => root.querySelectorAll("[data-hi-xi]");
  const pid = init.products[0].id;
  context.AcuTingHerbInventoryUI.render();
  tab("rx"); select("A");
  get("hiRxNote").value = "A-only";
  items().forEach((x,i) => { x.value = [pid,"5","2"][i]; });
  select("B");
  check("換病例不帶前一位的藥、用量、天數或備註", () => !get("hiRxNote").value && !items()[1].value && items()[2].value === "7" && !root.html.includes('value="' + pid + '" selected'));
  select("A");
  check("回到原病例可續填，已連結代號唯讀", () => get("hiRxNote").value === "A-only" && items()[1].value === "5" && /id="hiRxCode" readonly/.test(root.html));
  get("hiRxCase").value = "A"; get("hiRxCode").value = "TEST-B"; items()[0].value = pid;
  get("hiRxSave").click();
  check("竄改代號時阻擋整張處方", () => writes === 0 && raw === snapshot && root.html.includes("不符"));
  get("hiRxCase").value = "A"; items()[0].value = pid; cases[0].patientCode = "CHANGED"; get("hiRxSave").click();
  check("儲存前再次核對病例身分", () => writes === 0 && raw === snapshot && root.html.includes("不符"));
  select("");
  check("解除連結後回到空白可編輯表單", () => !get("hiRxCode").value && !get("hiRxNote").value && !items()[1].value && !root.html.includes('id="hiRxCode" readonly'));
  tab("receive"); change("hiRecvPid",pid);
  const receive = exp => {
    get("hiRecvPid").value = pid; get("hiRecvLot").value = "AAA"; get("hiRecvPrice").value = "20";
    get("hiRecvExp").value = exp; get("hiRecvExp").input(); get("hiRecvSave").click();
  };
  check("入庫效期無推算預設值", () => !get("hiRecvExp").value);
  receive(""); receive("2027-02-29");
  check("空白及無效效期不入帳", () => writes === 0 && !!get("hiRecvExp").error);
  receive("2028-01");
  check("單筆重複入庫可取消", () => writes === 0 && raw === snapshot);
  confirmed = true; receive("2028-01"); confirmed = false;
  check("確認另一次進貨，年月轉成當月最後一天", () => writes === 1 && JSON.parse(raw).lots.at(-1).expiry === "2028-01-31");
  tab("stock"); choose("pid",pid); choose("adjust",init.lots[0].id);
  const [g,,save] = adjustment;
  g.value = ""; save.click();
  check("盤點空白不歸零", () => writes === 1 && !!g.error);
  g.value = "0"; g.input(); save.click();
  check("取消歸零不寫帳", () => writes === 1);
  confirmed = true; save.click();
  check("明確確認只調整指定批次", () => writes === 2 && stock(JSON.parse(raw)) === 100 && JSON.parse(raw).txns.at(-1).grams === -200);
  tab("rx"); select("B"); get("hiRxCase").value = "B";
  items().forEach((x,i) => { x.value = [pid,"5","2"][i]; }); get("hiRxSave").click();
  const ledger = JSON.parse(raw);
  check("正確連結開方只扣一次並保留原始入庫", () => writes === 3 && ledger.rx[0].caseId === "B" && ledger.rx[0].patientCode === "TEST-B" && stock(ledger) === 90 && JSON.stringify(ledger.txns[0]) === JSON.stringify(init.txns[0]));

  const cancelled = H.voidRx(ledger, ledger.rx[0].id, today, "demo", id);
  raw = JSON.stringify(cancelled);
  tab("use");
  check("撤銷仍見原扣量，淨用量歸零且原交易不變", () =>
    root.html.includes("<s>10 g</s> · 已撤銷 · 淨用量 0 g") && stock(cancelled) === 100 &&
    H.usageG(cancelled, pid, 30, today) === 0 && JSON.stringify(cancelled.txns.slice(0, ledger.txns.length)) === JSON.stringify(ledger.txns));

  let d = H.normalize({products: [
    {id:"mix", nameZh:"混合測試"}, {id:"old", nameZh:"過期測試"},
    {id:"threshold", nameZh:"門檻測試", reorderG:50}, {id:"fav", nameZh:"常用測試", frequent:true},
    {id:"soon", nameZh:"將到期測試"}, {id:"open", nameZh:"開封測試"},
    {id:"archive", nameZh:"封存測試", frequent:true, archived:true}
  ]});
  const add = (productId, gramsInit, lotNo, purchaseDate="2026-12-01", expiry="2028-12-31") => {
    const r = H.receiveLot(d, {productId, gramsInit, lotNo, purchaseDate, expiry, price:10}, id);
    d = r.data;
    return r.lot.id;
  };
  add("mix",100,"X","2026-12-01","2026-12-10");
  const later = add("mix",5,"L","2026-12-15");
  const back = "2026-12-11";
  const rejects = fn => { try { fn(); } catch(e) { return /可扣庫存只剩/.test(e.message); } return false; };
  const start = JSON.stringify(d);
  check("補登不借用未來購入批次，開方與記用量一致", () =>
    rejects(() => H.use(d,"mix",1,back,"","",id)) &&
    rejects(() => H.prescribe(d,{date:back,patientCode:"TEST",condition:"demo",items:[{productId:"mix",gpd:1,days:1}]},id)) &&
    JSON.stringify(d) === start);
  check("效期當日仍可扣，隔日不自動扣", () => H.usagePlan(d,"mix","2026-12-10",1).available === 100 &&
    H.usagePlan(d,"mix",back,1).available === 0 && !H.usagePlan(d,"mix",back,1).next);
  check("缺購買日只保留在帳，暫不自動扣", () => {
    const missing = H.editLot(d,later,{purchaseDate:""});
    return stock(missing) === 105 && H.usagePlan(missing,"mix",today,1).held === 5 && rejects(() => H.use(missing,"mix",1,today,"","",id));
  });
  check("補登尊重後續最低餘額，不能預支盤點增加量", () => {
    const used = H.use(d,"mix",4,today,"","",id);
    const credit = H.adjust(used,later,20,"2026-12-17","adjust","",id);
    return H.usagePlan(credit,"mix","2026-12-15",2).available === 1 && rejects(() => H.use(credit,"mix",2,"2026-12-15","","",id));
  });
  const input = (key, value) => { const target = get(key); target.value = value; target.input({target}); };
  raw = start;
  tab("use"); change("hiUsePid","mix"); input("hiUseG","8");
  check("不足 8 g 顯示 5 g 可扣和過期量，不建議部分扣帳", () =>
    /可扣 5 g.*已過期 100 g/.test(get("hiUseLotHint").innerHTML) && get("hiUseLotHint").innerHTML.includes("整筆不扣"));
  input("hiUseDate",back);
  check("更換日期即時重算", () => get("hiUseLotHint").innerHTML.includes("可扣 0 g"));
  input("hiUseDate",today); get("hiUsePid").value = "mix"; get("hiUseSave").click();
  check("超額儲存攔截，沒有寫入", () => raw === start && writes === 3 && root.html.includes("可扣庫存只剩 5 g"));
  const early = add("mix",500,"E","2026-12-01","2028-11-30");
  const split = H.use(d,"mix",503,today,"","",id).txns.slice(-2);
  raw = JSON.stringify(d); tab("use"); change("hiUsePid","mix"); input("hiUseG","503");
  check("分批預覽與實際扣量相符", () => /將扣 E（.*?） 500 g、L（.*?） 3 g/.test(get("hiUseLotHint").innerHTML) &&
    split[0].lotId === early && split[0].grams === -500 && split[1].lotId === later && split[1].grams === -3);
  add("old",25,"EX","2026-12-01","2026-12-12");
  add("threshold",10,"M"); add("fav",5,"F");
  add("soon",200,"S","2026-12-01","2026-12-31");
  const opened = add("open",200,"O","2024-01-01");
  d = H.editLot(d,opened,{openedDate:"2024-01-01"});
  const shopping = H.shoppingList(d,today);
  const manual = shopping.find(x => x.p.id === "threshold");
  check("無用量史依手動門檻提示缺口，不猜包數或金額", () => manual.gap === 40 && manual.packs === null && manual.estUSD === null);
  check("過期或即期本身不觸發採購，封存不計", () => shopping.length === 2 && shopping.some(x => x.p.id === "fav"));
  raw = JSON.stringify(d); tab("stock"); input("hiQ","門檻");
  const showing = () => root.querySelectorAll("[data-hi-pid]").map(x => x.dataset.hiPid).sort().join(",");
  const alert = key => choose("alert",key);
  alert("expired");
  check("已過期只見對應品項、批號，不受先前搜尋影響", () => showing() === "mix,old" && root.html.includes("批號 X") && root.html.includes("批號 EX") && !get("hiQ").value);
  alert("expiring");
  check("即將過期不混入過期或開封", () => showing() === "soon" && root.html.includes("批號 S"));
  alert("openedLong");
  check("開封過久只顯示相關批次", () => showing() === "open" && root.html.includes("批號 O"));
  alert("slow");
  check("久未使用精準篩選", () => showing() === "open");
  context.scrollY = 100;
  get("hiAlertBack").click();
  check("切換多個提醒後還原先前搜尋與位置", () => get("hiQ").value === "門檻" && showing() === "threshold" && context.scrollY === 42);
  tab("shop"); choose("where","taiwan"); alert("frequent");
  check("常用不足解除舊購買地篩選，不列其他補貨品項", () => root.html.includes("常用測試") && !root.html.includes("門檻測試"));
  alert("low");
  check("補貨提示、複製內容與估價一致", () => root.html.includes("門檻測試") && root.html.includes("距門檻差 40 g") &&
    root.html.includes("數量待確認") && !/× null|× 1 包|已估 US\$ 0/.test(root.html));
  get("hiAlertBack").click();
  check("返回原購買地", () => root.html.includes('data-hi-where="taiwan" aria-pressed="true"'));
  alert("expired"); get("hiAlertClear").click();
  check("清除提醒回完整未封存清單，瀏覽預覽皆不寫帳", () => showing().split(",").length === 6 && !get("hiAlertClear") && writes === 3 && raw === JSON.stringify(d));
  tab("use"); change("hiUsePid","mix"); input("hiUseG","503"); get("hiUsePid").value = "mix";
  get("hiUseSave").click();
  check("分批只寫一次，回報可扣與帳面餘額", () =>
    writes === 4 && root.html.includes("今日可扣 2 g · 帳面 102 g") && JSON.parse(raw).txns.length === d.txns.length + 2);

  // 跨年:「最近記的」去年的紀錄要印年份,今年的照舊只印月日
  const day = '<span class="hi-mono">';
  tab("use");
  check("最近記的:今年的只印月日", () => root.html.includes(day + "12-") && !root.html.includes(day + "2026-12-"));
  clock = "2027-01-02"; tab("use");
  check("最近記的:過了元旦，去年的印完整日期", () => root.html.includes(day + "2026-12-") && !root.html.includes(day + "12-"));
  clock = today;

  // 購買日填成未來:入庫擋下;已在帳上的批次要說明為什麼扣不了
  const wrongYear = line.replace("2026-12-01", "2027-12-01");
  const strict = (input) => H.parseBulk([header, input].join("\n"), [], [], today).rows[0].errors.join();
  check("貼上清單:購買日晚於今天擋下，今天與空白可收", () => /晚於今天/.test(strict(wrongYear)) &&
    !strict(line.replace("2026-12-01", today)) && !strict(line.replace("2026-12-01", "")));
  d = H.editLot(d, later, {purchaseDate:"2027-12-15"});
  raw = JSON.stringify(d); tab("stock");
  check("清單標出購買日待核對，正常品項不標", () => (root.html.match(/購買日待核對/g) || []).length === 1);
  root.querySelectorAll("[data-hi-pid]").find(x => x.dataset.hiPid === "mix").click();
  check("批次細節說明不扣用的原因", () => root.html.includes("購買日晚於今天,暫不扣用"));
  const count = writes;
  tab("receive"); change("hiRecvPid","mix");
  for (const [key, value] of [["hiRecvPid","mix"],["hiRecvN","1"],["hiRecvPkg","100"],["hiRecvPrice","10"],["hiRecvExp","2028-12"],["hiRecvDate","2027-01-02"]]) get(key).value = value;
  get("hiRecvSave").click();
  check("單筆入庫擋下未來購買日，已填內容保留", () => writes === count && /晚於今天/.test(get("hiRecvDate").error) && get("hiRecvPrice").value === "10");
  get("hiRecvDate").value = today; get("hiRecvSave").click();
  check("改回今天可正常入庫", () => writes === count + 1 && JSON.parse(raw).lots.length === d.lots.length + 1);

  // All four daily areas read the same synthetic ledger. Previewing or searching must never commit.
  let daily = H.normalize({products:[
    {id:"a",nameZh:"示範甲",brand:"DEMO",source:"taiwan",packageG:100,reorderG:50},
    {id:"b",nameZh:"示範乙",source:"canada",reorderG:80},
    {id:"c",nameZh:"示範丙",source:"canada",archived:true,frequent:true}
  ]});
  const lot = (productId, lotNo, gramsInit, price, expiry, purchaseDate, place) => {
    daily = H.receiveLot(daily,{productId,lotNo,gramsInit,price,expiry,purchaseDate,place},id).data;
  };
  lot("a","L-0",90,18,"2026-12-01","2026-01-01","early");
  lot("a","L-1",100,40,"2028-11-30","2026-10-01","old");
  daily = H.use(daily,"a",90,"2026-12-05","","",id);
  lot("a","L-2",20,10,"2027-09-01","2026-12-10","Shop <West>");
  lot("b","L-3",30,0,"2028-01-01","2026-12-10","");
  lot("c","L-4",50,20,"2028-11-01","2026-12-10","");
  const dailyRaw = JSON.stringify(daily), previousWrites = writes;
  raw = dailyRaw; tab("stock"); input("hiQ","");
  check("首頁顯示待處理、四個快速操作、清單與採購，次要功能收合", () =>
    ["今日待處理","快速操作","藥品清單","採購清單","入庫","開方","記用量","盤點","半年回顧"].every(k => root.html.includes(k)) &&
    root.html.includes('<details class="hi-more" >') && !root.html.includes("示範丙"));
  check("清單區分帳面與可用量，最近效期不受已開封順序影響", () =>
    root.html.includes("帳面 120 g") && root.html.includes("<strong>30 g</strong>") &&
    root.html.includes("10 天") && root.html.includes("2027-09-01") && !root.html.includes("2028-11-30"));
  const offer = H.shoppingList(daily,today).find(x => x.p.id === "a");
  check("採購由最新一批的實付與克數估算，無歷史用量不估包數", () =>
    offer.lastPrice === 10 && offer.lastGrams === 20 && offer.estUSD === offer.packs * 50 &&
    root.html.includes("上次 US$ 10.00 / 20 g") && root.html.includes("Shop &lt;West&gt;") &&
    root.html.includes("上次價格待核對") && root.html.includes("1 項待確認"));
  choose("pid","a"); get("hiCloseDetail").click();
  check("關閉明細回到採購摘要", () => !!get("hiAllShop") && !get("hiCloseDetail"));
  get("hiAllShop").click(); choose("where","taiwan");
  check("從摘要展開採購，預算與複製清單一起依地點篩選", () =>
    root.html.includes("預算 US$ " + offer.estUSD.toFixed(2)) && !root.html.includes("示範乙") &&
    root.html.includes("Shop &lt;West&gt; · 上次 US$ 10.00 / 20 g"));
  choose("where","canada");
  check("無可估價項目不報零元預算", () => root.html.includes("1 項待確認") && !root.html.includes("US$ 0.00") && !root.html.includes("示範甲"));
  tab("count");
  const counted = () => root.querySelectorAll("[data-hi-count]").filter(r => !r.hidden);
  check("盤點列出未封存的實存批次，過期批仍可盤點", () => counted().length === 4 && root.html.includes("已過期") && !root.html.includes("L-4"));
  input("hiCountSearch","l-2");
  check("盤點依批號搜尋，開啟沿用原有調整表單", () => {
    if (counted().length !== 1 || !counted()[0].dataset.hiCount.includes("l-2")) return false;
    const oldForm = adjustment;
    choose("adjust",daily.lots[2].id);
    return oldForm !== adjustment && !!adjustment[2].click;
  });
  input("hiCountSearch","missing");
  check("查無批次可回復，盤點與採購瀏覽零寫入", () => {
    if (counted().length || get("hiCountEmpty").hidden) return false;
    input("hiCountSearch","");
    return counted().length === 4 && get("hiCountEmpty").hidden && raw === dailyRaw && writes === previousWrites;
  });
  tab("data");
  check("進階數據保留庫存價值與近期用量", () => root.html.includes("庫存價值") && root.html.includes("近 30 天用量"));
}
module.exports = run;
if (require.main === module) run(name => fs.readFileSync(path.join(__dirname, "../js", name), "utf8"), (name, test) => { assert.ok(test(), name); console.log("PASS", name); });
