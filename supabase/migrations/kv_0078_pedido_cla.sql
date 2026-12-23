-- Pedido por clã: a vila diz qual clã quer, quantos, avulsos ou casal, o gênero e quanto paga. Quem tem alguém assim oferece; quem pediu vê a pessoa e confirma.
create table if not exists kv_pact_asks (
  id bigint generated always as identity primary key, village_id uuid not null references kv_villages(id) on delete cascade, clan_id int not null references kv_clans(id) on delete cascade,
  couple boolean not null default false, sex text check (sex in ('M', 'F')), n int not null, total int not null, ryo numeric not null, held numeric not null default 0,   -- n: quantos faltam; ryo: por pessoa ou por casal; held: ryō guardado
  status text not null default 'aberta' check (status in ('aberta', 'completa', 'cancelada', 'vencida')), created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '7 days', done_at timestamptz);
create index if not exists kv_pact_asks_open on kv_pact_asks (status, expires_at);
create index if not exists kv_pact_asks_village on kv_pact_asks (village_id);
alter table kv_pact_asks enable row level security;
revoke all on kv_pact_asks from public, anon, authenticated;
alter table kv_pacts add column if not exists ask bigint references kv_pact_asks(id) on delete set null;
create index if not exists kv_pacts_ask on kv_pacts (ask) where ask is not null;
-- "par": um homem e uma mulher solteiros do mesmo clã, só para atender um pedido de casal
alter table kv_pacts drop constraint if exists kv_pacts_kind_check;
alter table kv_pacts add constraint kv_pacts_kind_check check (kind in ('contratar', 'trocar', 'emprestar', 'casal', 'par'));

create or replace function kv_pact_ask_text(p_n int, p_couple boolean, p_sex text) returns text language sql immutable as $$
  select p_n || ' ' || case when p_couple then case when p_n = 1 then 'casal' else 'casais' end when p_sex = 'M' then case when p_n = 1 then 'homem' else 'homens' end
    when p_sex = 'F' then case when p_n = 1 then 'mulher' else 'mulheres' end when p_n = 1 then 'pessoa' else 'pessoas' end $$;

-- quantos moradores (ou casais) da vila servem para um pedido assim, agora
create or replace function kv_pact_fit(v uuid, p_clan int, p_couple boolean, p_sex text) returns int language sql stable set search_path to 'public' as $$
  with g as (select r.id, r.sex, r.spouse_id, kv_pure_enough(r) pure, exists (select 1 from kv_residents s where s.id = r.spouse_id and s.status = 'morador') wed
    from kv_residents r where r.village_id = v and r.clan_id = p_clan and r.status = 'morador' and kv_pact_why(r) is null
      and not exists (select 1 from kv_pacts p where p.seller = v and p.by_village = v and p.status = 'aberta' and r.id = any(p.res_ids)))   -- já oferecido ou anunciado
  select case when not p_couple then (select count(*) from g where p_sex is null or sex = p_sex)
    else (select count(*) from g a join g b on b.id = a.spouse_id where a.sex = 'M' and a.pure and b.pure) + least((select count(*) from g where sex = 'M' and not wed), (select count(*) from g where sex = 'F' and not wed)) end::int $$;

create or replace function kv_pact_ask_json(a kv_pact_asks, me uuid) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', a.id, 'village', a.village_id, 'name', v.name, 'country', v.country, 'clan_id', a.clan_id, 'couple', a.couple, 'sex', a.sex, 'n', a.n, 'total', a.total, 'ryo', a.ryo, 'expires_at', a.expires_at,
    'offers', (select count(*) from kv_pacts p where p.ask = a.id and p.status = 'aberta' and (a.village_id = me or p.seller = me)), 'fit', case when a.village_id <> me then kv_pact_fit(me, a.clan_id, a.couple, a.sex) end) from kv_villages v where v.id = a.village_id $$;

