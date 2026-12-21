"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { Character, Owned } from "./game";

type Row = { level: number; shards: number; character: Character };

/** Coleção e time do jogador logado (ou de outro jogador, se passar o id). */
export function useOwned(userId?: string) {
  const [owned, setOwned] = useState<Owned[]>([]);
  const [team, setTeam] = useState<number[]>([]);
  const [busyIds, setBusyIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const sb = supabase();
    const uid = userId ?? (await sb.auth.getSession()).data.session?.user.id;
    if (!uid) return;
    const [c, t, e] = await Promise.all([
      sb.from("user_characters").select("level,shards,character:characters(*)").eq("user_id", uid),
      sb.from("team_slots").select("slot,character_id").eq("user_id", uid).order("slot"),
      sb.from("expeditions").select("character_ids").eq("user_id", uid).is("claimed_at", null),
    ]);
    const rows = (c.data as unknown as Row[]) ?? [];
    setOwned(rows.map((r) => ({ ...r.character, level: r.level, shards: r.shards }))
      .sort((a, b) => b.base_power * b.level - a.base_power * a.level || a.name.localeCompare(b.name)));
    setTeam(((t.data as { character_id: number }[]) ?? []).map((x) => x.character_id));
    setBusyIds(((e.data as { character_ids: number[] }[]) ?? []).flatMap((x) => x.character_ids));
    setLoading(false);
  }, [userId]);

  useEffect(() => { load(); }, [load]);
  return { owned, team, busyIds, loading, reload: load };
}
