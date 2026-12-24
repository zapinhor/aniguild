-- Contraproposta nos negócios (ryō, pessoas ou itens) e sino de avisos em tempo real.

-- ───────── contraproposta ─────────
alter table kv_pacts add column if not exists items jsonb not null default '{}', add column if not exists held_items boolean not null default false,
  add column if not exists parent bigint, add column if not exists round int not null default 0;
alter table kv_pacts drop constraint if exists kv_pacts_status_check;
alter table kv_pacts add constraint kv_pacts_status_check check (status in ('aberta','aceita','recusada','negada','cancelada','vencida','contra'));

create or replace function kv_items_worth(p_items jsonb) returns numeric language sql immutable set search_path to 'public' as $$
  select coalesce(sum(q::numeric * (kv_item_defs()->k->>'price')::numeric), 0) from jsonb_each_text(coalesce(p_items, '{}')) x(k, q) $$;

-- "3.500 ryō, 20 Ferro"
create or replace function kv_pact_pay(p_ryo numeric, p_items jsonb) returns text language sql immutable set search_path to 'public' as $$
  select coalesce(string_agg(t, ', ' order by o), '0 ryō') from (
    select 0 o, replace(to_char(p_ryo, 'FM999,999,999'), ',', '.') || ' ryō' t where p_ryo > 0
    union all select 1, replace(to_char(q::numeric, 'FM999,999,999'), ',', '.') || ' ' || (kv_item_defs()->k->>'name') from jsonb_each_text(coalesce(p_items, '{}')) x(k, q)) z $$;

