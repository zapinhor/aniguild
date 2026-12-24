-- O clã e a pureza da linhagem passam a somar nos genes (IV) e a aumentar o treino (EV), e os clãs ganham raridade (como no anime) no portão e nas convocações.
set local lock_timeout = '4s';

-- 1 comum, 2 incomum, 3 raro, 4 lendário, 5 divino; clãs nascidos de mutação valem como raros
alter table kv_clans add column if not exists grade int not null default 3;
update kv_clans set grade = case
  when name = 'Ootsutsuki' then 5
  when name in ('Uchiha', 'Senju', 'Uzumaki', 'Kaguya', 'Chinoike', 'Família do Tsuchikage', 'Kazekage') then 4
  when name in ('Hyuuga', 'Hatake', 'Hagoromo', 'Yuki', 'Hoozuki', 'Terumi', 'Clã de Juugo', 'Rinha', 'Ryu', 'Tenro', 'Kedoin', 'Kurama') then 3
  when name in ('Nara', 'Sarutobi', 'Kohaku', 'Shiin', 'Hoshigaki', 'Momochi', 'Akebino', 'Kuriarare', 'Kurosuki', 'Munashi', 'Ringo', 'Suikazan', 'Fuuma', 'Nii', 'Yotsuki', 'Kamizuru', 'Irmãos Honrados', 'Namikaze') then 2
  else 1 end
where not custom;

-- quanto cada clã soma nos genes [hp, atk, def, chakra, intel, speed, charisma]: a raridade soma em todos, a especialidade +5, o atributo da kekkei genkai +3, e os clãs de grande vitalidade +4 de HP
create or replace function kv_clan_genes(p_name text, p_spec text, p_kk text, p_grade int) returns int[] language sql immutable set search_path to 'public' as $$
  select array_agg((array[0, 1, 2, 3, 5])[p_grade] + case when a = p_spec then 5 else 0 end + case when a = p_kk then 3 else 0 end
    + case when a = 'hp' and p_name in ('Uzumaki', 'Senju', 'Akimichi', 'Hoshigaki', 'Clã de Juugo') then 4 else 0 end order by o)
  from unnest(array['hp', 'atk', 'def', 'chakra', 'intel', 'speed', 'charisma']) with ordinality z(a, o) $$;
alter table kv_clans add column if not exists genes int[] generated always as (kv_clan_genes(name, specialty, kekkei_attr, grade)) stored;

-- soma do sangue: clã + linhagem (nobre +1, pura +3, primordial +5 em todos)
create or replace function kv_gene_bonus(p_clan int, p_purity int) returns int[] language sql stable set search_path to 'public' as $$
  select coalesce((select array_agg(g + (array[0, 1, 3, 5])[kv_pure_stage(p_purity) + 1] order by o) from kv_clans c, unnest(c.genes) with ordinality z(g, o) where c.id = p_clan), array_fill(0, array[7])) $$;
create or replace function kv_gene_add(iv int[], b int[], s int) returns int[] language sql immutable set search_path to 'public' as $$
  select array_agg(greatest(0, least(31, x + s * y)) order by o) from unnest(iv, b) with ordinality z(x, y, o) $$;
-- treino e academia rendem mais: clã incomum +5%, raro +10%, lendário +15%, divino +20%; linhagem nobre +5%, pura +10%, primordial +20%
create or replace function kv_ev_mult(p_clan int, p_purity int) returns numeric language sql stable set search_path to 'public' as $$
  select coalesce((select 1 + (array[0, 0.05, 0.10, 0.15, 0.20])[grade] + (array[0, 0.05, 0.10, 0.20])[kv_pure_stage(p_purity) + 1] from kv_clans where id = p_clan), 1) $$;

