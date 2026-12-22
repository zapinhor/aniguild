-- KageVillage 0022: bestas com cauda. Só chegam por evento: cada vila manda 2 ninjas, a melhor dupla sela a besta e ela vira a arma militar da vila (1 por vila).
create table if not exists kv_beasts (
  tails int primary key check (tails between 1 and 9), name text not null, alias text not null, about text not null, color text not null,
  village_id uuid references kv_villages(id) on delete set null, won_at timestamptz, unleashed_until timestamptz, ready_at timestamptz);
create unique index if not exists kv_beasts_one_per_village on kv_beasts(village_id) where village_id is not null;
create table if not exists kv_beast_events (
  id int generated always as identity primary key, tails int not null references kv_beasts(tails), title text not null, theme text, opened_at timestamptz not null default now(),
  starts_at timestamptz not null, ends_at timestamptz, status int not null default 0, winner uuid references kv_villages(id) on delete set null, winner_name text, show jsonb);
create unique index if not exists kv_beast_events_open on kv_beast_events((true)) where status < 2;
create table if not exists kv_beast_entries (event_id int references kv_beast_events(id) on delete cascade, village_id uuid references kv_villages(id) on delete cascade, ninja_ids bigint[] not null, at timestamptz not null default now(), primary key (event_id, village_id));
create index if not exists kv_beast_entries_village on kv_beast_entries(village_id);
create index if not exists kv_beast_events_tails on kv_beast_events(tails);
create index if not exists kv_beast_events_winner on kv_beast_events(winner);
alter table kv_beasts enable row level security; alter table kv_beast_events enable row level security; alter table kv_beast_entries enable row level security;
insert into kv_beasts(tails, name, alias, about, color) values
 (1, 'Shukaku', 'Uma Cauda', 'O guaxinim de areia que nunca dorme.', '#d6a75c'),
 (2, 'Matatabi', 'Duas Caudas', 'A gata de fogo azul: corpo inteiro em chamas e olhos de cores diferentes.', '#38bdf8'),
 (3, 'Isobu', 'Três Caudas', 'A tartaruga gigante de casco impenetrável.', '#5eead4'),
 (4, 'Son Goku', 'Quatro Caudas', 'O rei macaco que mistura fogo e terra em lava.', '#ef4444'),
 (5, 'Kokuo', 'Cinco Caudas', 'O cavalo-golfinho de vapor fervente.', '#e7e5e4'),
 (6, 'Saiken', 'Seis Caudas', 'A lesma que corrói tudo o que toca.', '#e0f2fe'),
 (7, 'Chomei', 'Sete Caudas', 'O besouro da sorte, o único que voa.', '#a3e635'),
 (8, 'Gyuki', 'Oito Caudas', 'O touro-polvo de força descomunal.', '#a78bfa'),
 (9, 'Kurama', 'Nove Caudas', 'A raposa mais temida de todas.', '#f97316') on conflict (tails) do nothing;

-- força militar: sempre ligada (+15% e +2% por cauda) e muito maior com a besta solta (+50% e +5% por cauda)
create or replace function kv_beast_bonus(v uuid) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select 1 + case when unleashed_until > now() then 0.5 + 0.05 * tails else 0.15 + 0.02 * tails end from kv_beasts where village_id = v), 1) $$;

-- toda a luta é decidida na hora em que começa e mostrada aos poucos
create or replace function kv_beast_fight(p_id int) returns void language plpgsql security definer set search_path = public as $$
declare e kv_beast_events; bst kv_beasts; n int; i int; j int; t int; x record; pows numeric[] := '{}'; sta numeric[] := '{}'; hp numeric[] := '{}'; dmg numeric[] := '{}'; med numeric; raid jsonb := '[]'; teams jsonb := '[]'; duels jsonb := '[]';
  tot numeric := 0; d numeric; alive int; rows jsonb := '[]'; fin int[]; nxt int[]; cur numeric; len numeric; rn text; a int; b int; pa numeric; pb numeric; w int; nd int := 0; ka kv_exam_ninjas; kb kv_exam_ninjas; out_ids bigint[] := '{}'; known numeric;
  hit text[] := array['Bola de Fogo','Chuva de shurikens','Clones das Sombras','Lâmina de Vento','Choque de Raio','Dragão de Água','Punho de Pedra','Kunai com papel-bomba','Chute giratório','Genjutsu'];
  roar text[] := array['varreu tudo com as caudas','cuspiu uma onda de chakra','esmagou o chão com a pata','rugiu e a pressão derrubou todos','disparou uma Bijuu Dama'];