-- encerra o pedido: devolve o ryō que sobrou e avisa quem estava com oferta parada nele
create or replace function kv_pact_ask_close(p_id bigint, p_status text) returns void language plpgsql set search_path to 'public' as $$
declare a kv_pact_asks; q record; nm text;
begin
  select * into a from kv_pact_asks where id = p_id for update;
  update kv_pact_asks set status = p_status, held = 0, done_at = now() where id = a.id;
  if a.held > 0 then perform kv_give(a.village_id, 'ryo', a.held); end if;
  select name into nm from kv_villages where id = a.village_id;
  for q in update kv_pacts p set status = 'cancelada', done_at = now() where p.ask = a.id and p.status = 'aberta' returning p.seller, (select string_agg(name, ' e ') from kv_residents where id = any(p.res_ids)) who loop
    perform kv_log_add(q.seller, 'negocio', format('O pedido de clã de %s acabou. %s continua na sua vila.', nm, q.who));
  end loop;
  if p_status = 'vencida' then perform kv_log_add(a.village_id, 'negocio', format('Seu pedido do clã %s venceu%s.', (select name from kv_clans where id = a.clan_id), case when a.held > 0 then format('. Seus %s ryō voltaram', round(a.held)) else '' end)); end if;
end $$;

create or replace function kv_pact_ask(p_clan int, p_couple boolean, p_sex text, p_n int, p_ryo numeric) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c kv_clans; k bigint; nw boolean;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'Negociar moradores'); if v.master then raise exception 'A vila mestre tem ryō infinito e não participa dos negócios.'; end if; perform 1 from kv_villages where id = v.id for update;
  select * into c from kv_clans where id = p_clan and (not coalesce(custom, false) or named); if c.id is null then raise exception 'Escolha o clã.'; end if;
  p_ryo := round(coalesce(p_ryo, 0)); p_couple := coalesce(p_couple, false); if p_couple then p_sex := null; end if;
  if p_sex is not null and p_sex not in ('M', 'F') then raise exception 'Gênero inválido.'; end if;
  if coalesce(p_n, 0) not between 1 and 10 then raise exception 'Peça de 1 a 10.'; end if;
  if p_ryo not between 100 and 1000000 then raise exception 'O valor precisa ser de 100 a 1.000.000 de ryō.'; end if;
  if (select count(*) from kv_pact_asks where village_id = v.id and status = 'aberta') >= 3 then raise exception 'Você já tem 3 pedidos abertos. Encerre algum antes.'; end if;
  perform kv_take(v.id, 'ryo', p_ryo * p_n);
  nw := not exists (select 1 from kv_pact_asks where village_id = v.id and clan_id = c.id and created_at > now() - interval '12 hours') and (select count(*) from kv_pact_asks where village_id = v.id and created_at > now() - interval '1 day') < 5;   -- refazer pedidos não enche os outros de avisos
  insert into kv_pact_asks(village_id, clan_id, couple, sex, n, total, ryo, held) values (v.id, c.id, p_couple, p_sex, p_n, p_n, p_ryo, p_ryo * p_n) returning id into k;
  if nw then
    perform kv_log_add(x.id, 'negocio', format('%s procura %s do clã %s e paga %s ryō por %s. Se quiser ceder, veja os pedidos por clã em Negócios.', v.name, kv_pact_ask_text(p_n, p_couple, p_sex), c.name, p_ryo, case when p_couple then 'casal' else 'pessoa' end))
      from kv_villages x where x.status = 'ativa' and not x.master and x.id <> v.id and kv_torre(x.id) >= 2 and not kv_embargoed(v.id, x.id) and kv_pact_fit(x.id, c.id, p_couple, p_sex) > 0;
  end if;
  return k;
end $$;

