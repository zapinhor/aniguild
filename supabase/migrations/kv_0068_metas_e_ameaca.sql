-- Metas do dia (3 por dia, com sequência que perdoa um dia de atraso) e ameaça do país (chefe que as vilas enfrentam juntas).

create table if not exists kv_daily (
  village_id uuid not null references kv_villages(id) on delete cascade, day date not null, goals text[] not null, claimed text[] not null default '{}', full_at timestamptz,
  primary key (village_id, day));
alter table kv_daily enable row level security;
alter table kv_villages add column if not exists streak int not null default 0, add column if not exists streak_at timestamptz, add column if not exists streak_best int not null default 0;

create table if not exists kv_threats (
  id bigint generated always as identity primary key, country text not null, code text not null, name text not null, story text not null, hp0 numeric not null, hp numeric not null, pool numeric not null,
  opened_at timestamptz not null default now(), ends_at timestamptz not null, status int not null default 0, closed_at timestamptz);   -- 0 ativa, 1 vencida, 2 foi embora
create unique index if not exists kv_threats_open on kv_threats(country) where status = 0;
create table if not exists kv_threat_groups (
  id bigint generated always as identity primary key, threat_id bigint not null references kv_threats(id) on delete cascade, village_id uuid not null references kv_villages(id) on delete cascade,
  ids bigint[] not null, names text not null, pow numeric not null, started_at timestamptz not null default now(), ends_at timestamptz not null, dmg numeric, pts numeric, hurt int);
create index if not exists kv_threat_groups_t on kv_threat_groups(threat_id, village_id);
create index if not exists kv_threat_groups_open on kv_threat_groups(ends_at) where dmg is null;
create index if not exists kv_threat_groups_v on kv_threat_groups(village_id);
alter table kv_threats enable row level security; alter table kv_threat_groups enable row level security;

insert into kv_config(key, value) values ('goal_ryo', 100), ('streak_grace', 36), ('threat_days', 3), ('threat_gap', 1), ('threat_hours', 2), ('threat_size', 12), ('threat_groups', 3), ('threat_rounds', 3), ('threat_ryo', 1200)
  on conflict (key) do nothing;

create or replace function kv_today() returns date language sql stable set search_path to 'public' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- ===== metas do dia =====
create or replace function kv_goal_defs() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "missao": {"name": "Envie 3 missões", "need": 3, "href": "/missoes/", "icon": "missoes"},
  "expedicao": {"name": "Envie 1 expedição", "need": 1, "href": "/expedicoes/", "icon": "expedicao"},
  "pedido": {"name": "Responda 2 pedidos do povo", "need": 2, "href": "/", "icon": "conselho"},
  "convocar": {"name": "Convoque 1 ninja", "need": 1, "href": "/convocar/", "icon": "convocar"},
  "kage": {"name": "Treine ou lute 1 vez com o seu Kage", "need": 1, "href": "/kage/", "icon": "crown"},
  "exame": {"name": "Tenha 1 equipe inscrita no Exame Chunin", "need": 1, "href": "/exame/", "icon": "scroll"},
  "morador": {"name": "Receba 2 viajantes na vila", "need": 2, "href": "/", "icon": "traveler"},
  "obra": {"name": "Termine 1 construção", "need": 1, "href": "/construcoes/", "icon": "construcoes"},
  "ameaca": {"name": "Mande 1 grupo contra a ameaça do país", "need": 1, "href": "/obra/", "icon": "sword"}}'::jsonb $$;