begin
  select * into e from kv_beast_events where id = p_id and status = 0 for update skip locked;
  if e.id is null then return; end if;
  select * into bst from kv_beasts where tails = e.tails;
  i := 0;
  for x in select en.village_id, v.name vname, v.country, kv_username(v.id) player, array_agg(r.id order by array_position(en.ninja_ids, r.id)) ids,
      sum(kv_power(r)) pow, sum(r.def * 2 + r.chakra) st, sum(r.atk)::int atk, sum(r.chakra)::int chakra, sum(r.speed)::int speed, sum(r.intel)::int intel,
      jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier, 'rank', r.rank, 'kekkei', r.kekkei, 'is_kage', r.is_kage, 'age', floor(kv_age(r.born_at)), 'power', round(kv_power(r))) order by array_position(en.ninja_ids, r.id)) ns
    from kv_beast_entries en join kv_villages v on v.id = en.village_id and v.status = 'ativa' join kv_residents r on r.id = any(en.ninja_ids) and r.village_id = v.id and r.status = 'morador'
    where en.event_id = e.id and not exists (select 1 from kv_beasts q where q.village_id = v.id) group by 1, 2, 3, v.id order by random() loop
    i := i + 1; pows := pows || x.pow; sta := sta || greatest(1, x.st); hp := hp || 100.0; dmg := dmg || 0.0;
    teams := teams || jsonb_build_object('i', i, 'v', x.village_id, 'vname', x.vname, 'country', x.country, 'player', x.player, 'pow', round(x.pow), 'atk', x.atk, 'chakra', x.chakra, 'speed', x.speed, 'intel', x.intel, 'n', x.ns);
  end loop;
  n := i;
  if n = 0 then
    update kv_beast_events set status = 2, ends_at = now(), show = '{}' where id = e.id;
    perform kv_feed_add('besta', format('%s (%s) apareceu, mas nenhuma vila mandou ninjas. Ela sumiu na névoa e pode voltar.', bst.name, bst.alias));
    return;
  end if;
  select avg(z) into med from unnest(sta) z;
  -- 1º ato, 5 minutos: todos juntos para enfraquecer a besta
  t := 6;
  while t < 292 loop
    for i in 1..n loop
      if hp[i] > 0 and random() < 0.32 then
        d := pows[i] * (0.6 + random() * 0.8); dmg[i] := dmg[i] + d; tot := tot + d;
        rows := rows || jsonb_build_object('s', t + floor(random() * 5)::int, 'i', i, 'd', d, 't', hit[1 + floor(random() * array_length(hit, 1))::int]);
      end if;
    end loop;
    select count(*) into alive from unnest(hp) z where z > 0;
    select q into j from generate_subscripts(hp, 1) q where hp[q] > 0 order by random() limit 1;
    if random() < 0.35 + 0.05 * n then
      d := round(least(70, (12 + random() * 22) * least(2, greatest(0.5, med / sta[j]))));
      if hp[j] - d <= 0 and alive <= least(n, 2) then d := greatest(0, hp[j] - 5); end if;
      hp[j] := greatest(0, hp[j] - d);
      rows := rows || jsonb_build_object('s', t + 5, 'i', j, 'b', true, 'd', d, 'hp', hp[j], 't', roar[1 + floor(random() * array_length(roar, 1))::int]);
    end if;
    t := t + 6;
  end loop;
  -- em porcentagem da vida da besta: chega ao fim do ato exausta
  if tot = 0 then tot := 1; end if;
  select jsonb_agg(case when z ? 'b' then z else z || jsonb_build_object('d', round((z->>'d')::numeric / tot * 100, 1), 'hp', greatest(0, round(100 - acc / tot * 100, 1))) end order by s, o) into raid
    from (select z, o, (z->>'s')::int s, sum(case when z ? 'b' then 0 else (z->>'d')::numeric end) over (order by (z->>'s')::int, o) acc from jsonb_array_elements(rows) with ordinality q(z, o)) k;
  -- 2º ato: as 4 duplas de pé que mais feriram a besta disputam o selamento
  select array_agg(q order by dmg[q] desc) into fin from (select q from generate_subscripts(hp, 1) q where hp[q] > 0 order by dmg[q] desc limit 4) k;
  if array_length(fin, 1) = 3 then fin := array[fin[2], fin[3], fin[1]]; elsif array_length(fin, 1) = 4 then fin := array[fin[1], fin[4], fin[2], fin[3]]; end if;
  cur := 312;
  while array_length(fin, 1) > 1 loop
    rn := case when array_length(fin, 1) = 2 then 'Disputa final pelo selo' else 'Semifinal' end; nxt := '{}'; i := 1; known := cur - 12; len := case when array_length(fin, 1) = 2 then 100 else 65 end;
    while i <= array_length(fin, 1) loop
      if i = array_length(fin, 1) then nxt := nxt || fin[i]; i := i + 1; continue; end if;
      a := fin[i]; b := fin[i + 1];
      select * into ka from jsonb_populate_record(null::kv_exam_ninjas, (teams->(a - 1)) - 'n'); select * into kb from jsonb_populate_record(null::kv_exam_ninjas, (teams->(b - 1)) - 'n');
      pa := pows[a] * (0.8 + random() * 0.4) + (ka.chakra + ka.intel) * 0.6; pb := pows[b] * (0.8 + random() * 0.4) + (kb.chakra + kb.intel) * 0.6;
      w := case when pa >= pb then a else b end; nd := nd + 1;
      duels := duels || jsonb_build_object('i', nd, 'r', rn, 'a', a, 'b', b, 's', round(cur), 'e', round(cur + len), 'known', round(known), 'w', w, 'h', kv_exam_rounds(ka, kb, w = a, least(pa, pb) / greatest(1, greatest(pa, pb)), len));
      nxt := nxt || w; cur := cur + len + 10; i := i + 2;
    end loop;
    fin := nxt; cur := cur + 8;
  end loop;
  update kv_beast_events set status = 1, starts_at = least(starts_at, now()), ends_at = now() + make_interval(secs => (cur + 8)::int),
    show = jsonb_build_object('t0', now(), 'teams', teams, 'raid', coalesce(raid, '[]'), 'duels', duels, 'w', fin[1], 'ko', (select coalesce(jsonb_agg(q), '[]') from generate_subscripts(hp, 1) q where hp[q] <= 0)) where id = e.id;
  insert into kv_log(village_id, kind, text) select id, 'besta', format('%s atacou! Assista ao vivo na aba Bestas com cauda.', bst.name) from kv_villages where status = 'ativa';
  perform kv_feed_add('besta', format('%s (%s) apareceu! %s vila(s) mandaram seus melhores ninjas. A luta está ao vivo.', bst.name, bst.alias, n));
