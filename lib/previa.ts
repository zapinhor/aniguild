// Prévia do passe, dos cosméticos e do apoio antes de irem ao ar (site em /previa/, só para a vila de NEXT_PUBLIC_PREVIA).
// As leituras vêm do jogo de verdade. O que é novo fica só neste navegador, e qualquer outra ação é recusada: a vila não muda.
// Sai do projeto quando o passe for publicado.
import dados from "./previa.json";
import type { Apoio, Cartao, DadosCartao, Pedido, Pessoa } from "./apoio";
import { limiteFotos } from "./fotos";
import type { GameState, KageLook } from "./kv";
import { SKINS, type Passe, type Rec } from "./passe";
import type { Cos } from "./premios";

type Fx = { c?: string; k?: string; cg?: string; kg?: string };
type Meia = { id: number | null; at: string | null };
type P = { pt: number; pago: boolean; ap: boolean; g: number[]; p: number[]; tem: string[]; t1: number; t2: number; cos: Cos | null; clas: Record<number, Fx>; skins: Record<string, string>; avatar: string | null; kur: Partial<Record<"yin" | "yang", Meia>>; look: KageLook | null; semFoto: number[]; cartao: { d: DadosCartao; foto: string | null } | null; pedidos: Pedido[]; gifs: Record<string, string> };
type Servidor = <T>(fn: string, a?: Record<string, unknown>) => Promise<T>;
const NIVEIS = dados.niveis as unknown as [number, "g" | "p", Rec[]][], SEMANA = dados.semana as Record<string, { name: string; need: number; href: string; icon: string }>, METADE = 75, CHAVE = "kv-previa";
const nivel = (pt: number) => (pt < 10000 ? Math.floor(pt / 100) : Math.min(125, 100 + Math.floor((pt - 10000) / 160)));
const pontosDe = (lv: number) => (lv < 100 ? lv * 100 : 10000 + (lv - 100) * 160);
const erro = (m: string): never => { throw new Error(m); };

function entrega(x: P, t: "g" | "p", n: number, l: Rec[]) {
  for (const r of l) {
    if (r.k === "cos" && !x.tem.includes(r.c!)) x.tem.push(r.c!);
    else if (r.k === "skin") { if (r.t === 1) x.t1++; else x.t2++; } else if (r.k === "kurama") x.kur[r.c as "yin" | "yang"] ??= { id: null, at: null };
  }
  x[t].push(n);
}
/** Começa no nível máximo, com tudo até o 100 já no guarda-roupa e o resto para pegar. */
function novo(): P {
  const x: P = { pt: pontosDe(125), pago: true, ap: true, g: [], p: [], tem: [], t1: 0, t2: 0, cos: null, clas: {}, skins: {}, avatar: null, kur: {}, look: null, semFoto: [], cartao: null, pedidos: [], gifs: {} };
  for (const [n, t, l] of NIVEIS) if (n <= 100) entrega(x, t, n, l);
  return x;
}
let x: P = (() => { try { const v = JSON.parse(localStorage.getItem(CHAVE) ?? "null"); return v ? { ...novo(), ...v } : novo(); } catch { return novo(); } })();
let base: GameState | null = null;
const guarda = () => { try { localStorage.setItem(CHAVE, JSON.stringify(x)); } catch { try { localStorage.setItem(CHAVE, JSON.stringify({ ...x, gifs: {}, pedidos: [], cartao: null })); } catch { /* sem espaço: vale até fechar a aba */ } } };

/* ===== o que a barra da prévia muda ===== */
export const agora = () => ({ lv: nivel(x.pt), pago: x.pago, ap: x.ap });
export function muda(m: { lv?: number; pago?: boolean; ap?: boolean; zera?: boolean }) {
  if (m.zera) x = novo();
  if (m.lv !== undefined) { x.pt = pontosDe(m.lv); x.g = x.g.filter((n) => n <= m.lv!); x.p = x.p.filter((n) => n <= m.lv!); }
  if (m.pago !== undefined) { x.pago = m.pago; if (!m.pago) x.p = []; }
  if (m.ap !== undefined) x.ap = m.ap;
  guarda();
}

