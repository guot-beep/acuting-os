#!/usr/bin/env node
/* 正式站的瀏覽器安全標頭(PRIV-04):_headers 的規則要夠緊、真的會被部署、而且沒擋到頁面自己要用的外部資源。
 * 真瀏覽器的部分(擋不擋得住、有沒有誤擋)在 scripts/validate-save-integrity.js 的 headers-enforced。 */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

function parse(text) {
  const out = {}; let on = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    if (!/^\s/.test(line)) { on = line.trim() === "/*"; continue; }
    const at = line.indexOf(":");
    if (on && at > 0) out[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
  }
  return out;
}
const directives = (csp) => Object.fromEntries(String(csp || "").split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k, v]));

/** 回傳所有問題;空陣列 = 通過。uses = 頁面實際用到的外部來源。 */
function problems(text, build, uses) {
  const bad = [], h = parse(text), d = directives(h["content-security-policy"]);
  const exact = { "connect-src": "'self'", "frame-src": "'none'", "object-src": "'none'", "base-uri": "'none'", "form-action": "'self'", "frame-ancestors": "'none'", "default-src": "'self'" };
  for (const [k, v] of Object.entries(exact)) if ((d[k] || []).join(" ") !== v) bad.push(`${k} 要剛好是 ${v}`);
  for (const [k, v] of Object.entries(d)) for (const s of v) if (/^(\*|https?:|wss?:)$|\*|^http:|'unsafe-eval'/.test(s)) bad.push(`${k} 太寬:${s}`);
  if ((d["script-src"] || []).some((s) => !["'self'", "'unsafe-inline'"].includes(s))) bad.push("script-src 不准有外部來源");
  if (!d["script-src"]) bad.push("沒有 script-src");
  if (h["referrer-policy"] !== "no-referrer") bad.push("Referrer-Policy 要是 no-referrer");
  if (h["x-content-type-options"] !== "nosniff") bad.push("X-Content-Type-Options 要是 nosniff");
  if (text.split(/\r?\n/).some((l) => l.length > 2000)) bad.push("Cloudflare 每行上限 2000 字");
  if (!/copyFileSync\([^\n]*_headers/.test(build)) bad.push("build-site.js 沒有把 _headers 放進 dist/");
  for (const [k, hosts] of Object.entries(uses)) for (const host of hosts) if (!(d[k] || []).includes(host)) bad.push(`${k} 會擋到頁面要用的 ${host}`);
  return bad;
}

const text = read("_headers"), build = read("scripts/build-site.js"), html = read("index.html") + read("previsit.html");
const origins = (s, re) => [...new Set([...s.matchAll(re)].map((m) => m[1]))];
const shipped = [...html.matchAll(/<script[^>]*src="(data\/[^"]+)"/g)].map((m) => m[1]);   // 只看真的會載入的資料檔
const lists = shipped.flatMap((f) => read(f).match(/"diagram_urls_en":\s*\[[^\]]*\]/g) || []);
const uses = {
  "style-src": origins(html, /rel="stylesheet"[^>]*href="(https:\/\/[^/"]+)/g),
  "img-src": origins(lists.join("\n"), /"(https?:\/\/[^/"]+)/g).concat(origins(html, /<img[^>]*src="(https?:\/\/[^/"]+)/g)),
};
let pass = 0, fail = 0;
const check = (name, ok, note = "") => { ok ? pass++ : fail++; if (!ok) console.log(`FAIL ${name} ${note}`); };

check("掃得到圖片與字型來源(抽到 0 筆不算過)", uses["img-src"].length > 0 && uses["style-src"].length > 0, JSON.stringify(uses));
const now = problems(text, build, uses);
check("目前的設定", now.length === 0, now.join("; "));
check("程式只有一處把外部網址放進 <img>(新增要先查網域)", (read("app.js").match(/<img src="\$\{/g) || []).length === 1);

const breaks = {
  "connect-src 放寬": [text.replace("connect-src 'self'", "connect-src 'self' https://evil.example"), build],
  "connect-src 拿掉": [text.replace("connect-src 'self'; ", ""), build],
  "img-src 開放全部": [text.replace("img-src 'self'", "img-src 'self' https:"), build],
  "script 接外部": [text.replace("script-src 'self'", "script-src 'self' https://cdn.example"), build],
  "允許 eval": [text.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'"), build],
  "可被別站嵌入": [text.replace("frame-ancestors 'none'", "frame-ancestors *"), build],
  "表單可送到別站": [text.replace("form-action 'self'", "form-action 'self' https://evil.example"), build],
  "referrer 拿掉": [text.replace(/ {2}Referrer-Policy.*\n/, ""), build],
  "擋到董氏圖解": [text.replace(" https://www.mastertungacupuncture.org", ""), build],
  "擋到字型": [text.replace(" https://fonts.googleapis.com", ""), build],
  "規則沒套到所有路徑": [text.replace("\n/*\n", "\n/nothing\n"), build],
  "沒進 dist": [text, build.replace(/.*copyFileSync\([^\n]*_headers.*\n/, "")],
};
for (const [name, [t, b]] of Object.entries(breaks)) {
  check(`負控真的有改到:${name}`, t !== text || b !== build);
  check(`負控要抓到:${name}`, problems(t, b, uses).length > 0);
}
console.log(`test-security-headers: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