end $$;

create or replace function kv_beast_advance() returns void language plpgsql security definer set search_path = public as $$
declare e kv_beast_events; b kv_beasts; tm jsonb; i int;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_beast')) then return; end if;
  select * into e from kv_beast_events where status < 2 order by id limit 1;
  if e.status = 0 and e.starts_at <= now() then perform kv_beast_fight(e.id); return; end if;
  if e.status = 1 and e.ends_at <= now() then
    select * into b from kv_beasts where tails = e.tails;
    tm := e.show->'teams'->((e.show->>'w')::int - 1);
    update kv_beasts set village_id = v.id, won_at = now(), unleashed_until = null, ready_at = now() from kv_villages v
      where tails = e.tails and kv_beasts.village_id is null and v.id = (tm->>'v')::uuid and v.status = 'ativa' and not exists (select 1 from kv_beasts q where q.village_id = v.id);
    if found then
      update kv_villages set prestige = prestige + 50 where id = (tm->>'v')::uuid;
      update kv_residents set mood = mood + 10 where village_id = (tm->>'v')::uuid and status = 'morador';
      perform kv_log_add((tm->>'v')::uuid, 'besta', format('%s selou %s! A besta agora é a arma militar da vila.', (select string_agg(z->>'name', ' e ') from jsonb_array_elements(tm->'n') z), b.name));
      perform kv_feed_add('besta', format('%s dominou %s, a besta de %s!', tm->>'vname', b.name, b.alias), (tm->>'v')::uuid);
    end if;
    for i in select jsonb_array_elements_text(e.show->'ko')::int loop
      update kv_residents set injured_until = greatest(injured_until, now() + interval '2 hours') where status = 'morador' and id in (select (z->>'id')::bigint from jsonb_array_elements(e.show->'teams'->(i - 1)->'n') z);
    end loop;
    update kv_beast_events set status = 2, winner = (tm->>'v')::uuid, winner_name = tm->>'vname' where id = e.id;
    return;
  end if;
  if e.id is null then   -- a próxima besta aparece num domingo às 18h, daqui a umas duas semanas
    select * into b from kv_beasts where village_id is null order by tails = 9, random() limit 1;
    if b.tails is not null then
      insert into kv_beast_events(tails, title, starts_at) values (b.tails, format('A caçada de %s', b.name),
        ((date_trunc('week', (now() at time zone 'America/Sao_Paulo') + interval '7 days') + interval '6 days 18 hours') at time zone 'America/Sao_Paulo'));
      perform kv_feed_add('besta', format('Rastros de %s (%s) foram vistos. Escolha 2 ninjas na aba Bestas com cauda.', b.name, b.alias));
    end if;
  end if;
