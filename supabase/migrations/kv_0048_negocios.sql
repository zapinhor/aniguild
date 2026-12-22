-- Moradores entre vilas: contratar, trocar, emprestar ninja, casal de puro sangue e resgate de prisioneiros.
alter table kv_residents add column if not exists loan_from uuid references kv_villages(id) on delete set null;
alter table kv_residents add column if not exists loan_until timestamptz;
alter table kv_residents add column if not exists captive_from uuid references kv_villages(id) on delete set null;
alter table kv_residents add column if not exists captive_until timestamptz;
alter table kv_residents add column if not exists ransom numeric;
create index if not exists kv_residents_loan on kv_residents(loan_from) where loan_from is not null;
create index if not exists kv_residents_captive on kv_residents(captive_from) where captive_from is not null;

create table if not exists kv_pacts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('contratar','trocar','emprestar','casal')),
  seller uuid not null references kv_villages(id) on delete cascade,
  buyer uuid references kv_villages(id) on delete cascade,          -- vazio = anúncio aberto a todos
  by_village uuid not null references kv_villages(id) on delete cascade,
  res_ids bigint[] not null, swap_ids bigint[] not null default '{}',
  ryo numeric not null default 0,                                   -- o comprador paga; negativo só na troca
  held numeric not null default 0,                                  -- ryō já guardado de quem propôs
  days int, status text not null default 'aberta' check (status in ('aberta','aceita','recusada','negada','cancelada','vencida')),
  created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '48 hours', done_at timestamptz);
create index if not exists kv_pacts_open on kv_pacts(status, expires_at); create index if not exists kv_pacts_seller on kv_pacts(seller); create index if not exists kv_pacts_buyer on kv_pacts(buyer);
alter table kv_pacts enable row level security;
-- bairro fundado por um casal de puro sangue que veio de outra vila
create table if not exists kv_districts (village_id uuid not null references kv_villages(id) on delete cascade, clan_id int not null references kv_clans(id) on delete cascade,
  founders text not null, from_name text not null, founded_at timestamptz not null default now(), primary key (village_id, clan_id));
alter table kv_districts enable row level security;

