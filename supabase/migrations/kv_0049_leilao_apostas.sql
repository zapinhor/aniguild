-- Casa de leilões (lances ao vivo) e apostas no Exame Chunin, tudo em ryō do jogo.
create table if not exists kv_auctions (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('item','convocacao','besta')), item text, qty numeric not null default 1, tails int references kv_beasts(tails),
  seller uuid references kv_villages(id) on delete set null,       -- vazio = a própria casa de leilões
  min_bid numeric not null, bid numeric, bidder uuid references kv_villages(id) on delete set null, bids int not null default 0,
  opens_at timestamptz not null default now(), ends_at timestamptz not null, slot timestamptz,
  status text not null default 'aberto' check (status in ('aberto','vendido','vazio','direito','usado')), use_until timestamptz, result jsonb);
create unique index if not exists kv_auctions_slot on kv_auctions(slot) where slot is not null;
create index if not exists kv_auctions_open on kv_auctions(status, ends_at);
create table if not exists kv_auction_bids (id bigint generated always as identity primary key, auction_id bigint not null references kv_auctions(id) on delete cascade, village_id uuid not null references kv_villages(id) on delete cascade, amount numeric not null, at timestamptz not null default now());
create index if not exists kv_auction_bids_a on kv_auction_bids(auction_id, id desc);
alter table kv_auctions enable row level security; alter table kv_auction_bids enable row level security;

-- lotes da casa, em horário de São Paulo: item raro 10h→18h, pergaminhos 14h→20h, item raro 18h→21h45; sábado, das 12h às 21h, o direito de caçar uma besta
create or replace function kv_auction_slots(p_at timestamptz default now()) returns table(slot timestamptz, ends timestamptz, k text) language sql stable set search_path to 'public' as $$
  with d as (select (p_at at time zone 'America/Sao_Paulo')::date dia)
  select (d.dia + z.a) at time zone 'America/Sao_Paulo', (d.dia + z.b) at time zone 'America/Sao_Paulo', z.k from d, (values (time '10:00', time '18:00', 'raro'), (time '14:00', time '20:00', 'pergaminhos'), (time '18:00', time '21:45', 'raro'), (time '12:00', time '21:00', 'besta')) z(a, b, k)
  where z.k <> 'besta' or extract(dow from d.dia) = 6 $$;
create or replace function kv_auction_title(a kv_auctions) returns text language sql stable set search_path to 'public' as $$
  select case a.kind when 'besta' then format('Direito de caçar %s', (select name from kv_beasts where tails = a.tails)) when 'convocacao' then format('%s pergaminhos de convocação', a.qty::int) else format('%s %s', a.qty::int, kv_item_defs()->a.item->>'name') end $$;
create or replace function kv_auction_next(a kv_auctions) returns numeric language sql immutable set search_path to 'public' as $$ select case when a.bid is null then a.min_bid else greatest(a.bid + 10, ceil(a.bid * 1.05)) end $$;

