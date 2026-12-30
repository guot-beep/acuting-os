/* 把真的 js/knowledge-read.js 接進測試的假環境(vm 沙盒或 new Function 的參數物件)。
 * 知識庫每次現讀:測試後來才塞或換掉 ACUTING_KNOWLEDGE 也讀得到。 */
"use strict";
const fs = require("fs"), path = require("path");
const SRC = fs.readFileSync(path.join(__dirname, "../../js/knowledge-read.js"), "utf8");
module.exports = function attachKnowledgeRead(ctx, get = () => ctx.ACUTING_KNOWLEDGE || (ctx.window && ctx.window.ACUTING_KNOWLEDGE)) {
  const holder = { get ACUTING_KNOWLEDGE() { return get(); } };
  new Function("window", "module", SRC)(holder, undefined);
  ctx.AcuTingKnowledge = holder.AcuTingKnowledge;
  return ctx;
};
