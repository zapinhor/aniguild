-- Obra do país: as vilas do mesmo país juntam ryō numa obra. Pronta, quem ajudou ganha 3 dias com +5 pontos na chance máxima das missões.
insert into kv_config(key, value, note) values
  ('work_bonus', 0.05, 'obra do país: quanto sobe a chance máxima das missões'), ('work_days', 3, 'obra do país: dias de bônus'), ('work_gap', 1, 'obra do país: dias entre o começo de uma obra e o da próxima'),
  ('work_big', 200000, 'obra do país: cofre a partir do qual a vila paga a parte inteira'), ('work_light', 0.10, 'obra do país: parte do cofre que a vila em crescimento paga'),
  ('work_min', 0.25, 'obra do país: fração da parte que dá direito ao bônus (vila grande)'), ('work_idle', 2, 'obra do país: dias sem entrar no jogo até a vila sair da conta')
on conflict (key) do update set value = excluded.value, note = excluded.note;

-- última vez que o jogador abriu o jogo (last_tick não serve: o servidor atualiza todas as vilas sozinho)
alter table kv_villages add column if not exists seen_at timestamptz not null default now();

create table if not exists kv_works (
  id bigint generated always as identity primary key, country text not null, name text not null, goal numeric not null default 0, got numeric not null default 0,
  opened_at timestamptz not null default now(), done_at timestamptz, bonus_until timestamptz);
create unique index if not exists kv_works_one_open on kv_works(country) where done_at is null;
create table if not exists kv_work_shares (
  work_id bigint not null references kv_works(id) on delete cascade, village_id uuid not null references kv_villages(id) on delete cascade,
  share numeric not null, need numeric not null, gave numeric not null default 0, bonus boolean not null default false, primary key (work_id, village_id));
create index if not exists kv_work_shares_village on kv_work_shares(village_id);
alter table kv_works enable row level security; alter table kv_work_shares enable row level security;

create or replace function kv_work_name(c text, n int) returns text language sql immutable set search_path to 'public' as $$
  select (case c when 'fogo' then array['Ponte da Grande Floresta','Santuário do Fogo','Estrada do Vale do Fim','Torre de Vigia da Mata']
    when 'agua' then array['Farol da Névoa','Porto das Mil Ilhas','Ponte sobre o Mar','Santuário das Marés']
    when 'vento' then array['Muralha contra a Areia','Poço do Grande Oásis','Caravançará do Deserto','Torre dos Ventos']
    when 'terra' then array['Túnel da Grande Rocha','Fortaleza do Desfiladeiro','Ponte das Montanhas','Santuário da Pedra']
    else array['Ponte das Nuvens','Torre do Trovão','Santuário do Relâmpago','Escadaria dos Picos'] end)[1 + (n % 4)]
$$;

-- fim do bônus da vila (nulo = sem bônus)
create or replace function kv_work_until(v uuid) returns timestamptz language sql stable set search_path to 'public' as $$
  select max(w.bonus_until) from kv_work_shares s join kv_works w on w.id = s.work_id where s.village_id = v and s.bonus and w.bonus_until > now()
$$;

-- vila que conta agora: ativa, não mestre, com cofre (mais de 1 dia) e jogador que entrou há pouco
create or replace function kv_work_active(v kv_villages) returns boolean language sql stable set search_path to 'public' as $$
  select v.status = 'ativa' and not v.master and v.owner is not null and v.seen_at > now() - make_interval(hours => (kv_cfg('work_idle') * 24)::int) and kv_vault(v.id) is not null
$$;

