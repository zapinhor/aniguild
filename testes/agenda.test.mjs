// node --test testes/agenda.test.mjs   (Node 22.18+ ou 24: lê TypeScript direto)
// Garante que a animação NUNCA muda o resultado: ordem, dano, vida e vencedor são sempre os do servidor.
import test from "node:test";
import assert from "node:assert/strict";
import { atualiza, lanceEm, nova, pancada, placar } from "../lib/luta/agenda.ts";
import { rounds } from "./simula.ts";

// assiste a luta: revela os golpes como o servidor (só depois da hora, em consultas a cada `consulta` s) e anda a `qps` quadros por segundo
function assiste({ h, secs, win, consulta = 0, entra = 0, qps = 30, cauda = 12 }) {
  let g = nova(), vistos = [], fim = null; const mostrados = [], vidas = [];
  for (let T = entra; T < secs + cauda; T += 1 / qps) {
    const lido = consulta ? Math.floor(T / consulta) * consulta : T, lista = consulta ? h.filter((x) => x[0] <= lido) : h, w = (consulta ? lido : T) >= secs ? win : null;
    g = atualiza(g, lista, T, w, secs);
    const l = lanceEm(g, T), p = placar(g, T, w); if (l && mostrados.at(-1) !== l.i) mostrados.push(l.i);
    const v = p.vida.join(); if (vidas.at(-1) !== v) vidas.push(v); fim = p; vistos = lista;
    for (let i = 1; i < g.lances.length; i++) assert.ok(g.lances[i].t0 >= g.lances[i - 1].t0 + g.lances[i - 1].dur - 1e-9 || g.lances[i].hit[0] < entra, `lances ${i - 1} e ${i} se atropelam`);
  }
  return { g, mostrados, vidas, fim, vistos };
}
const casos = []; for (let s = 1; s <= 60; s++) casos.push({ s, a: s % 2 === 0, ratio: (s % 10) / 10, secs: [22, 24, 31, 45, 90][s % 5] });

test("replay: todos os golpes aparecem, na ordem, com a vida do servidor", () => {
  for (const c of casos) {
    const h = rounds(c.a, c.ratio, c.secs, c.s), r = assiste({ h, secs: c.secs, win: c.a ? 1 : 2 });
    assert.deepEqual(r.mostrados, h.map((_, i) => i), `semente ${c.s}`);
    assert.deepEqual(r.vidas.filter((v) => v !== "100,100"), h.map((x) => `${x[3]},${x[4]}`).filter((v, i, t) => v !== t[i - 1]));
    assert.equal(r.fim.vida[c.a ? 1 : 0], 0); assert.ok(r.fim.caiu[c.a ? 1 : 0] !== null && r.fim.caiu[c.a ? 0 : 1] === null); assert.ok(r.fim.festa[c.a ? 0 : 1] !== null);
  }
});
test("ao vivo: golpes que chegam atrasados (consulta a cada 3 e 5 s) não se perdem", () => {
  for (const consulta of [3, 5]) for (const c of casos) {
    const h = rounds(c.a, c.ratio, c.secs, c.s), r = assiste({ h, secs: c.secs, win: c.a ? 1 : 2, consulta });
    assert.deepEqual(r.mostrados, h.map((_, i) => i), `semente ${c.s}, consulta ${consulta}`);
    const atraso = Math.max(...r.g.lances.map((l) => l.t0 - l.hit[0])); assert.ok(atraso < consulta + 5, `atraso de ${atraso.toFixed(1)} s`);
    assert.ok(r.fim.festa[c.a ? 0 : 1] !== null);
  }
});
test("quem entra no meio não vê os golpes antigos de novo, mas vê a vida certa", () => {
  const h = rounds(true, 0.8, 45, 3), r = assiste({ h, secs: 45, win: 1, entra: 30 }), antigos = h.filter((x) => x[0] < 27).length;
  assert.ok(r.mostrados[0] >= antigos); assert.equal(r.vidas[0], `${h[antigos - 1][3]},${h[antigos - 1][4]}`);
});
test("ver de novo: o tempo volta e a luta recomeça do zero", () => {
  const h = rounds(false, 0.5, 22, 9); let g = nova();
  for (let T = 0; T < 26; T += 0.1) g = atualiza(g, h, T, T >= 22 ? 2 : null, 22);
  assert.ok(g.fim !== null); g = atualiza(g, h, 0, null, 22);
  assert.equal(g.fim, null); assert.deepEqual(placar(g, 0, null).vida, [100, 100]); assert.equal(lanceEm(g, h[0][0] + 0.1)?.i, 0);
});
test("antes de o servidor revelar o vencedor ninguém comemora nem cai com vida", () => {
  const h = [[3, 1, 20, 100, 80, "Bola de Fogo"], [8, 2, 30, 70, 80, "Genjutsu"]]; let g = nova();
  for (let T = 0; T < 60; T += 0.1) { g = atualiza(g, h, T, null, 24); const p = placar(g, T, null); assert.deepEqual([p.caiu, p.festa], [[null, null], [null, null]]); }
});
test("a vida só muda na hora da pancada", () => { const h = [[5, 1, 40, 100, 60, "Rasengan"]]; const g = atualiza(nova(), h, 0, null, 20), p = pancada(g.lances[0]); assert.equal(placar(g, p - 0.01, null).vida[1], 100); assert.equal(placar(g, p + 0.01, null).vida[1], 60); });
