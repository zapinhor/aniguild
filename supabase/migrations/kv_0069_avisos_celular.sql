-- Avisos no celular: quem quer receber, a fila do que avisar e quem manda (função kv-push, chamada só quando há fila).
create table if not exists kv_push_subs (endpoint text primary key, owner uuid not null, p256dh text not null, auth text not null, kinds text[] not null default '{guerra,missao,exame,pais,negocio}', created_at timestamptz not null default now());
create index if not exists kv_push_subs_owner on kv_push_subs(owner);
create table if not exists kv_push_queue (id bigint generated always as identity primary key, village_id uuid not null references kv_villages(id) on delete cascade, kind text not null, text text not null, at timestamptz not null default now());
create index if not exists kv_push_queue_v on kv_push_queue(village_id);
create table if not exists kv_push_keys (id int primary key default 1 check (id = 1), pub text, priv jsonb, exam_id int);
insert into kv_push_keys(id) values (1) on conflict do nothing;
alter table kv_push_subs enable row level security; alter table kv_push_queue enable row level security; alter table kv_push_keys enable row level security;
revoke all on kv_push_subs, kv_push_queue, kv_push_keys from anon, authenticated;

create or replace function kv_push_kind(k text, t text) returns text language sql immutable set search_path to 'public' as $$
  select case when k = 'guerra' and (t like 'ALERTA%' or t like '%invadiu a vila%' or t like 'A vila repeliu%') then 'guerra' when k in ('missao', 'expedicao') then 'missao' when k = 'exame' then 'exame' when k = 'ameaca' then 'pais'
    when k in ('negocio', 'leilao') then 'negocio' end $$;

create or replace function kv_push_log() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare k text := kv_push_kind(new.kind, new.text);
begin
  if k is not null and exists (select 1 from kv_push_subs s join kv_villages v on v.owner = s.owner where v.id = new.village_id and k = any(s.kinds)) then
    insert into kv_push_queue(village_id, kind, text) values (new.village_id, k, left(new.text, 180)); end if;
  return null;
end $$;
drop trigger if exists kv_push_log_i on kv_log;
create trigger kv_push_log_i after insert on kv_log for each row when (new.kind in ('guerra', 'missao', 'expedicao', 'exame', 'ameaca', 'negocio', 'leilao')) execute function kv_push_log();

create or replace function kv_push_status(p_endpoint text default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin return jsonb_build_object('key', (select pub from kv_push_keys), 'kinds', (select to_jsonb(kinds) from kv_push_subs where endpoint = p_endpoint and owner = v.owner)); end $$;

create or replace function kv_push_save(p_endpoint text, p_p256dh text, p_auth text, p_kinds text[]) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  -- só os serviços de aviso dos navegadores: ninguém usa a função para bater em outro endereço
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)/' or length(p_endpoint) > 1000 or length(p_p256dh) > 120 or length(p_auth) > 40 then raise exception 'Este navegador não é compatível com os avisos.'; end if;
  if not p_kinds <@ '{guerra,missao,exame,pais,negocio}'::text[] then raise exception 'Tipo de aviso inválido.'; end if;
  if (select count(*) from kv_push_subs where owner = v.owner and endpoint <> p_endpoint) >= 6 then delete from kv_push_subs where endpoint = (select endpoint from kv_push_subs where owner = v.owner order by created_at limit 1); end if;
  insert into kv_push_subs(endpoint, owner, p256dh, auth, kinds) values (p_endpoint, v.owner, p_p256dh, p_auth, p_kinds)
    on conflict (endpoint) do update set owner = excluded.owner, p256dh = excluded.p256dh, auth = excluded.auth, kinds = excluded.kinds;
end $$;
create or replace function kv_push_off(p_endpoint text) returns void language sql security definer set search_path to 'public' as $$ delete from kv_push_subs where endpoint = p_endpoint and owner = auth.uid() $$;
create or replace function kv_push_test() returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if exists (select 1 from kv_push_queue where village_id = v.id and kind = 'teste') then return; end if;
  insert into kv_push_queue(village_id, kind, text) values (v.id, 'teste', 'Os avisos de ' || v.name || ' estão funcionando.');
  perform kv_push_call();
end $$;