-- acerta a meta e, se já juntou tudo, entrega o bônus. Quem chama precisa ter travado a linha da obra ANTES de qualquer vila.
create or replace function kv_work_check(w_id bigint) returns boolean language plpgsql set search_path to 'public' as $$
declare w kv_works; g numeric; act int; x record; fim timestamptz;
begin
  select * into w from kv_works where id = w_id and done_at is null for update;
  if w.id is null then return false; end if;
  -- vila que chegou depois entra na conta; a parte de cada uma fica fixa enquanto a obra dura
  insert into kv_work_shares(work_id, village_id, share, need)
    select w.id, z.id, z.share, ceil(z.share * case when z.big then kv_cfg('work_min') else 1 end) from (
      select v.id, kv_vault(v.id) >= kv_cfg('work_big') big, ceil(kv_vault(v.id) * case when kv_vault(v.id) >= kv_cfg('work_big') then 1 else kv_cfg('work_light') end) share
      from kv_villages v where v.country = w.country and kv_work_active(v)) z where z.share > 0
    on conflict do nothing;
  -- vila parada: só conta o que já deu
  select coalesce(sum(case when kv_work_active(v) then s.share else least(s.share, s.gave) end), 0), count(*) filter (where kv_work_active(v))
    into g, act from kv_work_shares s join kv_villages v on v.id = s.village_id where s.work_id = w.id;
  update kv_works set goal = g where id = w.id;
  if act = 0 or w.got <= 0 or w.got < g then return false; end if;
  fim := now() + make_interval(hours => (kv_cfg('work_days') * 24)::int);
  update kv_works set done_at = now(), bonus_until = fim where id = w.id;
  update kv_work_shares set bonus = gave >= need where work_id = w.id;
  for x in select s.* from kv_work_shares s join kv_villages v on v.id = s.village_id where s.work_id = w.id and v.status = 'ativa' order by s.village_id loop
    perform kv_log_add(x.village_id, 'obrapais', case when x.bonus then 'A obra do país ficou pronta: ' || w.name || '! Por ' || kv_cfg('work_days')::int || ' dias, a chance máxima das suas missões sobe para ' || round((kv_cfg('mission_cap') + kv_cfg('work_bonus')) * 100) || '%.'
      else 'A obra do país ficou pronta: ' || w.name || '. Sua vila não doou o mínimo e ficou sem o bônus desta vez.' end);
  end loop;
  perform kv_feed_add('obrapais', 'As vilas do ' || (case w.country when 'agua' then 'País da Água' when 'fogo' then 'País do Fogo' when 'vento' then 'País do Vento' when 'terra' then 'País da Terra' else 'País do Raio' end) || ' terminaram uma obra: ' || w.name || '.');
  return true;
end $$;

create or replace function kv_work_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare c text; w bigint;
begin
  foreach c in array array['agua','fogo','raio','terra','vento'] loop
    select id into w from kv_works where country = c and done_at is null;
    if w is null and not exists (select 1 from kv_works where country = c and opened_at > now() - make_interval(hours => (kv_cfg('work_gap') * 24)::int))
      and exists (select 1 from kv_villages v where v.country = c and kv_work_active(v)) then
      insert into kv_works(country, name) values (c, kv_work_name(c, (select count(*)::int from kv_works where country = c))) on conflict do nothing returning id into w;
    end if;
    if w is not null then perform kv_work_check(w); end if;
  end loop;
end $$;

create or replace function kv_work_give(p_qty numeric) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); w kv_works; s kv_work_shares; q numeric; falta numeric; pronta boolean;
begin
  if v.master then raise exception 'A vila mestre fica de fora da obra do país.'; end if;
  if p_qty is null or p_qty <> p_qty or p_qty < 1 or p_qty > 1e9 then raise exception 'Escolha quanto doar.'; end if;
  select * into w from kv_works where country = v.country and done_at is null for update;   -- a obra vem antes da vila, para nunca travar com o relógio do servidor
  if w.id is null then raise exception 'Seu país não tem obra aberta agora.'; end if;
  perform kv_process(v.id);
  update kv_villages set seen_at = now() where id = v.id;
  pronta := kv_work_check(w.id);
  if pronta then return jsonb_build_object('gave', 0, 'done', true); end if;
  select * into w from kv_works where id = w.id; select * into v from kv_villages where id = v.id for update;
  if v.status <> 'ativa' then raise exception 'Sua vila não está mais ativa.'; end if;
  select * into s from kv_work_shares where work_id = w.id and village_id = v.id;
  if s.work_id is null then raise exception 'Sua vila entra na obra do país quando completar 1 dia.'; end if;
  falta := ceil(w.goal - w.got); q := least(floor(p_qty), falta);
  if q < 500 and q < falta then raise exception 'A doação mínima é de 500 ryō.'; end if;
  if v.ryo < q then raise exception 'Você não tem ryō suficiente.'; end if;
  update kv_villages set ryo = ryo - q where id = v.id;
  update kv_works set got = got + q where id = w.id;
  update kv_work_shares set gave = gave + q where work_id = w.id and village_id = v.id;
  return jsonb_build_object('gave', q, 'done', kv_work_check(w.id));
