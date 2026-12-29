"use client";
// Ficha de uma proposta de casamento entre vilas: os dois noivos, de que vila são, o que muda ao aceitar e o que pode sair nos filhos (mesmas contas de kv_birth).
import { TextoClas } from "./NomeCla";
import { Crest } from "./Crest";
import { PurityTag } from "./Clans";
import { GeneTag } from "./Genes";
import { useGame } from "./Game";
import { Icon } from "./Icon";
import { PoderTag } from "./Poderes";
import { useRpc } from "./useRpc";
import { Avatar, ClanTag, Modal, TierTag, Traits } from "./ui";
import { MUTATION, STAGES, childPurity, mixOf, mixes, stageOf, type Codex } from "@/lib/clans";
import { ATTRS, ATTR_COLOR, ATTR_SHORT, COUNTRIES, JOB_LABEL, TRAIT, facultyIds, fmt, roleLabel, type Clan, type Country, type Resident } from "@/lib/kv";

type Noivo = Resident & { father: string | null; mother: string | null; free: boolean; village: { id: string; name: string; country: Country } };
type Ficha = { id: number; incoming: boolean; dowry: number; kin: boolean; to: string; bonus: number; a?: Noivo; b?: Noivo };   // a = de quem propôs; b = quem se muda
type Saida = { p: number; t: string; clan?: Clan | null; kk?: string; cor: string; novo?: boolean };

function filhos(a: Noivo, b: Noivo, ca: Clan | null, cb: Clan | null, ja: Clan | null): Saida[] {
  if (ca && cb && ca.id === cb.id) {
    const pur = childPurity(a, b, ca.id);
    if (ca.kekkei) { const p = pur >= 80 ? 1 : 0.9; return [{ p, t: `Clã ${ca.name}`, clan: ca, kk: ca.kekkei, cor: ca.color }, { p: 1 - p, t: `Clã ${ca.name}, sem a habilidade`, clan: ca, cor: "#78716c" }]; }
    return [{ p: 1, t: `Clã ${ca.name}${pur >= 60 ? ", com a herança do clã desperta" : ""}`, clan: ca, cor: ca.color }];
  }
  if (ca && cb) {
    // o sangue mais mutado domina; 10% mutação, 30% as duas habilidades, 60% só o lado de um dos pais
    const da = ca.depth ?? 0, db = cb.depth ?? 0, pa = da > db ? 0.75 : da < db ? 0.25 : 0.5, ka = a.kekkei, kb = b.kekkei;
    const lado = (p: number, c: Clan, k: string | null): Saida => ({ p, t: `Clã ${c.name}${k ? "" : ", sem habilidade"}`, clan: c, kk: k ?? undefined, cor: c.color });
    const mut: Saida = ja ? { p: MUTATION, t: `Mutação: clã ${ja.name}`, clan: ja, kk: ja.kekkei ?? undefined, cor: "#e879f9", novo: true } : { p: MUTATION, t: "Mutação: clã novo", kk: "kekkei genkai da mistura dos dois", cor: "#e879f9", novo: true };
    if (ka && kb && ka !== kb) return [{ p: 0.3, t: `Clã ${ca.name} ou ${cb.name}, com as duas`, kk: `${ka} + ${kb}`, cor: "#38bdf8" }, lado(0.6 * pa, ca, ka), lado(0.6 * (1 - pa), cb, kb), mut];
    if (ka || kb) return [ka ? lado(0.3 + 0.6 * pa, ca, ka) : lado(0.3 + 0.6 * (1 - pa), cb, kb), ka ? lado(0.6 * (1 - pa), cb, kb) : lado(0.6 * pa, ca, ka), mut];
    return [lado(0.6 * pa + 0.3 * (1 - pa), ca, null), lado(0.6 * (1 - pa) + 0.3 * pa, cb, null), mut];
  }
  const c = ca ?? cb, k = a.kekkei ?? b.kekkei;
  if (!c) return [{ p: 1, t: "Sem clã", cor: "#78716c" }];
  return k ? [{ p: 0.4, t: `Clã ${c.name}`, clan: c, kk: k, cor: c.color }, { p: 0.6, t: `Clã ${c.name}, sem a habilidade`, clan: c, cor: "#78716c" }] : [{ p: 1, t: `Clã ${c.name}`, clan: c, cor: c.color }];
}

