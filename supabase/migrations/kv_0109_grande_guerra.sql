-- Pacote da guerra, parte 6 de 6: a Grande Guerra Ninja.
--   Uma vez por temporada, da última sexta às 18h até a segunda às 18h (horário de São Paulo). 12 turnos de 6 horas, 3 fases: Zetsus e reanimados; a Akatsuki com força total; Obito dos Seis Caminhos, ou Madara se a Árvore Divina estiver cheia.
--   Toda vila ativa entra sozinha e todos os ninjas livres vão. O Kage pode recusar antes de começar: não recebe soldo nem prêmio.
--   A cada turno são 3 frentes. Uma é a crítica (+25% de dano). Se uma frente ficar com menos de 18% da força aliada, ela rompe: o inimigo se recompõe e morre mais gente. As vilas precisam combinar.
--   Quem não dá ordem luta no automático e vai para onde falta gente. Só no automático, o mundo perde.
set local lock_timeout = '4s';
create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin
  if n <> 1 then raise exception '% tem % vezes o trecho: %', p_fn, n, left(p_de, 60); end if;
  execute replace(d, p_de, p_para);
end $$;

create table if not exists kv_gw(id bigint generated always as identity primary key, season int not null, starts_at timestamptz not null, ends_at timestamptz not null, status int not null default 0, villain text, tree numeric, turn int not null default 0, turn_at timestamptz, crits int[], hp0 numeric[], hp numeric[], closed_at timestamptz);   -- 0 convocada, 1 em curso, 2 vencida, 3 perdida
create table if not exists kv_gw_sides(gw_id bigint not null references kv_gw(id) on delete cascade, village_id uuid not null, refused boolean not null default false, orders jsonb not null default '{}', pow0 numeric, pow numeric, dmg numeric not null default 0, managed int not null default 0, pay numeric not null default 0, paid numeric not null default 0, effort numeric, prizes jsonb, primary key (gw_id, village_id));
create table if not exists kv_gw_troops(gw_id bigint not null references kv_gw(id) on delete cascade, resident_id bigint not null, village_id uuid not null, name text not null, dead_turn int, front text, primary key (gw_id, resident_id));
create table if not exists kv_gw_turns(gw_id bigint not null references kv_gw(id) on delete cascade, turn int not null, report jsonb not null, primary key (gw_id, turn));
create index if not exists kv_gw_troops_vila on kv_gw_troops(gw_id, village_id);
alter table kv_gw enable row level security; alter table kv_gw_sides enable row level security; alter table kv_gw_troops enable row level security; alter table kv_gw_turns enable row level security;

-- última sexta-feira, 18h de São Paulo, que ainda cabe antes do fim da temporada
create or replace function kv_gw_when(p_end timestamptz) returns timestamptz language sql stable set search_path to 'public' as $$
  select max(z.d) from generate_series(date_trunc('day', p_end at time zone 'UTC') - interval '13 days', date_trunc('day', p_end at time zone 'UTC'), interval '1 day') g, lateral (select (g + interval '21 hours') at time zone 'UTC' d) z where extract(isodow from g) = 5 and z.d + interval '72 hours' <= p_end $$;