create or replace function kv_pact_ask_end(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  perform 1 from kv_pact_asks where id = p_id and village_id = v.id and status = 'aberta' for update;
  if not found then raise exception 'Esse pedido não está mais aberto.'; end if;
  perform kv_pact_ask_close(p_id, 'cancelada');
end $$;

create or replace function kv_pact_ask_give(p_id bigint, p_res bigint[]) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_pact_asks; r kv_residents; kd text := 'contratar'; st text := 'aberta'; nm text;
begin
  perform kv_process(v.id); perform kv_need_torre(v.id, 2, 'Negociar moradores'); if v.master then raise exception 'A vila mestre tem ryō infinito e não participa dos negócios.'; end if;
  select * into a from kv_pact_asks where id = p_id and status = 'aberta' and expires_at > now() for update;
  if a.id is null then raise exception 'Esse pedido não está mais aberto.'; end if;
  if a.village_id = v.id then raise exception 'Esse pedido é seu.'; end if;
  if kv_embargoed(v.id, a.village_id) then raise exception 'Vocês não podem negociar: há um embargo.'; end if;
  if a.couple then kd := case when exists (select 1 from kv_residents x join kv_residents y on y.id = x.spouse_id where x.id = any(p_res) and y.id = any(p_res)) then 'casal' else 'par' end; end if;
  perform kv_pact_check(v.id, kd, p_res);
  if exists (select 1 from kv_residents where id = any(p_res) and clan_id is distinct from a.clan_id) then raise exception 'O pedido é só para o clã %.', (select name from kv_clans where id = a.clan_id); end if;
  if a.sex is not null and exists (select 1 from kv_residents where id = any(p_res) and sex <> a.sex) then raise exception 'O pedido é só para %.', case a.sex when 'M' then 'homens' else 'mulheres' end; end if;
  if (select count(*) from kv_pacts where by_village = v.id and status = 'aberta') >= 12 then raise exception 'Você já tem 12 negócios abertos. Cancele algum antes.'; end if;
  select * into r from kv_residents where id = p_res[1];
  if exists (select 1 from kv_pacts where status = 'aberta' and by_village = v.id and res_ids && p_res) then raise exception '% já está em outra oferta sua.', case when a.couple then 'Alguém do casal' else r.name end; end if;
  -- quem vai morar em outra vila decide na hora em que é oferecido, como nos anúncios; o casal vai junto e não recusa
  if kd = 'contratar' then
    if exists (select 1 from kv_pacts where kind = 'contratar' and status = 'negada' and seller = v.id and buyer = a.village_id and res_ids && p_res and done_at > now() - interval '1 day') then raise exception '% disse não hoje. Tente de novo amanhã.', r.name; end if;
    if random() > kv_will_at(r, a.ryo) then st := 'negada'; end if;
  end if;
  insert into kv_pacts(kind, seller, buyer, by_village, res_ids, ryo, status, expires_at, done_at, ask) values (kd, v.id, a.village_id, v.id, p_res, a.ryo, st, least(a.expires_at, now() + interval '3 days'), case when st = 'negada' then now() end, a.id);
  if st = 'aberta' then
    select string_agg(name, ' e ') into nm from kv_residents where id = any(p_res);
    perform kv_log_add(a.village_id, 'negocio', format('%s ofereceu %s para o seu pedido do clã %s. Responda na aba Negócios.', v.name, nm, (select name from kv_clans where id = a.clan_id)));
  end if;
  return st;
end $$;

-- quanto existe por aí e quanto costuma valer, para ajudar a preencher o pedido
create or replace function kv_pact_ask_hint(p_clan int, p_couple boolean, p_sex text) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); n int; k int; w numeric;
begin
  select coalesce(sum(f), 0), count(*) filter (where f > 0) into n, k from (select kv_pact_fit(x.id, p_clan, coalesce(p_couple, false), p_sex) f from kv_villages x where x.status = 'ativa' and not x.master and x.id <> v.id and not kv_embargoed(v.id, x.id)) z;
  select percentile_disc(0.5) within group (order by kv_worth(r)) into w from kv_residents r join kv_villages x on x.id = r.village_id where r.clan_id = p_clan and r.status = 'morador' and x.status = 'ativa' and not x.master and x.id <> v.id and (coalesce(p_couple, false) or p_sex is null or r.sex = p_sex) and kv_pact_why(r) is null;
  return jsonb_build_object('n', n, 'villages', k, 'price', round(coalesce(w, 1000) * case when p_couple then 3 else 1 end, -2));