end $$;

create or replace function kv_beast_enter(p_event int, p_ninjas bigint[]) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_beast_events;
begin
  select * into e from kv_beast_events where id = p_event and status = 0 and starts_at > now() for share;
  if e.id is null then raise exception 'As inscrições para essa besta já fecharam.'; end if;
  if coalesce(cardinality(p_ninjas), 0) = 0 then delete from kv_beast_entries where event_id = e.id and village_id = v.id; return; end if;
  if exists (select 1 from kv_beasts where village_id = v.id) then raise exception 'Sua vila já guarda uma besta com cauda. O limite é uma por vila.'; end if;
  if cardinality(p_ninjas) <> 2 or (select count(distinct id) from kv_residents where id = any(p_ninjas) and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0 and kv_age(born_at) >= 12) <> 2 then
    raise exception 'Escolha exatamente 2 ninjas formados da sua vila.'; end if;
  insert into kv_beast_entries(event_id, village_id, ninja_ids) values (e.id, v.id, p_ninjas) on conflict (event_id, village_id) do update set ninja_ids = excluded.ninja_ids, at = now();
end $$;

create or replace function kv_beast_unleash() returns timestamptz language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); b kv_beasts;
begin
  select * into b from kv_beasts where village_id = v.id for update;
  if b.tails is null then raise exception 'Sua vila não tem uma besta com cauda.'; end if;
  if b.ready_at > now() then raise exception '% ainda está recuperando as forças.', b.name; end if;
  update kv_beasts set unleashed_until = now() + interval '2 hours', ready_at = now() + interval '3 days' where tails = b.tails;
  perform kv_log_add(v.id, 'besta', format('%s foi solta! Ataque e defesa +%s%% por 2 horas.', b.name, 50 + 5 * b.tails));
  perform kv_feed_add('besta', format('%s soltou %s. O chão treme.', v.name, b.name), v.id);
  return now() + interval '2 hours';
end $$;

-- o que ainda não aconteceu na luta não sai do servidor (10 s de folga entre duas atualizações da tela)
create or replace function kv_beast_json(e kv_beast_events) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', e.id, 'tails', e.tails, 'title', e.title, 'theme', e.theme, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'status', e.status, 'winner', e.winner, 'winner_name', e.winner_name,
    't0', e.show->'t0', 'teams', coalesce(e.show->'teams', '[]'), 'w', case when e.status = 2 then e.show->'w' end,
    'raid', (select coalesce(jsonb_agg(z order by o), '[]') from jsonb_array_elements(coalesce(e.show->'raid', '[]')) with ordinality q(z, o) where (z->>'s')::int <= k.s + 10),
    'duels', (select coalesce(jsonb_agg(z - 'w' - 'h' - 'known' || case when (z->>'e')::int <= k.s then jsonb_build_object('w', z->'w') else '{}' end
        || jsonb_build_object('h', (select coalesce(jsonb_agg(h order by o), '[]') from jsonb_array_elements(z->'h') with ordinality q(h, o) where (z->>'s')::int + (h->>0)::numeric <= k.s + 10)) order by (z->>'i')::int), '[]')
      from jsonb_array_elements(coalesce(e.show->'duels', '[]')) z where (z->>'known')::int <= k.s))
  from (select case when e.status = 2 then 100000 else extract(epoch from now() - (e.show->>'t0')::timestamptz) end s) k $$;

