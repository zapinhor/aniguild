-- Pagamentos pelo Stripe (preparado, fora do ar). Apoio: assinatura mensal. Passe: pagamento único, vale a temporada. Pacote: os dois, e no mês seguinte só o apoio, mais barato.
-- O jogador paga num link do Stripe e a função kv-stripe avisa o banco, que não guarda cartão, CPF, nome nem e-mail.
create table if not exists kv_loja (item text primary key check (item in ('apoio', 'passe', 'pacote', 'portal')), link text, centavos int not null default 0 check (centavos >= 0), renova int check (renova > 0), venda boolean not null default false);   -- centavos: primeira cobrança; renova: cobrança dos meses seguintes; portal: página do Stripe para cancelar
create table if not exists kv_assinas (id text primary key, owner uuid, item text, centavos int, status text not null default 'ativa' check (status in ('ativa', 'falhou', 'cancelada', 'fim', 'revisar')), ate timestamptz, real boolean not null default true, ev_at timestamptz, at timestamptz not null default clock_timestamp());
create table if not exists kv_pagos (id text primary key, owner uuid, item text, centavos int, moeda text, intent text, fatura text, assina text, dias int, temporada int, status text not null default 'aguardando' check (status in ('aguardando', 'ok', 'revisar', 'estornado')),
  why text, real boolean not null default true, at timestamptz not null default clock_timestamp(), feito timestamptz);
create table if not exists kv_faturas (fatura text primary key, intent text not null);   -- a devolução só traz o número da cobrança: aqui ela encontra a fatura da assinatura
create index if not exists kv_pagos_owner on kv_pagos (owner, at desc);
create index if not exists kv_pagos_intent on kv_pagos (intent);
create index if not exists kv_pagos_fatura on kv_pagos (fatura);
create index if not exists kv_faturas_intent on kv_faturas (intent);
create index if not exists kv_assinas_owner on kv_assinas (owner);
do $$ declare t text; begin foreach t in array '{kv_loja,kv_assinas,kv_pagos,kv_faturas}'::text[] loop execute format('alter table %I enable row level security', t); execute format('revoke all on %I from public, anon, authenticated', t); end loop; end $$;
insert into kv_loja(item, centavos, renova) values ('apoio', 1500, 1500), ('passe', 1000, null), ('pacote', 1990, 1190), ('portal', 0, null) on conflict (item) do nothing;

/* Assinatura em andamento: impede cobrar duas vezes a mesma pessoa. */
create or replace function kv_assina_viva(p_owner uuid) returns text language sql stable set search_path to 'public' as $$ select id from kv_assinas where owner = p_owner and status in ('ativa', 'falhou', 'cancelada') order by at desc limit 1 $$;

/* Compra concluída (a primeira cobrança, no caso de assinatura). Pode chegar repetida: só entrega uma vez. O que não bate vai para "revisar" e nada é entregue.
   A assinatura dá um mês mais 2 dias de folga, para o apoio não piscar enquanto o Stripe cobra a renovação. */