-- devolve a quem propôs o que ficou guardado
create or replace function kv_pact_back(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare p kv_pacts; k text; q text;
begin
  select * into p from kv_pacts where id = p_id;
  if p.held > 0 then perform kv_give(p.by_village, 'ryo', p.held); end if;
  if p.held_items then for k, q in select * from jsonb_each_text(p.items) loop perform kv_give(p.by_village, k, q::numeric); end loop; end if;
end $$;

create or replace function kv_pact_counter_do(v uuid, p_seller uuid, p_buyer uuid, p_base text, p_res bigint[], p_swap bigint, p_ryo numeric, p_days int, p_items jsonb, p_parent bigint, p_ask bigint, p_exp timestamptz, p_round int)
returns bigint language plpgsql set search_path to 'public' as $$
declare a kv_pact_asks; kd text; it jsonb := '{}'; k text; q text; n numeric; outra uuid := case when v = p_seller then p_buyer else p_seller end; nm text; sw text; who text; id_ bigint; vn text;
begin
  kd := case when p_base in ('casal', 'par', 'emprestar') then p_base when p_swap is not null then 'trocar' else 'contratar' end;
  if p_swap is not null and kd <> 'trocar' then raise exception 'Nesse negócio não dá para incluir outra pessoa.'; end if;
  p_ryo := round(coalesce(p_ryo, 0)); if kd <> 'emprestar' then p_days := null; elsif coalesce(p_days, 0) not between 1 and 7 then raise exception 'O empréstimo vai de 1 a 7 dias.'; end if;
  if jsonb_typeof(coalesce(p_items, '{}')) <> 'object' then raise exception 'Itens inválidos.'; end if;
  for k, q in select * from jsonb_each_text(coalesce(p_items, '{}')) loop
    if not kv_item_defs() ? k or q !~ '^[0-9]{1,6}$' then raise exception 'Item inválido.'; end if;
    n := q::numeric; if n > 0 then it := it || jsonb_build_object(k, n); end if;
  end loop;
  if (select count(*) from jsonb_object_keys(it)) > 5 then raise exception 'Coloque no máximo 5 itens diferentes.'; end if;
  if abs(p_ryo) > 1000000 then raise exception 'O valor vai até 1.000.000 de ryō.'; end if;
  if kd <> 'trocar' and (p_ryo < 0 or p_ryo + kv_items_worth(it) < 100) then raise exception 'A proposta precisa valer pelo menos 100 ryō.'; end if;
  if not exists (select 1 from kv_villages where id = outra and status = 'ativa' and not master) then raise exception 'Vila não encontrada.'; end if;
  if kv_embargoed(v, outra) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  perform kv_pact_check(p_seller, kd, p_res); if kd = 'trocar' then perform kv_pact_check(p_buyer, 'trocar', array[p_swap]); end if;
  select string_agg(name, ' e '), min(name) into nm, who from kv_residents where id = any(p_res);
  if p_ask is not null then
    select * into a from kv_pact_asks where id = p_ask;
    if exists (select 1 from kv_residents where id = any(p_res) and clan_id is distinct from a.clan_id) then raise exception 'O pedido é só para o clã %.', (select name from kv_clans where id = a.clan_id); end if;
    if a.sex is not null and exists (select 1 from kv_residents where id = any(p_res) and sex <> a.sex) then raise exception 'O pedido é só para %.', case a.sex when 'M' then 'homens' else 'mulheres' end; end if;
  end if;
  if (select count(*) from kv_pacts where by_village = v and status = 'aberta') >= 12 then raise exception 'Você já tem 12 negócios abertos. Cancele algum antes.'; end if;
  if exists (select 1 from kv_pacts where by_village = v and status = 'aberta' and buyer is not null and res_ids && p_res) then raise exception '% já está em outra oferta sua.', who; end if;
  if kd = 'contratar' and exists (select 1 from kv_pacts where kind = 'contratar' and seller = p_seller and buyer = p_buyer and status = 'negada' and res_ids && p_res and done_at > now() - interval '1 day') then raise exception '% já disse não hoje. Tente de novo amanhã.', who; end if;
  -- quem recebe a pessoa deixa guardado o que oferece
  if v = p_buyer then
    if p_ryo > 0 then perform kv_take(v, 'ryo', p_ryo); end if;
    for k, q in select * from jsonb_each_text(it) loop perform kv_take(v, k, q::numeric); end loop;
  end if;
  insert into kv_pacts(kind, seller, buyer, by_village, res_ids, swap_ids, ryo, held, days, items, held_items, parent, ask, round, expires_at)
    values (kd, p_seller, p_buyer, v, p_res, case when kd = 'trocar' then array[p_swap] else '{}' end, p_ryo, case when v = p_buyer then greatest(0, p_ryo) else 0 end, p_days, it, v = p_buyer and it <> '{}', p_parent, p_ask, p_round, p_exp) returning id into id_;
  select name into sw from kv_residents where id = p_swap; select name into vn from kv_villages where id = v;
  perform kv_log_add(outra, 'negocio', format('%s fez uma contraproposta por %s: %s%s. Responda na aba Negócios.', vn, nm,
    concat_ws(', ', sw, case when p_ryo > 0 or it <> '{}' then kv_pact_pay(p_ryo, it) end, case when p_ryo < 0 then kv_pact_pay(-p_ryo, '{}') || case when v = p_buyer then ' pagos por você' else ' pagos para você' end end), case when p_days is not null then format(' por %s dia(s)', p_days) else '' end));
  return id_;
end $$;

-- contraproposta a uma oferta recebida ou a um anúncio
create or replace function kv_pact_counter(p_id bigint, p_res bigint[], p_swap bigint, p_ryo numeric, p_days int, p_items jsonb) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_pacts;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'Negociar moradores'); if v.master then raise exception 'A vila mestre tem ryō infinito e não participa dos negócios.'; end if;
  perform 1 from kv_pact_asks k join kv_pacts q on q.ask = k.id where q.id = p_id for update of k;
  select * into p from kv_pacts where id = p_id and status = 'aberta' and expires_at > now() and (buyer is null and seller <> v.id or by_village <> v.id and v.id in (seller, buyer)) for update;
  if p.id is null then raise exception 'Essa oferta não está mais aberta.'; end if;
  if p.round >= 10 then raise exception 'Vocês já trocaram 10 contrapropostas. Aceite, recuse ou comece outra negociação.'; end if;
  if p.res_ids @> p_res and p_res @> p.res_ids and coalesce(p.swap_ids[1], 0) = coalesce(p_swap, 0) and p.ryo = round(coalesce(p_ryo, 0)) and p.items = coalesce(p_items, '{}') and (p.kind <> 'emprestar' or p.days = p_days) then raise exception 'Mude alguma coisa antes de enviar, ou aceite a oferta como está.'; end if;
  if p.buyer is not null then update kv_pacts set status = 'contra', done_at = now() where id = p.id; perform kv_pact_back(p.id); end if;   -- anúncio continua no ar para os outros
  return kv_pact_counter_do(v.id, p.seller, coalesce(p.buyer, v.id), p.kind, p_res, p_swap, p_ryo, p_days, p_items, p.id, p.ask, coalesce((select least(expires_at, now() + interval '3 days') from kv_pact_asks where id = p.ask), now() + interval '3 days'), p.round + 1);
