/* 本文を簡潔に書くための DSL。engine.js が受け取るブロック配列を組み立てる。
   インライン記法:  **太字**  `コード`  [表示文字](URL) */

function inline(s) {
  if (typeof s !== "string") return s; // すでに runs 配列なら素通し
  const runs = [];
  const re = /(\*\*[^*]+\*\*)|(`[^`]+`)|(\[[^\]]+\]\([^)]+\))/g;
  let last = 0, m;
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) runs.push({ t: s.slice(last, m.index) });
    const tok = m[0];
    if (tok.startsWith("**")) runs.push({ t: tok.slice(2, -2), b: true });
    else if (tok.startsWith("`")) runs.push({ t: tok.slice(1, -1), code: true });
    else {
      const mm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
      runs.push({ t: mm[1], href: mm[2] });
    }
    last = m.index + tok.length;
  }
  if (last < s.length) runs.push({ t: s.slice(last) });
  return runs.length ? runs : [{ t: s }];
}

const h2 = (text, num) => ({ type: "h2", text, num });
const h3 = (text) => ({ type: "h3", text });
const h4 = (text) => ({ type: "h4", text });
const p = (s) => ({ type: "p", runs: inline(s) });
const ul = (...items) => ({ type: "list", items: items.flat().map(inline) });
const ol = (...items) => ({ type: "list", ordered: true, items: items.flat().map(inline) });
const pre = (text) => ({ type: "pre", text: String(text).replace(/^\n/, "").replace(/\s+$/, "") });
const note = (...lines) => ({
  type: "callout", kind: "info",
  blocks: lines.flat().map((l) => (typeof l === "string" ? { type: "p", runs: inline(l) } : l)),
});
const warn = (...lines) => ({
  type: "callout", kind: "warn",
  blocks: lines.flat().map((l) => (typeof l === "string" ? { type: "p", runs: inline(l) } : l)),
});

/* table({cols:[比率...], head:["列1",...], rows:[["a","b"],...], grp:[行index...]}) */
function table(def) {
  const head = def.head
    ? [def.head.map((h) => (typeof h === "object" && h.span
      ? { runs: inline(h.t), span: h.span }
      : { runs: inline(h) }))]
    : [];
  const body = (def.rows || []).map((r, i) => ({
    grp: (def.grp || []).includes(i) || (Array.isArray(r) && r.grp) || false,
    cells: r.map((c) => (typeof c === "object" && c !== null && !Array.isArray(c)
      ? { runs: inline(c.t), span: c.span, num: c.num }
      : { runs: inline(c) })),
  }));
  return { type: "table", cols: def.cols || [], header: head, body };
}

module.exports = { inline, h2, h3, h4, p, ul, ol, pre, note, warn, table };