create or replace function kv_pago(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare m text[] := regexp_match(coalesce(p->>'ref', ''), '^(apoio|passe|pacote)_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'); it text; g kv_pagos; l kv_loja; vid uuid; w text; d int := (now() + interval '1 month')::date - now()::date + 2;
begin
  if coalesce(p->>'id', '') = '' then raise exception 'pagamento sem número'; end if;
  it := case when p->>'item' in ('apoio', 'passe', 'pacote') then p->>'item' else m[1] end;   -- o item vem do link do Stripe; a referência, que passa pelo navegador, só diz a conta
  insert into kv_pagos(id, owner, item, centavos, moeda, intent, fatura, assina, real) values (p->>'id', m[2]::uuid, it, (p->>'centavos')::int, lower(p->>'moeda'), p->>'intent', p->>'fatura', p->>'assina', coalesce((p->>'real')::boolean, true)) on conflict (id) do nothing;
  select * into g from kv_pagos where id = p->>'id' for update;
  if g.status <> 'aguardando' then return g.status; end if;
  update kv_pagos set intent = coalesce(p->>'intent', intent), fatura = coalesce(p->>'fatura', fatura), assina = coalesce(p->>'assina', assina), centavos = coalesce((p->>'centavos')::int, centavos), moeda = coalesce(lower(p->>'moeda'), moeda) where id = g.id returning * into g;
  if not coalesce((p->>'pago')::boolean, false) then return 'aguardando'; end if;
  select * into l from kv_loja where item = g.item;
  if g.owner is not null then perform pg_advisory_xact_lock(hashtext('kv_pago' || g.owner)); end if;
  select id into vid from kv_villages where owner = g.owner and status = 'ativa';
  if g.owner is null then w := 'sem a conta do jogo';
  elsif not exists (select 1 from auth.users where id = g.owner) then w := 'conta não existe';
  elsif l.item is null or l.centavos <= 0 or g.moeda is distinct from 'brl' or coalesce(g.centavos, 0) < l.centavos then w := 'valor diferente do preço';
  elsif (g.assina is not null) <> (g.item in ('apoio', 'pacote')) then w := 'tipo de cobrança errado';
  elsif g.item <> 'passe' and kv_assina_viva(g.owner) is not null then w := 'já tem assinatura';
  elsif g.item <> 'passe' and exists (select 1 from kv_supporters where owner = g.owner and until is null) then w := 'já tem apoio sem prazo';
  end if;
  if w is null and g.item in ('passe', 'pacote') then
    begin
      perform kv_pass_unlock(g.owner, 'stripe');
      if vid is not null then perform kv_log_add(vid, 'passe', 'Pagamento recebido: a trilha paga do passe está aberta.'); end if;
    exception when others then w := left(sqlerrm, 160); end;
  end if;
  if w is null and g.item in ('apoio', 'pacote') then perform kv_apoio_dar(g.owner, d, 'stripe'); end if;
  if g.assina is not null then insert into kv_assinas(id, owner, item, centavos, status, ate, real) values (g.assina, g.owner, g.item, l.renova, case when w is null then 'ativa' else 'revisar' end, now() + interval '1 month', g.real) on conflict (id) do nothing; end if;
  update kv_pagos set status = case when w is null then 'ok' else 'revisar' end, why = w, feito = clock_timestamp(), dias = case when g.item in ('apoio', 'pacote') then d end, temporada = case when g.item in ('passe', 'pacote') then kv_pass_season() end where id = g.id;
  return case when w is null then 'ok' else 'revisar' end;
end $$;

/* Mês seguinte da assinatura pago. */
create or replace function kv_renova(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare a kv_assinas; g kv_pagos; w text; d int := greatest(1, least(31, round(extract(epoch from (p->>'fim')::timestamptz - (p->>'ini')::timestamptz) / 86400)::int));
begin
  if coalesce(p->>'fatura', '') = '' then raise exception 'fatura sem número'; end if;
  select * into a from kv_assinas where id = p->>'assina' for update;
  insert into kv_pagos(id, owner, item, centavos, moeda, intent, fatura, assina, real) values (p->>'fatura', a.owner, 'apoio', (p->>'centavos')::int, lower(p->>'moeda'), p->>'intent', p->>'fatura', p->>'assina', coalesce((p->>'real')::boolean, true)) on conflict (id) do nothing;
  select * into g from kv_pagos where id = p->>'fatura' for update;
  if g.status <> 'aguardando' then return g.status; end if;
  if a.id is null then w := 'assinatura desconhecida'; elsif a.status = 'revisar' then w := 'assinatura em análise';
  elsif g.moeda is distinct from 'brl' or coalesce(g.centavos, 0) < a.centavos then w := 'valor diferente do preço'; end if;
  if w is null then
    perform kv_apoio_dar(a.owner, coalesce(d, 30), 'stripe');
    update kv_assinas set ate = greatest(ate, (p->>'fim')::timestamptz), status = case when status = 'falhou' then 'ativa' else status end where id = a.id;
  end if;
  update kv_pagos set status = case when w is null then 'ok' else 'revisar' end, why = w, feito = clock_timestamp(), dias = coalesce(d, 30) where id = g.id;
  return case when w is null then 'ok' else 'revisar' end;
end $$;

/* A assinatura mudou no Stripe: cartão recusado, cancelada (vale até o fim do mês pago) ou encerrada. Aviso atrasado não desfaz um mais novo. */
create or replace function kv_assina_muda(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare a kv_assinas; s text; vid uuid;
begin
  select * into a from kv_assinas where id = p->>'assina' for update;
  if a.id is null then return 'nada'; end if;
  if a.status in ('fim', 'revisar') or a.ev_at > (p->>'quando')::timestamptz then return a.status; end if;
  s := case when p->>'situacao' in ('canceled', 'incomplete_expired') then 'fim' when (p->>'cancela')::boolean then 'cancelada' when p->>'situacao' in ('past_due', 'unpaid') then 'falhou' else 'ativa' end;
  update kv_assinas set status = s, ev_at = (p->>'quando')::timestamptz, ate = case when s = 'fim' then ate else coalesce((p->>'fim')::timestamptz, ate) end where id = a.id;
  select id into vid from kv_villages where owner = a.owner and status = 'ativa';
  if vid is not null and s <> a.status and s in ('falhou', 'fim') then perform kv_log_add(vid, 'apoio', case s when 'falhou' then 'O cartão da sua assinatura de apoiador foi recusado. Troque o cartão em Apoie aqui para não perder os benefícios.' else 'Sua assinatura de apoiador terminou. Obrigado por ter ajudado o jogo!' end); end if;
  return s;
end $$;
create or replace function kv_fatura(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if coalesce(p->>'fatura', '') = '' or coalesce(p->>'intent', '') = '' then return 'nada'; end if;
  insert into kv_faturas(fatura, intent) values (p->>'fatura', p->>'intent') on conflict (fatura) do update set intent = excluded.intent; return 'ok';
end $$;

/* Dinheiro devolvido ou compra contestada: o que aquele pagamento abriu fecha. O que o jogador já pegou no passe continua com ele. */
create or replace function kv_estorno(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare g kv_pagos; vid uuid; q text := coalesce(p->>'intent', '');
begin
  if q = '' then return 'nada'; end if;
  select * into g from kv_pagos where intent = q or fatura in (select fatura from kv_faturas where intent = q) order by at desc limit 1 for update;
  if g.id is null then return 'nada'; end if; if g.status = 'estornado' then return 'estornado'; end if;
  if g.status = 'ok' then
    select id into vid from kv_villages where owner = g.owner and status = 'ativa';
    if g.dias is not null then update kv_supporters set until = greatest(now(), until - make_interval(days => g.dias)), at = clock_timestamp() where owner = g.owner and until is not null; end if;
    if g.temporada is not null then update kv_pass set premium = false where owner = g.owner and season = g.temporada and via = 'stripe'; end if;
    if vid is not null then perform kv_log_add(vid, case when g.item = 'passe' then 'passe' else 'apoio' end, case when g.dias is null then 'O pagamento do passe foi devolvido, e a trilha paga foi fechada.' when g.temporada is null then 'O pagamento do apoio foi devolvido, e os dias dele saíram da sua conta.' else 'O pagamento do pacote foi devolvido: os dias de apoio saíram da sua conta e a trilha paga foi fechada.' end); end if;
  end if;
  update kv_pagos set status = 'estornado', feito = clock_timestamp() where id = g.id; return 'estornado';
end $$;

/* O que está à venda para quem pergunta, a assinatura dele e as últimas compras. O link leva o número da conta do jogo, e nada mais. A administração vê antes de a venda abrir. */
create or replace function kv_loja_tela() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare u uuid := auth.uid(); adm boolean := kv_is_staff(); s int := kv_pass_season(); viva text; quer_apoio boolean; quer_passe boolean;
begin
  if u is null then raise exception 'Entre na sua conta.'; end if;
  viva := kv_assina_viva(u);
  quer_apoio := viva is null and not exists (select 1 from kv_supporters where owner = u and until is null);
  quer_passe := s is not null and not exists (select 1 from kv_pass where owner = u and season = s and premium) and not exists (select 1 from kv_villages where owner = u and status = 'ativa' and master);
  return jsonb_strip_nulls(jsonb_build_object(
    'itens', (select coalesce(jsonb_object_agg(l.item, jsonb_build_object('centavos', l.centavos, 'renova', l.renova, 'teste', nullif(not l.venda, false), 'link', l.link || case when position('?' in l.link) > 0 then '&' else '?' end || 'client_reference_id=' || l.item || '_' || u)), '{}')
      from kv_loja l where l.item <> 'portal' and (l.venda or adm) and l.link like 'https://%' and l.centavos > 0 and case l.item when 'apoio' then quer_apoio when 'passe' then quer_passe else quer_apoio and quer_passe end),
    'assina', (select jsonb_build_object('item', a.item, 'centavos', a.centavos, 'status', a.status, 'ate', case when a.status = 'cancelada' then greatest(a.ate, (select until from kv_supporters where owner = u)) else a.ate end, 'portal', (select link from kv_loja where item = 'portal' and link like 'https://%')) from kv_assinas a where a.id = viva),
    'pagos', (select jsonb_agg(jsonb_build_object('item', item, 'centavos', centavos, 'status', status, 'at', at) order by at desc) from (select * from kv_pagos where owner = u order by at desc limit 6) z),
    'revisar', case when adm then (select jsonb_agg(jsonb_build_object('id', right(g.id, 8), 'item', g.item, 'centavos', g.centavos, 'why', g.why, 'at', g.at, 'vila', v.name) order by g.at desc) from (select * from kv_pagos where status = 'revisar' order by at desc limit 20) g left join kv_villages v on v.owner = g.owner and v.status = 'ativa') end));
end $$;

/* O recomeço da temporada apaga o que não está na lista dele: a loja, as assinaturas e os pagamentos ficam. */
do $$ declare d text := pg_get_functiondef('kv_season_reset()'::regprocedure); begin
  if position('''kv_pagos''' in d) = 0 then
    if position('''kv_play'',''kv_cards''' in d) = 0 then raise exception 'kv_season_reset mudou'; end if;
    execute replace(d, '''kv_play'',''kv_cards''', '''kv_play'',''kv_cards'',''kv_loja'',''kv_assinas'',''kv_pagos'',''kv_faturas''');
  end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['kv_assina_viva(uuid)', 'kv_pago(jsonb)', 'kv_renova(jsonb)', 'kv_assina_muda(jsonb)', 'kv_fatura(jsonb)', 'kv_estorno(jsonb)', 'kv_loja_tela()'] loop execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
  grant execute on function kv_loja_tela() to authenticated;
  if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function kv_pago(jsonb), kv_renova(jsonb), kv_assina_muda(jsonb), kv_fatura(jsonb), kv_estorno(jsonb) to service_role; end if;
end $$;