function Pessoa({ r, clan, minha }: { r: Noivo; clan: Clan | null; minha: boolean }) {
  return (
    <div data-noivo={r.id} className={`min-w-0 space-y-2.5 rounded-xl border p-3 ${minha ? "border-emerald-800 bg-emerald-950/20" : "border-sky-900 bg-sky-950/20"}`}>
      <div className={`flex items-center gap-1.5 text-xs font-bold ${minha ? "text-emerald-300" : "text-sky-300"}`}><Icon name="vila" size={13} /><span className="truncate">{minha ? `Da sua vila, ${r.village.name}` : `Da vila ${r.village.name}`}</span><span className="ml-auto shrink-0 font-normal text-stone-500">{COUNTRIES[r.village.country]?.name}</span></div>
      <div className="flex items-center gap-3"><Avatar r={r} clan={clan} size={60} country={r.village.country} />
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-1.5"><b className="text-lg leading-tight">{r.name}</b><TierTag r={r} /></div>
          <div className="text-xs text-stone-400">{Math.floor(r.age)} anos · {r.role === "civil" && r.job ? JOB_LABEL[r.job] ?? r.job : roleLabel(r)}</div><div className="text-xs text-stone-400">poder <b className="text-stone-200">{r.power}</b>{r.hp ? <> · HP <b className="text-stone-200">{r.hp}</b></> : null} · {r.generation}ª geração</div></div></div>
      <div className="flex items-start gap-2.5 rounded-lg bg-stone-950/70 p-2">{clan ? <Crest clan={clan} size={42} /> : null}
        <div className="min-w-0 flex-1 space-y-1"><div className="flex flex-wrap items-center gap-1"><ClanTag clan={clan} kekkei={r.kekkei} kekkei2={r.kekkei2} olho={r.olho} id={r.id} /><PoderTag r={r} /><PurityTag r={r} long /><GeneTag r={r} /></div>
          {clan && r.kekkei === clan.kekkei && clan.kekkei_desc && <p className="text-[11px] leading-snug text-stone-400">{clan.kekkei_desc}</p>}</div></div>
      <div className="grid grid-cols-6 gap-1">{ATTRS.map((k) => <div key={k} className="rounded-md bg-stone-900 py-0.5 text-center"><div className="text-[9px] text-stone-500">{ATTR_SHORT[k]}</div><div className="text-xs font-semibold tabular-nums" style={{ color: ATTR_COLOR[k] }}>{r[k]}</div></div>)}</div>
      {r.traits.length > 0 && <div className="flex flex-wrap gap-1"><Traits traits={r.traits} /></div>}
      {(r.father || r.mother) && <p className="text-[11px] text-stone-500">Filh{r.sex === "F" ? "a" : "o"} de {[r.father, r.mother].filter(Boolean).join(" e ")}.</p>}
    </div>
  );
}

