-- Catálogo passa a vir da AniList (a Jikan não responde a partir dos servidores do Supabase).
-- Os favoritos da AniList são ~4x menores que os do MAL, então os cortes de raridade foram ajustados.
-- characters.id / anime_id agora são ids da AniList.
create or replace function public.rarity_for(fav integer) returns text
language sql immutable as $$
  select case when fav >= 10000 then 'L' when fav >= 2500 then 'E' when fav >= 500 then 'R' else 'C' end
$$;
