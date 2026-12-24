// Confere o dicionário do inglês: preenche cada molde com nomes e números e vê se o motor devolve a frase esperada.
// Uso: node scripts/i18n/testa.mjs [quantos erros mostrar]
import { readFileSync } from "node:fs";
import "../../public/i18n/motor.js";
const d = JSON.parse(readFileSync(new URL("../../public/i18n/en.json", import.meta.url), "utf8")), T = globalThis.kvMotor.criar(d), NOMES = ["Zuhiko", "Marelo", "Tavino", "Kesuri", "Boranko", "Lufari", "Nemiso", "Pogari"], erros = [];
let n = 0;
for (const [k, e] of Object.entries(d)) {
  n++;
  if (!/\{\w+\}/.test(k)) { const r = T(k); if (r !== e) erros.push([k, e, r]); continue; }
  const ids = [...new Set([...k.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))], usa = (x) => new RegExp(`\\{${x}[}?#]`).test(e);
  // lacuna grudada em letra é plural ou gênero; perto de %, ryō ou "+" é número; o resto recebe um nome
  const v = Object.fromEntries(ids.map((x, i) => { const p = new RegExp(`(.?)\\{${x}\\}(.{0,5})`).exec(k); return [x, !usa(x) ? (/[A-Za-zÀ-ÿ]/.test(p[1]) ? "s" : "") : /[A-Za-zÀ-ÿ}]/.test(p[1]) ? "" : /^(%| ryō| dia| hor| min| nin| ano|\/)/.test(p[2]) || /[+−×(/]/.test(p[1]) ? String(3 + i) : NOMES[i % 8]]; }));
  const pt = k.replace(/\{(\w+)\}/g, (_, x) => v[x]), quer = e.replace(/\{(\w+)(?:([?#])([^|}]*)\|([^}]*))?\}/g, (_, x, op, a, b) => (!op ? v[x] : (op === "?" ? v[x] : v[x] === "1") ? a : b));
  const lim = (s) => s.replace(/\s+/g, " ").trim().toLowerCase(), r = T(pt); if (lim(r) !== lim(quer)) erros.push([pt, quer, r]);
}
const q = +(process.argv[2] ?? 20); console.log(`${n} textos, ${erros.length} diferentes do esperado`); for (const x of erros.slice(0, q)) console.log(`PT ${x[0]}\n  quer ${x[1]}\n  veio ${x[2]}`);
if (erros.length > 120) process.exit(1);