-- o filho herda os genes dos pais sem a parte do sangue e recebe a do próprio sangue: assim ela não se acumula a cada geração
create or replace function kv_genes_set() returns trigger language plpgsql set search_path to 'public' as $$
declare v int[]; trocou boolean := false; b int[] := kv_gene_bonus(new.clan_id, new.purity); m kv_residents; d kv_residents;
begin
  if tg_op = 'INSERT' then
    if new.iv is null then
      if new.father_id is not null and new.mother_id is not null then
        select * into m from kv_residents where id = new.mother_id; select * into d from kv_residents where id = new.father_id;
        new.iv := kv_genes_child(kv_gene_add(m.iv, kv_gene_bonus(m.clan_id, m.purity), -1), kv_gene_add(d.iv, kv_gene_bonus(d.clan_id, d.purity), -1), new.purity, new.inbreeding);
      else new.iv := kv_genes_roll(new.tier, new.is_legend); end if;
      new.iv := kv_gene_add(new.iv, b, 1);
    end if;
    v := array_fill(0, array[7]);
  else
    if new.char_id is not distinct from old.char_id and new.clan_id is not distinct from old.clan_id and new.purity is not distinct from old.purity then return new; end if;
    v := coalesce(old.iv, array_fill(0, array[7]));
    new.iv := kv_gene_add(coalesce(old.iv, kv_genes_roll(0, false)), kv_gene_bonus(old.clan_id, old.purity), -1);
    if new.char_id is distinct from old.char_id then
      trocou := new.char_id is not null and exists (select 1 from kv_characters where id = new.char_id and attrs is not null);
      if trocou then v := array_fill(0, array[7]); end if;
      new.iv := (select array_agg(greatest(x, y) order by o) from unnest(new.iv, kv_genes_roll(new.tier, new.is_legend)) with ordinality z(x, y, o));
    end if;
    new.iv := kv_gene_add(new.iv, b, 1);
  end if;
  new.atk := new.atk + new.iv[2] / 3 - v[2] / 3; new.def := new.def + new.iv[3] / 3 - v[3] / 3; new.chakra := new.chakra + new.iv[4] / 3 - v[4] / 3;
  new.intel := new.intel + new.iv[5] / 3 - v[5] / 3; new.speed := new.speed + new.iv[6] / 3 - v[6] / 3; new.charisma := new.charisma + new.iv[7] / 3 - v[7] / 3;
  return new;
end $$;

-- chance de cada faixa quando alguém de clã aparece: no portão e na convocação; dentro da faixa, os clãs do país têm chance igual
create or replace function kv_clan_odds(p_summon boolean) returns numeric[] language sql immutable set search_path to 'public' as $$
  select case when p_summon then array[45, 35, 16, 4] else array[55, 33, 10, 2] end::numeric[] $$;
-- p_flat < 1: convocação e fundadores; p_kekkei ficou só para manter as chamadas antigas
create or replace function kv_random_clan(p_kekkei boolean default false, p_flat numeric default 1, p_country text default null) returns int language sql volatile set search_path to 'public' as $$
  select id from (select id, grade, count(*) over (partition by grade) n from kv_clans where rarity > 0 and grade < 5 and not custom and (p_country is null or country is null or country = p_country)) c
  order by -ln(1 - random()) * n / (kv_clan_odds(p_flat < 1))[grade] limit 1 $$;

-- quem já mora no jogo recebe a parte do sangue agora; os retratos do treino andam junto, para isso não contar como treino
create temp table s0 on commit drop as select r.id, round(kv_power(r)) p, r.iv v, kv_gene_add(r.iv, kv_gene_bonus(r.clan_id, r.purity), 1) n from kv_residents r where r.clan_id is not null and r.iv is not null;
delete from s0 where v = n;
do $$ begin
  alter table kv_residents disable trigger user;
  update kv_residents r set iv = n, atk = atk + n[2] / 3 - v[2] / 3, def = def + n[3] / 3 - v[3] / 3, chakra = chakra + n[4] / 3 - v[4] / 3, intel = intel + n[5] / 3 - v[5] / 3, speed = speed + n[6] / 3 - v[6] / 3, charisma = charisma + n[7] / 3 - v[7] / 3 from s0 where s0.id = r.id;
  update kv_residents r set base = base || jsonb_build_object('p', (base->>'p')::numeric + round(kv_power(r)) - s0.p, 'a', jsonb_build_array((base->'a'->>0)::int + n[2] / 3 - v[2] / 3, (base->'a'->>1)::int + n[3] / 3 - v[3] / 3, (base->'a'->>2)::int + n[4] / 3 - v[4] / 3, (base->'a'->>3)::int + n[6] / 3 - v[6] / 3, (base->'a'->>4)::int + n[5] / 3 - v[5] / 3))
    from s0 where s0.id = r.id and jsonb_typeof(r.base->'a') = 'array';
  alter table kv_residents enable trigger user;
