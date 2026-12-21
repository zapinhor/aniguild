"use client";
import { useEffect, useState } from "react";
import { useGame } from "@/components/GameProvider";
import { rpc } from "@/lib/supabase";
import { fmt } from "@/lib/game";
import { Icon, Stat } from "@/components/Icon";

type Row = { username: string; guild_tag: string | null; team_power: number; collection: number };

export default function Ranking() {
  const { state } = useGame();
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => { rpc<Row[]>("leaderboard", { p_limit: 50 }).then(setRows).catch(() => {}); }, []);

  return (
    <div>
      <h1 className="h1">Ranking</h1>
      <p className="sub">Os times mais fortes do servidor.</p>
      <div className="panel overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-400">
            <tr><th className="p-3">#</th><th>Jogador</th><th>Guilda</th><th className="text-right">Coleção</th><th className="p-3 text-right">Poder</th></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.username} className={`border-t border-zinc-800 ${r.username === state?.username ? "bg-fuchsia-600/15" : ""}`}>
                <td className="p-3">{i < 3 ? <Icon name="medalha" size={20} label={`${i + 1}º lugar`} className={["text-amber-300", "text-zinc-300", "text-orange-300"][i]} /> : i + 1}</td>
                <td className="font-semibold">{r.username}</td>
                <td className="text-zinc-400">{r.guild_tag ? `[${r.guild_tag}]` : "—"}</td>
                <td className="text-right">{fmt(r.collection)}</td>
                <td className="p-3 text-right font-bold"><Stat icon="poder">{fmt(r.team_power)}</Stat></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