create or replace function kv_goal_done(p_v uuid, p_code text, p_from timestamptz) returns int language sql stable set search_path to 'public' as $$
  select case p_code
    when 'missao' then (select count(*) from kv_missions where village_id = p_v and started_at >= p_from)
    when 'expedicao' then (select count(*) from kv_expeditions where village_id = p_v and started_at >= p_from)
    when 'pedido' then (select count(*) from kv_log where village_id = p_v and at >= p_from and kind = 'conselho' and text like 'Conselho: %')
    when 'convocar' then (select count(*) from kv_log where village_id = p_v and at >= p_from and kind = 'convocacao')
    when 'kage' then (select count(*) from kv_log where village_id = p_v and at >= p_from and kind = 'kage') + (select count(*) from kv_kage k where k.village_id = p_v and k.act is not null)
    when 'exame' then (select count(*) from kv_exam_teams t join kv_exams e on e.id = t.exam_id where t.village_id = p_v and (not e.resolved or e.ends_at >= p_from))
    when 'morador' then (select coalesce(sum(coalesce(substring(text from '^(\d+) viajantes')::int, 1)), 0) from kv_log where village_id = p_v and at >= p_from and kind = 'chegada')
    when 'obra' then (select count(*) from kv_log where village_id = p_v and at >= p_from and kind = 'construcao')
    when 'ameaca' then (select count(*) from kv_threat_groups where village_id = p_v and started_at >= p_from)
    else 0 end::int $$;

-- sorteia as metas do dia só entre o que a vila consegue fazer
create or replace function kv_goal_pick(p_v uuid) returns text[] language sql stable set search_path to 'public' as $$
  with v as (select x.*, kv_torre(x.id) tw, (select count(*) from kv_teams t where t.village_id = x.id) nt from kv_villages x where x.id = p_v),
  ok as (select k from v, lateral (values ('missao', v.nt > 0), ('expedicao', v.tw >= 3 and v.nt > 0), ('pedido', true), ('convocar', v.scrolls >= 1), ('kage', exists (select 1 from kv_residents r where r.village_id = v.id and r.is_kage and r.status = 'morador')),
    ('exame', v.nt > 0), ('morador', kv_room(v.id) >= 2), ('obra', v.tw < 5), ('ameaca', exists (select 1 from kv_threats t where t.country = v.country and t.status = 0 and t.ends_at > now() + interval '6 hours'))) q(k, y) where y)
  select array_agg(k) from (select k from ok order by k <> 'ameaca' or hashtext(p_v::text || kv_today()) % 2 = 0, md5(p_v::text || kv_today() || k) limit 3) z $$;

create or replace function kv_goals() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d kv_daily; a timestamptz := kv_today()::timestamp at time zone 'America/Sao_Paulo'; tw int := kv_torre(v.id); vivo boolean;
begin
  if v.master then return null; end if;
  select * into d from kv_daily where village_id = v.id and day = kv_today();
  if d.day is null then
    insert into kv_daily(village_id, day, goals) values (v.id, kv_today(), kv_goal_pick(v.id)) on conflict do nothing;
    select * into d from kv_daily where village_id = v.id and day = kv_today();
    delete from kv_daily where village_id = v.id and day < kv_today() - 30;
  end if;
  vivo := kv_streak_alive(v);
  return jsonb_build_object('day', d.day, 'resets_at', a + interval '1 day', 'streak', case when vivo then v.streak else 0 end, 'best', v.streak_best, 'full', d.full_at is not null,
    'keep_until', case when vivo and d.full_at is null then kv_streak_until(v) end, 'ryo', kv_cfg('goal_ryo') * tw, 'bonus', kv_goal_bonus(case when vivo then v.streak else 0 end + 1, tw),
    'goals', (select jsonb_agg(kv_goal_defs()->g || jsonb_build_object('code', g, 'done', least((kv_goal_defs()->g->>'need')::int, kv_goal_done(v.id, g, a)), 'claimed', g = any(d.claimed)) order by o) from unnest(d.goals) with ordinality q(g, o)));
end $$;

-- a sequência continua se o último dia completo foi ontem, ou há até 36 horas
create or replace function kv_streak_until(v kv_villages) returns timestamptz language sql stable set search_path to 'public' as $$
  select greatest(v.streak_at + make_interval(hours => kv_cfg('streak_grace')::int), ((v.streak_at at time zone 'America/Sao_Paulo')::date + 2)::timestamp at time zone 'America/Sao_Paulo') $$;