end $$;
create temp table s1 on commit drop as select s0.id::text k, round(kv_power(r)) - s0.p d from s0 join kv_residents r on r.id = s0.id;
update kv_teams t set since = (select jsonb_object_agg(e.key, case when s1.k is null or jsonb_typeof(e.value->'p') is distinct from 'number' then e.value else e.value || jsonb_build_object('p', (e.value->>'p')::numeric + s1.d) end) from jsonb_each(t.since) e left join s1 on s1.k = e.key)
  where jsonb_typeof(since) = 'object' and since <> '{}';
update kv_teams t set hist = (select jsonb_agg(h || jsonb_build_object('m', (select coalesce(jsonb_object_agg(e.key, case when s1.k is null or jsonb_typeof(e.value) <> 'number' then e.value else to_jsonb((e.value #>> '{}')::numeric + s1.d) end), '{}') from jsonb_each(h->'m') e left join s1 on s1.k = e.key)) order by o) from jsonb_array_elements(t.hist) with ordinality z(h, o))
  where jsonb_typeof(hist) = 'array' and hist <> '[]' and jsonb_typeof(hist->0->'m') = 'object';
-- depois de kv_zz_blood, que acerta a pureza; e também quando o clã ou a pureza mudam (o Kage escolhendo o clã, por exemplo)
drop trigger if exists kv_zy_genes on kv_residents;
create trigger kv_zzz_genes before insert or update of char_id, clan_id, purity on kv_residents for each row execute function kv_genes_set();

do $do$ declare x record; d text; begin
  for x in select * from (values
    ('kv_form_add', 'kv_form_gain(r.rank, i.q) * (n.f1', 'kv_form_gain(r.rank, i.q) * kv_ev_mult(r.clan_id, r.purity) * (n.f1'),
    ('kv_graduate_in', '* (1 + q / 100) * (s->>''power'')::numeric);', '* (1 + q / 100) * (s->>''power'')::numeric * kv_ev_mult(r.clan_id, r.purity));'),
    ('kv_kage_gain', '* (1 + 0.1 * campo) *', '* (1 + 0.1 * campo) * kv_ev_mult(r.clan_id, r.purity) *'),
    ('kv_ev', 'case when r.is_kage then 3 * (', 'case when r.is_kage then 3 * kv_ev_mult(r.clan_id, r.purity) * ('),
    ('kv_summon_odds', 'jsonb_build_object(''raro'', kv_cfg(''drop_raro''),', 'jsonb_build_object(''clas'', to_jsonb(kv_clan_odds(true)), ''raro'', kv_cfg(''drop_raro''),')) t(f, a, b) loop
    select pg_get_functiondef(p.oid) into d from pg_proc p where p.proname = x.f and p.pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, x.a, ''))) / length(x.a) <> 1 then raise exception '% mudou', x.f; end if;
    execute replace(d, x.a, x.b);
  end loop;
end $do$;

do $$ declare f record; begin
  for f in select oid::regprocedure g from pg_proc where pronamespace = 'public'::regnamespace and proname in ('kv_clan_genes', 'kv_gene_bonus', 'kv_gene_add', 'kv_ev_mult', 'kv_genes_set', 'kv_clan_odds', 'kv_random_clan') loop execute format('revoke all on function %s from public, anon, authenticated', f.g); end loop;
end $$;
select kv_feed_add('mundo', 'O sangue pesa mais: o clã e a pureza da linhagem agora fortalecem os genes e o treino de cada pessoa, e os clãs do anime têm raridade no portão e nas convocações.', null);