create or replace function kv_auction_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare z record; a kv_auctions; it text; q numeric; t int; w text; best uuid;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_auction')) then return; end if;
  for z in select * from kv_auction_slots() s where s.slot <= now() and s.ends > now() + interval '30 minutes' and not exists (select 1 from kv_auctions x where x.slot = s.slot) order by s.slot loop
    if z.k = 'besta' then
      select tails into t from kv_beasts b where village_id is null and not exists (select 1 from kv_beast_events e where e.tails = b.tails and e.status < 2) order by random() limit 1;
      continue when t is null;
      insert into kv_auctions(kind, tails, min_bid, ends_at, slot) values ('besta', t, 3000, z.ends, z.slot) returning * into a;
      insert into kv_log(village_id, kind, text) select id, 'leilao', format('Leilão especial: %s. Lances até as 21h.', kv_auction_title(a)) from kv_villages where status = 'ativa' and kv_torre(id) >= 2;
    elsif z.k = 'pergaminhos' and random() < 0.5 then q := 10 + floor(random() * 11); insert into kv_auctions(kind, qty, min_bid, ends_at, slot) values ('convocacao', q, q * 40, z.ends, z.slot) returning * into a;
    else
      it := case when z.k = 'pergaminhos' then 'pergaminho' else (array['metal_meteoro','cristal_chakra','pergaminho'])[1 + floor(random() * 3)::int] end; q := 2 + floor(random() * 5);
      insert into kv_auctions(kind, item, qty, min_bid, ends_at, slot) values ('item', it, q, round(q * (kv_item_defs()->it->>'price')::numeric * 0.6), z.ends, z.slot) returning * into a;
    end if;
    perform kv_feed_add('leilao', format('Aberto na casa de leilões: %s, a partir de %s ryō.', kv_auction_title(a), a.min_bid));
  end loop;
  for a in select * from kv_auctions where status = 'aberto' and ends_at <= now() order by ends_at for update skip locked loop
    w := kv_auction_title(a);
    if a.bidder is not null and exists (select 1 from kv_villages where id = a.bidder and status = 'ativa') then
      select id into best from kv_villages where id = a.bidder;
      if a.kind = 'item' then perform kv_give(best, a.item, a.qty); elsif a.kind = 'convocacao' then update kv_villages set scrolls = scrolls + a.qty where id = best; end if;
      update kv_auctions set status = case when kind = 'besta' then 'direito' else 'vendido' end, use_until = case when kind = 'besta' then now() + interval '48 hours' end where id = a.id;
      if a.seller is not null then perform kv_give(a.seller, 'ryo', floor(a.bid * 0.95)); perform kv_log_add(a.seller, 'leilao', format('Seu lote (%s) saiu por %s ryō.', w, a.bid)); end if;
      perform kv_log_add(best, 'leilao', format('Arrematado: %s por %s ryō!%s', w, a.bid, case when a.kind = 'besta' then ' Mande os ninjas em até 48 horas, na aba Leilões.' else '' end));
      perform kv_feed_add('leilao', format('%s arrematou %s por %s ryō.', (select name from kv_villages where id = best), w, a.bid), best);
    else
      update kv_auctions set status = 'vazio' where id = a.id;
      if a.seller is not null then perform kv_give(a.seller, a.item, a.qty); perform kv_log_add(a.seller, 'leilao', format('Ninguém deu lance em %s. O lote voltou para você.', w)); end if;
    end if;
  end loop;
  update kv_auctions set status = 'usado', result = '{"expired": true}' where status = 'direito' and use_until < now();
end $$;

create or replace function kv_auction_bid(p_id bigint, p_amount numeric) returns numeric language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_auctions; nx numeric;
begin
  perform pg_advisory_xact_lock(hashtext('kv_bid'));  -- um lance por vez, para dois rivais não travarem um ao outro
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'A casa de leilões');
  if v.master then raise exception 'A vila mestre tem ryō infinito e não dá lances.'; end if;
  select * into a from kv_auctions where id = p_id for update;
  if a.id is null or a.status <> 'aberto' or a.ends_at <= now() then raise exception 'Esse leilão já terminou.'; end if;
  if a.seller = v.id then raise exception 'Esse lote é seu.'; end if;
  if a.seller is not null and kv_embargoed(v.id, a.seller) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  if a.kind = 'besta' and exists (select 1 from kv_beasts where village_id = v.id) then raise exception 'Sua vila já guarda uma besta com cauda. O limite é uma por vila.'; end if;
  p_amount := floor(coalesce(p_amount, 0)); nx := kv_auction_next(a);
  if p_amount < nx then raise exception 'O próximo lance é de % ryō ou mais.', nx; end if;
  if a.bidder = v.id then perform kv_take(v.id, 'ryo', p_amount - a.bid);
  else
    perform kv_take(v.id, 'ryo', p_amount);
    if a.bidder is not null then perform kv_give(a.bidder, 'ryo', a.bid);
      perform kv_log_add(a.bidder, 'leilao', format('%s cobriu o seu lance em %s: agora está em %s ryō. Seus %s ryō voltaram.', v.name, kv_auction_title(a), p_amount, a.bid)); end if;
  end if;
  -- lance no fim dá mais 2 minutos para todos responderem
  update kv_auctions set bid = p_amount, bidder = v.id, bids = bids + 1, ends_at = greatest(ends_at, now() + interval '2 minutes') where id = a.id;
  insert into kv_auction_bids(auction_id, village_id, amount) values (a.id, v.id, p_amount);
  return p_amount;
