-- Jogo fechado até o reset: enquanto kv_config.fechado for igual à temporada atual, a API recusa tudo e o mundo fica parado.
-- Quando o reset muda a temporada, abre sozinho, na mesma transação. Para abrir antes: delete from kv_config where key = 'fechado'.
create or replace function kv_fechado() returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from kv_config f join kv_config t on t.key = 'temporada' and t.value = f.value where f.key = 'fechado') $$;
revoke all on function kv_fechado() from public, anon, authenticated;

-- a única pergunta que a tela da contagem faz
create or replace function kv_abertura() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('fechado', kv_fechado(), 'fim', (select to_timestamp(value) from kv_config where key = 'temporada_fim'), 'agora', clock_timestamp()) $$;
revoke all on function kv_abertura() from public;
grant execute on function kv_abertura() to anon, authenticated;

-- roda antes de cada pedido da API (PostgREST). Vale para qualquer aba, inclusive as abertas antes desta versão.
create or replace function kv_porta() returns void language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not kv_fechado() then return; end if;
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::json->>'role', '') = 'service_role' then return; end if;
  if coalesce(current_setting('request.path', true), '') ~ '(^|/)rpc/kv_abertura$' then return; end if;
  raise sqlstate 'PGRST' using
    message = json_build_object('code', 'KVFEC', 'message', 'O jogo está fechado até o reset, à meia-noite de Brasília. Recarregue a página para ver a contagem.', 'details', null, 'hint', null)::text,
    detail = json_build_object('status', 403, 'headers', json_build_object())::text;
end $$;
revoke all on function kv_porta() from public;
grant execute on function kv_porta() to anon, authenticated, service_role;

-- o relógio do mundo para junto: ninguém morre, viaja ou luta sem o dono poder olhar, e quem foi escolhido para ficar chega inteiro.
-- Os avisos do celular continuam saindo.
do $$ declare d text; begin
  select pg_get_functiondef('public.kv_minute()'::regprocedure) into d;
  if d !~ 'kv_fechado' then
    d := regexp_replace(d, 'begin', 'begin
  if kv_fechado() then begin perform kv_push_tick(); exception when others then raise warning ''avisos: %'', sqlerrm; end; return; end if;', 'i');
    execute d;
  end if;
end $$;
-- o último lembrete não manda abrir uma tela que está fechada
do $$ declare d text; begin
  select pg_get_functiondef('public.kv_season_warn()'::regprocedure) into d;
  if d !~ 'kv_fechado' then
    d := replace(d, '''Você ainda não escolheu quem fica: abra Moradores.''', 'case when kv_fechado() then ''Seu morador genérico mais forte fica com você.'' else ''Você ainda não escolheu quem fica: abra Moradores.'' end');
    if d !~ 'kv_fechado' then raise exception 'kv_season_warn mudou de texto'; end if;
    execute d;
  end if;
end $$;
do $$ declare j record; begin
  if to_regnamespace('cron') is null then return; end if;
  for j in select jobid, command from cron.job where jobname in ('kv_tick', 'kv_exame', 'kv_besta', 'kv_lendarios') and command !~ 'kv_fechado' loop
    perform cron.alter_job(j.jobid, command => rtrim(j.command, '; ') || ' where not public.kv_fechado()');
  end loop;
end $$;
-- liga a porta na API
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then return; end if;
  execute 'alter role authenticator set pgrst.db_pre_request = ''public.kv_porta''';
  notify pgrst, 'reload config';
end $$;