-- valor de referência de um morador, em ryō
create or replace function kv_worth(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$
  select round((250 + kv_power(r) * 3 + r.tier * r.tier * 250 + case when r.kekkei is not null then 400 else 0 end + greatest(0, coalesce(r.purity, 0) - 50) * 20)
    * case when kv_age(r.born_at) > 50 then 0.6 when kv_age(r.born_at) > 40 then 0.8 else 1 end, -1) $$;
-- vontade de se mudar (0 a 1) recebendo o valor de referência: gente feliz e com família perto quer ficar
create or replace function kv_will(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$
  select 0.6 + (55 - r.happiness) / 120.0 - 0.1 * least(3, (select count(*) from kv_residents f where f.village_id = r.village_id and f.status = 'morador' and (f.id in (r.father_id, r.mother_id) or f.father_id = r.id or f.mother_id = r.id))) $$;
create or replace function kv_will_at(r kv_residents, p_ryo numeric) returns numeric language sql stable set search_path to 'public' as $$
  select kv_clamp(kv_will(r) + kv_clamp((p_ryo / greatest(1, kv_worth(r)) - 1) * 0.4, -0.5, 0.35), 0.05, 0.95) $$;

-- puro sangue = nunca misturou com outro clã. Clã sem kekkei genkai começa em 35%, os outros em 50%
create or replace function kv_pure_enough(r kv_residents) returns boolean language sql stable set search_path to 'public' as $$
  select r.clan_id is not null and coalesce(r.purity, 0) >= (select case when kekkei is null then 35 else 50 end from kv_clans where id = r.clan_id) $$;

-- por que este morador não pode ser negociado agora (nulo = pode)
create or replace function kv_pact_why(r kv_residents) returns text language sql stable set search_path to 'public' as $$
  select case when r.status <> 'morador' then 'não está mais na vila' when r.is_kage then 'é o Kage' when r.is_legend then 'é lendário' when kv_age(r.born_at) < 16 then 'é menor de 16 anos'
    when r.loan_from is not null then 'está emprestado' when r.captive_from is not null and r.captive_until > now() then 'está preso, à espera de resgate' when r.busy_until > now() then 'está em missão ou ocupado'
    when r.char_id is not null and (select master from kv_villages where id = r.village_id) and kv_char_taken(r.char_id) then 'já existe em outra vila' end $$;
create or replace function kv_pact_check(p_seller uuid, p_kind text, p_ids bigint[]) returns void language plpgsql stable set search_path to 'public' as $$
declare r kv_residents; o kv_residents; w text; n int := coalesce(cardinality(p_ids), 0);
begin
  if n <> (case p_kind when 'casal' then 2 else 1 end) then raise exception 'Escolha %.', case p_kind when 'casal' then 'o casal' else 'um morador' end; end if;
  if (select count(distinct id) from kv_residents where id = any(p_ids) and village_id = p_seller) <> n then raise exception 'Morador não encontrado nessa vila.'; end if;
  for r in select * from kv_residents where id = any(p_ids) loop
    w := kv_pact_why(r); if w is not null then raise exception '% %.', r.name, w; end if;
    if p_kind = 'casal' then
      select * into o from kv_residents where id = any(p_ids) and id <> r.id;
      if r.spouse_id is distinct from o.id or r.sex = o.sex then raise exception '% e % não são casados.', r.name, o.name; end if;
      if r.clan_id is null or r.clan_id <> o.clan_id then raise exception 'Os dois precisam ser do mesmo clã.'; end if;
      if not kv_pure_enough(r) then raise exception '% tem sangue misturado (%): o casal precisa ser só do clã.', r.name, r.purity || '%'; end if;
    elsif p_kind = 'emprestar' then
      if r.role <> 'ninja' or r.rank < 0 then raise exception 'Só ninjas formados podem ser emprestados.'; end if;
    elsif exists (select 1 from kv_residents s where s.id = r.spouse_id and s.status = 'morador') then raise exception '% tem casamento e não sai sem a família.', r.name; end if;
  end loop;
end $$;

-- muda alguém de vila e tira dos cargos que tinha
create or replace function kv_pact_move(p_id bigint, p_to uuid) returns void language plpgsql set search_path to 'public' as $$
declare r kv_residents; q record;
begin
  select * into r from kv_residents where id = p_id;
  delete from kv_teams where village_id = r.village_id and (leader_id = r.id or r.id = any(member_ids));
  update kv_villages set director_id = nullif(director_id, r.id), prof_ids = array_remove(prof_ids, r.id) where id = r.village_id and (director_id = r.id or r.id = any(prof_ids));
  delete from kv_beast_entries b using kv_beast_events e where e.id = b.event_id and e.status = 0 and r.id = any(b.ninja_ids);
  for q in update kv_proposals set status = 'recusada' where status = 'aberta' and r.id in (my_resident, their_resident) returning from_village, dowry loop perform kv_give(q.from_village, 'ryo', q.dowry); end loop;
  for q in update kv_pacts set status = 'cancelada', done_at = now() where status = 'aberta' and (r.id = any(res_ids) or r.id = any(swap_ids)) returning by_village, held loop perform kv_give(q.by_village, 'ryo', q.held); end loop;
  update kv_residents set village_id = p_to, job = null, medic = false, defender = false, anbu = false, busy_until = null, loan_from = null, loan_until = null, captive_from = null, captive_until = null, ransom = null where id = r.id;
end $$;

-- emprestado não casa nem vira Kage; se morrer, quem pegou emprestado paga o valor dele ao dono
create or replace function kv_loan_guard() returns trigger language plpgsql set search_path to 'public' as $$
declare f numeric := 0;
begin
  if new.village_id = old.village_id and new.loan_from is not null and (new.is_kage and not old.is_kage or new.spouse_id is distinct from old.spouse_id and new.spouse_id is not null) then
    raise exception '% está na sua vila por empréstimo e vai voltar para casa: não pode casar nem virar Kage.', old.name; end if;
  if new.status <> 'morador' and old.status = 'morador' then
    if new.death_cause is distinct from 'velhice' then
      f := floor(least(kv_worth(old), greatest(0, kv_has(old.village_id, 'ryo')))); perform kv_give(old.village_id, 'ryo', -f); perform kv_give(old.loan_from, 'ryo', f);
    end if;
    perform kv_log_add(old.loan_from, 'morte', format('%s, que estava emprestado a %s, %s%s.', old.name, (select name from kv_villages where id = old.village_id), case new.status when 'morto' then 'morreu' else 'sumiu' end, case when f > 0 then format('. A indenização foi de %s ryō', f) else '' end));
    if f > 0 then perform kv_log_add(old.village_id, 'negocio', format('Você pagou %s ryō de indenização por %s, que era emprestado.', f, old.name)); end if;
    new.loan_from := null; new.loan_until := null;
  end if;
  return new;
end $$;
drop trigger if exists kv_loan_guard on kv_residents;
create trigger kv_loan_guard before update of status, is_kage, spouse_id on kv_residents for each row when (old.loan_from is not null) execute function kv_loan_guard();

-- fecha o negócio: move as pessoas e o dinheiro (5% de taxa)
create or replace function kv_pact_run(p_id bigint, p_buyer uuid) returns text language plpgsql set search_path to 'public' as $$
declare p kv_pacts; r kv_residents; o kv_residents; sv kv_villages; bv kv_villages; kids bigint[] := '{}'; k bigint; need int; names text; c text; pay numeric;
begin
  select * into p from kv_pacts where id = p_id and status = 'aberta' for update;
  if p.id is null or p.expires_at < now() then raise exception 'Esse negócio não está mais aberto.'; end if;
  perform 1 from kv_villages where id in (p.seller, p_buyer) order by id for update;
  select * into sv from kv_villages where id = p.seller; select * into bv from kv_villages where id = p_buyer;
  if sv.status <> 'ativa' or bv.status <> 'ativa' then raise exception 'Uma das vilas não existe mais.'; end if;
  if kv_embargoed(sv.id, bv.id) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  perform kv_pact_check(p.seller, p.kind, p.res_ids);
  if p.kind = 'trocar' then perform kv_pact_check(p_buyer, 'trocar', p.swap_ids); end if;
  select * into r from kv_residents where id = p.res_ids[1]; select * into o from kv_residents where id = coalesce(p.res_ids[2], p.swap_ids[1]);
  if p.kind = 'casal' then select coalesce(array_agg(id), '{}') into kids from kv_residents where village_id = sv.id and status = 'morador' and kv_age(born_at) < 16 and (father_id = any(p.res_ids) or mother_id = any(p.res_ids)); end if;
  need := case p.kind when 'trocar' then 0 else cardinality(p.res_ids) + cardinality(kids) end;
  if need > 0 and kv_room(bv.id) < need then raise exception '% precisa de % vaga(s) livre(s) nas casas.', bv.name, need; end if;
  if p.kind in ('contratar','casal') then
    if (select count(*) from kv_residents where village_id = sv.id and status = 'morador' and kv_age(born_at) >= 16) - cardinality(p.res_ids) < 5 then raise exception '% ficaria com menos de 5 adultos.', sv.name; end if;
    if (select count(*) from kv_pacts where buyer = bv.id and kind in ('contratar','casal') and status = 'aceita' and done_at > now() - interval '1 day') >= 3 then raise exception '% já recebeu 3 contratações em 24 horas.', bv.name; end if;
  end if;
  -- quem é contratado também decide
  if p.kind = 'contratar' and p.by_village = p_buyer and random() > kv_will_at(r, p.ryo) then
    update kv_pacts set status = 'negada', buyer = p_buyer, done_at = now() where id = p.id; perform kv_give(p.by_village, 'ryo', p.held);
    update kv_residents set mood = mood + 3 where id = r.id;
    perform kv_log_add(bv.id, 'negocio', format('%s preferiu ficar em %s. Seus %s ryō voltaram.', r.name, sv.name, p.ryo));
    perform kv_log_add(sv.id, 'negocio', format('%s ouviu a oferta de %s e preferiu ficar na sua vila.', r.name, bv.name));
    return 'negada';
  end if;
  if p.ryo > 0 then
    if p.held = 0 then perform kv_take(bv.id, 'ryo', p.ryo); end if;
    perform kv_give(sv.id, 'ryo', floor(p.ryo * 0.95));
  elsif p.ryo < 0 then perform kv_take(sv.id, 'ryo', -p.ryo); perform kv_give(bv.id, 'ryo', floor(-p.ryo * 0.95)); end if;
  update kv_pacts set status = 'aceita', buyer = p_buyer, done_at = now() where id = p.id;
  if p.kind = 'emprestar' then
    perform kv_pact_move(r.id, bv.id); update kv_residents set loan_from = sv.id, loan_until = now() + make_interval(days => p.days), mood = mood + 3 where id = r.id;
    perform kv_log_add(bv.id, 'negocio', format('%s chegou de %s por empréstimo de %s dia(s).', r.name, sv.name, p.days)); perform kv_log_add(sv.id, 'negocio', format('%s foi emprestado a %s por %s dia(s): +%s ryō.', r.name, bv.name, p.days, floor(p.ryo * 0.95)));
  elsif p.kind = 'trocar' then
    perform kv_pact_move(r.id, bv.id); perform kv_pact_move(o.id, sv.id); update kv_residents set arrived_at = now(), mood = mood + 5 where id in (r.id, o.id);
    perform kv_log_add(bv.id, 'negocio', format('Troca feita: %s chegou de %s no lugar de %s.', r.name, sv.name, o.name)); perform kv_log_add(sv.id, 'negocio', format('Troca feita: %s chegou de %s no lugar de %s.', o.name, bv.name, r.name));
    perform kv_feed_add('negocio', format('%s e %s trocaram moradores: %s por %s.', sv.name, bv.name, r.name, o.name), sv.id);
  elsif p.kind = 'contratar' then
    perform kv_pact_move(r.id, bv.id); update kv_residents set arrived_at = now(), mood = mood + 10 where id = r.id;
    update kv_residents set mood = mood - 4 where village_id = sv.id and status = 'morador' and (id in (r.father_id, r.mother_id) or father_id = r.id or mother_id = r.id);
    perform kv_log_add(bv.id, 'negocio', format('%s aceitou a oferta e se mudou de %s para a sua vila.', r.name, sv.name)); perform kv_log_add(sv.id, 'negocio', format('%s se mudou para %s: +%s ryō.', r.name, bv.name, floor(p.ryo * 0.95)));
    perform kv_feed_add('negocio', format('%s contratou %s, de %s, por %s ryō.', bv.name, r.name, sv.name, p.ryo), bv.id);
  else
    select name into c from kv_clans where id = r.clan_id;
    foreach k in array p.res_ids || kids loop perform kv_pact_move(k, bv.id); end loop;
    update kv_residents set arrived_at = now(), mood = mood + 15 where id = any(p.res_ids || kids);
    -- a primeira gravidez já vem com a mudança
    update kv_residents set pregnant_until = now() + make_interval(secs => (kv_cfg('gestation_days') * 86400)::int) where id = any(p.res_ids) and sex = 'F' and pregnant_until is null and children < kv_cfg('max_children') and kv_age(born_at) between kv_cfg('fertile_min') and kv_cfg('fertile_max');
    names := (select string_agg(name, ' e ' order by sex desc) from kv_residents where id = any(p.res_ids));
    insert into kv_districts(village_id, clan_id, founders, from_name) values (bv.id, r.clan_id, names, sv.name) on conflict do nothing;
    perform kv_log_add(bv.id, 'negocio', format('%s chegaram de %s%s e começaram o bairro do clã %s!', names, sv.name, case when cardinality(kids) > 0 then format(' com %s filho(s)', cardinality(kids)) else '' end, c));
    perform kv_log_add(sv.id, 'negocio', format('O casal %s se mudou para %s: +%s ryō.', names, bv.name, floor(p.ryo * 0.95)));
    perform kv_feed_add('negocio', format('Um casal de puro sangue %s deixou %s e fundou um bairro do clã em %s.', c, sv.name, bv.name), bv.id);
  end if;
  return 'ok';
end $$;

-- p_target vazio = anúncio dos meus; preenchido = oferta por gente da vila escolhida
create or replace function kv_pact_propose(p_kind text, p_target uuid, p_res bigint[], p_swap bigint, p_ryo numeric, p_days int) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_villages; r kv_residents; held numeric := 0; st text := 'aberta'; nm text;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'Negociar moradores'); perform 1 from kv_villages where id = v.id for update;
  p_ryo := round(coalesce(p_ryo, 0));
  if p_kind not in ('contratar','trocar','emprestar','casal') then raise exception 'Negócio inválido.'; end if;
  if p_kind = 'trocar' and p_target is null then raise exception 'Escolha com qual vila trocar.'; end if;
  if p_kind <> 'trocar' and p_ryo < 100 or abs(p_ryo) > 1000000 then raise exception 'O valor precisa ser de 100 a 1.000.000 de ryō.'; end if;
  if p_kind = 'emprestar' and coalesce(p_days, 0) not between 1 and 7 then raise exception 'O empréstimo vai de 1 a 7 dias.'; end if;
  if (select count(*) from kv_pacts where by_village = v.id and status = 'aberta') >= 12 then raise exception 'Você já tem 12 negócios abertos. Cancele algum antes.'; end if;
  if p_target is null then
    perform kv_pact_check(v.id, p_kind, p_res); select * into r from kv_residents where id = p_res[1];
    if exists (select 1 from kv_pacts where status = 'aberta' and buyer is null and res_ids && p_res) then raise exception '% já está em um anúncio.', r.name; end if;
    -- no anúncio, a pessoa decide logo de saída se topa ir embora
    if p_kind = 'contratar' then
      if exists (select 1 from kv_pacts where kind = 'contratar' and status = 'negada' and buyer is null and seller = v.id and res_ids && p_res and done_at > now() - interval '1 day') then raise exception '% disse não hoje. Tente de novo amanhã.', r.name; end if;
      if random() > kv_will_at(r, p_ryo) then st := 'negada'; end if;
    end if;
    insert into kv_pacts(kind, seller, by_village, res_ids, ryo, days, status, expires_at, done_at) values (p_kind, v.id, v.id, p_res, p_ryo, case when p_kind = 'emprestar' then p_days end, st, now() + interval '3 days', case when st = 'negada' then now() end);
    return st;
  end if;
  select * into t from kv_villages where id = p_target and status = 'ativa';
  if t.id is null or t.id = v.id then raise exception 'Vila não encontrada.'; end if;
  if kv_embargoed(v.id, t.id) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  perform kv_pact_check(t.id, p_kind, p_res); select * into r from kv_residents where id = p_res[1];
  if p_kind = 'trocar' then perform kv_pact_check(v.id, 'trocar', array[p_swap]); end if;
  if exists (select 1 from kv_pacts where by_village = v.id and status = 'aberta' and res_ids && p_res) then raise exception 'Você já tem uma oferta aberta por %.', r.name; end if;
  if p_kind = 'contratar' and exists (select 1 from kv_pacts where kind = 'contratar' and buyer = v.id and status = 'negada' and res_ids && p_res and done_at > now() - interval '1 day') then raise exception '% recusou a sua oferta hoje. Tente de novo amanhã.', r.name; end if;
  if p_ryo > 0 then perform kv_take(v.id, 'ryo', p_ryo); held := p_ryo; end if;
  insert into kv_pacts(kind, seller, buyer, by_village, res_ids, swap_ids, ryo, held, days) values (p_kind, t.id, v.id, v.id, p_res, case when p_kind = 'trocar' then array[p_swap] else '{}' end, p_ryo, held, case when p_kind = 'emprestar' then p_days end);
  select string_agg(name, ' e ') into nm from kv_residents where id = any(p_res);
  perform kv_log_add(t.id, 'negocio', case p_kind when 'contratar' then format('%s quer contratar %s por %s ryō.', v.name, nm, p_ryo) when 'emprestar' then format('%s quer %s emprestado por %s dia(s), pagando %s ryō.', v.name, nm, p_days, p_ryo)
    when 'casal' then format('%s oferece %s ryō pelo casal %s.', v.name, p_ryo, nm) else format('%s propõe trocar %s por %s.', v.name, (select name from kv_residents where id = p_swap), nm) end || ' Responda na aba Negócios.');
  return 'aberta';
end $$;

create or replace function kv_pact_answer(p_id bigint, p_ok boolean) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_pacts;
begin
  select * into p from kv_pacts where id = p_id and seller = v.id and by_village <> v.id and status = 'aberta' for update;
  if p.id is null then raise exception 'Essa oferta não está mais aberta.'; end if;
  if p_ok then return kv_pact_run(p.id, p.buyer); end if;
  update kv_pacts set status = 'recusada', done_at = now() where id = p.id; perform kv_give(p.by_village, 'ryo', p.held);
  perform kv_log_add(p.by_village, 'negocio', format('%s recusou a sua oferta%s.', v.name, case when p.held > 0 then format('. Seus %s ryō voltaram', p.held) else '' end));
  return 'recusada';
end $$;
create or replace function kv_pact_buy(p_id bigint) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_pacts;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'Negociar moradores');
  select * into p from kv_pacts where id = p_id and buyer is null and status = 'aberta';
  if p.id is null then raise exception 'Esse anúncio já saiu do ar.'; end if;
  if p.seller = v.id then raise exception 'Esse anúncio é seu.'; end if;
  return kv_pact_run(p.id, v.id);
