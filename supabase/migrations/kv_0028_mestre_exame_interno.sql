-- KageVillage 0028: só na vila mestre: estudantes prontos na hora, treino de equipe completo na hora e Exame Chunin interno sem limite e sem equipes.
alter table kv_jonin_exams add column if not exists kind text not null default 'jonin';

create or replace function pg_temp.kv_sub(fn text, pares text[][], p_drop text default null) returns void language plpgsql as $$
declare d text; x text[];
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = fn and pronamespace = 'public'::regnamespace;
  foreach x slice 1 in array pares loop
    if (length(d) - length(replace(d, x[1], ''))) / length(x[1]) <> 1 then raise exception '%: trecho não encontrado uma vez: %', fn, x[1]; end if;
    d := replace(d, x[1], x[2]);
  end loop;
  if p_drop is not null then execute 'drop function ' || p_drop; end if;
  execute d;
end $$;
do $do$ begin
  perform pg_temp.kv_sub('kv_prep', array[[$q$  s := kv_school(r.village_id);$q$, $q$  if (select master from kv_villages where id = r.village_id) then return 100; end if;
  s := kv_school(r.village_id);$q$]]);
  perform pg_temp.kv_sub('kv_teams_train', array[
    [$q$q numeric;$q$, $q$q numeric; ms boolean := (select master from kv_villages where id = v);$q$],
    [$q$d * (1 + 4 * q / 100)$q$, $q$case when ms then 1000 else d * (1 + 4 * q / 100) end$q$]]);
  perform pg_temp.kv_sub('kv_team_save', array[[$q$  return rid;$q$, $q$  if v.master then perform kv_teams_train(v.id, 0); end if;
  return rid;$q$]]);
  perform pg_temp.kv_sub('kv_jonin_start', array[
    [$q$(p_ids bigint[])$q$, $q$(p_ids bigint[], p_kind text DEFAULT 'jonin'::text)$q$],
    [$q$pl int[];$q$, $q$pl int[]; ch boolean := p_kind = 'chunin'; sl int; lanes int := 1; nl int := 0;$q$],
    [$q$  perform kv_jonin_apply(v.id);$q$, $q$  if p_kind is null or p_kind not in ('jonin', 'chunin') then raise exception 'Prova inválida.'; end if;
  if ch and not v.master then raise exception 'O Exame Chunin interno não está liberado para a sua vila.'; end if;
  perform kv_jonin_apply(v.id);
  if exists (select 1 from kv_jonin_exams where village_id = v.id and kind = p_kind and ends_at > now()) then raise exception 'Já tem uma prova acontecendo.'; end if;$q$],
    [$q$from kv_jonin_exams where village_id = v.id;$q$, $q$from kv_jonin_exams where village_id = v.id and kind = p_kind;$q$],
    [$q$if last > now()$q$, $q$if not ch and last > now()$q$],
    [$q$de pelo menos 2 chunins na disputa$q$, $q$de pelo menos 2 ninjas na disputa$q$],
    [$q$if n > 24 then$q$, $q$if not ch and n > 24 then$q$],
    [$q$rank = 1 and not is_kage) <> n then raise exception 'Só chunins da vila podem participar.';$q$, $q$rank = case when ch then 0 else 1 end and not is_kage) <> n then raise exception 'Só % da vila podem participar.', case when ch then 'genins' else 'chunins' end;$q$],
    [$q$'Algum chunin escolhido está$q$, $q$'Algum ninja escolhido está$q$],
    [$q$floor(900.0 / (3 * (n / 2)))));$q$, $q$floor(900.0 / (3 * (n / 2)))));
  sl := case when ch then n / 2 else least(4, n / 2) end; if ch then len := 30; lanes := greatest(1, ceil((n / 2) / 6.0)::int); end if;   -- com muita gente, várias lutas ao mesmo tempo$q$],
    [$q$'k', kn, 'w'$q$, $q$'k', kn, 'l', nl % lanes, 'w'$q$],
    [$q$      cur := cur + len + 6;
    end loop;
    cur := cur + 6;$q$, $q$      nl := nl + 1; if nl % lanes = 0 then cur := cur + len + 6; end if;
    end loop;
    if nl % lanes <> 0 then cur := cur + len + 6; end if; nl := 0;
    cur := cur + 6;$q$],
    [$q$kv_jonin_exams(village_id, ends_at$q$, $q$kv_jonin_exams(village_id, kind, ends_at$q$],
    [$q$values (v.id, now() + make_interval(secs => cur::int), least(4, n / 2), p_ids$q$, $q$values (v.id, p_kind, now() + make_interval(secs => cur::int), sl, p_ids$q$],
    [$q$format('A Prova Jounin começou com %s chunins na disputa. Só %s %s.', n, least(4, n / 2), case when n < 4$q$, $q$format('%s começou com %s na disputa. Só %s %s.', case when ch then 'O Exame Chunin interno' else 'A Prova Jounin' end, n || case when ch then ' genins' else ' chunins' end, sl, case when n < 4$q$]
  ], 'kv_jonin_start(bigint[])');
  perform pg_temp.kv_sub('kv_jonin_apply', array[
    [$q$rest_until = greatest(coalesce(rest_until, now()), e.ends_at + interval '1 hour')$q$, $q$rest_until = case when e.kind = 'chunin' then rest_until else greatest(coalesce(rest_until, now()), e.ends_at + interval '1 hour') end$q$],
    [$q$set rank = greatest(rank, 2), xp = greatest(xp, 1500)$q$, $q$set rank = greatest(rank, case when e.kind = 'chunin' then 1 else 2 end), xp = greatest(xp, case when e.kind = 'chunin' then 400 else 1500 end)$q$],
    [$q$    update kv_villages set prestige$q$, $q$    if e.kind = 'chunin' then
      perform kv_log_add(v, 'exame', format('Exame Chunin interno encerrado: %s novos chunins (%s%s).', cardinality(w), (select string_agg(name, ', ' order by array_position(w, id)) from kv_residents where id = any(w[1:10])), case when cardinality(w) > 10 then ' e mais ' || cardinality(w) - 10 else '' end));
      continue;
    end if;
    update kv_villages set prestige$q$]]);
  perform pg_temp.kv_sub('kv_jonin', array[
    [$q$kv_jonin()$q$, $q$kv_jonin(p_kind text DEFAULT 'jonin'::text)$q$],
    [$q$where village_id = v.id order by$q$, $q$where village_id = v.id and kind = p_kind order by$q$],
    [$q$'next_at', e.starts_at + interval '7 days'$q$, $q$'next_at', case when p_kind = 'jonin' then e.starts_at + interval '7 days' end$q$]], 'kv_jonin()');
  perform pg_temp.kv_sub('kv_state', array[[$q$from kv_jonin_exams je where je.village_id = v.id order by je.starts_at desc limit 1)$q$,
    $q$from kv_jonin_exams je where je.village_id = v.id and je.kind = 'jonin' order by je.starts_at desc limit 1), 'chunin_exam', (select jsonb_build_object('starts_at', je.starts_at, 'ends_at', je.ends_at) from kv_jonin_exams je where je.village_id = v.id and je.kind = 'chunin' order by je.starts_at desc limit 1)$q$]]);
end $do$;
revoke all on function kv_jonin(text), kv_jonin_start(bigint[], text) from public, anon;
grant execute on function kv_jonin(text), kv_jonin_start(bigint[], text) to authenticated;
notify pgrst, 'reload schema';
