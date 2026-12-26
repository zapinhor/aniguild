-- Mesma mistura, mesmo clã: a primeira mutação entre dois clãs cria o clã dela, e toda mutação seguinte entre os mesmos dois, em qualquer vila, dá alguém desse clã, com a mesma kekkei genkai.
--   Antes, cada par podia gerar até 4 clãs diferentes (uma combinação de essências cada). As essências continuam sorteadas, mas só na descoberta.
--   Repetidos de antes: os que ninguém batizou viram o clã original. Os que os dois jogadores já batizaram continuam existindo, marcados como extra.
set local lock_timeout = '4s';
alter table kv_clans add column if not exists extra boolean;   -- repetido batizado antes desta regra

create or replace function kv_mutate(v uuid, ca integer, cb integer, p_child text, p_variant integer default null) returns integer language plpgsql set search_path to 'public' as $$
declare a kv_clans; b kv_clans; vl kv_villages; k int; x text; y text; rc kv_recipes; cid int; nm text; kk text; i int := 1; z double precision := random();
begin
  select * into a from kv_clans where id = least(ca, cb); select * into b from kv_clans where id = greatest(ca, cb);
  if a.id is null or b.id is null or a.id = b.id or a.e1 is null or b.e1 is null then return null; end if;
  select * into vl from kv_villages where id = v;
  -- a mistura já deu um clã: é ele. Nos pares repetidos de antes, vale o da própria vila e depois o mais antigo
  select id into cid from kv_clans where custom and parent_a = a.id and parent_b = b.id order by (founder_owner is not distinct from vl.owner) desc, id limit 1;
  if cid is not null then return cid; end if;
  k := coalesce(p_variant, case when z < 0.40 then 1 when z < 0.65 then 2 when z < 0.90 then 3 else 4 end);
  x := case when k in (2, 4) then a.e2 else a.e1 end; y := case when k in (3, 4) then b.e2 else b.e1 end;
  select * into rc from kv_recipes r where (r.a = x and r.b = y) or (r.a = y and r.b = x);
  nm := case when k in (2, 4) then kv_mix_name(b.name, a.name) else kv_mix_name(a.name, b.name) end;
  while exists (select 1 from kv_clans where lower(name) = lower(nm || case when i > 1 then ' ' || i else '' end)) loop i := i + 1; end loop;
  if i > 1 then nm := nm || ' ' || i; end if;
  kk := rc.name || case when exists (select 1 from kv_clans where kekkei = rc.name) then ' ' || nm else '' end;
  insert into kv_clans(name, specialty, kekkei, gift, kekkei_desc, kekkei_attr, color, rarity, e1, e2, moves, custom, named, depth, parent_a, parent_b, variant, founder_village, founder_owner, founder_name, founder_vname, found_at)
  values (nm, case when k in (2, 4) then b.specialty else a.specialty end, kk, kk, rc.story, rc.attr,
    '#' || (select string_agg(lpad(to_hex((('x' || substr(a.color, p, 2))::bit(8)::int * (5 - k) + ('x' || substr(b.color, p, 2))::bit(8)::int * k) / 5), 2, '0'), '' order by p) from unnest(array[2, 4, 6]) p),
    0, x, case when x <> y then y when a.e1 <> x then a.e1 when a.e2 <> x then a.e2 else b.e2 end, rc.moves, true, false, greatest(a.depth, b.depth) + 1, a.id, b.id, k, v, vl.owner, p_child, vl.name, now())
  on conflict do nothing returning id into cid;
  -- outra vila descobriu a mesma mistura neste exato momento
  if cid is null then select id into cid from kv_clans where custom and parent_a = a.id and parent_b = b.id order by id limit 1; end if;
  return cid;
end $$;

-- junta um clã repetido ao original e avisa as vilas
do $$
declare c record; d kv_clans; m record; ids bigint[]; n int := 0;
begin
  for c in select x.id, x.kekkei, o.id alvo, pa.name na, pb.name nb from kv_clans x join kv_clans pa on pa.id = x.parent_a join kv_clans pb on pb.id = x.parent_b,
      lateral (select q.id from kv_clans q where q.custom and q.parent_a = x.parent_a and q.parent_b = x.parent_b order by q.named desc, (q.founder_owner is not distinct from x.founder_owner) desc, q.id limit 1) o
      where x.custom and not x.named and o.id <> x.id and not exists (select 1 from kv_clans f where x.id in (f.parent_a, f.parent_b)) order by x.id loop
    select * into d from kv_clans where id = c.alvo; ids := array(select id from kv_residents where clan_id = c.id and status = 'morador');
    -- os gatilhos de moradores trocam os genes do sangue e dão o poder do clã
    update kv_residents set clan_id = d.id, kekkei = case when kekkei = c.kekkei then d.kekkei else kekkei end where clan_id = c.id;
    update kv_residents set clan2_id = nullif(d.id, clan_id), kekkei2 = case when kekkei2 is distinct from c.kekkei then kekkei2 when clan_id <> d.id then d.kekkei end where clan2_id = c.id;
    update kv_districts q set clan_id = d.id where clan_id = c.id and not exists (select 1 from kv_districts where village_id = q.village_id and clan_id = d.id);
    update kv_pact_asks set clan_id = d.id where clan_id = c.id; update kv_exam_ninjas set clan_id = d.id where clan_id = c.id; delete from kv_clans where id = c.id;
    for m in select village_id, string_agg(name, ', ' order by id) nomes, count(*) q from kv_residents where id = any(ids) group by village_id loop
      perform kv_log_add(m.village_id, 'nascimento', format('A mistura de %s e %s já tinha criado o clã %s. %s %s desse clã, com %s.', c.na, c.nb, d.name, m.nomes, case when m.q > 1 then 'agora são' else 'agora é' end, d.kekkei));
    end loop;
    n := n + 1;
  end loop;
  raise notice 'unidos: %', n;
end $$;
-- os batizados pelos jogadores ficam; o mais antigo do par é o oficial
update kv_clans c set extra = true where custom and exists (select 1 from kv_clans o where o.custom and o.parent_a = c.parent_a and o.parent_b = c.parent_b and o.id < c.id);
create unique index if not exists kv_clans_par on kv_clans(parent_a, parent_b) where custom and extra is null;