end $$;

-- contraproposta a um pedido por clã: ofereço alguém, mas com outros termos
create or replace function kv_pact_ask_counter(p_id bigint, p_res bigint[], p_swap bigint, p_ryo numeric, p_items jsonb) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_pact_asks; kd text := 'contratar';
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'Negociar moradores'); if v.master then raise exception 'A vila mestre tem ryō infinito e não participa dos negócios.'; end if;
  select * into a from kv_pact_asks where id = p_id and status = 'aberta' and expires_at > now() for update;
  if a.id is null then raise exception 'Esse pedido não está mais aberto.'; end if;
  if a.village_id = v.id then raise exception 'Esse pedido é seu.'; end if;
  if a.couple then kd := case when exists (select 1 from kv_residents x join kv_residents y on y.id = x.spouse_id where x.id = any(p_res) and y.id = any(p_res)) then 'casal' else 'par' end; end if;
  return kv_pact_counter_do(v.id, v.id, a.village_id, kd, p_res, p_swap, p_ryo, null, p_items, null, a.id, least(a.expires_at, now() + interval '3 days'), 1);
end $$;

create or replace function kv_pact_answer(p_id bigint, p_ok boolean) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_pacts; a kv_pact_asks; res text;
begin
  select k.* into a from kv_pact_asks k join kv_pacts q on q.ask = k.id where q.id = p_id and v.id in (k.village_id, q.seller) for update of k;
  select * into p from kv_pacts where id = p_id and by_village <> v.id and status = 'aberta' and v.id in (seller, buyer) for update;
  if p.id is null then raise exception 'Essa oferta não está mais aberta.'; end if;
  if not p_ok then
    update kv_pacts set status = 'recusada', done_at = now() where id = p.id; perform kv_pact_back(p.id);
    perform kv_log_add(p.by_village, 'negocio', format('%s recusou a sua %s%s.', v.name, case when p.round > 0 then 'contraproposta' else 'oferta' end, case when p.held_items then '. O que você ofereceu voltou' when p.held > 0 then format('. Seus %s ryō voltaram', p.held) else '' end));
    return 'recusada';
  end if;
  if p.ask is null then return kv_pact_run(p.id, p.buyer); end if;
  if a.id is null or a.status <> 'aberta' then raise exception 'O pedido por clã não está mais aberto.'; end if;
  -- o ryō guardado no pedido volta para quem pediu e o negócio cobra o valor combinado
  if p.by_village = p.seller then
    update kv_pact_asks set held = held - a.ryo where id = a.id; perform kv_give(a.village_id, 'ryo', a.ryo);
    res := kv_pact_run(p.id, p.buyer);
    if res <> 'ok' then perform kv_take(a.village_id, 'ryo', a.ryo); update kv_pact_asks set held = held + a.ryo where id = a.id; return res; end if;
  else
    res := kv_pact_run(p.id, p.buyer);
    if res <> 'ok' then return res; end if;
    update kv_pact_asks set held = held - a.ryo where id = a.id; perform kv_give(a.village_id, 'ryo', a.ryo);
  end if;
  update kv_pact_asks set n = n - 1 where id = a.id;
  if a.n <= 1 then perform kv_pact_ask_close(a.id, 'completa'); end if;
  return res;
