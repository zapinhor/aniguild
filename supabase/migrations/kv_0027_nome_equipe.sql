-- KageVillage 0027: nome próprio para as equipes, ao montar e depois.
create or replace function kv_team_name_ok(v uuid, p_id bigint, p_name text) returns text language plpgsql stable set search_path = public as $$
declare n text := trim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]]', '', 'g'), '\s+', ' ', 'g'));
begin
  if n = '' then return null; end if;
  if char_length(n) not between 2 and 24 then raise exception 'O nome da equipe precisa ter de 2 a 24 letras.'; end if;
  if exists (select 1 from kv_teams where village_id = v and id is distinct from p_id and lower(name) = lower(n)) then raise exception 'Você já tem uma equipe chamada %.', n; end if;
  return n;
end $$;

create or replace function kv_team_rename(p_id bigint, p_name text) returns text language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); n text;
begin
  perform 1 from kv_villages where id = v.id for update;
  if not exists (select 1 from kv_teams where id = p_id and village_id = v.id) then raise exception 'Equipe não encontrada.'; end if;
  n := kv_team_name_ok(v.id, p_id, p_name);
  if n is null then raise exception 'Escreva um nome para a equipe.'; end if;
  update kv_teams set name = n where id = p_id;
  return n;
end $$;

-- kv_team_save ganha p_name (opcional: em branco, a equipe nova vira "Equipe N" e a antiga mantém o nome)
do $do$
declare d text; x text[]; pares text[][] := array[
  [$q$p_members bigint[])$q$, $q$p_members bigint[], p_name text DEFAULT NULL::text)$q$],
  [$q$rid bigint; k int;$q$, $q$rid bigint; k int; nm text;$q$],
  [$q$  if p_id is null then$q$, $q$  nm := kv_team_name_ok(v.id, p_id, p_name);
  if p_id is null then$q$],
  [$q$where village_id = v.id and num = g);$q$, $q$where village_id = v.id and (num = g or nm is null and lower(name) = 'equipe ' || g));
    nm := coalesce(nm, 'Equipe ' || k);$q$],
  [$q$(v.id, k, 'Equipe ' || k, p_leader$q$, $q$(v.id, k, nm, p_leader$q$],
  [$q$format('Equipe %s formada: %s sob o comando de %s.', k,$q$, $q$format('%s formada: %s sob o comando de %s.', nm,$q$],
  [$q$set leader_id = p_leader, member_ids = p_members where$q$, $q$set leader_id = p_leader, member_ids = p_members, name = coalesce(nm, name) where$q$]];
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kv_team_save' and pronamespace = 'public'::regnamespace;
  foreach x slice 1 in array pares loop
    if (length(d) - length(replace(d, x[1], ''))) / length(x[1]) <> 1 then raise exception 'trecho não encontrado: %', x[1]; end if;
    d := replace(d, x[1], x[2]);
  end loop;
  drop function kv_team_save(bigint, bigint, bigint[]);
  execute d;
end $do$;
revoke all on function kv_team_name_ok(uuid, bigint, text) from public, anon, authenticated;
revoke all on function kv_team_rename(bigint, text), kv_team_save(bigint, bigint, bigint[], text) from public, anon;
grant execute on function kv_team_rename(bigint, text), kv_team_save(bigint, bigint, bigint[], text) to authenticated;