end $$;

create or replace function kv_auction_create(p_item text, p_qty numeric, p_min numeric, p_hours int) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_auctions;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'A casa de leilões'); perform 1 from kv_villages where id = v.id for update;
  if v.master then raise exception 'A vila mestre não vende na casa de leilões.'; end if;
  p_qty := floor(coalesce(p_qty, 0)); p_min := floor(coalesce(p_min, 0));
  if not kv_item_defs() ? coalesce(p_item, '') then raise exception 'Escolha um item.'; end if;
  if p_qty < 1 or p_min < 10 or p_min > 1000000 then raise exception 'Informe a quantidade e um lance inicial de pelo menos 10 ryō.'; end if;
  if coalesce(p_hours, 0) not in (3, 6, 12, 24) then raise exception 'Duração inválida.'; end if;
  if (select count(*) from kv_auctions where seller = v.id and status = 'aberto') >= 3 then raise exception 'Você já tem 3 lotes abertos.'; end if;
  perform kv_take(v.id, p_item, p_qty);
  insert into kv_auctions(kind, item, qty, seller, min_bid, ends_at) values ('item', p_item, p_qty, v.id, p_min, now() + make_interval(hours => p_hours)) returning * into a;
  perform kv_feed_add('leilao', format('%s pôs em leilão: %s, a partir de %s ryō.', v.name, kv_auction_title(a), p_min), v.id);
  return a.id;
