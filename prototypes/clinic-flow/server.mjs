/* 門診流程練習站(C11 T5)。只給本機看:四位虛構病人、病例庫在記憶體裡,關掉就沒了。
 *   node prototypes/clinic-flow/server.mjs [port]      預設 8735
 *   http://localhost:8735/#ws/preshift     頁面就是正式的 index.html,只多一條「練習站」橫條
 * 病例 API 用正式那一支 handler(src/clinical-handler.mjs),底下換成記憶體;不連 D1、不連外網。
 * 正式站的 index.html 沒有載入這個資料夾的任何檔案。 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClinicalHandler } from "../../src/clinical-handler.mjs";
import { seed } from "./seed.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(here, "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

export function memoryCore(keys) {
  let revision = 1;
  const map = new Map(Object.entries(keys));
  const write = (expected, change) => {
    if (expected !== undefined && expected !== revision) return { ok: false, revision, expected };
    change();
    return { ok: true, revision: ++revision };
  };
  return {
    revision: async () => revision,
    snapshot: async () => ({ revision, keys: Object.fromEntries(map) }),
    status: async () => ({ revision, keys: map.size }),
    get: async (k) => map.has(k) ? map.get(k) : null,
    put: async (k, v, expected) => write(expected, () => map.set(k, v)),
    del: async (k, expected) => write(expected, () => map.delete(k)),
  };
}

/* 正式站的瀏覽器安全標頭(PRIV-04):練習站照樣加,被擋掉的功能在這裡就會壞給我們看。舊版目錄沒有這個檔就不加。 */
function siteHeaders(root) {
  const file = path.join(root, "_headers");
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(fs.readFileSync(file, "utf8").split(/\r?\n/).filter((l) => /^\s+\S/.test(l)).map((l) => [l.slice(0, l.indexOf(":")).trim().toLowerCase(), l.slice(l.indexOf(":") + 1).trim()]));
}

export function start(port = 0, options = {}) {
  const handle = createClinicalHandler({ core: options.core || memoryCore(seed(options)), devBypass: true, draftSecret: async () => "practice-draft-secret-not-real-0000", ...(options.handler || {}), version: "practice", dbName: "memory-practice", environment: "practice" });
  const root = options.root || ROOT;   // 測試用:同一本病例庫配另一版網頁
  const extra = siteHeaders(root);
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (url.pathname.startsWith("/__clinical/")) {
      const body = await new Promise((ok) => { const parts = []; req.on("data", (x) => parts.push(x)); req.on("end", () => ok(Buffer.concat(parts))); });
      const out = await handle(new Request(url, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body }));
      res.writeHead(out.status, Object.fromEntries(out.headers));
      return res.end(await out.text());
    }
    const file = path.join(root, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": (TYPES[path.extname(file)] || "application/octet-stream") + ";charset=utf-8", "cache-control": "no-store", ...extra });
    if (url.pathname !== "/" ) return fs.createReadStream(file).pipe(res);
    res.end(fs.readFileSync(file, "utf8").replace(/<body[^>]*>/, (body) => `${body}<p id="practiceBar" style="margin:0;padding:.5rem .8rem;background:#143d52;color:#fff;font-size:.9rem">練習站 · 虛構病人 · 關掉就清空</p>`));
  });
  return new Promise((ok) => server.listen(port, "localhost", () => ok(server)));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await start(Number(process.argv[2]) || 8735);
  console.log(`練習站 http://localhost:${server.address().port}/#ws/preshift`);
}