end $$;
create or replace function kv_pact_cancel(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_pacts;
begin
  update kv_pacts set status = 'cancelada', done_at = now() where id = p_id and by_village = v.id and status = 'aberta' returning * into p;
  if p.id is null then raise exception 'Esse negócio não está mais aberto.'; end if;
  perform kv_give(v.id, 'ryo', p.held);
end $$;

-- ========== Resgate: quem levou um morador na guerra tem de devolver se o dono pagar em até 7 dias ==========
create or replace function kv_ransom_price(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$ select coalesce(r.ransom, kv_worth(r)) $$;
create or replace function kv_ransom_home(r kv_residents, p_price numeric) returns void language plpgsql set search_path to 'public' as $$
declare h uuid := r.captive_from; cap uuid := r.village_id;
begin
  if p_price > 0 then perform kv_take(h, 'ryo', p_price); perform kv_give(cap, 'ryo', p_price); end if;
  perform kv_pact_move(r.id, h);
  update kv_residents set mood = 10, happiness = greatest(happiness, 55) where id = r.id;
  if r.is_legend then update kv_legends set village_id = h where resident_id = r.id; end if;
  update kv_residents set mood = mood + 6 where village_id = h and status = 'morador' and (id in (r.father_id, r.mother_id) or father_id = r.id or mother_id = r.id);
end $$;
create or replace function kv_ransom_pay(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; pr numeric;
begin
  perform kv_process(v.id);
  select * into r from kv_residents where id = p_id and captive_from = v.id and captive_until > now() and status = 'morador' for update;
  if r.id is null then raise exception 'Esse resgate não está mais disponível.'; end if;
  if r.busy_until > now() then raise exception '% está fora em missão. Tente quando voltar.', r.name; end if;
  perform kv_need_room(v.id); pr := kv_ransom_price(r); perform kv_ransom_home(r, pr);
  perform kv_log_add(v.id, 'negocio', format('%s voltou para casa! O resgate custou %s ryō.', r.name, pr));
  perform kv_log_add(r.village_id, 'negocio', format('%s pagou %s ryō de resgate por %s.', v.name, pr, r.name));
  perform kv_feed_add('guerra', format('%s pagou o resgate de %s, que estava em %s.', v.name, r.name, (select name from kv_villages where id = r.village_id)), v.id);
end $$;
-- quem capturou ajusta o preço (metade ao dobro do valor) ou solta de graça (0)
create or replace function kv_ransom_set(p_id bigint, p_price numeric) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; w numeric;
begin
  select * into r from kv_residents where id = p_id and village_id = v.id and captive_from is not null and captive_until > now() and status = 'morador' for update;
  if r.id is null then raise exception 'Prisioneiro não encontrado.'; end if;
  w := kv_worth(r); p_price := round(coalesce(p_price, w));
  if p_price = 0 then
    if r.busy_until > now() then raise exception '% está fora em missão. Tente quando voltar.', r.name; end if;
    perform kv_ransom_home(r, 0); perform kv_log_add(r.captive_from, 'negocio', format('%s soltou %s sem cobrar nada.', v.name, r.name)); return;
  end if;
  if p_price < floor(w * 0.5) or p_price > ceil(w * 2) then raise exception 'O resgate vai de % a % ryō.', floor(w * 0.5), ceil(w * 2); end if;
  update kv_residents set ransom = p_price where id = r.id;
  perform kv_log_add(r.captive_from, 'negocio', format('%s pede %s ryō para devolver %s.', v.name, p_price, r.name));
end $$;
do $do$ declare d text := pg_get_functiondef('public.kv_resolve_attack(bigint)'::regprocedure); begin
  if position('captive_from' in d) = 0 then
    if position('mood = -20, happiness = 30, job = null where id = r.id;' in d) = 0 then raise exception 'kv_resolve_attack mudou'; end if;
    execute replace(d, 'mood = -20, happiness = 30, job = null where id = r.id;', 'mood = -20, happiness = 30, job = null, captive_from = coalesce(r.loan_from, vd.id), captive_until = now() + interval ''7 days'', ransom = null, loan_from = null, loan_until = null where id = r.id;
      if r.loan_from is not null then perform kv_log_add(r.loan_from, ''guerra'', format(''%s, que estava emprestado, foi levado por %s. Pague o resgate na aba Negócios.'', r.name, va.name)); end if;');
  end if;
  d := pg_get_functiondef('public.kv_state()'::regprocedure);
  if position('''offers''' in d) = 0 then
    if position('''now'', now(),' in d) = 0 then raise exception 'kv_state mudou'; end if;
    execute replace(d, '''now'', now(),', '''now'', now(), ''offers'', (select count(*) from kv_pacts where seller = v.id and by_village <> v.id and status = ''aberta'' and expires_at > now()) + (select count(*) from kv_residents where captive_from = v.id and captive_until > now() and status = ''morador''),');
  end if;
end $do$;

-- vencimentos: propostas, empréstimos e resgates
create or replace function kv_pacts_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare p kv_pacts; r kv_residents; hv kv_villages; bs text;
begin
  for p in select * from kv_pacts x where status = 'aberta' and (expires_at < now() or exists (select 1 from kv_villages z where z.id in (x.seller, x.buyer) and z.status <> 'ativa')) for update skip locked loop
    update kv_pacts set status = 'vencida', done_at = now() where id = p.id; perform kv_give(p.by_village, 'ryo', p.held);
    if p.buyer is not null then perform kv_log_add(p.by_village, 'negocio', format('Uma oferta venceu sem resposta%s.', case when p.held > 0 then format('. Seus %s ryō voltaram', p.held) else '' end)); end if;
  end loop;
  for r in select x.* from kv_residents x join kv_villages b on b.id = x.village_id where x.loan_from is not null and x.status = 'morador' and (x.loan_until <= now() and (x.busy_until is null or x.busy_until <= now()) or b.status <> 'ativa') for update of x skip locked loop
    select * into hv from kv_villages where id = r.loan_from; select name into bs from kv_villages where id = r.village_id;
    if hv.status = 'ativa' then
      perform kv_pact_move(r.id, hv.id);
      perform kv_log_add(hv.id, 'negocio', format('%s voltou de %s: o empréstimo acabou.', r.name, bs)); perform kv_log_add(r.village_id, 'negocio', format('O empréstimo de %s acabou e a volta para %s já foi feita.', r.name, hv.name));
    else update kv_residents set loan_from = null, loan_until = null where id = r.id; end if;
  end loop;
  for r in select x.* from kv_residents x join kv_villages b on b.id = x.village_id where x.captive_from is not null and x.status = 'morador' and (x.captive_until <= now() or b.status <> 'ativa') for update of x skip locked loop
    select * into hv from kv_villages where id = r.captive_from;
    if hv.status = 'ativa' and r.captive_until > now() then perform kv_ransom_home(r, 0); perform kv_log_add(hv.id, 'negocio', format('%s voltou para casa: a vila que prendeu caiu.', r.name));
    else update kv_residents set captive_from = null, captive_until = null, ransom = null where id = r.id;
      if hv.status = 'ativa' then perform kv_log_add(hv.id, 'negocio', format('O prazo do resgate de %s acabou.', r.name)); end if; end if;
  end loop;
end $$;
do $do$ declare d text := pg_get_functiondef('public.kv_world_tick()'::regprocedure); begin
  if position('kv_pacts_tick' in d) = 0 then
    if position('perform kv_close_season();' in d) = 0 then raise exception 'kv_world_tick mudou'; end if;
    execute replace(d, 'perform kv_close_season();', 'begin perform kv_pacts_tick(); exception when others then raise warning ''negócios: %'', sqlerrm; end;
  perform kv_close_season();'); end if;
end $do$;

-- ========== Leitura ==========
create or replace function kv_card(r kv_residents) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'age', floor(kv_age(r.born_at)), 'role', r.role, 'job', r.job, 'rank', r.rank, 'medic', r.medic, 'anbu', r.anbu, 'is_kage', r.is_kage, 'is_legend', r.is_legend, 'tier', r.tier, 'image', r.image, 'look', r.look,
    'char_id', r.char_id, 'spec', r.spec, 'clan_id', r.clan_id, 'kekkei', r.kekkei, 'kekkei2', r.kekkei2, 'purity', r.purity, 'generation', r.generation, 'traits', r.traits, 'happiness', r.happiness, 'power', round(kv_power(r)), 'children', r.children, 'spouse_id', r.spouse_id,
    'atk', r.atk, 'def', r.def, 'chakra', r.chakra, 'intel', r.intel, 'speed', r.speed, 'charisma', r.charisma, 'pure', kv_pure_enough(r), 'worth', kv_worth(r), 'will', round(kv_will(r), 3), 'village_id', r.village_id) $$;
create or replace function kv_people(p_village uuid default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x uuid := coalesce(p_village, v.id);
begin
  return jsonb_build_object('id', x, 'name', (select name from kv_villages where id = x), 'country', (select country from kv_villages where id = x),
    'list', (select coalesce(jsonb_agg(kv_card(r) || jsonb_build_object('why', kv_pact_why(r), 'married', exists (select 1 from kv_residents s where s.id = r.spouse_id and s.status = 'morador')) order by kv_power(r) desc), '[]')
      from kv_residents r where r.village_id = x and r.status = 'morador' and not r.is_kage and not r.is_legend and kv_age(r.born_at) >= 16));
end $$;
create or replace function kv_pact_json(p kv_pacts) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', p.id, 'kind', p.kind, 'ryo', p.ryo, 'days', p.days, 'status', p.status, 'expires_at', p.expires_at, 'done_at', p.done_at, 'seller', p.seller, 'buyer', p.buyer, 'by', p.by_village,
    'seller_name', (select name from kv_villages where id = p.seller), 'seller_country', (select country from kv_villages where id = p.seller), 'buyer_name', (select name from kv_villages where id = p.buyer), 'buyer_country', (select country from kv_villages where id = p.buyer),
    'res', (select coalesce(jsonb_agg(kv_card(r) order by array_position(p.res_ids, r.id)), '[]') from kv_residents r where r.id = any(p.res_ids)), 'swap', (select coalesce(jsonb_agg(kv_card(r)), '[]') from kv_residents r where r.id = any(p.swap_ids)),
    'kids', case when p.kind = 'casal' and p.status = 'aberta' then (select count(*) from kv_residents k where k.village_id = p.seller and k.status = 'morador' and kv_age(k.born_at) < 16 and (k.father_id = any(p.res_ids) or k.mother_id = any(p.res_ids))) else 0 end) $$;
create or replace function kv_negocios() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_pacts_tick();
  return jsonb_build_object('me', v.id, 'torre', kv_torre(v.id), 'ryo', floor(v.ryo), 'room', kv_room(v.id),
    'villages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country) order by x.name), '[]') from kv_villages x where x.status = 'ativa' and x.id <> v.id and not kv_embargoed(v.id, x.id)),
    'incoming', (select coalesce(jsonb_agg(kv_pact_json(p) order by p.id desc), '[]') from kv_pacts p where p.seller = v.id and p.by_village <> v.id and p.status = 'aberta'),
    'mine', (select coalesce(jsonb_agg(kv_pact_json(p) order by p.id desc), '[]') from kv_pacts p where p.by_village = v.id and p.status = 'aberta'),
    'ads', (select coalesce(jsonb_agg(kv_pact_json(p) order by p.id desc), '[]') from (select * from kv_pacts q where q.buyer is null and q.status = 'aberta' and q.seller <> v.id and not kv_embargoed(v.id, q.seller) order by id desc limit 60) p),
    'done', (select coalesce(jsonb_agg(kv_pact_json(p) order by p.done_at desc), '[]') from (select * from kv_pacts q where (q.seller = v.id or q.buyer = v.id) and q.status <> 'aberta' and q.status <> 'cancelada' order by done_at desc limit 12) p),
    'lent', (select coalesce(jsonb_agg(kv_card(r) || jsonb_build_object('until', r.loan_until, 'village', x.name) order by r.loan_until), '[]') from kv_residents r join kv_villages x on x.id = r.village_id where r.loan_from = v.id and r.status = 'morador'),
    'borrowed', (select coalesce(jsonb_agg(kv_card(r) || jsonb_build_object('until', r.loan_until, 'village', x.name) order by r.loan_until), '[]') from kv_residents r join kv_villages x on x.id = r.loan_from where r.village_id = v.id and r.status = 'morador'),
    'taken', (select coalesce(jsonb_agg(kv_card(r) || jsonb_build_object('until', r.captive_until, 'village', x.name, 'price', kv_ransom_price(r)) order by r.captive_until), '[]') from kv_residents r join kv_villages x on x.id = r.village_id where r.captive_from = v.id and r.captive_until > now() and r.status = 'morador'),
    'held', (select coalesce(jsonb_agg(kv_card(r) || jsonb_build_object('until', r.captive_until, 'village', x.name, 'price', kv_ransom_price(r)) order by r.captive_until), '[]') from kv_residents r join kv_villages x on x.id = r.captive_from where r.village_id = v.id and r.captive_until > now() and r.status = 'morador'),
    'districts', (select coalesce(jsonb_agg(jsonb_build_object('clan_id', d.clan_id, 'founders', d.founders, 'from', d.from_name, 'at', d.founded_at, 'n', (select count(*) from kv_residents r where r.village_id = v.id and r.status = 'morador' and r.clan_id = d.clan_id)) order by d.founded_at desc), '[]') from kv_districts d where d.village_id = v.id));
end $$;

do $do$ declare f record; begin
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('kv_pure_enough','kv_worth','kv_will','kv_will_at','kv_pact_why','kv_pact_check','kv_pact_move','kv_loan_guard','kv_pact_run','kv_ransom_price','kv_ransom_home','kv_pacts_tick','kv_card','kv_pact_json',
      'kv_pact_propose','kv_pact_answer','kv_pact_buy','kv_pact_cancel','kv_ransom_pay','kv_ransom_set','kv_people','kv_negocios') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.s);
    if f.n in ('kv_pact_propose','kv_pact_answer','kv_pact_buy','kv_pact_cancel','kv_ransom_pay','kv_ransom_set','kv_people','kv_negocios') then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $do$;