/* ===== a vila de verdade com os cosméticos por cima ===== */
const cos = (): Cos | null => { const d = x.cos ?? base?.village.cos ?? null; if (x.ap) return { ...d, ap: 1 }; if (!d) return null; const { nm: _n, bv: _b, fv: _f, ap: _a, ...r } = d; return r; };
const raposa = (id: number) => (["yin", "yang"] as const).reduce((s, m) => s + (x.kur[m]?.id === id ? METADE / 100 : 0), 0);
const monte = () => { const k = base?.residents.find((r) => r.is_kage); return k ? [{ id: k.id, n: k.name, s: k.sex, l: x.look ?? k.look ?? null, i: k.image ?? null }] : []; };
const marca = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return `p${h}`; };
/** Confere se é a vila convidada (nulo = não é) e devolve o estado do jogo já com a prévia. */
export async function veste(s: GameState): Promise<GameState | null> {
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s.village.id)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (h !== process.env.NEXT_PUBLIC_PREVIA) return null;
  base = s; const c = cos(), lv = nivel(x.pt), falta = NIVEIS.filter(([n, t]) => n <= lv && (t === "g" ? !x.g.includes(n) : x.pago && !x.p.includes(n))).length;
  return { ...s, config: { ...s.config, fotos_genericos: 5, fotos_apoio: 10, apoio_tempo: 0.8 },
    village: { ...s.village, cos: c, monte: c?.mo ? monte() : null, avatar: x.avatar ? `/arte/skins/${x.avatar}.webp` : s.village.avatar },
    residents: s.residents.map((r) => { const f = raposa(r.id); return f || (r.is_kage && x.look) ? { ...r, ...(f ? { raposa: f, power: Math.round(r.power * (1 + f)) } : {}), ...(r.is_kage && x.look ? { look: x.look } : {}) } : r; }),
    clans: s.clans.map((k) => (x.clas[k.id] ? { ...k, fx: x.clas[k.id] } : k)),
    passe: { s: 1, lv, pt: x.pt, pago: x.pago, n: falta }, apoio: { on: x.ap, ...(x.ap ? { ate: ate() } : {}), v: marca(`${x.ap}${c?.nm}`) } };
}
const ate = () => new Date(Math.ceil(Date.now() / 864e5) * 864e5 + 30 * 864e5).toISOString();
/** Nas outras telas (ranking, mapa, exame), a logo da sua vila aparece com os cosméticos da prévia. */
function vesteLogo(o: unknown): void {
  if (Array.isArray(o)) return o.forEach(vesteLogo);
  if (!o || typeof o !== "object") return;
  const v = o as Record<string, unknown>; if (v.id === base?.village.id && "crest" in v) v.cos = cos();
  for (const k in v) if (v[k] && typeof v[k] === "object") vesteLogo(v[k]);
}

