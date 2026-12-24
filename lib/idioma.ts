// Idioma do jogo. O código e o banco escrevem em português; em inglês, public/i18n/motor.js troca cada texto na tela.
export type Lingua = "pt" | "en";
declare global { interface Window { kvT?: (t: string) => string; kvNomes?: (json: string) => void; kvLigar?: () => void } }
/** Decidido antes de a página abrir (INICIO, em app/layout.tsx): escolha salva ou idioma do navegador. */
export const EN = typeof document !== "undefined" && document.documentElement.lang === "en";
/** Para datas e horas. Os números saem sempre em "pt-BR" e o motor troca ponto e vírgula. */
export const LOC = EN ? "en-US" : "pt-BR";
/** Para textos que não passam pela tela normal (desenho das lutas, compartilhar). */
export const T = (t: string) => (EN && typeof window !== "undefined" && window.kvT ? window.kvT(t) : t);
/** Guarda a escolha e abre a mesma tela no outro idioma. */
export function trocar(l: Lingua) {
  const u = new URL(location.href); u.searchParams.delete("lang");
  try { localStorage.setItem("kv-lang", l); } catch { u.searchParams.set("lang", l); }
  history.replaceState(null, "", u.href); location.reload();
}
/** Roda no <head>, antes da tela: escolhe o idioma e, em inglês, já busca o motor e esconde o português até a troca. */
export const inicio = (base: string, v: string) => `(function(){try{var d=document.documentElement,q=/[?&]lang=(en|pt)\\b/.exec(location.search),s=null;try{if(q)localStorage.setItem("kv-lang",q[1]);s=localStorage.getItem("kv-lang")}catch(e){}if(q)s=q[1];
var n=(navigator.languages&&navigator.languages[0])||navigator.language||"pt",en=s?s==="en":!/^pt/i.test(n);d.lang=en?"en":"pt-BR";if(!en)return;
d.setAttribute("data-tr","");setTimeout(function(){d.removeAttribute("data-tr")},6000);window.kvDic="${base}/i18n/en.json?v=${v}";
["motor","pagina"].forEach(function(f){var x=document.createElement("script");x.src="${base}/i18n/"+f+".js?v=${v}";x.async=false;document.head.appendChild(x)})}catch(e){}})()`;
