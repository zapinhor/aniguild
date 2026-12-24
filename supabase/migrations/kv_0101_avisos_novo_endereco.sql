-- KageVillage 0101: avisos do celular no domínio próprio. Quem liga os avisos em kagevillage.com deixa de receber em dobro pelo endereço antigo
set local lock_timeout = '4s';

alter table kv_push_subs add column if not exists origin text; -- de qual endereço veio; vazio = github.io

do $mig$
declare s text := pg_get_functiondef('kv_push_save'::regproc);
  a text := 'if (select count(*) from kv_push_subs where owner = v.owner and endpoint <> p_endpoint) >= 6';
  b text := 'delete from kv_push_subs where owner = v.owner and endpoint <> p_endpoint and coalesce(origin, ''https://zapinhor.github.io'') <> kv_origem();' || E'\n  ' || a;
  c text := 'insert into kv_push_subs(endpoint, owner, p256dh, auth, kinds) values (p_endpoint, v.owner, p_p256dh, p_auth, p_kinds)';
  d text := 'insert into kv_push_subs(endpoint, owner, p256dh, auth, kinds, origin) values (p_endpoint, v.owner, p_p256dh, p_auth, p_kinds, kv_origem())';
  e text := 'kinds = excluded.kinds'; f text := 'kinds = excluded.kinds, origin = excluded.origin'; t text;
begin
  if position('kv_origem' in s) > 0 then return; end if; -- já aplicada
  foreach t in array array[a, c, e] loop if (length(s) - length(replace(s, t, ''))) / length(t) <> 1 then raise exception '0101: trecho não encontrado em kv_push_save: %', t; end if; end loop;
  execute $f$create or replace function kv_origem() returns text language sql stable set search_path = public as $q$
    select coalesce((nullif(current_setting('request.headers', true), '')::json) ->> 'origin', 'https://zapinhor.github.io') $q$ $f$;
  revoke all on function kv_origem() from public, anon, authenticated;
  execute replace(replace(replace(s, a, b), c, d), e, f);
end $mig$;
