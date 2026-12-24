-- Rankings das vilas e dos ninjas de sangue mais puro. A conta é feita no máximo uma vez a cada 5 minutos e serve para todo mundo.
create table if not exists kv_rank_cache (one boolean primary key default true check (one), at timestamptz not null default '-infinity', data jsonb);
alter table kv_rank_cache enable row level security;
revoke all on kv_rank_cache from public, anon, authenticated;
insert into kv_rank_cache default values on conflict do nothing;

create or replace function kv_rank_build() returns jsonb language sql stable set search_path to 'public' as $$
  with v as (select * from kv_villages where status = 'ativa' and not master),
  r as materialized (select r.*, case when r.status = 'morador' then kv_power(r) end pw from kv_residents r join v on v.id = r.village_id where r.status <> 'viajante'),
  g as (select village_id, count(*) filter (where status = 'morador') pop, count(*) filter (where status = 'morto') mortos, count(*) filter (where status = 'desertor') desertores,
      count(distinct clan_id) clas, count(distinct kekkei) kk, count(*) filter (where status = 'morador' and char_id is not null) anime, count(*) filter (where status = 'morador' and is_legend) lend from r group by 1),
  f as (select village_id, round(sum(pw)) forca, (array_agg(jsonb_build_object('name', name, 'pw', round(pw)) order by pw desc))[1:3] melhores from (select *, row_number() over (partition by village_id order by pw desc) i from r where status = 'morador' and role = 'ninja') z where i <= 10 group by 1),
  k as (select distinct on (village_id) village_id, round(pw) forca, jsonb_strip_nulls(jsonb_build_object('id', id, 'name', name, 'sex', sex, 'image', image, 'look', look, 'clan_id', clan_id, 'tier', tier, 'kekkei', kekkei, 'rank', rank, 'age', floor(kv_age(born_at)))) card from r where status = 'morador' and is_kage order by village_id, id),
  m as (select village_id, jsonb_object_agg(rk, jsonb_build_array(ok, n)) mis from (select village_id, kv_mission_defs()->code->>'rank' rk, count(*) filter (where (result->>'ok')::boolean) ok, count(*) n from kv_missions where done and village_id is not null group by 1, 2) z where rk is not null group by 1),
  e as (select village_id, count(*) filter (where (result->>'ok')::boolean) ok, count(*) n from kv_expeditions where done group by 1),
  c as (select village_id, count(*) n from kv_exam_ninjas where promoted and village_id is not null group by 1),
  j as (select (x->>'village_id')::uuid village_id, count(*) n from kv_jonin_ext q, jsonb_array_elements(q.show->'n') x where q.status = 2 and x->>'village_id' is not null and (x->>'place')::int <= q.slots group by 1),
  d as (select village_id, jsonb_object_agg(t, n) neg from (
      select seller village_id, 'venda' t, count(*) n from kv_deals where seller is not null group by 1 union all select buyer, 'compra', count(*) from kv_deals where buyer is not null group by 1
      union all select x, kind, count(*) from kv_pacts, lateral unnest(array[seller, buyer]) x where status = 'aceita' group by 1, 2
      union all select bidder, 'arremate', count(*) from kv_auctions where status in ('vendido', 'direito', 'usado') and bidder is not null group by 1 union all select seller, 'lote', count(*) from kv_auctions where status in ('vendido', 'direito', 'usado') and seller is not null group by 1) z where village_id is not null group by 1)
  select jsonb_build_object('at', now(), 'since', (select min(created_at) from kv_villages where not master),
    'villages', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'user', kv_username(v.id), 'country', v.country, 'flag', kv_flag(v.*), 'torre', kv_bld(v.id, 'torre'), 'tag', (select tag from kv_alliances where id = v.alliance_id), 'titles', v.titles, 'kage', k.card,
      'prestige', v.prestige, 'approval', round(v.approval), 'pop', coalesce(g.pop, 0), 'ryo', floor(v.ryo), 'strong', coalesce(f.forca, 0), 'best', f.melhores, 'clans', coalesce(g.clas, 0), 'kekkei', coalesce(g.kk, 0), 'chunin', coalesce(c.n, 0), 'jonin', coalesce(j.n, 0),
      'missions', coalesce(m.mis, '{}'), 'exped', jsonb_build_array(coalesce(e.ok, 0), coalesce(e.n, 0)), 'kage_pw', coalesce(k.forca, 0), 'dead', coalesce(g.mortos, 0), 'desert', coalesce(g.desertores, 0), 'births', coalesce((v.record->>'births')::int, 0),
      'anime', coalesce(g.anime, 0), 'legends', coalesce(g.lend, 0), 'deals', coalesce(d.neg, '{}'))), '[]')
      from v left join g on g.village_id = v.id left join f on f.village_id = v.id left join k on k.village_id = v.id left join m on m.village_id = v.id left join e on e.village_id = v.id left join c on c.village_id = v.id left join j on j.village_id = v.id left join d on d.village_id = v.id),
    'pure', (select coalesce(jsonb_agg(z.c order by z.purity desc, z.pw desc), '[]') from (select r.purity, r.pw, jsonb_strip_nulls(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'look', r.look, 'is_kage', r.is_kage, 'clan_id', r.clan_id, 'tier', r.tier, 'kekkei', r.kekkei, 'rank', r.rank, 'age', floor(kv_age(r.born_at)), 'purity', r.purity, 'pw', round(r.pw), 'v', r.village_id)) c
      from r where r.status = 'morador' and r.role = 'ninja' and r.clan_id is not null and r.purity > 0 order by r.purity desc, r.pw desc limit 60) z)) $$;

create or replace function kv_rankings() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c kv_rank_cache;
begin
  perform kv_require_village();
  select * into c from kv_rank_cache;
  if c.data is not null and c.at > now() - interval '5 minutes' then return c.data; end if;
  -- um refaz a conta; os outros, enquanto isso, recebem a anterior
  if c.data is not null and not pg_try_advisory_xact_lock(hashtext('kv_rankings')) then return c.data; end if;
  c.data := kv_rank_build();
  insert into kv_rank_cache(one, at, data) values (true, now(), c.data) on conflict (one) do update set at = excluded.at, data = excluded.data;
  return c.data;
end $$;
revoke all on function kv_rank_build() from public, anon, authenticated;
revoke all on function kv_rankings() from public, anon; grant execute on function kv_rankings() to authenticated;
