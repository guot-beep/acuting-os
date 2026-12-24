/**
 * 在瀏覽器裡執行 scripts/patient-education-contract.js 的原檔,一個字都不改 —— 不另抄一份判定。
 * 那支是 Node 模組,只用到兩個 require:crypto 的 SHA-256,和具名來源清單。這裡只補這兩個。
 * 正式上線時由 Claude 搬成 js/ 模組,這個檔案就不需要了。
 */
(function (global) {
  "use strict";

  /** 同步 SHA-256(契約的 sourceHash 是同步的,瀏覽器內建的是非同步)。scripts/test-patient-education-ui.js 跟 Node 的比對。 */
  function sha256Hex(input) {
    const bytes = [...new TextEncoder().encode(input)];
    const bitLength = bytes.length * 8;
    const primes = [];
    for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
    const frac = (x) => ((x - Math.floor(x)) * 0x100000000) >>> 0;
    const K = primes.map((p) => frac(Math.cbrt(p)));
    const H = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)));
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bitLength / 2 ** (i * 8)) & 255);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < bytes.length; off += 64) {
      const w = [];
      for (let i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        w[i] = (w[i - 16] + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10))) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, h].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function run(source, requireShim) {
    const module = { exports: {} };
    // eslint-disable-next-line no-new-func
    new Function("module", "exports", "require", source)(module, module.exports, requireShim);
    return module.exports;
  }
  const nothing = Object.assign(() => { throw new Error("prototype: require not available"); }, { main: null });

  function build(contractSource, collectionsSource) {
    const collections = run(collectionsSource, nothing);
    const shim = Object.assign((name) => {
      if (name === "crypto") return { createHash: () => ({ update: (t) => ({ digest: () => sha256Hex(t) }) }) };
      if (name === "./lib/knowledge-collections.js") return collections;
      throw new Error("prototype: unexpected require " + name);
    }, { main: null });
    return run(contractSource, shim);
  }

  const api = { sha256Hex, build };
  global.PatientEducationContractLoader = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
