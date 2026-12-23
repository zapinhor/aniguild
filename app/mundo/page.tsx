"use client";
import { useNow } from "@/components/Game";
import { Icon } from "@/components/Icon";
import { useRpc } from "@/components/useRpc";
import { ago } from "@/lib/kv";

type F = { id: number; at: string; kind: string; text: string };
const KIND: Record<string, [string, string]> = { sabio: ["sabio", "text-amber-300"],
  lendario: ["lendario", "text-amber-300"], guerra: ["guerra", "text-red-300"], exame: ["scroll", "text-emerald-300"], temporada: ["ranking", "text-fuchsia-300"],
  alianca: ["diplomacia", "text-sky-300"], golpe: ["crown", "text-red-400"], conquista: ["mapa", "text-yellow-300"], obrapais: ["obrapais", "text-orange-300"],
};

export default function Mundo() {
  const now = useNow();
  const { data } = useRpc<F[]>("kv_feed_list", undefined, 30000);
  return (
    <div>
      <h1 className="h1">Notícias do mundo</h1>
      <p className="sub">O que acontece entre as vilas: lendários avistados, guerras, exames, golpes e fim de temporada.</p>
      {!data ? <p className="text-stone-500">Carregando…</p> : data.length === 0 ? <p className="text-sm text-stone-500">Tudo calmo por enquanto.</p> : (
        <ul className="space-y-2">
          {data.map((f) => {
            const [ic, c] = KIND[f.kind] ?? ["feed", "text-stone-300"];
            return (
              <li key={f.id} className="panel flex gap-3 p-3 text-sm">
                <span className={c}><Icon name={ic} /></span>
                <span className="flex-1">{f.text}</span>
                <span className="shrink-0 text-[11px] text-stone-600">{ago(f.at, now)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
