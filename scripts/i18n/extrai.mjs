// Junta os textos em português que aparecem na tela: JSX, atributos, textos e moldes do código. Uso: node scripts/i18n/extrai.mjs > textos.json
import ts from "typescript";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import fun from "./fundir.cjs";
const raiz = new URL("../..", import.meta.url).pathname, arqs = [];
const anda = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) anda(p); else if (/\.tsx?$/.test(f)) arqs.push(p); } };
["app", "components", "lib"].forEach((d) => anda(join(raiz, d)));
const FORA_ATTR = /^(className|href|id|key|type|d|fill|stroke|style|viewBox|transform|name|role|target|rel|src|preserveAspectRatio|inputMode|autoComplete|accept|points|x|y|cx|cy|r|rx|ry|gradientUnits|offset|stopColor|dominantBaseline|textAnchor|k|kind|icon|tone|mix|href|filter|clipPath|mask|fontFamily|strokeLinecap|strokeLinejoin|strokeDasharray|pathLength|begin|dur|values|attributeName|repeatCount|color|cor|bg|data-.*)$/;
const LETRA = /[A-Za-zÀ-ÿ]/, saida = new Map();
const poe = (s, f, frag) => { s = s.replace(/\s+/g, " ").trim(); if (!LETRA.test(s.replace(/\{\d+\}/g, ""))) return; const o = saida.get(s) ?? { f: new Set(), frag: false }; o.f.add(f.replace(raiz, "")); o.frag ||= frag; saida.set(s, o); };
// texto que é código e não frase: classes, cores, caminhos, chaves
const codigo = (s) => /^[a-z0-9_\-:./#%()[\],*+@$&=?|\\^<>;!'"\s]*$/.test(s) && !/[à-ÿ]/.test(s) && (!/\s/.test(s.trim()) || /(^|\s)(bg|text|flex|grid|border|rounded|px|py|mt|mb|ml|mr|w|h|p|m|gap|min|max|absolute|relative|btn|panel|font|items|justify|hover|sm|md|lg|kv|space|overflow|shrink|truncate|inline|block|col|row|opacity|ring|inset|top|left|right|bottom|transition|shadow|from|via|to|z|animate|accent|leading|tracking|whitespace|cursor|chip|sub|h1|select|absolute|sticky|fixed|scale|rotate|M|translate|rgba|linear|radial|solid|dashed)(-|:|\s|$)/.test(s)) || /^(#|M-?\d|m-?\d|https?:|\/|data:|rgba?\(|linear-|radial-|url\()/.test(s) || /^[MmLlHhVvCcSsQqTtAaZz\d\s.,-]+$/.test(s);
// sobe por condições, parênteses, || e ?? até chegar na tela (filho do JSX, pedaço de frase ou título)
const naTela = (n) => { let p = n.parent, c = n; for (;;) {
  if (ts.isParenthesizedExpression(p) || (ts.isConditionalExpression(p) && p.condition !== c) || (ts.isBinaryExpression(p) && /^(\|\||\?\?|&&|\+)$/.test(p.operatorToken.getText()))) { c = p; p = p.parent; continue; }
  if (ts.isJsxExpression(p)) return !ts.isJsxAttribute(p.parent) || /^(title|label|aria-label|placeholder|alt|text|t|nome|sub)$/.test(p.parent.name.getText());
  if (ts.isTemplateSpan(p)) { let q = p.parent; while (q && !ts.isJsxAttribute(q) && !ts.isStatement(q)) q = q.parent; return !(q && ts.isJsxAttribute(q) && FORA_ATTR.test(q.name.getText())); }
  if (ts.isPropertyAssignment(p)) return /^(label|t|title|nome|name|text|txt|d|desc|curto|l|sub|n|um|dois)$/.test(p.name.getText().replace(/"/g, ""));
  return ts.isCallExpression(p) && p.expression.getText() === "__j"; } };
for (const f of arqs) {
  const src = ts.createSourceFile(f, f.endsWith("x") ? fun.fundir(readFileSync(f, "utf8"), f) : readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const no = (n) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isTypeNode(n) || ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n)) return;
    if (ts.isJsxAttribute(n)) { const nome = n.name.getText(); if (FORA_ATTR.test(nome)) return; }
    if (ts.isJsxText(n)) { poe(fun.decode(fun.limpa(n.text)), f, n.parent.children?.length > 1); return; }
    if (ts.isCallExpression(n) && n.expression.getText() === "__j") {
      let k = 0, t = ""; for (const a of n.arguments) if (ts.isStringLiteral(a)) t += a.text; else { t += `{${k++}}`; no(a); }
      poe(t, f, n.parent.parent.children?.length > 1); return; }
    if (ts.isPropertyAssignment(n) || ts.isPropertySignature?.(n)) { n.initializer && no(n.initializer); return; }
    if (ts.isTemplateExpression(n)) {
      if (ts.isTaggedTemplateExpression(n.parent)) return;
      let s = n.head.text; n.templateSpans.forEach((x, i) => { s += `{${i}}${x.literal.text}`; no(x.expression); });
      const so = s.replace(/\{\d+\}/g, " "); if (LETRA.test(so) && !codigo(so) && !/^(kv_|kv-)/.test(s)) poe(s, f, false); return; }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent; if (ts.isBinaryExpression(p) && /^(===|!==|==|!=|in)$/.test(p.operatorToken.getText())) return;
      if (ts.isCaseClause(p) || ts.isElementAccessExpression(p) || ts.isLiteralTypeNode(p)) return;
      if (ts.isPropertyAssignment(p) && p.name === n) return;
      if (ts.isCallExpression(p) && /(\.|^)(rpc|querySelector|querySelectorAll|closest|getItem|setItem|removeItem|startsWith|endsWith|includes|addEventListener|removeEventListener|split|matchMedia|getElementById|from|channel|on)$/.test(p.expression.getText()) ) return;
      if (ts.isCallExpression(p) && p.arguments[0] === n && /^(act|go|useRpc|faz)$/.test(p.expression.getText()) && /^kv_/.test(n.text)) return;
      if (!codigo(n.text)) poe(n.text, f, false); else if (/^[a-z]{2,}$/.test(n.text) && naTela(n)) poe(n.text, f, false); return; }
    ts.forEachChild(n, no);
  };
  no(src);
}
console.log(JSON.stringify([...saida].map(([s, o]) => ({ s, f: [...o.f], frag: o.frag })), null, 0));
