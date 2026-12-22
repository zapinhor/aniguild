-- 1) Filho de quem tem sangue lendário: o texto solto era lido como lista e o nascimento falhava em vez de passar o traço.
do $do$ declare d text; a text := $q$('sangue_lendario' || tr)[1:2]$q$; b text := $q$(array['sangue_lendario'] || tr)[1:2]$q$; begin
  select pg_get_functiondef('public.kv_birth(kv_residents)'::regprocedure) into d;
  if position(b in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'kv_birth: trecho não encontrado'; end if;
  execute replace(d, a, b);
end $do$;

-- 2) Cada vila é atualizada por conta própria: um erro em uma não cancela a rodada das outras. A que falhou tenta de novo na próxima, sem perder o tempo que passou.
create or replace function kv_tick_all() returns int language plpgsql security definer set search_path = public as $$
declare v record; n int := 0;
begin
  for v in select id from kv_villages where status = 'ativa' and last_tick < now() - interval '2 minutes' order by id loop
    begin
      perform 1 from kv_villages where id = v.id for update skip locked;
      if found then perform kv_process(v.id); n := n + 1; end if;
    exception when others then raise warning 'vila % não atualizada: % (%)', v.id, sqlerrm, sqlstate;
    end;
  end loop;
  return n;
end $$;
revoke all on function kv_tick_all() from public, anon, authenticated;
