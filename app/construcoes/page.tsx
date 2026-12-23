"use client";
import { useGame, useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { Item, Res, RushButton } from "@/components/ui";
import { BUILD_DESC, BUILD_LABEL, KAGE_TITLES, age, buildCost, until } from "@/lib/kv";

const ORDER = ["torre", "casa", "fazenda", "serraria", "pedreira", "celeiro", "templo", "casa_cha", "academia", "campo_treino", "ferraria", "mercado", "hospital", "delegacia", "fonte_termal", "banco", "biblioteca", "torre_vigia", "dojo", "muralha"];

export default function Construcoes() {
  const { state, act } = useGame();
  const now = useNow();
  const s = state!;
  const v = s.village;
  const torre = s.buildings.torre?.level ?? 1;
  const builders = s.residents.filter((r) => r.status === "morador" && r.role === "civil" && r.job === "construtor" && age(r) >= 16).length;
  const busy = Object.values(s.buildings).filter((b) => b.building_until).length;

  return (
    <div>
      <h1 className="h1">Construções</h1>
      <p className="sub">Materiais regionais (ferro, sal, seda...) vêm do mercado, de expedições ou de coletores. Torre do Kage nível {torre} ({KAGE_TITLES[torre]}). Construtores: {builders} ({busy} em obra). Cada construtor toca uma obra; os livres aceleram. Com pergaminhos você termina a obra na hora (1 a cada 6 horas que faltam). Você tem <b className="text-amber-200">{v.scrolls}</b>.</p>
      {builders === 0 && <p className="panel mb-3 border-amber-800 bg-amber-950/30 text-sm">Coloque pelo menos um morador como <b>construtor</b> na aba Moradores.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {ORDER.map((k) => {
          const d = s.defs.buildings[k]; const b = s.buildings[k]; const lvl = b?.level ?? 0;
          const n = k === "casa" ? 1 : lvl + 1;
          const cost = buildCost(d, n);
          const im = k === "torre" ? Math.max(0, n - 2) : n;
          const itemCost = Object.entries(d.items ?? {}).map(([it, q]) => [it, q * (k === "torre" && it === "metal_condutor" ? Math.max(0, n - 3) : im)] as const).filter(([, q]) => q > 0);
          const locked = d.torre > torre;
          const max = lvl >= d.max, gate = !["torre", "casa"].includes(k) && torre < 6 && lvl + 1 > torre + 2 ? torre + 1 : 0;
          const building = b?.building_until;
          return (
            <div key={k} data-tut={`build-${k}`} className={`panel space-y-2 ${locked ? "opacity-50" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold">{BUILD_LABEL[k]}</div>
                  <div className="text-xs text-stone-500">{k === "casa" ? `${lvl} casa(s) · ${lvl * (s.config.house_capacity ?? 12)} vagas` : `nível ${lvl}/${d.max}`}</div>
                </div>
                {building && <span className="flex items-center gap-1 rounded-full bg-amber-950 px-2 py-0.5 text-xs text-amber-300"><Icon name="clock" size={13} />{until(building, now)}</span>}
              </div>
              <p className="text-xs text-stone-400">{BUILD_DESC[k]}</p>
              {locked ? <p className="text-xs text-stone-500">Precisa da Torre do Kage nível {d.torre}.</p> : max ? <p className="text-xs text-emerald-400">Nível máximo.</p> : gate && !building ? <p className="text-xs text-stone-500">O próximo nível precisa da Torre do Kage nível {gate}.</p> : (
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  {cost.wood > 0 && <Res k="wood" v={v.wood} need={cost.wood} />}
                  {cost.stone > 0 && <Res k="stone" v={v.stone} need={cost.stone} />}
                  {cost.ryo > 0 && <Res k="ryo" v={v.ryo} need={cost.ryo} />}
                  {itemCost.map(([it, q]) => <Item key={it} k={it} need={q} s={s} />)}
                  <span className="text-xs text-stone-500">~{(d.hours * n).toFixed(0)}h base</span>
                  {building ? <span className="ml-auto"><RushButton end={building} now={now} scrolls={v.scrolls} onClick={() => act("kv_build_now", { p_kind: k }, `${BUILD_LABEL[k]}: obra concluída!`)} /></span> : <button className="btn btn-sm ml-auto" disabled={builders === 0}
                    onClick={() => act("kv_build", { p_kind: k }, `Obra iniciada: ${BUILD_LABEL[k]}.`)}>
                    {k === "casa" ? "Construir" : lvl === 0 ? "Construir" : "Melhorar"}
                  </button>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