end $$;
create or replace function kv_auction_cancel(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_auctions;
begin
  select * into a from kv_auctions where id = p_id and seller = v.id and status = 'aberto' for update;
  if a.id is null then raise exception 'Lote não encontrado.'; end if;
  if a.bid is not null then raise exception 'Já há um lance: o lote vai até o fim.'; end if;
  update kv_auctions set status = 'vazio' where id = a.id; perform kv_give(v.id, a.item, a.qty);
end $$;

-- quem comprou o direito manda de 2 a 4 ninjas; mais força = mais chance, sem garantia
create or replace function kv_hunt_power(p_tails int) returns numeric language sql immutable as $$ select 1600 + 200 * p_tails $$;
create or replace function kv_auction_hunt(p_id bigint, p_ninjas bigint[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_auctions; b kv_beasts; pw numeric; ch numeric; win boolean; res jsonb;
begin
  perform kv_process(v.id);
  select * into a from kv_auctions where id = p_id and bidder = v.id and status = 'direito' and use_until > now() for update;
  if a.id is null then raise exception 'Você não tem esse direito de caça.'; end if;
  if exists (select 1 from kv_beasts where village_id = v.id) then raise exception 'Sua vila já guarda uma besta com cauda. O limite é uma por vila.'; end if;
  -- se outra vila selou essa besta antes, aparece outra livre
  select * into b from kv_beasts x where village_id is null and not exists (select 1 from kv_beast_events e where e.tails = x.tails and e.status < 2) order by tails = a.tails desc, random() limit 1 for update;
  if b.tails is null then update kv_auctions set status = 'usado', result = '{"refund": true}' where id = a.id; perform kv_give(v.id, 'ryo', a.bid); return '{"refund": true}'; end if;
  perform kv_take_ninjas(v.id, p_ninjas, 2, 4, now() + interval '3 hours', 0, 16);
  pw := kv_group_power(p_ninjas, v.id); ch := kv_win_chance(pw, kv_hunt_power(b.tails)); win := random() < ch;
  if win then
    update kv_beasts set village_id = v.id, won_at = now(), unleashed_until = null, ready_at = now() where tails = b.tails;
    update kv_villages set prestige = prestige + 50 where id = v.id; update kv_residents set mood = mood + 10 where village_id = v.id and status = 'morador';
    perform kv_log_add(v.id, 'besta', format('%s foi selada na caçada comprada em leilão! A besta agora é a arma militar da vila.', b.name)); perform kv_feed_add('besta', format('%s dominou %s, a besta de %s, numa caçada particular!', v.name, b.name, b.alias), v.id);
  else
    update kv_residents set injured_until = now() + interval '12 hours' where id = any(p_ninjas) and random() < 0.6;
    perform kv_log_add(v.id, 'besta', format('%s escapou da caçada. Parte da equipe voltou ferida.', b.name)); perform kv_feed_add('besta', format('%s escapou dos ninjas de %s e segue solta.', b.name, v.name), v.id);
  end if;
  update kv_residents set xp = xp + 120 where id = any(p_ninjas);
  res := jsonb_build_object('win', win, 'beast', b.name, 'tails', b.tails, 'chance', round(ch * 100), 'power', round(pw));
  update kv_auctions set status = 'usado', result = res where id = a.id;
  return res;
end $$;

create or replace function kv_auction_house() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_auction_tick();
  return jsonb_build_object('now', now(), 'me', v.id, 'torre', kv_torre(v.id), 'ryo', floor((select ryo from kv_villages where id = v.id)), 'beast', exists (select 1 from kv_beasts where village_id = v.id),
    'lots', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'item', a.item, 'qty', a.qty, 'tails', a.tails, 'title', kv_auction_title(a), 'min', kv_auction_next(a), 'bid', a.bid, 'bids', a.bids, 'ends_at', a.ends_at, 'seller', (select name from kv_villages where id = a.seller), 'own', a.seller = v.id, 'leader', (select name from kv_villages where id = a.bidder), 'winning', a.bidder = v.id,
        'joined', exists (select 1 from kv_auction_bids b where b.auction_id = a.id and b.village_id = v.id),
        'last', (select coalesce(jsonb_agg(jsonb_build_object('v', w.name, 'a', z.amount, 'at', z.at) order by z.id desc), '[]') from (select * from kv_auction_bids b where b.auction_id = a.id order by id desc limit 5) z join kv_villages w on w.id = z.village_id)) order by (a.kind = 'besta') desc, a.ends_at), '[]') from kv_auctions a where a.status = 'aberto'),
    'rights', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'tails', a.tails, 'beast', b.name, 'until', a.use_until, 'power', kv_hunt_power(a.tails))), '[]') from kv_auctions a join kv_beasts b on b.tails = a.tails where a.status = 'direito' and a.bidder = v.id),
    'next', (select coalesce(jsonb_agg(jsonb_build_object('at', s.slot, 'k', s.k) order by s.slot), '[]') from (select * from kv_auction_slots() union all select * from kv_auction_slots(now() + interval '1 day') union all select * from kv_auction_slots(now() + make_interval(days => (6 - extract(dow from now() at time zone 'America/Sao_Paulo')::int))) x where x.k = 'besta') s where s.slot > now()),
    'done', (select coalesce(jsonb_agg(jsonb_build_object('title', kv_auction_title(a), 'bid', a.bid, 'winner', (select name from kv_villages where id = a.bidder), 'mine', a.bidder = v.id, 'at', a.ends_at, 'result', a.result) order by a.ends_at desc), '[]') from (select * from kv_auctions where status in ('vendido','direito','usado') order by ends_at desc limit 12) a));
end $$;

-- ========== Apostas no Exame Chunin: ganha a equipe de vila mais bem colocada; o bolo é dividido entre quem acertou ==========
create table if not exists kv_bets (id bigint generated always as identity primary key, exam_id int not null references kv_exams(id) on delete cascade, team_id bigint not null, team text not null, village_id uuid not null references kv_villages(id) on delete cascade, ryo numeric not null,
  paid numeric, status text not null default 'aberta' check (status in ('aberta','ganhou','perdeu','devolvida')), at timestamptz not null default now(), unique (exam_id, team_id, village_id));
