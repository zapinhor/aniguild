-- Pagamentos pelo Stripe (preparado, fora do ar): o jogador paga num link do Stripe e a função kv-stripe avisa o banco.
-- O banco não guarda cartão, CPF, nome nem e-mail: só o número do pagamento, a conta do jogo, o valor e a situação.
create table if not exists kv_loja (item text primary key check (item in ('apoio', 'passe')), link text, centavos int not null default 0 check (centavos >= 0), dias int, venda boolean not null default false);
create table if not exists kv_pagos (id text primary key, owner uuid, item text, centavos int, moeda text, intent text, dias int, temporada int, status text not null default 'aguardando' check (status in ('aguardando', 'ok', 'revisar', 'estornado')),
  why text, real boolean not null default true, at timestamptz not null default clock_timestamp(), feito timestamptz);
create index if not exists kv_pagos_owner on kv_pagos (owner, at desc);
create index if not exists kv_pagos_intent on kv_pagos (intent);
do $$ declare t text; begin foreach t in array '{kv_loja,kv_pagos}'::text[] loop execute format('alter table %I enable row level security', t); execute format('revoke all on %I from public, anon, authenticated', t); end loop; end $$;
insert into kv_loja(item, dias) values ('apoio', 30), ('passe', null) on conflict (item) do nothing;

/* Um pagamento confirmado pelo Stripe. Pode chegar repetido: só entrega uma vez. O que não bate vai para "revisar" e nada é entregue. */
create or replace function kv_pago(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare m text[] := regexp_match(coalesce(p->>'ref', ''), '^(apoio|passe)_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'); g kv_pagos; l kv_loja; vid uuid; w text;
begin
  if coalesce(p->>'id', '') = '' then raise exception 'pagamento sem número'; end if;
  insert into kv_pagos(id, owner, item, centavos, moeda, intent, real) values (p->>'id', m[2]::uuid, m[1], (p->>'centavos')::int, lower(p->>'moeda'), p->>'intent', coalesce((p->>'real')::boolean, true)) on conflict (id) do nothing;
  select * into g from kv_pagos where id = p->>'id' for update;
  if g.status <> 'aguardando' then return g.status; end if;
  update kv_pagos set intent = coalesce(p->>'intent', intent), centavos = coalesce((p->>'centavos')::int, centavos), moeda = coalesce(lower(p->>'moeda'), moeda) where id = g.id returning * into g;
  if not coalesce((p->>'pago')::boolean, false) then return 'aguardando'; end if;
  select * into l from kv_loja where item = g.item;
  select id into vid from kv_villages where owner = g.owner and status = 'ativa';
  if g.owner is null then w := 'sem a conta do jogo';
  elsif not exists (select 1 from auth.users where id = g.owner) then w := 'conta não existe';
  elsif l.item is null or l.centavos <= 0 or g.moeda is distinct from 'brl' or coalesce(g.centavos, 0) < l.centavos then w := 'valor diferente do preço';
  elsif g.item = 'apoio' and exists (select 1 from kv_supporters where owner = g.owner and until is null) then w := 'já tem apoio sem prazo';
  end if;
  if w is null and g.item = 'apoio' then perform kv_apoio_dar(g.owner, coalesce(nullif(l.dias, 0), 30), 'stripe');
  elsif w is null then
    begin
      perform kv_pass_unlock(g.owner, 'stripe');
      if vid is not null then perform kv_log_add(vid, 'passe', 'Pagamento recebido: a trilha paga do passe está aberta.'); end if;
    exception when others then w := left(sqlerrm, 160); end;
  end if;
  update kv_pagos set status = case when w is null then 'ok' else 'revisar' end, why = w, feito = clock_timestamp(), dias = case when g.item = 'apoio' then coalesce(nullif(l.dias, 0), 30) end, temporada = case when g.item = 'passe' then kv_pass_season() end where id = g.id;
  return case when w is null then 'ok' else 'revisar' end;
end $$;

/* Dinheiro devolvido ou compra contestada: o que foi aberto fecha. O que o jogador já pegou no passe continua com ele. */
create or replace function kv_estorno(p_intent text) returns text language plpgsql security definer set search_path to 'public' as $$
declare g kv_pagos; vid uuid;
begin
  select * into g from kv_pagos where intent = p_intent and p_intent <> '' order by at desc limit 1 for update;
  if g.id is null then return 'nada'; end if; if g.status = 'estornado' then return 'estornado'; end if;
  if g.status = 'ok' then
    select id into vid from kv_villages where owner = g.owner and status = 'ativa';
    if g.item = 'apoio' then update kv_supporters set until = greatest(now(), until - make_interval(days => g.dias)), at = clock_timestamp() where owner = g.owner and until is not null;
    else update kv_pass set premium = false where owner = g.owner and season = g.temporada and via = 'stripe'; end if;
    if vid is not null then perform kv_log_add(vid, g.item, case when g.item = 'apoio' then 'O pagamento do apoio foi devolvido, e os dias dele saíram da sua conta.' else 'O pagamento do passe foi devolvido, e a trilha paga foi fechada.' end); end if;
  end if;
  update kv_pagos set status = 'estornado', feito = clock_timestamp() where id = g.id; return 'estornado';
end $$;

/* O que está à venda para quem pergunta. O link leva o número da conta do jogo, e nada mais. A administração vê antes de a venda abrir. */
create or replace function kv_loja_tela() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); adm boolean := kv_is_staff(); s int := kv_pass_season();
begin
  if u is null then raise exception 'Entre na sua conta.'; end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'itens', (select coalesce(jsonb_object_agg(l.item, jsonb_build_object('centavos', l.centavos, 'dias', l.dias, 'teste', nullif(not l.venda, false), 'link', l.link || case when position('?' in l.link) > 0 then '&' else '?' end || 'client_reference_id=' || l.item || '_' || u)), '{}')
      from kv_loja l where (l.venda or adm) and l.link like 'https://%' and l.centavos > 0 and case l.item when 'apoio' then not exists (select 1 from kv_supporters where owner = u and until is null)
        else s is not null and not exists (select 1 from kv_pass where owner = u and season = s and premium) and not exists (select 1 from kv_villages where owner = u and status = 'ativa' and master) end),
    'pagos', (select jsonb_agg(jsonb_build_object('item', item, 'centavos', centavos, 'status', status, 'at', at) order by at desc) from (select * from kv_pagos where owner = u order by at desc limit 6) z),
    'revisar', case when adm then (select jsonb_agg(jsonb_build_object('id', right(g.id, 8), 'item', g.item, 'centavos', g.centavos, 'why', g.why, 'at', g.at, 'vila', v.name) order by g.at desc) from (select * from kv_pagos where status = 'revisar' order by at desc limit 20) g left join kv_villages v on v.owner = g.owner and v.status = 'ativa') end));
end $$;

/* O recomeço da temporada apaga o que não está na lista dele: a loja e os pagamentos ficam. */
do $$ declare d text := pg_get_functiondef('kv_season_reset()'::regprocedure); begin
  if position('''kv_pagos''' in d) = 0 then
    if position('''kv_play'',''kv_cards''' in d) = 0 then raise exception 'kv_season_reset mudou'; end if;
    execute replace(d, '''kv_play'',''kv_cards''', '''kv_play'',''kv_cards'',''kv_loja'',''kv_pagos''');
  end if;
end $$;

revoke all on function kv_pago(jsonb), kv_estorno(text), kv_loja_tela() from public, anon, authenticated;
grant execute on function kv_loja_tela() to authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function kv_pago(jsonb), kv_estorno(text) to service_role; end if; end $$;