end $$;

create or replace function kv_obra() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); w kv_works;
begin
  select * into w from kv_works where country = v.country and done_at is null;
  return jsonb_build_object('me', v.id, 'country', v.country, 'ryo', floor(v.ryo), 'vault', kv_vault(v.id), 'bonus_until', kv_work_until(v.id),
    'work', case when w.id is not null then jsonb_build_object('id', w.id, 'name', w.name, 'goal', ceil(w.goal), 'got', w.got, 'opened_at', w.opened_at) end,
    'next_at', case when w.id is null then (select max(opened_at) + make_interval(hours => (kv_cfg('work_gap') * 24)::int) from kv_works where country = v.country) end,
    'shares', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'share', s.share, 'need', s.need, 'gave', s.gave, 'active', kv_work_active(x)) order by s.gave desc, x.name), '[]')
      from kv_work_shares s join kv_villages x on x.id = s.village_id where s.work_id = w.id and x.status = 'ativa'),
    'others', (select coalesce(jsonb_agg(jsonb_build_object('country', o.country, 'name', o.name, 'pct', floor(100 * o.got / greatest(1, o.goal))) order by o.country), '[]') from kv_works o where o.done_at is null and o.country <> v.country),
    'past', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'got', p.got, 'done_at', p.done_at, 'gave', coalesce(s.gave, 0), 'bonus', coalesce(s.bonus, false),
        'top', (select x.name from kv_work_shares t join kv_villages x on x.id = t.village_id where t.work_id = p.id and t.gave > 0 order by t.gave desc limit 1)) order by p.id desc), '[]')
      from (select * from kv_works where country = v.country and done_at is not null order by id desc limit 8) p left join kv_work_shares s on s.work_id = p.id and s.village_id = v.id));
end $$;

do $$
declare x record; d text;
begin
  for x in select * from (values
    ('kv_send_mission', $a$case when p_code = 'd_gato' then 0.97 end);$a$, $b$case when p_code = 'd_gato' then 0.97 when kv_work_until(v.id) is not null then kv_cfg('mission_cap') + kv_cfg('work_bonus') end);$b$),
    ('kv_state', $a$  perform kv_process(v.id);$a$, $b$  update kv_villages set seen_at = now() where id = v.id and seen_at < now() - interval '10 minutes';
  perform kv_process(v.id);$b$),
    ('kv_state', $a$    'vault', kv_vault(v.id),$a$, $b$    'work', (select jsonb_build_object('until', kv_work_until(v.id), 'todo', exists (select 1 from kv_work_shares s join kv_works w on w.id = s.work_id where s.village_id = v.id and w.done_at is null and s.gave < s.need and v.ryo >= s.need))),
    'vault', kv_vault(v.id),$b$),
    ('kv_minute', $a$ begin
  begin perform kv_auction_tick();$a$, $b$ begin
  begin perform kv_work_tick(); exception when others then raise warning 'obra do país: %', sqlerrm; end;
  begin perform kv_auction_tick();$b$)
  ) t(f, a, b) loop
    select pg_get_functiondef(oid) into strict d from pg_proc where proname = x.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, x.a, ''))) / length(x.a) <> 1 then raise exception 'Trecho não encontrado uma única vez em %: %', x.f, left(x.a, 60); end if;
    execute replace(d, x.a, x.b);
  end loop;
end $$;

revoke all on function kv_work_name(text, int), kv_work_until(uuid), kv_work_active(kv_villages), kv_work_check(bigint), kv_work_tick(), kv_work_give(numeric), kv_obra() from public, anon, authenticated;
grant execute on function kv_work_give(numeric), kv_obra() to authenticated;

select count(kv_log_add(id, 'conselho', 'Novidade: a obra do país. As vilas do mesmo país juntam ryō e, quando a obra fica pronta, quem ajudou ganha 3 dias com chance máxima de 90% nas missões. Veja em Mundo, Obra do país.'))
from kv_villages where status = 'ativa' and owner is not null and not master;