end $$;

create or replace function kv_pact_cancel(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_pacts;
begin
  update kv_pacts set status = 'cancelada', done_at = now() where id = p_id and by_village = v.id and status = 'aberta' returning * into p;
  if p.id is null then raise exception 'Esse negócio não está mais aberto.'; end if;
  perform kv_pact_back(p.id);
end $$;

create or replace function kv_pact_ask_close(p_id bigint, p_status text) returns void language plpgsql set search_path to 'public' as $$
declare a kv_pact_asks; q record; nm text;
begin
  select * into a from kv_pact_asks where id = p_id for update;
  update kv_pact_asks set status = p_status, held = 0, done_at = now() where id = a.id;
  if a.held > 0 then perform kv_give(a.village_id, 'ryo', a.held); end if;
  select name into nm from kv_villages where id = a.village_id;
  for q in update kv_pacts p set status = 'cancelada', done_at = now() where p.ask = a.id and p.status = 'aberta' returning p.id, p.seller, (select string_agg(name, ' e ') from kv_residents where id = any(p.res_ids)) who loop
    perform kv_pact_back(q.id);
    perform kv_log_add(q.seller, 'negocio', format('O pedido de clã de %s acabou. %s continua na sua vila.', nm, q.who));
  end loop;
  if p_status = 'vencida' then perform kv_log_add(a.village_id, 'negocio', format('Seu pedido do clã %s venceu%s.', (select name from kv_clans where id = a.clan_id), case when a.held > 0 then format('. Seus %s ryō voltaram', round(a.held)) else '' end)); end if;
end $$;

create or replace function kv_pact_ask_text(p_n integer, p_couple boolean, p_sex text) returns text language sql immutable as $$
  select case when p_n = 1 then case when p_couple then 'um casal' when p_sex = 'M' then 'um homem' when p_sex = 'F' then 'uma mulher' else 'uma pessoa' end
    else p_n || ' ' || case when p_couple then 'casais' when p_sex = 'M' then 'homens' when p_sex = 'F' then 'mulheres' else 'pessoas' end end $$;

-- ajustes pequenos nas funções que já existem
do $do$
declare x record; d text;
begin
  for x in select * from (values
    ('kv_pact_run', $a$pay numeric;$a$, $b$pay numeric; it text; qt text;$b$),
    ('kv_pact_run', $a$if p.kind = 'contratar' and p.by_village = p_buyer and random() > kv_will_at(r, p.ryo) then$a$, $b$if p.kind = 'contratar' and (p.by_village = p_buyer or p.round > 0) and random() > kv_will_at(r, p.ryo + kv_items_worth(p.items)) then$b$),
    ('kv_pact_run', $a$perform kv_give(p.by_village, 'ryo', p.held);$a$, $b$perform kv_pact_back(p.id);$b$),
    ('kv_pact_run', $a$format('%s preferiu ficar em %s. Seus %s ryō voltaram.', r.name, sv.name, p.ryo)$a$, $b$format('%s preferiu ficar em %s.%s', r.name, sv.name, case when p.held_items then ' O que você ofereceu voltou.' when p.held > 0 then format(' Seus %s ryō voltaram.', p.ryo) else '' end)$b$),
    ('kv_pact_run', $a$  if p.ryo > 0 then
    if p.held = 0$a$, $b$  for it, qt in select * from jsonb_each_text(p.items) loop
    if not p.held_items then perform kv_take(bv.id, it, qt::numeric); end if;
    perform kv_give(sv.id, it, qt::numeric);
  end loop;
  if p.ryo > 0 then
    if p.held = 0$b$),
    ('kv_pact_run', $a$format('%s foi emprestado a %s por %s dia(s): +%s ryō.', r.name, bv.name, p.days, floor(p.ryo * 0.95))$a$, $b$format('%s foi emprestado a %s por %s dia(s): +%s.', r.name, bv.name, p.days, kv_pact_pay(floor(p.ryo * 0.95), p.items))$b$),
    ('kv_pact_run', $a$format('%s se mudou para %s: +%s ryō.', r.name, bv.name, floor(p.ryo * 0.95))$a$, $b$format('%s se mudou para %s: +%s.', r.name, bv.name, kv_pact_pay(floor(p.ryo * 0.95), p.items))$b$),
    ('kv_pact_run', $a$format('%s contratou %s, de %s, por %s ryō.', bv.name, r.name, sv.name, p.ryo)$a$, $b$format('%s contratou %s, de %s, por %s.', bv.name, r.name, sv.name, kv_pact_pay(p.ryo, p.items))$b$),
    ('kv_pact_run', $a$format('%s e %s se mudaram para %s: +%s ryō.', r.name, o.name, bv.name, floor(p.ryo * 0.95))$a$, $b$format('%s e %s se mudaram para %s: +%s.', r.name, o.name, bv.name, kv_pact_pay(floor(p.ryo * 0.95), p.items))$b$),
    ('kv_pact_run', $a$format('O casal %s se mudou para %s: +%s ryō.', names, bv.name, floor(p.ryo * 0.95))$a$, $b$format('O casal %s se mudou para %s: +%s.', names, bv.name, kv_pact_pay(floor(p.ryo * 0.95), p.items))$b$),
    ('kv_pacts_tick', $a$perform kv_give(p.by_village, 'ryo', p.held);$a$, $b$perform kv_pact_back(p.id);$b$),
    ('kv_pacts_tick', $a$case when p.held > 0 then format('. Seus %s ryō voltaram', p.held) else '' end$a$, $b$case when p.held_items then '. O que você ofereceu voltou' when p.held > 0 then format('. Seus %s ryō voltaram', p.held) else '' end$b$),
    ('kv_pact_move', $a$returning by_village, held loop perform kv_give(q.by_village, 'ryo', q.held); end loop;$a$, $b$returning id loop perform kv_pact_back(q.id); end loop;$b$),
    ('kv_unwed', $a$returning by_village, held loop perform kv_give(q.by_village, 'ryo', q.held); end loop;$a$, $b$returning id loop perform kv_pact_back(q.id); end loop;$b$),
    ('kv_cash_log', $a$'kv_pact_answer','kv_pact_cancel',$a$, $b$'kv_pact_answer','kv_pact_back','kv_pact_cancel',$b$),
    ('kv_pact_json', $a$'by', p.by_village, 'ask', p.ask,$a$, $b$'by', p.by_village, 'ask', p.ask, 'items', p.items, 'round', p.round,
    'before', case when p.round > 0 then coalesce((select jsonb_build_object('ryo', o.ryo, 'days', o.days, 'items', o.items, 'res', (select string_agg(name, ' e ') from kv_residents where id = any(o.res_ids)), 'swap', (select name from kv_residents where id = o.swap_ids[1])) from kv_pacts o where o.id = p.parent), (select jsonb_build_object('ryo', a.ryo, 'items', '{}'::jsonb) from kv_pact_asks a where a.id = p.ask)) end,$b$),
    ('kv_negocios', $a$where (p.seller = v.id or p.buyer = v.id and p.ask is not null) and p.by_village <> v.id$a$, $b$where v.id in (p.seller, p.buyer) and p.by_village <> v.id$b$),
    ('kv_negocios', $a$q.status <> 'aberta' and q.status <> 'cancelada'$a$, $b$q.status not in ('aberta', 'cancelada', 'contra')$b$),
    ('kv_state', $a$where (seller = v.id or buyer = v.id and ask is not null) and by_village <> v.id$a$, $b$where v.id in (seller, buyer) and by_village <> v.id$b$),
    ('kv_pact_ask', $a$format('%s procura %s do clã %s e paga %s ryō por %s. Se quiser ceder, veja os pedidos por clã em Negócios.', v.name, kv_pact_ask_text(p_n, p_couple, p_sex), c.name, p_ryo, case when p_couple then 'casal' else 'pessoa' end)$a$,
      $b$format('%s quer %s do clã %s e está pagando %s%s. Você pode oferecer alguém ou fazer uma contraproposta em Negócios.', v.name, kv_pact_ask_text(p_n, p_couple, p_sex), c.name, kv_pact_pay(p_ryo, '{}'), case when p_n = 1 then '' when p_couple then ' por casal' else ' por pessoa' end)$b$)
  ) z(f, a, b) loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname = x.f and p.pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, x.a, ''))) / length(x.a) <> 1 then raise exception 'trecho não encontrado uma única vez em %: %', x.f, left(x.a, 60); end if;
    execute replace(d, x.a, x.b);
  end loop;
