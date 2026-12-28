// Só carrega em inglês: troca os textos da página conforme aparecem. O React continua dono da tela; aqui muda só o conteúdo dos textos.
(function () {
  "use strict";
  var ATTR = ["title", "aria-label", "placeholder", "alt"], FORA = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/;
  var T = null, ligar = false, ligado = false, nomes = new Set(), feito = new WeakMap(), feitoA = new WeakMap();
  var solto = function (n) { var e = n.nodeType === 1 ? n : n.parentElement; return !!e && !FORA.test(e.tagName) && !e.closest("[translate=no]"); };
  function texto(n) {
    var t = n.nodeValue; if (!t) return;
    t = t.replace(/\uE900/g, ""); if (feito.get(n) === t || !solto(n)) return; // o selo de apoiador (lib/selos.ts) entra e sai sem mudar o texto
    var r = T(t); feito.set(n, r); if (r !== t) n.nodeValue = r;
  }
  function atributos(e) {
    for (var i = 0; i < ATTR.length; i++) {
      var a = ATTR[i], t = e.getAttribute(a); if (!t) continue;
      var f = feitoA.get(e); if (f && f[a] === t) continue; if (!solto(e)) return;
      var r = T(t); if (!f) feitoA.set(e, (f = {})); f[a] = r; if (r !== t) e.setAttribute(a, r);
    }
  }
  function tudo(raiz) {
    if (raiz.nodeType === 3) return texto(raiz); if (raiz.nodeType !== 1) return;
    atributos(raiz); var w = document.createTreeWalker(raiz, 5), n; // 5 = elementos e textos
    while ((n = w.nextNode())) n.nodeType === 3 ? texto(n) : atributos(n);
  }
  function comeca() {
    if (!T || !ligar || ligado) return; ligado = true;
    tudo(document.body);
    new MutationObserver(function (l) {
      for (var i = 0; i < l.length; i++) { var m = l[i]; if (m.type === "characterData") texto(m.target); else if (m.type === "attributes") atributos(m.target); else for (var j = 0; j < m.addedNodes.length; j++) tudo(m.addedNodes[j]); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    ["confirm", "alert", "prompt"].forEach(function (k) { var f = window[k].bind(window); window[k] = function (t, x) { return f(t === undefined ? t : T(String(t)), x); }; });
    document.documentElement.removeAttribute("data-tr");
  }
  window.kvLigar = function () { ligar = true; comeca(); };
  // nomes dados por jogadores não são traduzidos: "Vila da Folha" criada por alguém continua assim
  var DONO = ["country", "born_at", "sex", "owner", "tag", "custom", "kage", "prestige", "username"], CAMPO = /^(village|vila|vname|founder_name|founder_vname|kage|username|villages|author|autor)$/;
  function colhe(o, l) {
    if (Array.isArray(o)) { for (var i = 0; i < o.length; i++) if (o[i] && typeof o[i] === "object") colhe(o[i], l); return; }
    if (typeof o.name === "string" && !/^Equipe \d+$/.test(o.name) && DONO.some(function (k) { return k in o; })) l.push(o.name);
    for (var k in o) { var v = o[k]; if (!v) continue; if (typeof v === "object") colhe(v, l); else if (typeof v === "string" && v.length < 41 && CAMPO.test(k)) l.push(v); }
  }
  window.kvNomes = function (json) {
    try { var o = JSON.parse(json), l = []; if (!o || typeof o !== "object") return; colhe(o, l); l.forEach(function (x) { nomes.add(x); }); if (T) T.nomes(l); } catch (e) { /* resposta sem nomes */ }
  };
  fetch(window.kvDic).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (d) {
    T = window.kvMotor.criar(d); T.nomes(Array.from(nomes)); window.kvT = T; comeca();
  }).catch(function () { document.documentElement.removeAttribute("data-tr"); }); // sem o dicionário a página fica em português
})();
