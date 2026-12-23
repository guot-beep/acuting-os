"use strict";
// Exercise the shipped inventory handlers without a browser profile, a real patient, or a storage service.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

function run(read, check) {
  const today = "2026-12-16";
  let seq = 0, writes = 0, raw, confirmed = false, adjustment;
  const id = prefix => prefix + (++seq);
  const cases = ["A", "B"].map(k => ({ id: k, patientCode: "DEMO-" + k, displayCode: "TEST-" + k, clinicSite: "home", caseTitle: "demo " + k }));
  const element = (value = "") => ({
    value, dataset: {}, addEventListener(k, fn) { this[k] = fn; },
    setCustomValidity(msg) { this.error = msg; }, reportValidity() {}, focus() {},
    get valueAsNumber() { return this.value === "" ? NaN : Number(this.value); },
    closest() { return this; }, querySelector() { return null; },
    insertAdjacentHTML() { adjustment = [element(), element(), element()]; },
    querySelectorAll() { return adjustment; },
  });
  const root = {
    set innerHTML(html) {
      this.html = html;
      this.fields = [];
      for (const [tag] of html.matchAll(/<(?:input|button|select|div|tr|small)\b[^>]*>/g)) {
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
    clinicalCases: cases, localDateISO: () => today, addEventListener() {}, location: { hash: "#ws/herbinv" },
    confirm: () => confirmed,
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
}
module.exports = run;
if (require.main === module) run(name => fs.readFileSync(path.join(__dirname, "../js", name), "utf8"), (name, test) => { assert.ok(test(), name); console.log("PASS", name); });