alter table kv_bets enable row level security;
-- bolo acumulado: quando ninguém acerta, o dinheiro passa para o próximo exame. A casa põe 1.000 ryō por exame
create table if not exists kv_bet_pot (id int primary key default 1 check (id = 1), ryo numeric not null default 0);
insert into kv_bet_pot(id) values (1) on conflict do nothing;
alter table kv_bet_pot enable row level security;
create or replace function kv_bet_limit(v uuid) returns numeric language sql stable set search_path to 'public' as $$ select 500 * kv_torre(v)::numeric $$;
create or replace function kv_bet(p_team bigint, p_ryo numeric) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); e kv_exams := kv_exam_current(); t record; used numeric; own int;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update;
  if v.master then raise exception 'A vila mestre tem ryō infinito e não aposta.'; end if;
  if e.phase > 0 or now() >= e.starts[1] then raise exception 'As apostas fecharam: a prova já começou.'; end if;
  select g.id, g.name, x.name vname, x.id vid into t from kv_exam_teams et join kv_teams g on g.id = et.team_id join kv_villages x on x.id = et.village_id where et.exam_id = e.id and et.team_id = p_team;
  if t.id is null then raise exception 'Essa equipe não está inscrita.'; end if;
  select count(*) into own from kv_exam_teams where exam_id = e.id and village_id = v.id;
  if own > 0 and t.vid <> v.id then raise exception 'Quem tem equipe no exame só pode apostar nas próprias equipes.'; end if;
  p_ryo := floor(coalesce(p_ryo, 0)); if p_ryo < 100 then raise exception 'A aposta mínima é de 100 ryō.'; end if;
  select coalesce(sum(ryo), 0) into used from kv_bets where exam_id = e.id and village_id = v.id;
  if used + p_ryo > kv_bet_limit(v.id) then raise exception 'O limite da sua vila é de % ryō por exame. Ainda cabem %.', kv_bet_limit(v.id), kv_bet_limit(v.id) - used; end if;
  perform kv_take(v.id, 'ryo', p_ryo);
  insert into kv_bets(exam_id, team_id, team, village_id, ryo) values (e.id, t.id, t.name || ' (' || t.vname || ')', v.id, p_ryo) on conflict (exam_id, team_id, village_id) do update set ryo = kv_bets.ryo + excluded.ryo;
end $$;
create or replace function kv_bets_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare e record; b kv_bets; w bigint; wn text; pot numeric; hit numeric; pay numeric; nt int; jack numeric;
begin
  for e in select x.id from kv_exams x where x.resolved and exists (select 1 from kv_bets q where q.exam_id = x.id and q.status = 'aberta') for update skip locked loop
    -- quem não apareceu na prova sai da conta, com o dinheiro de volta
    for b in select * from kv_bets q where q.exam_id = e.id and q.status = 'aberta' and not exists (select 1 from kv_teams g join kv_exam_ninjas n on n.exam_id = e.id and n.resident_id = any(g.member_ids) where g.id = q.team_id) and not exists (select 1 from kv_exam_ninjas n where n.exam_id = e.id and n.village_id is not null and n.team || ' (' || n.vname || ')' = q.team) loop
      update kv_bets set status = 'devolvida', paid = b.ryo where id = b.id; perform kv_give(b.village_id, 'ryo', b.ryo);
      perform kv_log_add(b.village_id, 'aposta', format('%s não fez a prova. Seus %s ryō da aposta voltaram.', b.team, b.ryo));
    end loop;
    select n.team || ' (' || n.vname || ')' into wn from kv_exam_ninjas n where n.exam_id = e.id and n.village_id is not null order by n.place limit 1;
    select count(distinct n.team_key) into nt from kv_exam_ninjas n where n.exam_id = e.id and n.village_id is not null;
    select coalesce(sum(ryo), 0), coalesce(sum(ryo) filter (where team = wn), 0) into pot, hit from kv_bets where exam_id = e.id and status = 'aberta';
    select ryo into jack from kv_bet_pot where id = 1 for update;
    if nt >= 2 and pot > 0 then update kv_bet_pot set ryo = case when hit > 0 then 0 else ryo + pot end where id = 1; end if;
    for b in select * from kv_bets where exam_id = e.id and status = 'aberta' loop
      if nt < 2 then pay := b.ryo; update kv_bets set status = 'devolvida', paid = pay where id = b.id; perform kv_log_add(b.village_id, 'aposta', format('Só uma equipe de vila fez a prova, então a aposta não valeu. Seus %s ryō voltaram.', b.ryo));
      elsif b.team = wn then pay := b.ryo + floor(((pot - hit) * 0.95 + jack + 1000) * b.ryo / hit); update kv_bets set status = 'ganhou', paid = pay where id = b.id; perform kv_log_add(b.village_id, 'aposta', format('Você acertou! %s foi a melhor equipe do exame. Prêmio: %s ryō.', b.team, pay));
      else pay := 0; update kv_bets set status = 'perdeu', paid = 0 where id = b.id; perform kv_log_add(b.village_id, 'aposta', format('A melhor equipe do exame foi %s. Sua aposta de %s ryō em %s não deu certo%s.', wn, b.ryo, b.team, case when hit = 0 then ' e o bolo ficou acumulado para o próximo' else '' end)); end if;
      perform kv_give(b.village_id, 'ryo', pay);
    end loop;
  end loop;