/* ===== respostas do que ainda não existe no servidor ===== */
const eu = () => base ?? erro("Carregando a sua vila. Tente de novo.");
const tem = (c: string) => x.tem.includes(c) || erro("Você ainda não tem esse cosmético.");
function passe(): Passe {
  const s = eu(), lv = nivel(x.pt), seg = new Date(Date.now() - 108e5), dia = (seg.getUTCDay() + 6) % 7, fim = new Date(Date.UTC(seg.getUTCFullYear(), seg.getUTCMonth(), seg.getUTCDate() - dia + 7, 3)), parte = [1, 0.5, 0.25, 1, 0, 0.6, 0];
  const meia = (m: "yin" | "yang") => ({ n: x.kur[m] ? 1 : 0, meu: !!x.kur[m], id: x.kur[m]?.id ?? null, at: x.kur[m]?.at ?? null });
  return { s: 1, fim: "2027-04-01T03:00:00Z", pontos: x.pt, lv, pago: x.pago, g: x.g, p: x.p, niveis: NIVEIS,
    semana: ["missao", "metas", "expedicao", "obra", "raid", "pedido", "kage"].map((code, i) => ({ ...SEMANA[code], code, done: Math.floor(SEMANA[code].need * parte[i]), ok: parte[i] === 1 })), semana_fim: fim.toISOString(), valor: { meta: 30, desafio: 60 },
    tem: x.tem, escolhas: [x.t1, x.t2], skins: x.skins, avatar: { char: x.avatar ? SKINS[x.avatar][0] : 0, skin: x.avatar, img: s.village.avatar ?? null }, monte: monte(), kurama: { yin: meia("yin"), yang: meia("yang") }, metade: METADE };
}
const apoio = (): Apoio => { const s = eu(); return { on: x.ap, ...(x.ap ? { ate: ate() } : {}), fotos: limiteFotos(s).n, fotos_max: x.ap ? 10 : 5, conv: 0, convites: 0, cartao: !!x.cartao, pedidos: x.pedidos.map((p) => ({ ...p, nome: s.residents.find((r) => r.id === p.r)?.name })) }; };
const pessoa = (id?: number) => { const r = id ? base?.residents.find((k) => k.id === id) : null; return r ? { ...r, look: r.is_kage ? x.look ?? r.look : r.look } as unknown as Pessoa : null; };
type VR = { id: string } & Record<string, unknown>;
async function cartao(a: Record<string, unknown>, srv: Servidor): Promise<Cartao | null> {
  const s = eu(), v = s.village; if (a.p_village !== v.id) return null;
  const l = await srv<{ villages: VR[] }>("kv_rankings").then((r) => r.villages, () => [] as VR[]), soma = (o: unknown, i?: number) => Object.values((o ?? {}) as Record<string, unknown>).reduce<number>((t, n) => t + Number(i === undefined ? n : (n as number[])[i]), 0);
  const conta: Record<string, (k: VR) => number> = { prestigio: (k) => +k.prestige!, aprovacao: (k) => +k.approval!, moradores: (k) => +k.pop!, ryo: (k) => +k.ryo!, nascimentos: (k) => +k.births!, fortes: (k) => +k.strong!, kage: (k) => +k.kage_pw!, chunins: (k) => +k.chunin!, jounins: (k) => +k.jonin!, missoes: (k) => soma(k.missions, 0), expedicoes: (k) => +((k.exped as number[]) ?? [0])[0], negocios: (k) => soma(k.deals), clas: (k) => +k.clans!, anime: (k) => +k.anime!, lendarios: (k) => +k.legends! };
  const ranks: Record<string, [number, number, number]> = {}, minha = l.find((k) => k.id === v.id);
  if (minha) for (const [c, f] of Object.entries(conta)) { const n = f(minha), q = l.map(f).filter((y) => y > 0); if (n > 0) ranks[c] = [1 + q.filter((y) => y > n).length, q.length, n]; }
  const g = s.residents.filter((r) => r.status === "morador"), nin = g.filter((r) => r.role === "ninja" && r.rank >= 0), forca = nin.map((r) => r.power).sort((p, q) => q - p).slice(0, 10).reduce((p, q) => p + q, 0), d = x.cartao?.d ?? {}, kage = g.find((r) => r.is_kage);
  const nums: Record<string, number> = { moradores: g.length, ninjas: nin.length, lendarios: g.filter((r) => r.is_legend).length, anime: g.filter((r) => r.char_id != null).length, felicidade: Math.round(g.reduce((t, r) => t + r.happiness, 0) / Math.max(1, g.length)), forca: Math.round(forca), prestigio: v.prestige, aprovacao: Math.round(v.approval), idade: Math.floor((Date.now() - new Date(v.created_at).getTime()) / 864e5), nascimentos: v.record?.births ?? 0, geracoes: Math.max(1, ...g.map((r) => r.generation)), tempo: 0, clas: s.clans.filter((k) => k.mine && k.custom).length };
  if (minha) { nums.missoes = conta.missoes(minha); nums.expedicoes = conta.expedicoes(minha); }
  return { id: v.id, name: v.name, country: v.country, kage: kage?.name ?? null, flag: { id: v.id, crest: v.crest, color: v.color, art_at: v.art_at, cos: cos() }, avatar: x.avatar ? `/arte/skins/${x.avatar}.webp` : v.avatar, torre: s.buildings.torre?.level, alianca: v.alliance ?? null, data: d, photo: x.cartao?.foto ?? null, nums, ranks, meu: true, ninja: pessoa(d.n), capa: (d.ci ?? []).map(pessoa).filter(Boolean) as Pessoa[], titulos: x.tem.filter((c) => c.startsWith("titulo:")).map((c) => c.slice(7)) } as unknown as Cartao;
}
type A = Record<string, unknown>;
const NOVAS: Record<string, (a: A, srv: Servidor) => unknown> = {
  kv_passe: passe, kv_apoio_tela: apoio, kv_cartao: cartao,
  kv_selos: () => (x.ap && base ? [{ i: base.village.id, n: base.village.name, e: cos()?.nm }] : []),
  kv_anims: (a) => Object.fromEntries((a.p_ids as string[]).filter((i) => x.gifs[i]).map((i) => [i, x.gifs[i]])),
  kv_pass_claim: (a) => {
    const lv = nivel(x.pt), l = NIVEIS.filter(([n, t]) => n <= lv && (t === "g" ? !x.g.includes(n) : x.pago && !x.p.includes(n)) && (a.p_level == null || (a.p_level === n && a.p_track === t)));
    if (!l.length) erro("Nada para pegar agora."); l.forEach(([n, t, r]) => entrega(x, t, n, r)); return { n: l.length, l: l.flatMap((k) => k[2]) };
  },
  kv_wear: (a) => {
    const t = a.p_slot as string, c = a.p_code as string | null, v = c?.slice(c.indexOf(":") + 1); if (c) tem(c);
    if (t === "c" || t === "k") { const { [t]: _v, ...r } = x.clas[a.p_clan as number] ?? {}; return (x.clas[a.p_clan as number] = { ...r, ...(v ? { [t]: v } : {}) }); }
    const d = { ...(x.cos ?? base?.village.cos) } as Record<string, unknown>, fora = { ti: "t", ml: "m", fu: "f" }[t]; delete d[t]; if (v) { d[t] = v; if (fora) delete d[fora]; }
    return (x.cos = d as Cos);
  },
  kv_apoio_usa: (a) => { if (!x.ap) erro("Isso é para quem apoia o jogo."); const { [a.p_slot as "nm"]: _v, ...r } = (x.cos ?? base?.village.cos ?? {}) as Cos; x.cos = { ...r, ...(a.p_code ? { [a.p_slot as string]: a.p_code } : {}) }; return cos(); },
  kv_anim_set: (a) => {
    const k = a.p_kind as string, ch = ({ cla: "cg", kekkei: "kg", vila: "gv", perfil: "gp" } as const)[k as "cla"]; tem(`gif:${k}`); const ver = a.p_img ? `previa${Date.now()}` : null; if (ver) x.gifs[ver] = a.p_img as string;
    if (k === "cla" || k === "kekkei") { const { [ch]: v, ...r } = (x.clas[a.p_clan as number] ?? {}) as Record<string, string>; delete x.gifs[v]; return (x.clas[a.p_clan as number] = { ...r, ...(ver ? { [ch]: ver } : {}) }); }
    const { [ch]: v, ...r } = { ...(x.cos ?? base?.village.cos) } as Record<string, unknown>; delete x.gifs[v as string]; return (x.cos = { ...r, ...(ver ? { [ch]: ver } : {}) } as Cos);
  },
  kv_skin_unlock: (a) => { const c = a.p_code as string, t = SKINS[c]?.[2]; if ((t === 1 ? x.t1 : x.t2) < 1) erro("Você não tem essa escolha de skin."); if (t === 1) x.t1--; else x.t2--; x.tem.push(`skin:${c}`); return { s1: x.t1, s2: x.t2 }; },
  kv_skin_set: (a) => { if (a.p_code) { tem(`skin:${a.p_code}`); x.skins[String(a.p_resident)] = a.p_code as string; } else delete x.skins[String(a.p_resident)]; return true; },
  kv_avatar_skin: (a) => { tem(`skin:${a.p_code}`); x.avatar = a.p_code as string; return true; },
  kv_kurama_fits: () => { const s = eu(), t = Date.now(), depois = (d?: string | null) => !!d && new Date(d).getTime() > t; return s.residents.filter((r) => r.status === "morador" && r.role === "ninja" && r.rank >= 0).map((r) => ({ id: r.id, why: r.jin ? "já guarda uma besta" : r.age < 12 ? "tem menos de 12 anos" : r.loan_from ? "está emprestado" : depois(r.busy_until) ? "está fora da vila ou ocupado" : depois(r.injured_until) ? "está ferido" : null })); },
  kv_kurama_seal: (a) => { const m = x.kur[a.p_half as "yin"] ?? erro("Você ainda não tem essa metade de Kurama."); m.id = a.p_resident as number; m.at = new Date().toISOString(); return { id: m.id }; },
  kv_kage_look: (a) => { x.look = (a.p_look as KageLook | null) ?? null; return x.look ?? {}; },
  kv_resident_photo_send: (a) => { if (a.p_photo) erro(NADA); x.semFoto.push(a.p_id as number); return { ver: null }; },
  kv_cartao_save: (a) => { if (!x.ap) erro("O cartão de visitas é para quem apoia o jogo."); x.cartao = { d: a.p_data as DadosCartao, foto: a.p_photo === null ? x.cartao?.foto ?? null : (a.p_photo as string) || null }; return x.cartao.d; },
  kv_img_ask: (a) => { if (!x.ap) erro("Isso é para quem apoia o jogo."); x.pedidos = [{ id: Date.now(), r: a.p_resident as number, photo: a.p_photo as string, status: "espera" as const, at: new Date().toISOString() }, ...x.pedidos.filter((p) => p.r !== a.p_resident)].slice(0, 5); return apoio(); },
  kv_img_cancel: (a) => { x.pedidos = x.pedidos.filter((p) => p.id !== a.p_ask); return apoio(); },
  kv_loja_tela: () => {
    const l = (centavos: number, renova?: number) => ({ centavos, renova, link: "#" });
    return { itens: { apoio: l(1500, 1500), ...(x.pago ? {} : { passe: l(1000), ...(x.ap ? {} : { pacote: l(1990, 1190), pacote_pix: l(1990, 1190) }) }), apoio_pix: l(1500) }, pagos: [] };
  },
  kv_previa_compra: (a) => { const i = a.p_item as string; if (i === "passe" || i.startsWith("pacote")) x.pago = true; if (i !== "passe") x.ap = true; return true; },
};
const NADA = "Isto é só uma prévia: nada muda na sua vila. Para jogar, saia da prévia.";
/** Leituras que vão ao jogo de verdade. O que não está aqui nem em NOVAS é recusado. */
const LE = new Set(("kv_state kv_photo_index kv_resident_photos kv_resident_photos_big kv_resident_album kv_clan_logos kv_clan_poderes kv_village_logos kv_ancestors kv_auction_house kv_beasts kv_bets_view kv_brew_view kv_canon_family kv_cashflow kv_characters_list kv_clan_page kv_clan_people kv_codex kv_council_info kv_diplomacy kv_exam kv_feed_list kv_forja kv_goals kv_grande_guerra kv_guard kv_hosp_options kv_hosp_panel kv_hospital kv_inv_targets kv_invasoes kv_jin kv_jonin kv_jonin_ext_view kv_legends_info " +
  "kv_map kv_my_codes kv_my_invite kv_my_kage kv_negocios kv_obra kv_pact_ask_hint kv_people kv_profile kv_proposal_view kv_raid kv_raid_kit kv_raid_who kv_raid_now kv_ranking kv_rankings kv_relic_deals kv_reserva kv_sage kv_summon_odds kv_temporada kv_terras kv_threat kv_trade kv_war kv_world_ops kv_visit kv_reports kv_resident kv_away kv_market_live kv_eye_info kv_chat_news kv_chat_list kv_family kv_avisos kv_report kv_team_report kv_places kv_push_status").split(" "));
export async function chama(fn: string, a: A, srv: Servidor): Promise<unknown> {
  if (NOVAS[fn]) { const r = await NOVAS[fn](a, srv); guarda(); return structuredClone(r); }
  if (!LE.has(fn)) erro(NADA);
  const r = await srv<Record<string, unknown> | null>(fn, a); if (!r || fn === "kv_state") return r;
  if (fn === "kv_photo_index" && r.f) { const f = { ...(r.f as Record<string, string>) }; x.semFoto.forEach((i) => delete f[i]); for (const [i, c] of Object.entries(x.skins)) f[i] = `s:${c}`; return { ...r, f }; }
  if (fn === "kv_profile" && x.avatar) return { ...r, image: `/arte/skins/${x.avatar}.webp` };
  if (fn === "kv_visit" && r.id === base?.village.id) { r.monte = cos()?.mo ? monte() : null; r.cartao = x.ap && !!x.cartao; if (x.avatar) r.avatar = `/arte/skins/${x.avatar}.webp`; }
  vesteLogo(r); return r;
}
