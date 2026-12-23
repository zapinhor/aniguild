-- Notícias com destaque: personagem do anime chegando a uma vila e convocações.
-- São mais de mil giros por dia, então os giros seguidos da mesma vila viram um cartão só, que vai somando.
alter table kv_feed add column if not exists data jsonb;
create index if not exists kv_feed_kind on kv_feed(kind, id desc);

create or replace function kv_feed_people(k text, v uuid, r kv_residents) returns void language plpgsql set search_path to 'public' as $$
declare f kv_feed; w jsonb; p jsonb; vn text;
begin
  if v is null or exists (select 1 from kv_villages where id = v and master) then return; end if;
  -- a linha da vila já está travada por quem chama (convocar e o relógio da vila), então dois giros não disputam o mesmo cartão
  select * into f from kv_feed where kind = k and village_id = v order by id desc limit 1;
  if f.id is not null and f.at < now() - interval '10 minutes' then f := null; end if;
  if r.char_id is not null then p := jsonb_build_object('n', r.name, 't', r.tier, 'i', r.image, 'c', r.clan_id); end if;
  select coalesce(jsonb_agg(z.x order by (z.x->>'t')::int desc, z.o), '[]') into w from (select x, o from jsonb_array_elements(coalesce(f.data->'who', '[]') || case when p is null then '[]'::jsonb else jsonb_build_array(p) end) with ordinality q(x, o)
    order by (x->>'t')::int desc, o limit 8) z;
  w := jsonb_build_object('who', w, 'n', coalesce((f.data->>'n')::int, 0) + 1, 'anime', coalesce((f.data->>'anime')::int, 0) + (p is not null)::int);
  -- id novo: o cartão que somou volta para o topo da lista
  if f.id is not null then delete from kv_feed where id = f.id; end if;
  select name into vn from kv_villages where id = v;
  insert into kv_feed(kind, village_id, data, text) values (k, v, w, case when k = 'convocacao' then format('%s girou a convocação %s.', vn, case when (w->>'n')::int = 1 then 'uma vez' else (w->>'n') || ' vezes' end)
    else format('%s do anime %s a %s.', case when (w->>'n')::int = 1 then 'Um morador' else (w->>'n') || ' moradores' end, case when (w->>'n')::int = 1 then 'chegou' else 'chegaram' end, vn) end);
end $$;
revoke all on function kv_feed_people(text, uuid, kv_residents) from public, anon, authenticated;

create or replace function kv_feed_arrival() returns trigger language plpgsql set search_path to 'public' as $$
begin perform kv_feed_people('anime', new.village_id, new); return null; end $$;
revoke all on function kv_feed_arrival() from public, anon, authenticated;
drop trigger if exists kv_feed_arrival_i on kv_residents; drop trigger if exists kv_feed_arrival_u on kv_residents;
create trigger kv_feed_arrival_i after insert on kv_residents for each row when (new.char_id is not null and new.status = 'viajante') execute function kv_feed_arrival();
create trigger kv_feed_arrival_u after update of char_id on kv_residents for each row when (new.char_id is not null and old.char_id is null and new.status = 'viajante') execute function kv_feed_arrival();

do $mig$
declare r record; src text; n int;
begin
  for r in select * from (values
    ('kv_summon', $a$  return jsonb_build_object('id', r.id, 'name', r.name,$a$, $b$  perform kv_feed_people('convocacao', v.id, r);
  return jsonb_build_object('id', r.id, 'name', r.name,$b$),
    ('kv_invite_reward', $a$  select name into nm from kv_residents where id = rid;$a$, $b$  select name into nm from kv_residents where id = rid;
  if rid is not null then perform kv_feed_people('anime', iv.id, x) from kv_residents x where x.id = rid; end if;$b$)
  ) t(fn, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes', r.fn, n; end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;

-- os destaques têm cota própria: não empurram as outras notícias para fora da lista
create or replace function kv_feed_list() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(f)) || case when f.data is not null and x.id is not null then jsonb_build_object('village', x.name, 'flag', kv_flag(x.*)) else '{}' end order by f.id desc), '[]')
  from ((select * from kv_feed where kind not in ('anime', 'convocacao') order by id desc limit 60)
    union all (select * from kv_feed where kind = 'anime' order by id desc limit 20)
    union all (select * from kv_feed where kind = 'convocacao' order by id desc limit 20)) f left join kv_villages x on x.id = f.village_id $$;