end $do$;

-- ───────── sino ─────────
-- Avisos antigos, só quando o jogador abre o sino e pede mais.
create or replace function kv_avisos(p_before bigint, p_kinds text[] default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'at', l.at, 'kind', l.kind, 'text', l.text) order by l.id desc), '[]') from (select * from kv_log where village_id = v.id and id < p_before and kind not in ('convocacao', 'codigo') and (p_kinds is null or kind = any(p_kinds)) order by id desc limit 30) l);
end $$;

-- Toque em tempo real: quando OUTRA pessoa (ou o relógio do jogo) gera um aviso para uma vila que está com o jogo aberto, manda um sinal vazio.
-- Nunca avisa quem fez a ação (a tela dele já relê sozinha) e manda no máximo um sinal por vila em cada operação: não há como virar um ciclo.
create or replace function kv_log_ping() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare x uuid; ja text := coalesce(current_setting('kv.ping', true), ''); eu uuid := auth.uid();
begin
  for x in select distinct v.id from novos n join kv_villages v on v.id = n.village_id where n.kind not in ('convocacao', 'codigo') and v.status = 'ativa' and v.owner is distinct from eu and v.seen_at > now() - interval '15 minutes' loop
    continue when position(x::text in ja) > 0;
    ja := ja || x::text; perform set_config('kv.ping', ja, true);
    perform realtime.send('{}'::jsonb, 'novo', 'kv-aviso-' || x, false);
  end loop;
  return null;