create or replace function kv_gw_defs() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "1": {"name": "O exército de Zetsus", "d": "Cem mil Zetsus saem da terra. No meio deles, os mortos lutam de olhos abertos.", "fronts": ["Costa dos cem mil Zetsus", "Kages reanimados", "Traidores no acampamento"]},
  "2": {"name": "A Akatsuki com força total", "d": "Nuvens vermelhas de ponta a ponta. Todos voltaram, e nenhum deles se cansa.", "fronts": ["Pain, Konan e os Seis Caminhos", "Kisame, Deidara, Sasori, Hidan e Kakuzu", "Itachi e as bestas com cauda"]},
  "obito": {"name": "Obito dos Seis Caminhos", "d": "O Dez-Caudas entrou no corpo de Obito. Só o que carrega senjutsu consegue tocar nele.", "fronts": ["Obito dos Seis Caminhos", "O Dez-Caudas", "As raízes da Árvore Divina"]},
  "madara": {"name": "Madara dos Seis Caminhos", "d": "A Árvore Divina floresceu. Madara tomou o poder para si e a lua já está vermelha.", "fronts": ["Madara e as sombras do Limbo", "O Dez-Caudas", "A lua do Tsukuyomi Infinito"]}
}'::jsonb $$;
create or replace function kv_gw_stances() returns jsonb language sql immutable set search_path to 'public' as $$ select '{"cauteloso": {"name": "Segurar a linha", "dmg": 0.8, "risk": 0.45, "d": "Menos dano e metade das mortes."}, "firme": {"name": "Avançar juntos", "dmg": 1, "risk": 1, "d": "O equilíbrio entre bater e se proteger."}, "total": {"name": "Tudo ou nada", "dmg": 1.2, "risk": 2, "d": "Mais dano e o dobro das mortes."}}'::jsonb $$;
create or replace function kv_gw_phase(g kv_gw) returns int language sql immutable set search_path to 'public' as $$ select case when g.hp[1] > 0 then 1 when g.hp[2] > 0 then 2 else 3 end $$;
create or replace function kv_gw_in(v uuid) returns boolean language sql stable set search_path to 'public' as $$ select exists (select 1 from kv_gw g join kv_gw_sides s on s.gw_id = g.id where g.status = 1 and s.village_id = v and not s.refused) $$;

-- efeitos do fim da guerra usam a mesma tabela dos recursos raros, mas ninguém gasta nada por eles
do $do$
declare x jsonb := kv_brew_defs() || '{"vitoria": {"hide": true, "h": 72, "fx": {"prod": 0.1, "alegria": 6, "xp": 0.15}, "txt": "O mundo venceu a Grande Guerra: +10% de produção, +15% de experiência e +6 de felicidade por 3 dias."},
  "tsukuyomi": {"hide": true, "h": 72, "fx": {"prod": -0.15, "alegria": -8, "ryo": -0.1}, "txt": "O Tsukuyomi Infinito prendeu parte do mundo: −15% de produção, −10% de impostos e −8 de felicidade por 3 dias."}}';
begin execute format('create or replace function kv_brew_defs() returns jsonb language sql immutable set search_path to ''public'' as $f$ select %L::jsonb $f$', x::text); end $do$;
select pg_temp.troca('kv_brew_use(text)', $q$begin$q$ || E'\n', $q$begin
  if (kv_brew_defs()->p_item->>'hide')::boolean then raise exception 'Isso não é um recurso.'; end if;$q$ || E'\n');

create or replace function kv_gw_muster(p_gw bigint, p_until timestamptz) returns int language plpgsql set search_path to 'public' as $$
declare n int;
begin
  with z as (select r.id, r.village_id, r.name from kv_residents r join kv_gw_sides s on s.gw_id = p_gw and s.village_id = r.village_id and not s.refused join kv_villages v on v.id = r.village_id
      where r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage and not r.medic and r.land is null and r.station_id is null and r.captive_from is null and r.loan_from is null and not coalesce(r.jin ? 'w', false) and kv_age(r.born_at) >= 14
        and coalesce(r.busy_until, now()) <= now() and coalesce(r.injured_until, now()) <= now() and v.director_id is distinct from r.id and not r.id = any(coalesce(v.prof_ids, '{}'))),
    u as (update kv_residents r set busy_until = p_until, defender = false, rest_until = null from z where r.id = z.id returning r.id)
  insert into kv_gw_troops(gw_id, resident_id, village_id, name) select p_gw, z.id, z.village_id, z.name from z join u on u.id = z.id on conflict do nothing;
  get diagnostics n = row_count;
  update kv_gw_sides s set pow = coalesce((select round(sum(kv_power(r)) * kv_gear(s.village_id)) from kv_gw_troops t join kv_residents r on r.id = t.resident_id where t.gw_id = p_gw and t.village_id = s.village_id and t.dead_turn is null and r.status = 'morador' and r.village_id = s.village_id and coalesce(r.injured_until, now()) <= now()), 0) where s.gw_id = p_gw and not s.refused;
  return n;