-- só a função de envio usa (service_role): guarda as chaves na primeira vez, retira a fila e apaga celular que não existe mais
create or replace function kv_push_keys_init(p_pub text, p_priv jsonb) returns jsonb language sql security definer set search_path to 'public' as $$
  update kv_push_keys set pub = p_pub, priv = p_priv where id = 1 and pub is null; select jsonb_build_object('pub', pub, 'priv', priv) from kv_push_keys $$;
create or replace function kv_push_take() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare j jsonb;
begin
  with q as (delete from kv_push_queue where id in (select id from kv_push_queue order by id limit 300 for update skip locked) returning *),
  g as (select village_id, kind, count(*) n, (array_agg(text order by id desc))[1:3] tx from q where at > now() - interval '1 hour' group by 1, 2)
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'kind', g.kind, 'n', g.n, 'village', v.name, 'texts', to_jsonb(g.tx))), '[]') into j
    from g join kv_villages v on v.id = g.village_id join kv_push_subs s on s.owner = v.owner and (g.kind = 'teste' or g.kind = any(s.kinds));
  return jsonb_build_object('keys', (select jsonb_build_object('pub', pub, 'priv', priv) from kv_push_keys), 'items', j);
end $$;
create or replace function kv_push_drop(p_endpoints text[]) returns void language sql security definer set search_path to 'public' as $$ delete from kv_push_subs where endpoint = any(p_endpoints) $$;

create or replace function kv_push_call() returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if to_regnamespace('net') is null then return; end if;
  execute $q$ select net.http_post(url := 'https://wnfolecgtgafkjbhhelf.supabase.co/functions/v1/kv-push', body := '{}'::jsonb) $q$;
end $$;
create or replace function kv_push_tick() returns void language plpgsql security definer set search_path to 'public' as $$
declare e kv_exams;
begin
  select * into e from kv_exams where not resolved and phase = 0 and starts[1] > now() and starts[1] <= now() + interval '30 minutes' order by starts[1] limit 1;
  if e.id is not null and (select exam_id from kv_push_keys) is distinct from e.id then
    update kv_push_keys set exam_id = e.id;
    insert into kv_push_queue(village_id, kind, text) select v.id, 'exame', format('O Exame Chunin começa às %s. %s', to_char(e.starts[1] at time zone 'America/Sao_Paulo', 'HH24:MI'), case when t.n = 0 then 'Você ainda não inscreveu nenhuma equipe!' when t.n = 1 then '1 equipe sua está inscrita.' else t.n || ' equipes suas estão inscritas.' end)
      from kv_villages v, lateral (select count(*) n from kv_exam_teams where exam_id = e.id and village_id = v.id) t where v.status = 'ativa' and exists (select 1 from kv_push_subs s where s.owner = v.owner and 'exame' = any(s.kinds));
  end if;
  if exists (select 1 from kv_push_queue) then perform kv_push_call(); end if;
end $$;

do $mig$
declare src text;
begin
  select pg_get_functiondef('kv_minute()'::regprocedure) into src;
  if src like '%kv_push_tick%' then return; end if;
  if src !~ 'end\s*\$function\$' then raise exception 'kv_minute: fim não encontrado'; end if;
  execute regexp_replace(src, 'end\s*(\$function\$)', E'  begin perform kv_push_tick(); exception when others then raise warning ''avisos: %'', sqlerrm; end;\nend \\1');
end $mig$;

do $$ declare f text; begin
  foreach f in array array['kv_push_kind(text,text)', 'kv_push_log()', 'kv_push_call()', 'kv_push_tick()', 'kv_push_keys_init(text,jsonb)', 'kv_push_take()', 'kv_push_drop(text[])'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f); end loop;
  foreach f in array array['kv_push_status(text)', 'kv_push_save(text,text,text,text[])', 'kv_push_off(text)', 'kv_push_test()'] loop
    execute format('revoke all on function %s from public, anon', f); execute format('grant execute on function %s to authenticated', f); end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function kv_push_keys_init(text, jsonb), kv_push_take(), kv_push_drop(text[]) to service_role; end if;
end $$;

-- aviso único para quem já joga
select count(kv_log_add(id, 'conselho', 'Novidades: seus ninjas parados agora patrulham a vila e rendem ryō sozinhos; em Missões dá para enviar todas as equipes de uma vez; a Vila tem três metas por dia; e em Mapa, Meu país, há uma ameaça para vencer junto com as outras vilas. O menu ficou menor: as telas parecidas viraram abas no topo.'))
  from kv_villages where status = 'ativa' and not master;
