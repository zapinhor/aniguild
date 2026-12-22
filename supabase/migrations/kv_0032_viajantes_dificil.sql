-- Viajantes do anime mais raros, com chance fixa por nível (antes: 35%, e os fortes ficavam mais fáceis conforme os fracos acabavam).
delete from kv_config where key = 'figurante_chance';
insert into kv_config(key, value, note) values
  ('trav_deus', 0.01, 'viajante: % de Deus shinobi'), ('trav_kage', 0.09, 'viajante: % de Nível Kage'), ('trav_elite', 0.5, 'viajante: % de Elite'), ('trav_anime', 4.4, 'viajante: % de personagem comum do anime')
on conflict (key) do update set value = excluded.value, note = excluded.note;
create or replace function kv_traveler_level(p numeric) returns int language sql stable set search_path to 'public' as $$
  select case when p < kv_cfg('trav_deus') then 5 when p < kv_cfg('trav_deus') + kv_cfg('trav_kage') then 4 when p < kv_cfg('trav_deus') + kv_cfg('trav_kage') + kv_cfg('trav_elite') then 3
    when p < kv_cfg('trav_deus') + kv_cfg('trav_kage') + kv_cfg('trav_elite') + kv_cfg('trav_anime') then 2 else 0 end $$;
revoke all on function kv_traveler_level(numeric) from public, anon, authenticated;
do $do$ declare d text; a text := 'random() < kv_cfg(''figurante_chance'')'; b text := 'where not k.is_legend and k.blocked is null'; e text := 'spread int := 31;'; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kv_new_stranger' and pronamespace = 'public'::regnamespace;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 or (length(d) - length(replace(d, b, ''))) / length(b) <> 1 or (length(d) - length(replace(d, e, ''))) / length(e) <> 1 then raise exception 'kv_new_stranger mudou'; end if;
  execute replace(replace(replace(d, e, e || ' lv int := kv_traveler_level((random() * 100)::numeric);'), a, 'lv >= 2'), b, b || ' and k.tier between (case when lv = 2 then 1 else lv end) and lv');
end $do$;