end $$;
create or replace function kv_gw_call(p_start timestamptz) returns bigint language plpgsql set search_path to 'public' as $$
declare i bigint;
begin
  insert into kv_gw(season, starts_at, ends_at) values (kv_cfg('temporada')::int, p_start, p_start + interval '72 hours') returning id into i;
  perform kv_feed_add('guerra', 'Os cinco países foram chamados: a Akatsuki declarou guerra ao mundo ninja. A Grande Guerra começa em ' || to_char(p_start at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24"h"') || '.');
  insert into kv_log(village_id, kind, text) select id, 'grandeguerra', 'Convocação para a Grande Guerra! Todos os ninjas livres vão marchar por 3 dias a partir de ' || to_char(p_start at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24"h"') || '. Prepare a vila na aba Grande Guerra.' from kv_villages where status = 'ativa' and owner is not null and not master;
  return i;
end $$;
create or replace function kv_gw_begin(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare g kv_gw; s numeric; b numeric := kv_tree_now(); n int;
begin
  select * into g from kv_gw where id = p_id and status = 0 for update; if g.id is null then return; end if;
  insert into kv_gw_sides(gw_id, village_id) select g.id, id from kv_villages q where kv_work_active(q) on conflict do nothing;
  delete from kv_gw_sides where gw_id = g.id and village_id not in (select id from kv_villages where status = 'ativa' and not master);
  g.ends_at := now() + interval '72 hours'; perform kv_gw_muster(g.id, g.ends_at);
  update kv_gw_sides set pow0 = pow where gw_id = g.id; delete from kv_gw_sides where gw_id = g.id and not refused and coalesce(pow0, 0) <= 0;
  -- soldo: 80% do que missões, expedições e patrulhas renderam na última semana, por turno
  update kv_gw_sides z set pay = round(0.8 / 28 * coalesce((select sum(amount) from kv_cash where village_id = z.village_id and cat in ('missao', 'expedicao', 'patrulha') and amount > 0 and at > now() - interval '7 days'), 0)) where gw_id = g.id and not refused;
  select sum(pow0), count(*) into s, n from kv_gw_sides where gw_id = g.id and not refused;
  if coalesce(s, 0) <= 0 then delete from kv_gw where id = g.id; return; end if;
  s := s * 13.2 * (1 + 0.12 * b / 100);
  update kv_gw set status = 1, starts_at = now(), ends_at = g.ends_at, villain = case when b >= 100 then 'madara' else 'obito' end, tree = b, turn = 1, turn_at = now() + interval '6 hours', crits = (select array_agg(1 + floor(random() * 3)::int) from generate_series(1, 12)), hp0 = array[round(s * 0.25), round(s * 0.35), round(s * 0.4)], hp = array[round(s * 0.25), round(s * 0.35), round(s * 0.4)] where id = g.id;
  update kv_jin j set calm_until = greatest(coalesce(calm_until, now()), g.ends_at + interval '12 hours') from kv_gw_sides z where z.gw_id = g.id and z.village_id = j.village_id;
  update kv_lands l set raid_at = g.ends_at + make_interval(mins => 240 + floor(random() * 480)::int), raid_told = false from kv_gw_sides z where z.gw_id = g.id and not z.refused and z.village_id = l.village_id;
  perform kv_feed_add('guerra', format('A Grande Guerra Ninja começou! %s vilas marcharam juntas contra a Akatsuki.', n));
  insert into kv_log(village_id, kind, text) select z.village_id, 'grandeguerra', format('A Grande Guerra começou: %s ninjas da vila marcharam. Dê ordens a cada turno na aba Grande Guerra.', (select count(*) from kv_gw_troops t where t.gw_id = g.id and t.village_id = z.village_id)) from kv_gw_sides z where z.gw_id = g.id and not z.refused;
end $$;

create or replace function kv_gw_give(v uuid, p jsonb) returns jsonb language plpgsql set search_path to 'public' as $$
declare o jsonb := '[]'; e jsonb; c text;
begin
  for e in select * from jsonb_array_elements(p) loop
    if e->>'k' = 'relic' then
      select s into c from unnest(array['j_limbo', 'j_shinra', 'j_rasenshuriken', 'j_shiki']) with ordinality u(s, i) where kv_relic_free_code(s) order by i limit 1;
      if c is null then e := '{"k": "item", "code": "frag5", "q": 2}'; else insert into kv_relics(code, village_id, finder, place) values (c, v, 'os heróis da Grande Guerra', 'raid'); o := o || jsonb_build_object('k', 'relic', 'code', c, 'q', 1); continue; end if;
    end if;
    perform kv_give(v, e->>'code', (e->>'q')::numeric); o := o || e;
  end loop;
  return o;
end $$;
create or replace function kv_gw_end(p_id bigint, p_won boolean) returns void language plpgsql set search_path to 'public' as $$
declare g kv_gw; s record; i int := 0; pz jsonb; md text; mortos int; T int := kv_cfg('temporada')::int; vn text;
begin
  select * into g from kv_gw where id = p_id for update; vn := kv_gw_defs()->g.villain->>'name';
  update kv_gw set status = case when p_won then 2 else 3 end, closed_at = now(), ends_at = least(ends_at, now()) where id = g.id; select count(*) into mortos from kv_gw_troops where gw_id = g.id and dead_turn is not null;
  update kv_residents r set busy_until = null, rest_until = now() + interval '2 hours', xp = xp + case when p_won then 600 else 300 end from kv_gw_troops t where t.gw_id = g.id and t.resident_id = r.id and r.village_id = t.village_id and r.status = 'morador' and r.land is null;
  for s in select z.*, z.dmg / nullif(z.pow0 * g.turn, 0) e, v.name from kv_gw_sides z join kv_villages v on v.id = z.village_id where z.gw_id = g.id and not z.refused and v.status = 'ativa' order by z.dmg desc loop
    i := i + 1; md := case when s.e >= 1.15 then 'ouro' when s.e >= 0.95 then 'prata' else 'bronze' end;
    pz := case when p_won then case md when 'ouro' then '[{"k": "item", "code": "frag5", "q": 2}, {"k": "item", "code": "frag4", "q": 4}, {"k": "item", "code": "veia_dragao", "q": 15}]' when 'prata' then '[{"k": "item", "code": "frag5", "q": 1}, {"k": "item", "code": "frag4", "q": 3}, {"k": "item", "code": "aco_samurai", "q": 12}]' else '[{"k": "item", "code": "frag4", "q": 1}, {"k": "item", "code": "frag3", "q": 5}]' end
      else case md when 'ouro' then '[{"k": "item", "code": "frag4", "q": 2}, {"k": "item", "code": "frag3", "q": 3}]' when 'prata' then '[{"k": "item", "code": "frag3", "q": 4}]' else '[{"k": "item", "code": "frag3", "q": 2}]' end end::jsonb;
    if p_won and i = 1 then pz := pz || '[{"k": "relic"}]'; end if;
    pz := kv_gw_give(s.village_id, pz); update kv_gw_sides set effort = round(s.e, 2), prizes = pz where gw_id = g.id and village_id = s.village_id;
    update kv_villages set prestige = prestige + case md when 'ouro' then 120 when 'prata' then 80 else 40 end / case when p_won then 1 else 2 end,
      titles = titles || case when p_won and i <= 3 then array[(array['Escudo do Mundo Ninja', 'Lança da Aliança', 'Muralha da Aliança'])[i] || ' · T' || T] when p_won and md = 'ouro' then array['Heróis da Grande Guerra · T' || T] else '{}' end where id = s.village_id;
    perform kv_log_add(s.village_id, 'grandeguerra', format(case when p_won then 'A Grande Guerra acabou e o mundo venceu! Medalha de %s. Prêmios: %s.' else 'A Grande Guerra acabou em derrota. Medalha de %s. Prêmios: %s.' end, md, (select string_agg(case when z->>'k' = 'relic' then kv_relic_name(z->>'code') else format('%s × %s', z->>'q', kv_item_defs()->(z->>'code')->>'name') end, ', ') from jsonb_array_elements(pz) z)));
  end loop;
  if p_won then insert into kv_brews(village_id, code, until) select village_id, 'vitoria', now() + interval '72 hours' from kv_gw_sides where gw_id = g.id and not refused on conflict (village_id, code) do update set until = excluded.until;
  else insert into kv_brews(village_id, code, until) select id, 'tsukuyomi', now() + interval '72 hours' from kv_villages where status = 'ativa' and not master on conflict (village_id, code) do update set until = excluded.until; end if;
  update kv_residents r set mood = mood + case when p_won then 10 else -12 end from kv_villages v where v.id = r.village_id and v.status = 'ativa' and not v.master and r.status = 'morador';
  update kv_tree set blood = case when p_won then 0 else 30 end, told = case when p_won then 0 else 1 end where season = T;
  perform kv_feed_add('guerra', case when p_won then format('O mundo ninja venceu a Grande Guerra! %s caiu no turno %s. %s ninjas não voltaram, e os nomes deles estão no memorial.', vn, g.turn, mortos) else format('%s venceu. O Tsukuyomi Infinito cobriu o mundo por 3 dias. %s ninjas não voltaram, e os nomes deles estão no memorial.', vn, mortos) end);
  delete from kv_gw_troops where gw_id = g.id and dead_turn is null;
end $$;

create or replace function kv_gw_turn(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare g kv_gw; f int; crit int; s record; pw numeric[] := array[0, 0, 0]; tot numeric; fr int; st text; need numeric[]; roto boolean[]; d numeric; soma numeric := 0; k int; sides jsonb := '{}'; die numeric; hurt numeric; care numeric; vit bigint[]; ferr bigint[]; o jsonb; mortos jsonb := '[]'; nh int := 0; nf int; defs jsonb; hs numeric; x numeric; nd int; pago numeric; md boolean;
begin
  select * into g from kv_gw where id = p_id and status = 1 for update skip locked; if g.id is null then return; end if;
  perform kv_gw_muster(g.id, g.ends_at); f := kv_gw_phase(g); crit := g.crits[g.turn]; defs := kv_gw_defs()->case when f = 3 then g.villain else f::text end; need := array[0.3, 0.3, 0.3]; need[crit] := 0.4;
  -- quem deu ordem vai para onde mandou; o resto cobre a frente mais vazia
  for s in select z.village_id, coalesce(z.pow, 0) pow, z.orders->g.turn::text o from kv_gw_sides z where z.gw_id = g.id and not z.refused order by (z.orders ? g.turn::text) desc, z.pow desc loop
    fr := (s.o->>'f')::int; if fr is null then select i into fr from generate_series(1, 3) i order by pw[i] / need[i], i limit 1; end if;
    pw[fr] := pw[fr] + s.pow; sides := sides || jsonb_build_object(s.village_id, jsonb_build_object('f', fr, 's', coalesce(s.o->>'s', 'firme'), 'm', s.o is not null, 'p', s.pow));
  end loop;
  tot := greatest(1, pw[1] + pw[2] + pw[3]); roto := array[pw[1] / tot < 0.18, pw[2] / tot < 0.18, pw[3] / tot < 0.18]; k := roto[1]::int + roto[2]::int + roto[3]::int;
  for s in select z.*, v.name vname from kv_gw_sides z join kv_villages v on v.id = z.village_id where z.gw_id = g.id and not z.refused and v.status = 'ativa' order by z.village_id loop
    o := sides->s.village_id::text; fr := (o->>'f')::int; st := o->>'s'; md := (o->>'m')::boolean; x := (kv_gw_stances()->st->>'risk')::numeric;
    d := round((o->>'p')::numeric * (0.9 + random() * 0.2) * case when md then 1.15 else 1 end * (kv_gw_stances()->st->>'dmg')::numeric * case when fr = crit then 1.25 else 1 end); soma := soma + d;
    care := least(0.6, 0.05 * (select count(*) from kv_residents where village_id = s.village_id and status = 'morador' and medic and coalesce(injured_until, now()) <= now()));
    die := 0.0016 * (array[1, 1.3, 1.7])[f] * x * (1 + 0.5 * k) * (1 - care); hurt := 0.035 * x * (1 + 0.5 * k) * (1 - care / 2);
    select coalesce(array_agg(q.id) filter (where q.c < die), '{}'), coalesce(array_agg(q.id) filter (where q.c >= die and q.c < die + hurt), '{}') into vit, ferr from (select r.id, random() / greatest(0.2, (1 - coalesce((r.gear->>'guarda')::numeric, 0)) * kv_frail(r)) c from kv_gw_troops t join kv_residents r on r.id = t.resident_id where t.gw_id = g.id and t.village_id = s.village_id and t.dead_turn is null and r.status = 'morador' and r.village_id = s.village_id and coalesce(r.injured_until, now()) <= now() offset 0) q;
    nd := 0;
    if cardinality(vit) > 0 then
      for o in select e from jsonb_array_elements(kv_battle_fates(vit, s.village_id, 1000, 0, 20, 'Grande Guerra', 'na Grande Guerra, na frente ' || (defs->'fronts'->>(fr - 1)))) e loop
        if o->>'fate' = 'morto' then nd := nd + 1; mortos := mortos || jsonb_build_object('n', o->>'name', 'v', s.vname); update kv_gw_troops set dead_turn = g.turn, front = defs->'fronts'->>(fr - 1) where gw_id = g.id and resident_id = (o->>'id')::bigint; end if;
      end loop;
    end if;
    update kv_residents set injured_until = now() + make_interval(hours => 14 + floor(random() * 10)::int) where id = any(ferr); nf := cardinality(ferr); nh := nh + nf;
    pago := case when s.pay > 0 then kv_earn(s.village_id, s.pay) else 0 end;
    update kv_gw_sides set dmg = dmg + d, managed = managed + md::int, paid = paid + pago where gw_id = g.id and village_id = s.village_id;
    sides := jsonb_set(sides, array[s.village_id::text], (sides->s.village_id::text) || jsonb_build_object('d', d, 'x', nd, 'h', nf));
    perform kv_log_add(s.village_id, 'grandeguerra', format('Turno %s: %s de dano em %s. Mortos: %s. Feridos: %s.', g.turn, d, defs->'fronts'->>(fr - 1), nd, nf) || case when pago > 0 then format(' Soldo: +%s ryō.', round(pago)) else '' end);
  end loop;
  -- o inimigo se recompõe a cada frente rompida; o dano que sobra passa para a fase seguinte
  hs := g.hp0[1] + g.hp0[2] + g.hp0[3]; g.hp[f] := least(g.hp0[f], g.hp[f] + round(hs * 0.02 * k)); x := soma;
  for fr in f..3 loop d := least(x, g.hp[fr]); g.hp[fr] := g.hp[fr] - d; x := x - d; end loop;
  insert into kv_gw_turns(gw_id, turn, report) values (g.id, g.turn, jsonb_build_object('phase', f, 'crit', crit, 'share', to_jsonb(array[round(100 * pw[1] / tot), round(100 * pw[2] / tot), round(100 * pw[3] / tot)]), 'broke', to_jsonb(roto), 'dmg', soma, 'left', round(100 * (g.hp[1] + g.hp[2] + g.hp[3]) / hs, 1), 'dead', jsonb_array_length(mortos), 'hurt', nh, 'names', (select coalesce(jsonb_agg(e), '[]') from (select e from jsonb_array_elements(mortos) e limit 24) q), 'sides', sides, 'at', now()));
  update kv_gw set hp = g.hp where id = g.id; perform kv_feel(array(select resident_id from kv_gw_troops where gw_id = g.id and dead_turn is null), 1.2, 'na Grande Guerra');
  update kv_residents r set xp = xp + 60 from kv_gw_troops t where t.gw_id = g.id and t.dead_turn is null and r.id = t.resident_id and r.status = 'morador';
  if g.hp[1] + g.hp[2] + g.hp[3] <= 0 then perform kv_gw_end(g.id, true); elsif g.turn >= 12 then perform kv_gw_end(g.id, false);
  else
    update kv_gw set turn = turn + 1, turn_at = turn_at + interval '6 hours' where id = g.id returning * into g;
    if kv_gw_phase(g) > f then perform kv_feed_add('guerra', format('Grande Guerra, turno %s: %s %s', g.turn, kv_gw_defs()->case when kv_gw_phase(g) = 3 then g.villain else '2' end->>'name' || ' entra em cena.', kv_gw_defs()->case when kv_gw_phase(g) = 3 then g.villain else '2' end->>'d')); end if;
    if k > 0 then perform kv_feed_add('guerra', format('Grande Guerra, turno %s: faltou gente e a frente rompeu em %s. O inimigo se recompôs.', g.turn - 1, (select string_agg(defs->'fronts'->>(i - 1), ' e ') from generate_series(1, 3) i where roto[i]))); end if;
    perform kv_gw_muster(g.id, g.ends_at);
  end if;
end $$;
create or replace function kv_gw_tick() returns void language plpgsql set search_path to 'public' as $$
declare g kv_gw; s kv_seasons; w timestamptz;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_gw')) then return; end if;
  select * into g from kv_gw where status < 2 order by id desc limit 1;
  if g.id is null then
    select * into s from kv_seasons where not closed and id > 0 and id = kv_cfg('temporada') limit 1; if s.id is null then return; end if;
    w := kv_gw_when(s.ends_at); if w is not null and now() >= w - interval '7 days' and now() < w and not exists (select 1 from kv_gw where season = s.id) then perform kv_gw_call(w); end if;
  elsif g.status = 0 and g.starts_at <= now() then perform kv_gw_begin(g.id);
  elsif g.status = 1 and g.turn_at <= now() then perform kv_gw_turn(g.id); end if;
end $$;
select pg_temp.troca('kv_minute()', $q$  begin perform kv_push_tick();$q$, $q$  begin perform kv_gw_tick(); exception when others then raise warning 'grande guerra: %', sqlerrm; end;
  begin perform kv_push_tick();$q$);

---------------------------------------------------------------- o Kage
create or replace function kv_gw_refuse(p_out boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); g kv_gw;
begin
  select * into g from kv_gw where status = 0 order by id desc limit 1 for update; if g.id is null then raise exception 'Só dá para decidir isso antes de a guerra começar.'; end if;
  insert into kv_gw_sides(gw_id, village_id, refused) values (g.id, v.id, coalesce(p_out, false)) on conflict (gw_id, village_id) do update set refused = excluded.refused;
end $$;
create or replace function kv_gw_order(p_turn int, p_front int, p_stance text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); g kv_gw;
begin
  select * into g from kv_gw where status = 1 order by id desc limit 1; if g.id is null then raise exception 'A Grande Guerra não está acontecendo agora.'; end if;
  if p_turn is null or p_turn not in (g.turn, g.turn + 1) or p_turn > 12 then raise exception 'Dá para mandar ordens só para este turno e para o próximo.'; end if;
  if p_front is null or p_front not between 1 and 3 then raise exception 'Escolha uma frente.'; end if; if p_stance is null or not kv_gw_stances() ? p_stance then raise exception 'Escolha como lutar.'; end if;
  update kv_gw_sides set orders = orders || jsonb_build_object(p_turn::text, jsonb_build_object('f', p_front, 's', p_stance)) where gw_id = g.id and village_id = v.id and not refused; if not found then raise exception 'Sua vila não está nesta guerra.'; end if;
end $$;
create or replace function kv_grande_guerra() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); g kv_gw; s kv_seasons;
begin
  select * into g from kv_gw order by id desc limit 1; select * into s from kv_seasons where not closed order by id desc limit 1;
  return jsonb_build_object('defs', kv_gw_defs(), 'stances', kv_gw_stances(), 'tree', kv_tree_now(), 'when', case when s.id > 0 then kv_gw_when(s.ends_at) end, 'season', kv_cfg('temporada'), 'active', kv_work_active(v),
    'war', case when g.id is not null then jsonb_build_object('id', g.id, 'season', g.season, 'status', g.status, 'starts_at', g.starts_at, 'ends_at', g.ends_at, 'closed_at', g.closed_at, 'turn', g.turn, 'turn_at', g.turn_at, 'phase', case when g.status > 0 then kv_gw_phase(g) end, 'villain', g.villain, 'crit', g.crits[g.turn], 'crit2', case when g.status = 1 then g.crits[g.turn + 1] end,
      'hp', to_jsonb(g.hp), 'hp0', to_jsonb(g.hp0),
      'mine', (select to_jsonb(z) - 'gw_id' - 'village_id' || jsonb_build_object('n', (select count(*) from kv_gw_troops t join kv_residents r on r.id = t.resident_id where t.gw_id = g.id and t.village_id = v.id and t.dead_turn is null and coalesce(r.injured_until, now()) <= now()), 'hurt', (select count(*) from kv_gw_troops t join kv_residents r on r.id = t.resident_id where t.gw_id = g.id and t.village_id = v.id and t.dead_turn is null and r.injured_until > now()), 'dead', (select count(*) from kv_gw_troops t where t.gw_id = g.id and t.village_id = v.id and t.dead_turn is not null)) from kv_gw_sides z where z.gw_id = g.id and z.village_id = v.id),
      'sides', (select coalesce(jsonb_agg(jsonb_build_object('id', z.village_id, 'name', w.name, 'crest', w.crest, 'color', w.color, 'refused', z.refused, 'pow', z.pow, 'dmg', z.dmg, 'managed', z.managed, 'effort', coalesce(z.effort, round(z.dmg / nullif(z.pow0 * (g.turn - 1), 0), 2)), 'f', (z.orders->g.turn::text->>'f')::int, 'f2', (z.orders->(g.turn + 1)::text->>'f')::int, 'dead', (select count(*) from kv_gw_troops t where t.gw_id = g.id and t.village_id = z.village_id and t.dead_turn is not null)) order by z.refused, z.dmg desc, z.pow desc), '[]') from kv_gw_sides z join kv_villages w on w.id = z.village_id where z.gw_id = g.id),
      'turns', (select coalesce(jsonb_agg(jsonb_build_object('turn', x.turn, 'r', (x.report - 'sides') || jsonb_build_object('mine', x.report->'sides'->v.id::text)) order by x.turn desc), '[]') from kv_gw_turns x where x.gw_id = g.id),
      'fallen', (select coalesce(jsonb_agg(jsonb_build_object('n', t.name, 'v', w.name, 'mine', t.village_id = v.id, 't', t.dead_turn, 'f', t.front) order by (t.village_id = v.id) desc, t.dead_turn, t.name), '[]') from (select * from kv_gw_troops where gw_id = g.id and dead_turn is not null order by dead_turn desc limit 200) t join kv_villages w on w.id = t.village_id)) end);
end $$;

-- trégua: durante a guerra ninguém ataca quem está lutando pelo mundo
create or replace function kv_shield(v kv_villages) returns timestamptz language sql stable set search_path to 'public' as $$
  select greatest(case when v.shield_off then v.protected_until else greatest(v.protected_until, v.created_at + make_interval(days => kv_cfg('beginner_days')::int)) end,
    (select max(g.ends_at) from kv_gw g join kv_gw_sides s on s.gw_id = g.id where g.status = 1 and s.village_id = v.id and not s.refused)) $$;
select pg_temp.troca('kv_land_attack(text,bigint[])', $q$if l.shield_until > now() then$q$, $q$if kv_gw_in(o.id) then raise exception '% está lutando na Grande Guerra. Há trégua até ela acabar.', o.name; end if; if l.shield_until > now() then$q$);
-- os raids param para a guerra
select pg_temp.troca('kv_raid_tick()', $q$if not exists (select 1 from kv_raids where status < 2) and$q$, $q$if not exists (select 1 from kv_raids where status < 2) and not exists (select 1 from kv_gw where status < 2 and starts_at < now() + interval '4 days') and$q$);
select pg_temp.troca('kv_push_kind(text,text)', $q$when k = 'raid' and$q$, $q$when k = 'grandeguerra' then 'guerra' when k = 'raid' and$q$);
select pg_temp.troca('kv_cash_cat(text)', $q$when fn = 'kv_threat_tick' then 'ameaca'$q$, $q$when fn like 'kv\_inv\_%' or fn like 'kv\_gw%' then 'guerra' when fn like 'kv\_land%' then 'terra' when fn like 'kv\_forge%' or fn = 'kv_brew_use' then 'forja' when fn = 'kv_threat_tick' then 'ameaca'$q$);
select pg_temp.troca('kv_state(jsonb)', $q$'raid', (select count(*)$q$, $q$'gw', (select jsonb_build_object('status', q.status, 'at', case when q.status = 0 then q.starts_at else q.turn_at end, 'turn', q.turn, 'order', q.status = 1 and exists (select 1 from kv_gw_sides z where z.gw_id = q.id and z.village_id = v.id and not z.refused and not z.orders ? q.turn::text)) from kv_gw q where q.status < 2 order by q.id desc limit 1), 'raid', (select count(*)$q$);
revoke all on function kv_gw_in(uuid), kv_gw_muster(bigint,timestamptz), kv_gw_call(timestamptz), kv_gw_begin(bigint), kv_gw_give(uuid,jsonb), kv_gw_end(bigint,boolean), kv_gw_turn(bigint), kv_gw_tick() from public, anon, authenticated;
revoke all on function kv_gw_refuse(boolean), kv_gw_order(int,int,text), kv_grande_guerra() from public, anon; grant execute on function kv_gw_refuse(boolean), kv_gw_order(int,int,text), kv_grande_guerra() to authenticated;