create or replace function kv_streak_alive(v kv_villages) returns boolean language sql stable set search_path to 'public' as $$ select coalesce(v.streak > 0 and kv_streak_until(v) > now(), false) $$;
-- prêmio de completar as 3: ryō que cresce até o 7º dia e 1 pergaminho; a cada 7 dias seguidos, 3 pergaminhos
create or replace function kv_goal_bonus(p_n int, p_torre int) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('n', p_n, 'ryo', kv_cfg('goal_ryo') * p_torre * least(7, greatest(1, p_n)) / 2, 'scrolls', case when p_n % 7 = 0 and p_n > 0 then 3 else 1 end) $$;

create or replace function kv_goal_claim(p_code text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d kv_daily; a timestamptz := kv_today()::timestamp at time zone 'America/Sao_Paulo'; q numeric; b jsonb; n int;
begin
  select * into v from kv_villages where id = v.id for update;
  select * into d from kv_daily where village_id = v.id and day = kv_today() for update;
  if d.day is null or not p_code = any(d.goals) then raise exception 'Essa meta é de outro dia. Atualize a página.'; end if;
  if p_code = any(d.claimed) then raise exception 'Você já recebeu essa meta.'; end if;
  if kv_goal_done(v.id, p_code, a) < (kv_goal_defs()->p_code->>'need')::int then raise exception 'Essa meta ainda não foi cumprida.'; end if;
  q := kv_earn(v.id, kv_cfg('goal_ryo') * kv_torre(v.id));
  update kv_daily set claimed = claimed || p_code where village_id = v.id and day = d.day;
  if cardinality(d.claimed) + 1 >= cardinality(d.goals) then
    n := case when kv_streak_alive(v) then v.streak + 1 else 1 end; b := kv_goal_bonus(n, kv_torre(v.id));
    b := b || jsonb_build_object('ryo', kv_earn(v.id, (b->>'ryo')::numeric));
    update kv_villages set scrolls = scrolls + (b->>'scrolls')::int, streak = n, streak_at = now(), streak_best = greatest(streak_best, n) where id = v.id;
    update kv_daily set full_at = now() where village_id = v.id and day = d.day;
    perform kv_log_add(v.id, 'meta', format('Metas do dia completas! Sequência de %s: +%s ryō e %s.', case when n = 1 then '1 dia' else n || ' dias' end, round((b->>'ryo')::numeric), case when (b->>'scrolls')::int = 1 then '1 pergaminho' else (b->>'scrolls') || ' pergaminhos' end));
  end if;
  return jsonb_build_object('ryo', round(q), 'bonus', b);
end $$;

-- ===== ameaça do país =====
create or replace function kv_threat_def(p_country text, n int) returns jsonb language sql immutable set search_path to 'public' as $$
  select (case p_country
    when 'fogo' then '[{"code":"javali","name":"Javali Gigante da Floresta","story":"Um javali do tamanho de uma casa derruba árvores e plantações por todo o País do Fogo."},{"code":"bando","name":"Bando da Folha Seca","story":"Ninjas foragidos tomaram as estradas da floresta e cobram pedágio de todas as vilas."}]'
    when 'agua' then '[{"code":"serpente","name":"Serpente do Mar de Névoa","story":"Uma serpente marinha afunda os barcos de pesca e ninguém mais atravessa os canais."},{"code":"piratas","name":"Piratas da Maré Negra","story":"Uma frota pirata cercou as ilhas e saqueia tudo o que sai dos portos."}]'
    when 'terra' then '[{"code":"golem","name":"Golem do Desfiladeiro","story":"Um golem de pedra antigo acordou e esmaga as caravanas nas montanhas."},{"code":"bando","name":"Saqueadores da Pedreira","story":"Um exército de saqueadores tomou as minas e vende o ferro das vilas."}]'
    when 'raio' then '[{"code":"ave","name":"Águia do Trovão","story":"Uma águia enorme fez ninho nos picos e traz uma tempestade a cada voo."},{"code":"bando","name":"Mercenários do Pico Partido","story":"Mercenários com armaduras de metal condutor dominaram as passagens da serra."}]'
    else '[{"code":"escorpiao","name":"Escorpião das Dunas","story":"Um escorpião gigante cava sob as rotas e engole caravanas inteiras."},{"code":"bando","name":"Ladrões da Areia Vermelha","story":"Ladrões escondidos na tempestade roubam a água das vilas do deserto."}]' end)::jsonb -> (n % 2) $$;

-- vida da ameaça: 3 rodadas dos grupos mais fortes de cada vila ativa do país
create or replace function kv_threat_open(c text) returns bigint language plpgsql set search_path to 'public' as $$
declare h numeric; tw int; d jsonb; i bigint; x record;
begin
  select sum(z.p), sum(kv_torre(v.id)) into h, tw from kv_villages v, lateral (select coalesce(sum(q.pw), 0) p from (select kv_power(r) pw from kv_residents r where r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage
    order by 1 desc limit (kv_cfg('threat_size') * kv_cfg('threat_groups'))::int) q) z where v.country = c and kv_work_active(v);
  if coalesce(h, 0) <= 0 then return null; end if;
  d := kv_threat_def(c, (select count(*)::int from kv_threats where country = c));
  h := greatest(2000, round(h * kv_cfg('threat_rounds'), -2));
  insert into kv_threats(country, code, name, story, hp0, hp, pool, ends_at) values (c, d->>'code', d->>'name', d->>'story', h, h, kv_cfg('threat_ryo') * tw, now() + make_interval(days => kv_cfg('threat_days')::int)) on conflict do nothing returning id into i;
  if i is not null then
    for x in select id from kv_villages v where v.country = c and v.status = 'ativa' and not v.master loop
      perform kv_log_add(x.id, 'ameaca', format('Ameaça no país: %s! %s Junte forças com as vilas vizinhas na aba Meu país.', d->>'name', d->>'story')); end loop;
    perform kv_feed_add('ameaca', format('%s apareceu no %s. As vilas de lá têm %s dias para vencer.', d->>'name', kv_country_name(c), kv_cfg('threat_days')::int));
  end if;
  return i;
end $$;

create or replace function kv_country_name(c text) returns text language sql immutable set search_path to 'public' as $$
  select case c when 'agua' then 'País da Água' when 'fogo' then 'País do Fogo' when 'vento' then 'País do Vento' when 'terra' then 'País da Terra' else 'País do Raio' end $$;

-- quem está atrás das outras vilas ganha até 2x pontos (só na divisão do prêmio; o dano é o mesmo)
create or replace function kv_threat_catch(p_t bigint, p_v uuid) returns numeric language sql stable set search_path to 'public' as $$
  select 1 + greatest(0, least(1, 1 - coalesce((select sum(dmg) from kv_threat_groups where threat_id = p_t and village_id = p_v), 0) / nullif((select avg(s) from (select sum(dmg) s from kv_threat_groups where threat_id = p_t and village_id <> p_v and dmg is not null group by village_id) z), 0))) $$;

create or replace function kv_threat_send(p_ids bigint[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_threats; fim timestamptz := now() + make_interval(hours => kv_cfg('threat_hours')::int); pw numeric;
begin
  if v.master then raise exception 'A vila mestre fica de fora.'; end if;
  select * into t from kv_threats where country = v.country and status = 0 and ends_at > now() for share;
  if t.id is null then raise exception 'Não há ameaça no seu país agora.'; end if;
  perform 1 from kv_villages where id = v.id for update;
  if (select count(*) from kv_threat_groups where threat_id = t.id and village_id = v.id and dmg is null) >= kv_cfg('threat_groups') then raise exception 'Você já tem % grupos lutando. Espere um voltar.', kv_cfg('threat_groups')::int; end if;
  p_ids := array(select distinct unnest(p_ids));
  if exists (select 1 from kv_residents where id = any(p_ids) and is_kage) then raise exception 'O Kage não vai com o grupo.'; end if;
  perform kv_take_ninjas(v.id, p_ids, 1, kv_cfg('threat_size')::int, fim, 0, 12);
  pw := kv_group_power(p_ids, v.id);
  insert into kv_threat_groups(threat_id, village_id, ids, names, pow, ends_at) values (t.id, v.id, p_ids, (select string_agg(name, ', ' order by kv_power(r) desc) from kv_residents r where id = any(p_ids)), pw, fim);
  return jsonb_build_object('ends_at', fim, 'pow', round(pw));
end $$;

create or replace function kv_threat_tick() returns void language plpgsql set search_path to 'public' as $$
declare g kv_threat_groups; t kv_threats; c text; x record; d numeric; m int; tot numeric; best uuid; share numeric; pay numeric; frac numeric;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_threat')) then return; end if;
  for g in select * from kv_threat_groups where dmg is null and ends_at <= now() order by ends_at, id for update skip locked loop
    select * into t from kv_threats where id = g.threat_id for update;
    d := round(g.pow * (0.85 + random() * 0.3)); m := 0;
    for x in select r.* from kv_residents r where r.id = any(g.ids) and r.village_id = g.village_id and r.status = 'morador' loop
      if random() < 0.06 then m := m + 1; update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '6 hours') where id = x.id; end if; end loop;
    update kv_residents set xp = xp + 60, busy_until = null, rest_until = greatest(coalesce(rest_until, now()), now() + interval '1 hour'), mood = mood + 1 where id = any(g.ids) and village_id = g.village_id and status = 'morador';
    perform kv_train(g.ids, 0.3, 20);
    update kv_threat_groups set dmg = d, pts = round(d * kv_threat_catch(g.threat_id, g.village_id)), hurt = m where id = g.id;
    update kv_threats set hp = greatest(0, hp - d) where id = t.id and status = 0;
    perform kv_log_add(g.village_id, 'ameaca', format('%s ninjas voltaram da luta contra %s: %s de dano%s.', cardinality(g.ids), t.name, d, case when m > 0 then format(' e %s ferido%s', m, case when m > 1 then 's' else '' end) else '' end));
  end loop;
  for t in select * from kv_threats q where status = 0 and (hp <= 0 or ends_at <= now() and not exists (select 1 from kv_threat_groups where threat_id = q.id and dmg is null)) for update loop
    -- quem ainda estava a caminho quando a ameaça caiu volta para casa e conta com o que ia causar
    for g in select * from kv_threat_groups where threat_id = t.id and dmg is null loop
      update kv_residents set xp = xp + 30, busy_until = null where id = any(g.ids) and village_id = g.village_id and status = 'morador';
      update kv_threat_groups set dmg = round(g.pow / 2), pts = round(g.pow / 2 * kv_threat_catch(g.threat_id, g.village_id)), hurt = 0 where id = g.id;
    end loop;
    frac := case when t.hp <= 0 then 1 else 0.4 * (1 - t.hp / t.hp0) end;
    select sum(pts) into tot from kv_threat_groups where threat_id = t.id;
    select village_id into best from kv_threat_groups where threat_id = t.id group by 1 order by sum(pts) desc, 1 limit 1;
    update kv_threats set status = case when t.hp <= 0 then 1 else 2 end, closed_at = now() where id = t.id;
    for x in select s.village_id, sum(s.pts) p from kv_threat_groups s join kv_villages v on v.id = s.village_id where s.threat_id = t.id and v.status = 'ativa' group by 1 order by 1 loop
      share := greatest(0.1, x.p / nullif(tot, 0)); pay := kv_earn(x.village_id, round(t.pool * share * frac));
      update kv_villages set prestige = prestige + case when t.hp <= 0 then 15 else 0 end, scrolls = scrolls + case when t.hp <= 0 then 2 + (x.village_id = best)::int else 0 end where id = x.village_id;
      perform kv_log_add(x.village_id, 'ameaca', case when t.hp <= 0 then format('%s foi vencida! Sua vila fez %s%% dos pontos: +%s ryō, +%s pergaminhos e +15 de prestígio.', t.name, round(100 * x.p / nullif(tot, 0)), round(pay), 2 + (x.village_id = best)::int)
        else format('%s foi embora sem ser vencida. Pelo esforço, sua vila recebeu %s ryō.', t.name, round(pay)) end);
    end loop;
    perform kv_feed_add('ameaca', case when t.hp <= 0 then format('As vilas do %s venceram: %s. Quem mais ajudou foi %s.', kv_country_name(t.country), t.name, (select name from kv_villages where id = best))
      else format('%s foi embora do %s sem ser vencida.', t.name, kv_country_name(t.country)) end, best);
  end loop;
  foreach c in array array['agua', 'fogo', 'raio', 'terra', 'vento'] loop
    if not exists (select 1 from kv_threats where country = c and (status = 0 or closed_at > now() - make_interval(hours => (kv_cfg('threat_gap') * 24)::int))) then perform kv_threat_open(c); end if;
  end loop;
end $$;

create or replace function kv_threat() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_threats;
begin
  select * into t from kv_threats where country = v.country order by status = 0 desc, id desc limit 1;
  return jsonb_build_object('country', v.country, 'me', v.id, 'size', kv_cfg('threat_size'), 'groups', kv_cfg('threat_groups'), 'hours', kv_cfg('threat_hours'),
    'next_at', case when t.status > 0 then t.closed_at + make_interval(hours => (kv_cfg('threat_gap') * 24)::int) end,
    'threat', case when t.id is not null then to_jsonb(t) end, 'catch', round(kv_threat_catch(t.id, v.id), 2),
    'mine', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'n', cardinality(g.ids), 'names', g.names, 'pow', round(g.pow), 'started_at', g.started_at, 'ends_at', g.ends_at, 'dmg', g.dmg, 'pts', g.pts, 'hurt', g.hurt) order by g.id desc), '[]') from (select * from kv_threat_groups where threat_id = t.id and village_id = v.id order by id desc limit 12) g),
    'villages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'dmg', x.d, 'pts', x.p, 'out', x.o) order by x.p desc, x.name), '[]') from (select w.id, w.name, coalesce(sum(g.dmg), 0) d, coalesce(sum(g.pts), 0) p, count(*) filter (where g.id is not null and g.dmg is null) o
      from kv_villages w left join kv_threat_groups g on g.village_id = w.id and g.threat_id = t.id where w.country = v.country and w.status = 'ativa' and not w.master group by w.id, w.name) x),
    'others', (select coalesce(jsonb_agg(jsonb_build_object('country', o.country, 'name', o.name, 'pct', ceil(100 * o.hp / o.hp0)) order by o.country), '[]') from kv_threats o where o.status = 0 and o.country <> v.country));
end $$;

do $mig$
declare r record; src text; n int;
begin
  for r in select * from (values
    ('kv_minute', $a$  begin perform kv_reserve_tick();$a$, $b$  begin perform kv_threat_tick(); exception when others then raise warning 'ameaça do país: %', sqlerrm; end;
  begin perform kv_reserve_tick();$b$)
  ) t(fn, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes', r.fn, n; end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;

do $$ declare f text; begin
  foreach f in array array['kv_today()', 'kv_goal_defs()', 'kv_goal_done(uuid,text,timestamptz)', 'kv_goal_pick(uuid)', 'kv_streak_until(kv_villages)', 'kv_streak_alive(kv_villages)', 'kv_goal_bonus(int,int)', 'kv_threat_def(text,int)', 'kv_threat_open(text)', 'kv_country_name(text)', 'kv_threat_catch(bigint,uuid)', 'kv_threat_tick()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
  foreach f in array array['kv_goals()', 'kv_goal_claim(text)', 'kv_threat_send(bigint[])', 'kv_threat()'] loop
    execute format('revoke all on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop;
end $$;
