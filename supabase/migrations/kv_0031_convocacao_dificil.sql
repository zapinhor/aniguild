-- Rodada 13: convocação mais difícil. A chance de cada nível agora é fixa: antes, quanto menos personagens fracos sobravam no mundo, mais fácil ficava tirar um forte.
insert into kv_config(key, value, note) values
  ('drop_deus', 0.02, 'convocação: % de Deus shinobi'), ('drop_kage', 0.3, 'convocação: % de Nível Kage'), ('drop_elite', 2, 'convocação: % de Elite'),
  ('drop_anime', 8, 'convocação: % de personagem comum do anime'), ('drop_raro', 8, 'convocação: % de Prodígio raro')
on conflict (key) do update set value = excluded.value, note = excluded.note;

drop function if exists kv_known_resident(uuid, integer);
create or replace function kv_known_resident(v uuid, p_top integer default 120, p_min integer default 1, p_max integer default 5) returns bigint language plpgsql as $function$
declare ch kv_characters; rid bigint;
begin
  select * into ch from (select * from kv_characters k where not k.is_legend and k.blocked is null and k.tier between p_min and p_max
      and not exists (select 1 from kv_residents r where r.char_id = k.id and r.status in ('morador','viajante','capturado') and not exists (select 1 from kv_villages m where m.id = r.village_id and m.master))
      order by k.favourites desc nulls last limit p_top) t order by -ln(1 - random()) / kv_tier_weight(tier) limit 1;
  if ch.id is null then return null; end if;
  rid := kv_new_stranger(v, 'morador', 17 + floor(random() * 14), ch.clan_id, case when ch.gender = 'Female' then 'F' else 'M' end);
  update kv_residents set name = ch.name, char_id = ch.id, image = ch.image, role = 'ninja', arrived_at = now(),
    atk = least(100, atk + 25), def = least(100, def + 25), chakra = least(100, chakra + 25), intel = least(100, intel + 25),
    speed = least(100, speed + 25), charisma = least(100, charisma + 25),
    traits = array(select t from unnest(traits) t where t not in ('preguicoso','doente','fraco'))
  where id = rid;
  return rid;
end $function$;

-- nível sorteado: 5 deus, 4 kage, 3 elite, 2 personagem comum do anime, 1 prodígio raro, 0 ninja habilidoso
create or replace function kv_summon_level(p numeric) returns int language sql stable set search_path to 'public' as $$
  select case when p < kv_cfg('drop_deus') then 5 when p < kv_cfg('drop_deus') + kv_cfg('drop_kage') then 4 when p < kv_cfg('drop_deus') + kv_cfg('drop_kage') + kv_cfg('drop_elite') then 3
    when p < kv_cfg('drop_deus') + kv_cfg('drop_kage') + kv_cfg('drop_elite') + kv_cfg('drop_anime') then 2
    when p < kv_cfg('drop_deus') + kv_cfg('drop_kage') + kv_cfg('drop_elite') + kv_cfg('drop_anime') + kv_cfg('drop_raro') then 1 else 0 end $$;

do $do$ declare d text; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kv_summon' and pronamespace = 'public'::regnamespace;
  if position('roll numeric := random()' in d) = 0 or position('if roll < 0.35 then' in d) = 0 or position('kv_known_resident(v.id, 200)' in d) = 0 or position('when roll > 0.9 then' in d) = 0 then raise exception 'kv_summon mudou'; end if;
  d := replace(d, 'roll numeric := random()', 'roll int := kv_summon_level((random() * 100)::numeric)');
  d := replace(d, 'if roll < 0.35 then', 'if roll >= 2 then');
  d := replace(d, 'kv_known_resident(v.id, 200)', 'kv_known_resident(v.id, 1000, case when roll = 2 then 1 else roll end, roll)');
  -- sem ninguém livre nesse nível, vem um prodígio
  d := replace(d, 'when roll > 0.9 then', 'when roll >= 1 then');
  execute d;
end $do$;

create or replace function kv_summon_odds() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform kv_require_village();
  return (with f as (select tier, count(*) n from kv_characters k where not k.is_legend and k.blocked is null
      and not exists (select 1 from kv_residents r where r.char_id = k.id and r.status in ('morador','viajante','capturado') and not exists (select 1 from kv_villages m where m.id = r.village_id and m.master)) group by tier)
    select jsonb_build_object('raro', kv_cfg('drop_raro'), 'anime', kv_cfg('drop_anime'), 'elite', kv_cfg('drop_elite'), 'kage', kv_cfg('drop_kage'), 'deus', kv_cfg('drop_deus'),
      'free', jsonb_build_object('anime', coalesce((select sum(n) from f where tier <= 2), 0), 'elite', coalesce((select n from f where tier = 3), 0), 'kage', coalesce((select n from f where tier = 4), 0), 'deus', coalesce((select n from f where tier = 5), 0))));
end $$;
revoke all on function kv_known_resident(uuid, integer, integer, integer) from public, anon, authenticated;
revoke all on function kv_summon_level(numeric) from public, anon, authenticated;
revoke all on function kv_summon_odds() from public, anon; grant execute on function kv_summon_odds() to authenticated;
notify pgrst, 'reload schema';
