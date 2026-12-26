// Motor de tradução. O jogo e o banco falam português; aqui cada texto pronto vira inglês pelo dicionário en.json.
// Usado na página (components/Idioma.tsx), no aviso do celular (sw.js) e nos testes (scripts/i18n).
(function (raiz) {
  "use strict";
  var LETRA = /[A-Za-zÀ-ÿ]/, PAL = /[A-Za-zÀ-ÿ]+/g;
  // palavras que sozinhas não provam que o texto é uma frase do jogo (nomes de vila também têm "de", "da"…)
  var FRACA = {}; "a o as os e em de da do das dos com no na nos nas ao à aos um uma mais ou".split(" ").forEach(function (x) { FRACA[x] = 1; });
  var DEZ = /(^|[^\d.,])(\d+),(\d+)(?![\d,])/g, MIL = /(^|[^\d.,])([1-9]\d{0,2}(?:\.\d{3})+)(?![\d.])/g;
  // 1.200,5 → 1,200.5
  function numeros(t) {
    t = t.replace(/(\d+)[ºª](?![A-Za-z])/g, function (_, n) { var d = n % 100, u = n % 10; return n + (d > 10 && d < 14 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"); });
    if (!/\d[.,]\d/.test(t)) return t;
    return t.replace(/(^|[^\d.,])([1-9]\d{0,2}(?:\.\d{3})+),(\d+)(?![\d,])/g, function (_, a, m, d) { return a + m.replace(/\./g, "\u0001") + "\u0002" + d; })
      .replace(MIL, function (_, a, m) { return a + m.replace(/\./g, "\u0001"); }).replace(DEZ, function (_, a, i, d) { return a + i + "\u0002" + d; })
      .replace(/\u0001/g, ",").replace(/\u0002/g, ".");
  }
  function leve(t) { // "22h" (hora do dia) vira 22:00 e "23a" (idade) vira 23y; "19h 55min", "3d 23h" e "48h" são duração e ficam
    return numeros(t.replace(/\b(\d+)a\b/g, "$1y").replace(/(\d+d )?\b([01]\d|2[0-3])h\b(?!\d| \d+ ?min)/g, function (m, d, h) { return d ? m : h + ":00"; }));
  }
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
  function criar(dic) {
    var minus = new Set(), exato = new Map(), baixo = new Map(), porPal = new Map(), fracos = [], freq = new Map(), pads = [], cache = new Map(), nomes = new Set();
    // ", um prodígio" também vale sem a vírgula, porque a frase pode chegar já cortada
    var todas = Object.keys(dic).map(function (k) { return [k, dic[k]]; });
    todas.slice().forEach(function (x) {
      var a = /^([,;.:·—–(†+]\s*)([\s\S]*)$/.exec(x[0]), b = /^([,;.:·—–(†+]\s*)([\s\S]*)$/.exec(x[1]);
      if (a && b && LETRA.test(a[2]) && !(a[2] in dic)) todas.push([a[2], b[2]]);
    });
    todas.forEach(function (x) {
      var k = x[0], e = x[1];
      if (!/\{\w+\}/.test(k)) { if (!exato.has(k)) exato.set(k, e); var b = k.toLowerCase(); if (!baixo.has(b)) { baixo.set(b, e); if (b === k) minus.add(b); } return; }
      // "filh{1}": o pedaço grudado na lacuna não aparece como palavra no texto pronto
      var est = k.replace(/\{\w+\}/g, " \u0000 "), ps = Array.from(new Set((k.replace(/[A-Za-zÀ-ÿ]*\{\w+\}(?:[A-Za-zÀ-ÿ]*\{\w+\})*[A-Za-zÀ-ÿ]*/g, " ").match(PAL) || []).map(function (x) { return x.toLowerCase(); })));
      if (!LETRA.test(est)) return;
      ps.forEach(function (p) { freq.set(p, (freq.get(p) || 0) + 1); });
      pads.push({ k: k, en: e, ps: ps, n: est.replace(/[\s\u0000]/g, "").length, re: null });
    });
    // tem pelo menos uma palavra de verdade, mesmo grudada numa lacuna ("solteir{0}")
    var est1 = function (p) { return (p.k.replace(/\{\w+\}/g, " ").match(PAL) || []).some(function (x) { return x.length > 3 && !FRACA[x.toLowerCase()]; }); };
    pads.forEach(function (p) {
      var f = p.ps.filter(function (x) { return !FRACA[x]; });
      if (!f.length) { p.fraco = !est1(p); fracos.push(p); return; }
      var r = f.reduce(function (a, b) { return freq.get(b) < freq.get(a) ? b : a; });
      if (!porPal.has(r)) porPal.set(r, []); porPal.get(r).push(p);
    });
    var ordem = function (a, b) { return b.n - a.n; };
    porPal.forEach(function (l) { l.sort(ordem); }); fracos.sort(ordem);
    function monta(p) {
      var i = 0, nome = {}, re = "^", ult = 0; p.g = {}; p.some = {};
      p.k.replace(/\{(\w+)\}/g, function (m, v, pos) {
        re += esc(p.k.slice(ult, pos)); ult = pos + m.length;
        if (nome[v]) re += "\\" + nome[v]; else { nome[v] = ++i; p.g[v] = i; p.some[v] = p.en.indexOf("{" + v + "}") < 0 && p.en.indexOf("{" + v + "?") < 0 && p.en.indexOf("{" + v + "#") < 0; re += "([\\s\\S]*?)"; } return m;
      });
      p.pares = (p.k.match(/\{\w+\} \{\w+\}(?: \{\w+\})?/g) || []).map(function (x) { return x.match(/\w+/g).map(function (v) { return p.g[v]; }); });
      re += esc(p.k.slice(ult)) + "$";
      // "Frase pronta. {0}": sem a lacuna, o espaço some junto
      re = re.replace(/([.!?:)…]) (\(\[\\s\\S\]\*\?\))\$$/, "$1(?: ([\\s\\S]*))?$$").replace(/^\^(\(\[\\s\\S\]\*\?\)) (?=[A-ZÀ-Ý])/, "^(?:([\\s\\S]*?) )?"); p.re = new RegExp(re); p.f = frases(p.k).length;
      // "{1}{2}": a segunda lacuna costuma começar com pontuação (", de X", " (…)"); tenta assim primeiro
      if (/\}\{/.test(p.k)) p.re1 = new RegExp(re.replace(/\(\[\\s\\S\]\*\?\)\(\[\\s\\S\]\*\?\)/g, "([\\s\\S]*?)(|(?:[,.;:!?(](?!\\d)|\\s[(—·+†−]|\\se\\s)[\\s\\S]*?)"));
    }
    // "{0} {1}": só um espaço separa as lacunas ("Sarada K. aceitou"). Testa todos os cortes e fica com o que o dicionário mais conhece
    function reparte(p, m) {
      p.pares.forEach(function (ids) {
        var w = ids.map(function (i) { return m[i]; }).join(" ").split(" "), n = ids.length, melhor = null, nota = 1e9;
        if (w.length > 60 || w.length < n) return;
        var peso = function (a, b) { var x = w.slice(a, b).join(" "); return conhecido(x) ? 0 : b - a; };
        for (var i = 1; i <= w.length - n + 1; i++) {
          if (n === 2) { var q = peso(0, i) + peso(i, w.length); if (q < nota) { nota = q; melhor = [i, w.length]; } }
          else for (var j = i + 1; j < w.length; j++) { q = peso(0, i) + peso(i, j) + peso(j, w.length); if (q < nota) { nota = q; melhor = [i, j, w.length]; } }
        }
        if (melhor) melhor.reduce(function (de, ate, k) { m[ids[k]] = w.slice(de, ate).join(" "); return ate; }, 0);
      });
    }
    var frasesDe = function (c) { c = c.trim(); return LETRA.test(c) && /[.!?…]["”)]*$/.test(c) ? frases(c).length : c ? frases(c).length - 1 : 0; };
    var conhecido = function (t) { t = t.trim(); return !t || !LETRA.test(t) || exato.has(t) || nomes.has(t) || baixo.has(t.toLowerCase()); };
    function caso(t, prof) { // "chunin", "CHUNIN" e "Chunin" usam a mesma linha do dicionário
      var b = t.toLowerCase(), e = baixo.get(b); if (e === undefined || (t.length === 1 && t !== b)) return;   // letra solta maiúscula é rank (E), não a palavra "e"
      if (prof && minus.has(b) && /^[A-ZÀ-Ý][^A-ZÀ-Ý]/.test(t)) return; // "Vale" no meio de um texto costuma ser nome próprio
      if (t === t.toLowerCase()) return e.toLowerCase(); if (t.length > 1 && t === t.toUpperCase()) return e.toUpperCase();
      return e.charAt(0).toUpperCase() + e.slice(1);
    }
    function direto(t, prof) { var e = exato.get(t); return e !== undefined ? e : caso(t, prof); }
    function aplica(p, t, prof, solto) {
      if (!p.re) monta(p);
      var m = (p.re1 && p.re1.exec(t)) || p.re.exec(t); if (!m) return;
      if (p.pares.length) reparte(p, m);
      if (!solto) { // uma lacuna só pode ter uma frase inteira se o dicionário conhecer essa frase
        var n = p.f; for (var c = 1; c < m.length; c++) { m[c] = m[c] || ""; var q = m[c] && !nomes.has(m[c].trim()) && !/^[^.!?]*\s[A-ZÀ-Ý]\.$/.test(m[c]) ? frasesDe(m[c]) : 0; // "Sarada K." é nome, não frase
          if (q && (prof > 4 || ACHA(m[c].trim(), prof + 1) === undefined)) return; n += q; }
        if (n < frases(t).length) return;
      }
      for (c = 1; c < m.length; c++) { // cortou no meio de uma ligação ("Ataque e | Chakra") ou um molde curto engoliu vários pedaços
        if ((p.n < 20 && /^(?:e|ou) |\s(?:e|ou|de|do|da|em)$/.test(m[c])) || (p.n < 12 && /\s[·—→]\s/.test(m[c])) || (p.n < 8 && /:\s/.test(m[c]))) return;
      }
      // lacuna que o inglês não usa é só plural ou gênero ("s", "a", "chegaram"): nunca um pedaço de frase
      for (var z in p.g) if (p.some[z] && /[^A-Za-zÀ-ÿ]|.{12}/.test(m[p.g[z]] || "")) return;
      if (p.fraco) {
        var caps = m.slice(1), num = /\d/.test(p.k.replace(/\{\w+\}/g, "")), ok = /^[^{]/.test(p.k) && /^[a-zà-ÿ,·(]/.test(t) ? true : num || /(^|\s)(em|com)(\s|$)/.test(p.k) ? num || caps.some(function (c) { return c.trim() && conhecido(c); }) : caps.every(conhecido);
        if (!ok) return;
      }
      var g = {}, v = function (x) { if (!(x in g)) g[x] = parte(m[p.g[x]] || "", prof + 1); return g[x]; };
      var r = p.en.replace(/\{(\w+)(?:([?#])([^|}]*)\|([^}]*))?\}/g, function (_, x, op, a, b) {
        if (!op) return v(x);
        return (op === "?" ? v(x).trim() !== "" : /^\s*1\s*$/.test(m[p.g[x]] || "")) ? a : b;
      });
      return /^[A-ZÀ-Ý]/.test(t) && /^[a-z]/.test(r) ? r.charAt(0).toUpperCase() + r.slice(1) : r;
    }
    function padrao(t, prof, solto) {
      var ws = t.match(PAL); if (!ws) return;
      var vistos = {}, l = [], tem = false; ws.forEach(function (w) { w = w.toLowerCase(); if (vistos[w]) return; vistos[w] = 1; if (FRACA[w]) tem = true; var c = porPal.get(w); if (c) for (var i = 0; i < c.length; i++) l.push(c[i]); });
      l.sort(ordem);
      for (var i = 0; i < l.length; i++) { var p = l[i], falta = false; for (var j = 0; j < p.ps.length; j++) if (!vistos[p.ps[j]]) { falta = true; break; } if (falta) continue; var r = aplica(p, t, prof, solto); if (r !== undefined) return r; }
      for (i = 0; i < fracos.length; i++) { if (fracos[i].fraco && !tem) continue; r = aplica(fracos[i], t, prof, solto); if (r !== undefined) return r; }
    }
    // onde termina a primeira frase de t (0 = é uma frase só). "Sarada K. Uchiha" não conta como fim.
    function fim(t) {
      var re = /[.!?…]["”)]*\s+(?=["“+(]?[A-ZÀ-Ý0-9+{])/g, m;
      while ((m = re.exec(t))) { if (t.charAt(m.index) !== "." || !/(^|[\s(])[A-ZÀ-Ý]$/.test(t.slice(0, m.index))) return m.index + m[0].length; }
      return 0;
    }
    function frases(t) { var l = [], f; while ((f = fim(t))) { l.push(t.slice(0, f)); t = t.slice(f); } l.push(t); return l; }
    var CORTES = [/(\n+)/, /(["“”])/, /(\s+·\s+)/, /(\s+—\s+)/, /(;\s+)/, /(:\s+)/, /(,\s+)/, /(\s+→\s+)/, /(\s+\+\s+)/, /(\s+e\s+)/, /(\s+ou\s+)/, /(\s*[()]\s*)/];
    // o mesmo pedaço aparece em muitas tentativas: guarda a resposta de cada um
    var memo = new Map(), ACHA = function (t, prof, solto) {
      var c = (solto ? "1" : "0") + t; if (memo.has(c)) return memo.get(c);
      var r = busca(t, prof, solto); if (memo.size > 20000) memo.clear(); if (prof < 5) memo.set(c, r); return r;
    };
    // "floresta, ruína de uma vila caída e ilha": lista em que cada item já está no dicionário
    function lista(t) {
      if (t.indexOf(", ") < 0) return;
      var l = t.split(/(, | e )/), o = ""; for (var i = 0; i < l.length; i++) { if (i % 2) { o += l[i] === " e " ? " and " : l[i]; continue; } var r = nomes.has(l[i]) ? l[i] : exato.get(l[i]); if (r === undefined) return; o += r; }
      return o;
    }
    var busca = function (t, prof, solto) {
      var r = nomes.has(t) ? t : direto(t, prof); if (r !== undefined) return r;
      var m = /^([^A-Za-zÀ-ÿ\d{]*)([\s\S]*?)([^A-Za-zÀ-ÿ\d}]*)$/.exec(t); if (m && !((m[1] || m[3]) && m[2])) m = null; // "· Chunin:" → "Chunin"
      if (m) { r = nomes.has(m[2]) ? m[2] : direto(m[2], prof); if (r !== undefined) return m[1] + r + m[3]; }
      r = lista(t); if (r !== undefined) return r;
      var dp = t.indexOf(": "), cab; if (dp > 0 && (r = exato.has(t.slice(dp + 2)) ? exato.get(t.slice(dp + 2)) : lista(t.slice(dp + 2))) !== undefined && (cab = nomes.has(t.slice(0, dp)) ? t.slice(0, dp) : ACHA(t.slice(0, dp), prof + 1)) !== undefined) return cab + ": " + r; // "Nome: descrição pronta"
      r = padrao(t, prof, solto); if (r !== undefined) return r;
      if (m) { r = padrao(m[2], prof, solto); if (r !== undefined) return m[1] + r + m[3]; }
      if (!/[.!?…:]$/.test(t)) { r = direto(t + "."); if (r === undefined) r = padrao(t + ".", prof, solto); if (r !== undefined) return r.replace(/\.$/, ""); } // a lacuna deixou o ponto de fora
      else if (/[^.]\.$/.test(t)) { r = direto(t.slice(0, -1)); if (r === undefined) r = padrao(t.slice(0, -1), prof, solto); if (r !== undefined) return r + "."; }
    };
    function miolo(t, prof) { // t sem espaços nas pontas
      if (!LETRA.test(t)) return numeros(t);
      if (prof > 8) return leve(t);
      var r = ACHA(t, prof), i, j; if (r !== undefined) return r;
      var fs = frases(t);
      if (fs.length > 1) { // junta de novo o maior trecho que o dicionário conhece
        var out = "", algum = false;
        for (i = 0; i < fs.length; ) {
          for (j = Math.min(fs.length, i + 5); j > i; j--) { var b = fs.slice(i, j).join(""), q = /\s*$/.exec(b)[0]; r = ACHA(b.slice(0, b.length - q.length), prof); if (r !== undefined) { out += r + q; algum = true; break; } }
          if (j === i) { q = /\s*$/.exec(fs[i])[0]; out += corta(fs[i].slice(0, fs[i].length - q.length), prof) + q; j = i + 1; }
          i = j;
        }
        if (algum || out !== t) return out;
        r = ACHA(t, prof, true); if (r !== undefined) return r;
      }
      return corta(t, prof);
    }
    function corta(t, prof) {
      var m = /^(e|ou) ([\s\S]+)$/.exec(t); if (m) return (m[1] === "e" ? "and " : "or ") + parte(m[2], prof + 1);
      m = /^([\d.,]+)\s+(\D[\s\S]*)$/.exec(t); if (m) return numeros(m[1]) + " " + parte(m[2], prof + 1); // "2 Cristal de chakra"
      for (var c = 0; c < CORTES.length; c++) {
        var ps = t.split(CORTES[c]); if (ps.length < 2) continue;
        var out = "";
        for (var i = 0; i < ps.length; ) {
          if (i % 2) { out += ps[i].replace(/^(\s+)e(\s+)$/, "$1and$2").replace(/^(\s+)ou(\s+)$/, "$1or$2"); i++; continue; }
          // antes de traduzir pedaço por pedaço, tenta os trechos maiores que começam aqui
          for (var j = ps.length, r; j > i + 1; j = j > i + 7 ? i + 7 : j - 2) if (i || j < ps.length) { r = ACHA(ps.slice(i, j).join(""), prof + 1); if (r !== undefined) break; }
          if (j > i + 1) { out += r; i = j; } else { out += parte(ps[i], prof + 1); i++; }
        }
        return out;
      }
      return leve(trechos(t));
    }
    // último recurso: troca dentro do resto só os trechos que são uma linha inteira do dicionário
    function trechos(t) {
      var w = t.split(" "), out = [], algum = false;
      for (var i = 0; i < w.length; ) {
        for (var n = Math.min(12, w.length - i); n > 0; n--) {
          var x = w.slice(i, i + n).join(" "); if (n === 1 && (w.length > 3 || FRACA[x] || !/^[a-zà-ÿ]{3,}$/.test(x))) continue;
          if (n === w.length || nomes.has(x)) continue; var r = exato.get(x); if (r !== undefined && r) { out.push(r); algum = true; break; }
        }
        if (n < 1) { out.push(w[i]); n = 1; } i += n;
      }
      r = algum ? out.join(" ") : t; if (falta && /[a-zà-ÿ]{2}/.test(r)) falta(r, t, inteiro); return r;
    }
    var falta = null, inteiro = "";
    function parte(t, prof) {
      if (!t || (!LETRA.test(t) && !/\d/.test(t))) return t;
      var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(t); if (!m[2]) return t;
      return m[1] + miolo(m[2].replace(/[ \t\u00a0]+/g, " "), prof) + m[3];
    }
    function traduz(t) {
      if (!t) return t;
      var r = cache.get(t); if (r !== undefined) return r;
      inteiro = t; r = parte(t.replace(/\b(\d\d)\/(\d\d) às (\d\d)h\b/g, "$2/$1 às $3h"), 0); // datas escritas pelo banco: dia/mês vira mês/dia
      if (cache.size > 6000) cache.clear(); cache.set(t, r); return r;
    }
    traduz.nomes = function (l) { var n = nomes.size; l.forEach(function (x) { if (x && !exato.has(x)) nomes.add(x); }); if (nomes.size !== n) { cache.clear(); memo.clear(); } };
    traduz.falta = function (f) { falta = f; cache.clear(); memo.clear(); }; // para os testes: recebe o que ficou sem tradução
    traduz.sabe = function (t) { return exato.has(t); };
    return traduz;
  }
  raiz.kvMotor = { criar: criar };
})(typeof globalThis !== "undefined" ? globalThis : self);
