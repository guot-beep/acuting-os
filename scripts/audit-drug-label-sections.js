#!/usr/bin/env node
/**
 * audit-drug-label-sections.js — 西藥卡說的「標籤第幾節」「黑框」「禁忌」,在它自己引用的標籤裡找得到嗎?
 *
 * 用法:node scripts/audit-drug-label-sections.js <patch.json | drugs.json> [--cache <資料夾>]
 * 會連線到 DailyMed 公開服務抓標籤,所以不進 CI;交西藥稿之前自己跑一次。
 *
 * 來由(2026-12-24):P12 待審 153 張裡 22 張寫了標籤沒有的章節號(舊格式標籤沒有 §8.1),
 * 其中多張把「只在明確需要時使用」寫成「安全」。黑框欄位拿掉了、別欄還寫「黑框」也是同一次抓到的。
 * 這支只查「節在不在」。內容對不對仍要打開標籤讀。
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

const empty = (v) => v == null || v === "" || (Array.isArray(v) && !v.length);
const plain = (xml) => xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

/** 純函式,測試直接呼叫。回傳問題清單。 */
function auditRecord(record, xml) {
  const text = plain(xml);
  const out = [];
  const hasSection = (n) => new RegExp("(^|[\\s(,])" + n.replace(".", "\\.") + "(?=\\s+[A-Z]|\\s*[),])").test(text);
  const boxed = /code="34066-1"/.test(xml);
  const contra = /code="34070-3"/.test(xml);
  for (const key of Object.keys(record)) {
    // 出處欄與查證註記會談到「沒有黑框」,不是在宣稱有黑框
    if (/field_sources|_note(_zh|_en)?$/.test(key)) continue;
    const value = JSON.stringify(record[key]);
    const missing = new Set([...value.matchAll(/§\s?(\d+\.\d+)/g)].map((m) => m[1]).filter((n) => !hasSection(n)));
    for (const n of missing) out.push(`${key}:寫 §${n},標籤沒有這一節`);
    if (!boxed && !/^boxed_/.test(key) && /\(boxed\b|（黑框|黑框！/i.test(value)) out.push(`${key}:寫黑框,標籤沒有黑框節`);
  }
  if (!boxed && !empty(record.boxed_warning_en)) out.push("boxed_warning_en:標籤沒有黑框節");
  if (boxed && empty(record.boxed_warning_en)) out.push("boxed_warning_en:標籤有黑框,卡片空白");
  if (!contra && !empty(record.contraindications_en)) out.push("contraindications_en:標籤沒有禁忌節(非處方標籤用「請勿使用」),要另給出處");
  if (contra && empty(record.contraindications_en)) out.push("contraindications_en:標籤有禁忌節,卡片空白");
  if (empty(record.warnings_en)) out.push("warnings_en:空白");
  return out;
}

async function label(setid, cache) {
  const file = path.join(cache, setid + ".xml");
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
  const res = await fetch(`https://dailymed.nlm.nih.gov/dailymed/services/v2/spls/${setid}.xml`);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const xml = await res.text();
  fs.writeFileSync(file, xml);
  return xml;
}

async function main(argv) {
  const file = argv.find((a) => !a.startsWith("--") && a !== argv[argv.indexOf("--cache") + 1]) || argv[0];
  if (!file) {
    console.error("用法:node scripts/audit-drug-label-sections.js <patch.json | drugs.json> [--cache <資料夾>]");
    return 2;
  }
  const cache = argv.includes("--cache") ? argv[argv.indexOf("--cache") + 1] : path.join(os.tmpdir(), "acuting-dailymed-labels");
  fs.mkdirSync(cache, { recursive: true });
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  const list = (json.items ? json.items.map((i) => i.record || i.value) : json.records || json).filter((r) => r && r.id && r.dailymed_setid);
  if (!list.length) {
    console.error("FAIL:沒有讀到任何有 dailymed_setid 的藥卡");
    return 1;
  }
  let bad = 0, unread = 0;
  for (const record of list) {
    let xml;
    try {
      xml = await label(record.dailymed_setid, cache);
    } catch (error) {
      unread++;
      console.log(`? ${record.id}:標籤抓不到(${error.message})`);
      continue;
    }
    const problems = auditRecord(record, xml);
    if (!problems.length) continue;
    bad++;
    console.log(record.id);
    problems.forEach((p) => console.log("   " + p));
  }
  console.log(`\n${list.length} 張,有問題 ${bad} 張,標籤抓不到 ${unread} 張`);
  return bad || unread ? 1 : 0;
}

if (require.main === module) main(process.argv.slice(2)).then((code) => process.exit(code));
module.exports = { auditRecord };