end $$;

-- aceitar também vale para quem pediu e recebeu uma oferta
create or replace function kv_pact_answer(p_id bigint, p_ok boolean) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); p kv_pacts; a kv_pact_asks; res text;
begin
  select k.* into a from kv_pact_asks k join kv_pacts q on q.ask = k.id where q.id = p_id and k.village_id = v.id for update of k;
  select * into p from kv_pacts where id = p_id and by_village <> v.id and status = 'aberta' and (seller = v.id or buyer = v.id and ask = a.id) for update;
  if p.id is null then raise exception 'Essa oferta não está mais aberta.'; end if;
  if p_ok and p.ask is not null then
    if a.status <> 'aberta' then raise exception 'Seu pedido não está mais aberto.'; end if;
    -- o ryō guardado no pedido passa para este negócio
    update kv_pacts set held = p.ryo where id = p.id; update kv_pact_asks set held = held - p.ryo, n = n - 1 where id = a.id;
    res := kv_pact_run(p.id, v.id);
    if a.n <= 1 then perform kv_pact_ask_close(a.id, 'completa'); end if;
    return res;
  end if;
  if p_ok then return kv_pact_run(p.id, p.buyer); end if;
  update kv_pacts set status = 'recusada', done_at = now() where id = p.id; perform kv_give(p.by_village, 'ryo', p.held);
  perform kv_log_add(p.by_village, 'negocio', format('%s recusou a sua oferta%s.', v.name, case when p.held > 0 then format('. Seus %s ryō voltaram', p.held) else '' end));
  return 'recusada';
end $$;

