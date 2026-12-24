-- Ficha do clã a partir do ranking de mutações: quem são os moradores dele em todas as vilas.
create or replace function kv_clan_people(p_clan int) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform kv_require_village();
  if not exists (select 1 from kv_clans where id = p_clan and custom) then raise exception 'Clã não encontrado.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'name', z.name, 'country', z.country, 'flag', z.flag, 'n', z.n, 'list', z.l) order by z.n desc, z.name), '[]') from (
    select v.id, v.name, v.country, kv_flag(v.*) flag, count(*) n, (jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'look', r.look, 'clan_id', r.clan_id, 'tier', r.tier, 'kekkei', r.kekkei, 'kekkei2', r.kekkei2, 'role', r.role, 'rank', r.rank, 'is_kage', r.is_kage,
        'born_at', r.born_at, 'purity', r.purity, 'power', round(kv_power(r)))) order by r.purity desc, r.born_at, r.id)) l
      from kv_residents r join kv_villages v on v.id = r.village_id and v.status = 'ativa' where r.clan_id = p_clan and r.status = 'morador' group by v.id) z);
end $$;
revoke all on function kv_clan_people(int) from public, anon; grant execute on function kv_clan_people(int) to authenticated;

do $do$
declare d text; a text := $a$jsonb_agg(jsonb_build_object('name', case when named$a$;
begin
  select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname = 'kv_rank_build' and p.pronamespace = 'public'::regnamespace;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'kv_rank_build mudou'; end if;
  execute replace(d, a, $b$jsonb_agg(jsonb_build_object('id', id, 'name', case when named$b$);
end $do$;
update kv_rank_cache set at = '-infinity', data = null;   -- a versão guardada não tem o id do clã