end $$;
create or replace function kv_bets_view() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); e kv_exams; own boolean;
begin
  perform kv_bets_tick(); e := kv_exam_current(); own := exists (select 1 from kv_exam_teams where exam_id = e.id and village_id = v.id);
  return jsonb_build_object('open', e.phase = 0 and now() < e.starts[1], 'closes_at', e.starts[1], 'limit', kv_bet_limit(v.id), 'used', (select coalesce(sum(ryo), 0) from kv_bets where exam_id = e.id and village_id = v.id), 'own', own, 'pot', (select coalesce(sum(ryo), 0) from kv_bets where exam_id = e.id), 'house', 1000 + (select ryo from kv_bet_pot where id = 1),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'team', g.name, 'village', x.name, 'mine_team', x.id = v.id, 'ninjas', (select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier)) from kv_residents r where r.id = any(g.member_ids)),
        'power', (select round(sum(kv_power(r))) from kv_residents r where r.id = any(g.member_ids)), 'total', (select coalesce(sum(ryo), 0) from kv_bets b where b.exam_id = e.id and b.team_id = g.id), 'mine', (select coalesce(sum(ryo), 0) from kv_bets b where b.exam_id = e.id and b.team_id = g.id and b.village_id = v.id)) order by g.id), '[]')
      from kv_exam_teams et join kv_teams g on g.id = et.team_id join kv_villages x on x.id = et.village_id where et.exam_id = e.id),
    'last', (select coalesce(jsonb_agg(jsonb_build_object('team', team, 'ryo', ryo, 'paid', paid, 'status', status) order by id desc), '[]') from (select * from kv_bets where village_id = v.id and status <> 'aberta' order by id desc limit 6) z));
end $$;

-- um passo por minuto: leilões que acabam, apostas do exame que terminou, empréstimos que vencem
create or replace function kv_minute() returns void language plpgsql security definer set search_path to 'public' as $$ begin
  begin perform kv_auction_tick(); exception when others then raise warning 'leilões: %', sqlerrm; end;
  begin perform kv_bets_tick(); exception when others then raise warning 'apostas: %', sqlerrm; end;
  begin perform kv_pacts_tick(); exception when others then raise warning 'negócios: %', sqlerrm; end;
end $$;
do $do$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('kv-minuto', '* * * * *', 'select public.kv_minute()'); end if; end $do$;

do $do$ declare f record; begin
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'kv\_auction%' or p.proname like 'kv\_bet%' or p.proname in ('kv_hunt_power','kv_minute')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.n in ('kv_auction_bid','kv_auction_create','kv_auction_cancel','kv_auction_hunt','kv_auction_house','kv_bet','kv_bets_view') then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $do$;