export function PropostaFicha({ id, onClose, answer }: { id: number; onClose: () => void; answer: (ok: boolean) => Promise<unknown> }) {
  const { state } = useGame();
  const s = state!;
  const { data: f } = useRpc<Ficha>("kv_proposal_view", { p_id: id });
  const { data: codex } = useRpc<Codex>("kv_codex");
  const a = f?.a, b = f?.b, clan = (x: number | null) => s.clans.find((c) => c.id === x) ?? null;
  const go = (ok: boolean) => { onClose(); void answer(ok); };
  if (!f || !a || !b) return <Modal open wide onClose={onClose} title="Proposta de casamento"><p className="text-sm text-stone-500">{f ? "Um dos noivos não está mais entre nós." : "Carregando…"}</p></Modal>;

  const ca = clan(a.clan_id), cb = clan(b.clan_id), same = !!ca && ca.id === cb?.id, cross = !!ca && !!cb && !same, minha = f.incoming ? b : a, pur = same ? childPurity(a, b, ca!.id) : 0, st = STAGES[stageOf(pur)];
  const legend = [...a.traits, ...b.traits].includes("sangue_lendario"), ja = cross ? mixOf(ca!.id, cb!.id, s.clans) : null, out = filhos(a, b, ca, cb, ja).filter((x) => x.p > 0.001).sort((x, y) => y.p - x.p);
  const inb = f.kin ? Math.max(a.inbreeding, b.inbreeding) + 1 : 0, teto = Math.max(st.cap, legend ? 120 : 100);
  const faixa = (k: (typeof ATTRS)[number]) => [0.9, 1.15].map((m) => Math.min(teto, Math.round((((a[k] + b[k]) / 2) * m + f.bonus) * (legend ? 1.2 : 1))));
  const novas = cross && codex && !ja ? mixes(ca!.id, cb!.id, codex) : [], ess = (e: string) => codex?.essences.find((x) => x.id === e)?.name ?? e;
  const traits = [...new Set([...a.traits, ...b.traits])].filter((t) => ["prodigio", "abencoado", "fragil"].includes(t));
  const cargo = f.incoming && (s.village.director_id === b.id ? "dirige a sua Academia" : facultyIds(s.village).includes(b.id) ? "dá aula na sua Academia" : (s.teams ?? []).some((t) => t.leader_id === b.id || t.member_ids.includes(b.id)) ? "está em uma das suas equipes" : b.job ? `trabalha como ${(JOB_LABEL[b.job] ?? b.job).toLowerCase()}` : null);
  const Li = ({ i, c, children }: { i: string; c: string; children: React.ReactNode }) => <li className="flex gap-2"><span className={`mt-0.5 shrink-0 ${c}`}><Icon name={i} size={14} /></span><span>{children}</span></li>;

  return (
    <Modal open wide onClose={onClose} title={`${b.name} e ${a.name}`}>
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">{[minha, minha === a ? b : a].map((r) => <Pessoa key={r.id} r={r} clan={clan(r.clan_id)} minha={r === minha} />)}</div>

        <section className="rounded-xl border border-stone-800 bg-stone-900/50 p-3"><h3 className="mb-2 text-sm font-bold">{f.incoming ? "Se você aceitar" : `Se ${b.village.name} aceitar`}</h3>
          <ul className="space-y-1.5 text-sm text-stone-300">
            {f.incoming ? <Li i="alert" c="text-amber-300"><b className="text-amber-200">{b.name} sai da sua vila</b> e vai morar em {a.village.name} com {a.name}.{cargo && <> Hoje {b.sex === "F" ? "ela" : "ele"} {cargo}.</>}</Li>
              : <Li i="pop" c="text-emerald-300"><b className="text-emerald-200">{b.name} vem morar na sua vila</b> e se casa com {a.name}.</Li>}
            <Li i="casamentos" c="text-pink-300">Os filhos nascem em <b>{a.village.name}</b>{f.incoming ? " e são moradores de lá, não seus." : ": são seus moradores."}</Li>
            <Li i="ryo" c="text-yellow-300">{f.dowry > 0 ? (f.incoming ? <>Você recebe um dote de <b>{fmt(f.dowry)} ryō</b>.</> : <>O dote de <b>{fmt(f.dowry)} ryō</b> já foi separado. Se recusarem, ele volta.</>) : f.incoming ? "Sem dote: você não recebe nada em troca." : "Você não ofereceu dote."}</Li>
            <Li i="heart" c="text-red-300">Os noivos ficam bem mais felizes. Pais e irmãos de {b.name} que ficarem para trás ficam um pouco tristes.</Li>
          </ul></section>

        <section className="rounded-xl border border-stone-800 bg-stone-900/50 p-3"><h3 className="text-sm font-bold">Como podem ser os filhos</h3><p className="mb-2 text-[11px] text-stone-500">Chances de cada filho, sorteadas no nascimento.</p>
          <div className="space-y-2">{out.map((x) => <div key={x.t + (x.kk ?? "")} data-saida><div className="flex items-center gap-2 text-sm">{x.clan ? <Crest clan={x.clan} size={22} /> : <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full text-xs" style={{ background: x.cor + "33", color: x.cor }}>✦</span>}
            <span className="min-w-0 flex-1"><TextoClas t={x.t} />{x.kk && <span className="text-amber-200"> · ✦ {x.kk}</span>}</span><b className="tabular-nums">{Math.round(x.p * 100)}%</b></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-800"><div className="h-full rounded-full" style={{ width: `${x.p * 100}%`, background: x.cor }} /></div></div>)}</div>
          {ja && <p className="mt-3 rounded-lg border border-fuchsia-900/60 bg-fuchsia-950/20 p-2 text-xs text-fuchsia-100"><TextoClas t={`Esta mistura já criou o clã ${ja.name}: se houver mutação, a criança nasce dele.`} /></p>}
          {novas.length > 0 && <div className="mt-3 rounded-lg border border-fuchsia-900/60 bg-fuchsia-950/20 p-2"><div className="mb-1 text-xs font-bold text-fuchsia-200">Esta mistura ainda não foi descoberta. A primeira mutação cria um clã novo com uma destas essências:</div><div className="grid gap-1 text-xs sm:grid-cols-2">{novas.map((m) => <div key={m.k} className="flex gap-1.5"><b className="w-9 shrink-0 tabular-nums text-fuchsia-300">{Math.round(m.w * 100)}%</b><span>{ess(m.ea)} + {ess(m.eb)}</span></div>)}</div></div>}
          {same && <p className="mt-2 text-xs" style={{ color: st.color }}>Mesmo clã: filhos com {pur}% de pureza (linhagem {st.label.toLowerCase()}), nascem com até {st.cap} em cada atributo.</p>}
          <div className="mt-3 text-xs text-stone-400">Atributos ao nascer, do menor ao maior:</div>
          <div className="mt-1 grid grid-cols-3 gap-1 sm:grid-cols-6">{ATTRS.map((k) => { const [x, y] = faixa(k); return <div key={k} className="rounded-md bg-stone-950 py-1 text-center"><div className="text-[9px] text-stone-500">{ATTR_SHORT[k]}</div><div className="text-xs font-semibold tabular-nums" style={{ color: ATTR_COLOR[k] }}>{x} a {y}</div></div>; })}</div>
          {(ca || cb) && <p className="mt-1 text-[11px] text-stone-500">Kekkei genkai, sangue nobre e mutação ainda somam alguns pontos no nascimento.</p>}
          {legend && <p className="mt-2 text-xs text-amber-300">Sangue lendário: todo filho herda e nasce 20% mais forte.</p>}
          {traits.length > 0 && <p className="mt-1 text-xs text-stone-400">30% de herdar cada traço: {traits.map((t) => TRAIT[t]?.label ?? t).join(", ")}.</p>}
          {f.kin ? <p className="mt-2 rounded-lg bg-red-950/50 p-2 text-xs text-red-200">Atenção: os dois são parentes próximos.{inb >= 2 ? ` Cada filho tem ${Math.min(100, 12 * inb)}% de chance de nascer frágil ou doente.` : " Se os filhos também casarem entre parentes, os netos podem nascer frágeis ou doentes."}</p> : <p className="mt-2 text-xs text-emerald-300">Sem parentesco próximo entre os dois.</p>}
        </section>

        {(!a.free || !b.free) && <p className="text-sm text-red-300">{!a.free ? a.name : b.name} não está mais disponível para casar.</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-stone-800 pt-3">{f.incoming ? <><button className="btn-ghost btn-sm" onClick={() => go(false)}>Recusar</button><button className="btn btn-sm" disabled={!a.free || !b.free} onClick={() => go(true)}>Aceitar casamento</button></> : <span className="mr-auto text-xs text-stone-500">Aguardando a resposta de {b.village.name}.</span>}</div>
      </div>
    </Modal>
  );
}