do $do$ declare d text; r record; begin
  for r in select * from (values
    ('kv_pact_check(uuid,text,bigint[])', $a$if n <> (case p_kind when 'casal' then 2 else 1 end) then raise exception 'Escolha %.', case p_kind when 'casal' then$a$, $b$if n <> (case when p_kind in ('casal', 'par') then 2 else 1 end) then raise exception 'Escolha %.', case when p_kind in ('casal', 'par') then$b$),
    ('kv_pact_check(uuid,text,bigint[])', $a$    elsif p_kind = 'emprestar' then$a$, $b$    elsif p_kind = 'par' then
      select * into o from kv_residents where id = any(p_ids) and id <> r.id;
      if r.sex = o.sex then raise exception 'Escolha um homem e uma mulher.'; end if;
      if r.clan_id is null or r.clan_id is distinct from o.clan_id then raise exception 'Os dois precisam ser do mesmo clã.'; end if;
      if exists (select 1 from kv_residents where id = r.spouse_id and status = 'morador') then raise exception 'Para ceder um casal, os dois precisam ser casados entre si ou solteiros. % é casad%.', r.name, case when r.sex = 'M' then 'o' else 'a' end; end if;
      if r.id in (o.father_id, o.mother_id) or r.mother_id = o.mother_id or r.father_id = o.father_id then raise exception '% e % são parentes próximos e não podem formar um casal.', r.name, o.name; end if;
    elsif p_kind = 'emprestar' then$b$),
    ('kv_pact_run(bigint,uuid)', $a$  if p.kind in ('contratar','casal') then$a$, $b$  if p.kind in ('contratar','casal','par') then$b$),
    ('kv_pact_run(bigint,uuid)', $a$kind in ('contratar','casal') and status = 'aceita'$a$, $b$kind in ('contratar','casal','par') and status = 'aceita'$b$),
    ('kv_pact_run(bigint,uuid)', $a$  else
    select name into c from kv_clans where id = r.clan_id;$a$, $b$  elsif p.kind = 'par' then
    select name into c from kv_clans where id = r.clan_id;
    perform kv_pact_move(r.id, bv.id); perform kv_pact_move(o.id, bv.id); update kv_residents set arrived_at = now(), mood = mood + 10 where id in (r.id, o.id);
    perform kv_log_add(bv.id, 'negocio', format('%s e %s, do clã %s, chegaram de %s. Você já pode casar os dois.', r.name, o.name, c, sv.name)); perform kv_log_add(sv.id, 'negocio', format('%s e %s se mudaram para %s: +%s ryō.', r.name, o.name, bv.name, floor(p.ryo * 0.95)));
    perform kv_feed_add('negocio', format('%s cedeu %s e %s, do clã %s, para %s.', sv.name, r.name, o.name, c, bv.name), bv.id);
  else
    select name into c from kv_clans where id = r.clan_id;$b$),
    ('kv_pact_json(kv_pacts)', $a$'by', p.by_village,$a$, $b$'by', p.by_village, 'ask', p.ask,$b$),
    ('kv_pacts_tick()', $a$declare p kv_pacts;$a$, $b$declare p kv_pacts; ak bigint;$b$),
    ('kv_pacts_tick()', $a$  for p in select * from kv_pacts x where status = 'aberta'$a$, $b$  for ak in select x.id from kv_pact_asks x join kv_villages z on z.id = x.village_id where x.status = 'aberta' and (x.expires_at < now() or z.status <> 'ativa') for update of x skip locked loop perform kv_pact_ask_close(ak, 'vencida'); end loop;
  for p in select * from kv_pacts x where status = 'aberta'$b$),
    ('kv_negocios()', $a$'me', v.id,$a$, $b$'me', v.id,
    'asks', (select coalesce(jsonb_agg(kv_pact_ask_json(a, v.id) order by a.id desc), '[]') from (select * from kv_pact_asks q where q.status = 'aberta' and q.village_id <> v.id and not kv_embargoed(v.id, q.village_id) order by id desc limit 40) a),
    'my_asks', (select coalesce(jsonb_agg(kv_pact_ask_json(a, v.id) order by a.id desc), '[]') from kv_pact_asks a where a.status = 'aberta' and a.village_id = v.id),$b$),
    ('kv_negocios()', $a$from kv_pacts p where p.seller = v.id and p.by_village <> v.id and p.status = 'aberta'),$a$, $b$from kv_pacts p where (p.seller = v.id or p.buyer = v.id and p.ask is not null) and p.by_village <> v.id and p.status = 'aberta'),$b$),
    ('kv_cash_log()', $a$'kv_pact_cancel',$a$, $b$'kv_pact_cancel','kv_pact_ask_close',$b$),
    ('kv_state(jsonb)', $a$from kv_pacts where seller = v.id and by_village <> v.id and status = 'aberta'$a$, $b$from kv_pacts where (seller = v.id or buyer = v.id and ask is not null) and by_village <> v.id and status = 'aberta'$b$)) z(f, a, b) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado: %', r.f, left(r.a, 60); end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_pact_ask_text(int, boolean, text), kv_pact_fit(uuid, int, boolean, text), kv_pact_ask_json(kv_pact_asks, uuid), kv_pact_ask_close(bigint, text) from public, anon, authenticated;
revoke all on function kv_pact_ask(int, boolean, text, int, numeric), kv_pact_ask_end(bigint), kv_pact_ask_give(bigint, bigint[]), kv_pact_ask_hint(int, boolean, text) from public, anon;
grant execute on function kv_pact_ask(int, boolean, text, int, numeric), kv_pact_ask_end(bigint), kv_pact_ask_give(bigint, bigint[]), kv_pact_ask_hint(int, boolean, text) to authenticated;
