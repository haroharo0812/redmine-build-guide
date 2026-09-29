/* 本文ブロックの簡易検査：表の列数不一致、未処理のインライン記法、空セル */
const files = ["content_linux_1", "content_linux_2", "content_linux_3", "content_wsl_1", "content_wsl_2"];
const txt = (r) => (r || []).map((x) => x.t || "").join("");
let issues = 0;

for (const f of files) {
  const blocks = require("./" + f);
  let ch = "";
  for (const b of blocks) {
    if (b.type === "h2") ch = b.text;
    const t = [];
    if (b.type === "p") t.push(txt(b.runs));
    if (b.type === "list") b.items.forEach((i) => t.push(txt(i)));
    if (b.type === "callout") {
      b.blocks.forEach((x) => t.push(x.type === "p" ? txt(x.runs) : (x.items || []).map(txt).join(" ")));
    }
    if (b.type === "table") {
      const n = (b.header[0] || []).reduce((a, c) => a + (c.span || 1), 0);
      b.body.forEach((r, i) => {
        const w = r.cells.reduce((a, c) => a + (c.span || 1), 0);
        if (n && w !== n) { console.log("COLMISMATCH", f, ch, "row", i, "cells", w, "head", n); issues++; }
        r.cells.forEach((c) => t.push(txt(c.runs)));
      });
      if (b.cols.length && n && b.cols.length !== n) { console.log("COLSDEF", f, ch, b.cols.length, n); issues++; }
    }
    for (const s of t) {
      if (s.includes("**") || s.includes("`")) { console.log("MARKUP", f, ch, s.slice(0, 80)); issues++; }
      if (s.trim() === "") { console.log("EMPTY", f, ch); issues++; }
    }
  }
}
console.log("issues", issues);