create or replace function kv_beasts() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_beast_events; l kv_beast_events;
begin
  select * into e from kv_beast_events where status < 2 order by id limit 1;
  select * into l from kv_beast_events where status = 2 and show ? 'teams' order by id desc limit 1;
  return jsonb_build_object('now', now(), 'me', v.id,
    'beasts', (select jsonb_agg(jsonb_build_object('tails', b.tails, 'name', b.name, 'alias', b.alias, 'about', b.about, 'color', b.color, 'village_id', b.village_id, 'village', x.name, 'unleashed_until', b.unleashed_until, 'ready_at', b.ready_at) order by b.tails)
      from kv_beasts b left join kv_villages x on x.id = b.village_id),
    'event', case when e.id is not null then kv_beast_json(e) || jsonb_build_object('mine', coalesce((select to_jsonb(ninja_ids) from kv_beast_entries where event_id = e.id and village_id = v.id), '[]'),
      'entries', (select coalesce(jsonb_agg(jsonb_build_object('village_id', x.id, 'name', x.name, 'country', x.country, 'player', kv_username(x.id),
          'n', (select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier, 'rank', r.rank, 'is_kage', r.is_kage, 'age', floor(kv_age(r.born_at)), 'power', round(kv_power(r)))) from kv_residents r where r.id = any(en.ninja_ids) and r.status = 'morador')) order by en.at), '[]')
        from kv_beast_entries en join kv_villages x on x.id = en.village_id where en.event_id = e.id)) end,
    'last', case when l.id is not null then kv_beast_json(l) end);
end $$;

-- vila que cai solta a besta
create or replace function kv_beast_free() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update kv_beasts set village_id = null, unleashed_until = null where village_id = new.id;
  return new;
end $$;
drop trigger if exists kv_beast_free on kv_villages;
create trigger kv_beast_free after update of status on kv_villages for each row when (old.status = 'ativa' and new.status <> 'ativa') execute function kv_beast_free();

revoke all on function kv_beast_bonus(uuid), kv_beast_fight(int), kv_beast_advance(), kv_beast_json(kv_beast_events), kv_beast_free() from public, anon, authenticated;
revoke all on function kv_beasts(), kv_beast_enter(int, bigint[]), kv_beast_unleash() from public, anon;
grant execute on function kv_beasts(), kv_beast_enter(int, bigint[]), kv_beast_unleash() to authenticated;

-- a besta pesa no ataque e na defesa
do $do$
declare d text; r record;
begin
  for r in select * from (values
    ('kv_defense_power', $a$case when kv_legend_bonus(v, 'defesa') then 1.2 else 1 end$a$, $b$case when kv_legend_bonus(v, 'defesa') then 1.2 else 1 end * kv_beast_bonus(v)$b$),
    ('kv_resolve_attack', $a$case when kv_legend_bonus(va.id, 'ataque') then 1.2 else 1 end$a$, $b$case when kv_legend_bonus(va.id, 'ataque') then 1.2 else 1 end * kv_beast_bonus(va.id)$b$)) q(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception 'âncora %', r.f; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

-- primeiro evento: Natal com a Matatabi, 25/12 às 18h de Brasília
insert into kv_beast_events(tails, title, theme, starts_at) select 2, 'Noite de Natal: a gata de fogo azul', 'natal', '2026-12-25 21:00:00+00' where not exists (select 1 from kv_beast_events);
select kv_feed_add('besta', 'EVENTO DE NATAL: Matatabi, a Duas Caudas, aparece em 25/12 às 18h. Cada vila manda 2 ninjas; quem selar a besta fica com ela.');
insert into kv_log(village_id, kind, text) select id, 'besta', 'Evento de Natal: Matatabi, a Duas Caudas, aparece em 25/12 às 18h. Escolha seus 2 ninjas na aba Bestas com cauda.' from kv_villages where status = 'ativa';
do $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('kv_besta', '* * * * *', 'select kv_beast_advance()'); end if; end $$;