exception when others then raise warning 'sino: %', sqlerrm; return null;   -- o sino nunca pode travar o jogo
end $$;
drop trigger if exists kv_log_ping_i on kv_log;
create trigger kv_log_ping_i after insert on kv_log referencing new table as novos for each statement execute function kv_log_ping();

revoke all on function kv_items_worth(jsonb), kv_pact_pay(numeric, jsonb), kv_pact_back(bigint), kv_pact_counter_do(uuid, uuid, uuid, text, bigint[], bigint, numeric, int, jsonb, bigint, bigint, timestamptz, int), kv_log_ping(), kv_pact_ask_close(bigint, text), kv_pact_ask_text(int, boolean, text) from public, anon, authenticated;
revoke all on function kv_pact_counter(bigint, bigint[], bigint, numeric, int, jsonb), kv_pact_ask_counter(bigint, bigint[], bigint, numeric, jsonb), kv_avisos(bigint, text[]), kv_pact_answer(bigint, boolean), kv_pact_cancel(bigint) from public, anon;
grant execute on function kv_pact_counter(bigint, bigint[], bigint, numeric, int, jsonb), kv_pact_ask_counter(bigint, bigint[], bigint, numeric, jsonb), kv_avisos(bigint, text[]), kv_pact_answer(bigint, boolean), kv_pact_cancel(bigint) to authenticated;
