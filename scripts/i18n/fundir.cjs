// Junta "Treino de {patente} hoje" num texto só na tela, para a tradução enxergar a frase inteira e não pedaços soltos.
// Roda na compilação (next.config.mjs) e na extração dos textos.
const ts = require("typescript");
const LETRA = /[A-Za-zÀ-ÿ]/;
const ENT = { nbsp: "\u00a0", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", middot: "·", hellip: "…", rarr: "→", larr: "←", times: "×", ldquo: "“", rdquo: "”", mdash: "—", ndash: "–", bull: "•" };
const decode = (t) => t.replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));
// mesma regra do JSX: linhas perdem os espaços das pontas e se juntam com um espaço
const limpa = (t) => { const l = t.split(/\r?\n/); return l.map((x, i) => { let s = x.replace(/\t/g, " "); if (i) s = s.replace(/^ +/, ""); if (i < l.length - 1) s = s.replace(/ +$/, ""); return s; }).filter(Boolean).join(" "); };
const temJsx = (n) => { let a = false; const v = (x) => { if (a) return; if (ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x)) { a = true; return; } ts.forEachChild(x, v); }; v(n); return a; };
function fundir(codigo, nome) {
  const src = ts.createSourceFile(nome, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX), troca = [];
  const visita = (n) => {
    if ((ts.isJsxElement(n) || ts.isJsxFragment(n)) && n.children.length > 1) {
      let run = [];
      const fecha = () => {
        const p = run.map((c) => (ts.isJsxText(c) ? { s: decode(limpa(c.text)) } : { e: c.expression.getText(src) })).filter((x) => x.e || x.s);
        if (p.length > 1 && p.some((x) => x.s && LETRA.test(x.s))) troca.push([run[0].getFullStart(), run[run.length - 1].getEnd(), `{__j(${p.map((x) => (x.e ? `(${x.e})` : JSON.stringify(x.s))).join(", ")})}`]);
        run = [];
      };
      for (const c of n.children) {
        if (ts.isJsxText(c)) run.push(c);
        else if (ts.isJsxExpression(c) && c.expression && !c.dotDotDotToken && !temJsx(c.expression)) run.push(c);
        else if (ts.isJsxExpression(c) && !c.expression) continue; // comentário
        else fecha();
      }
      fecha();
    }
    ts.forEachChild(n, visita);
  };
  visita(src);
  if (!troca.length) return codigo;
  let s = codigo; for (const [a, b, t] of troca.sort((x, y) => y[0] - x[0])) s = s.slice(0, a) + t + s.slice(b);
  return s + '\nimport { __j } from "@/lib/j";\n';
}
module.exports = function (codigo) { return this.resourcePath.endsWith(".tsx") ? fundir(codigo, this.resourcePath) : codigo; };
Object.assign(module.exports, { fundir, limpa, decode });
