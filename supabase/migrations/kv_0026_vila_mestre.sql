-- KageVillage 0026: vila mestre (conta do dono do jogo). Recursos sem fim, todos os personagens como cópias que não tiram ninguém dos outros jogadores, e sem saque.
alter table kv_villages add column if not exists master boolean not null default false;

create or replace function kv_master_fill() returns trigger language plpgsql set search_path = public as $$
begin
  new.ryo := 999999999; new.food := 999999999; new.wood := 999999999; new.stone := 999999999; new.scrolls := 999999;
  new.items := (select jsonb_object_agg(k, 999999) from jsonb_object_keys(kv_item_defs()) k);
  new.starving_since := null; new.protected_until := now() + interval '1 year';
  return new;
end $$;
drop trigger if exists kv_master_fill on kv_villages;
create trigger kv_master_fill before update on kv_villages for each row when (new.master) execute function kv_master_fill();

-- os lendários da vila mestre são cópias: dão o bônus lá, mas o original continua livre no mundo
create or replace function kv_legend_bonus(v uuid, b text) returns boolean language sql stable as $$
  select exists (select 1 from kv_legends l join kv_residents r on r.id = l.resident_id where l.village_id = v and l.status = 'vila' and l.bonus = b and r.status = 'morador')
    or exists (select 1 from kv_villages m join kv_residents r on r.village_id = m.id join kv_legends l on l.char_id = r.char_id where m.id = v and m.master and r.status = 'morador' and r.is_legend and l.bonus = b) $$;

create or replace function pg_temp.kv_patch(fn text, a text, b text) returns void language plpgsql as $$
declare d text; n int;
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = fn and pronamespace = 'public'::regnamespace;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  if n <> 1 then raise exception 'trecho de % apareceu % vezes: %', fn, n, left(a, 60); end if;
  execute replace(d, a, b);
end $$;
do $do$ declare f text; begin
  foreach f in array array['kv_known_resident', 'kv_new_stranger'] loop
    perform pg_temp.kv_patch(f, $q$where r.char_id = k.id and r.status in ('morador','viajante','capturado')$q$, $q$where r.char_id = k.id and r.status in ('morador','viajante','capturado') and not exists (select 1 from kv_villages m where m.id = r.village_id and m.master)$q$);
  end loop;
end $do$;

-- prepara a vila: casas de sobra, construções no máximo, todos os personagens que faltam e o Kage no nível 30. Pode rodar de novo quando entrarem personagens novos.
create or replace function kv_master_setup(p_v uuid) returns int language plpgsql set search_path = public as $$
declare n int; kg bigint;
begin
  insert into kv_buildings(village_id, kind, level) values (p_v, 'casa', 60)
    on conflict (village_id, kind) do update set level = greatest(kv_buildings.level, excluded.level), building_until = null;
  insert into kv_buildings(village_id, kind, level) select p_v, key, (value->>'max')::int from jsonb_each(kv_build_defs()) where key <> 'casa'
    on conflict (village_id, kind) do update set level = greatest(kv_buildings.level, excluded.level), building_until = null;
  update kv_villages set master = true, kage_level = 6 where id = p_v;
  insert into kv_residents(village_id, status, name, sex, born_at, lifespan, atk, def, chakra, intel, speed, charisma, traits, role, rank, xp, happiness, char_id, image, is_legend)
  select p_v, 'morador', c.name, case when c.gender = 'Female' then 'F' else 'M' end, now() - make_interval(days => coalesce(c.age, 25)), 999, 60, 60, 60, 60, 60, 60,
    case when c.is_legend then array['sangue_lendario', 'leal'] else '{}' end, 'ninja', case when c.is_legend then 4 else least(3, c.tier - 1) end,
    case when c.is_legend or c.tier >= 4 then 6000 when c.tier = 3 then 1500 when c.tier = 2 then 400 else 0 end, 80, c.id, c.image, c.is_legend
  from kv_characters c where not exists (select 1 from kv_residents r where r.village_id = p_v and r.char_id = c.id and r.status = 'morador') order by c.favourites desc;
  get diagnostics n = row_count;
  select id into kg from kv_residents where village_id = p_v and is_kage and status = 'morador';
  if kg is not null then
    perform kv_kage_row(p_v);
    update kv_kage set xp = greatest(xp, 60 * 29 * 29), skills = (select jsonb_object_agg(k, 5) from jsonb_object_keys(kv_kage_defs()->'tecnicas') k) where resident_id = kg;
    update kv_residents set rank = 4, xp = greatest(xp, 6000), atk = 220, def = 220, chakra = 220, intel = 220, speed = 220, charisma = 220, injured_until = null where id = kg;
  end if;
  perform kv_log_add(p_v, 'mestre', format('%s personagens chegaram à vila de uma vez, e o Kage alcançou o auge do seu poder.', n));
  return n;
end $$;
revoke all on function kv_master_fill(), kv_master_setup(uuid) from public, anon, authenticated;

-- o AniList não informa o gênero destas personagens e o jogo assumia masculino
update kv_characters set gender = 'Female' where gender is null and name in ('Chiyo','Pakura','Fuu','Hana Inuzuka','Hotaru','Hanare','Yukata','Tamaki','Isaribi','Shizuka','Natsuhi','Shiho','Maki','Mebuki Haruno','Sari','Fuen','Nadeshiko Previous Leader','Nekobaa','Ami','Matsuri','Biwako Sarutobi','Suzume','Tsubaki','Honoka','Hokuto');
