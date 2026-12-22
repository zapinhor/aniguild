-- Rodada 12: funções automáticas, tirar ninjas da função e montar várias equipes de uma vez.

-- p = [{"id": 1, "job": "agricultor"}, ...]; só civis adultos que estão na vila. Ninjas, Kage e equipe da academia ficam de fora.
create or replace function kv_jobs_set(p jsonb) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); jobs jsonb := kv_jobs(); bad text; n int;
begin
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) > 2000 then raise exception 'Lista inválida.'; end if;
  perform 1 from kv_villages where id = v.id for update;
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  select x->>'job' into bad from jsonb_array_elements(p) x where not jobs ? coalesce(x->>'job', '') limit 1;
  if found then raise exception 'Profissão inválida.'; end if;
  select jobs->(x->>'job')->>'need' into bad from jsonb_array_elements(p) x where jobs->(x->>'job') ? 'need' and kv_bld(v.id, jobs->(x->>'job')->>'need') = 0 limit 1;
  if found then raise exception 'Essa profissão precisa de %.', bad; end if;
  update kv_residents r set job = q.job from (select distinct on ((x->>'id')::bigint) (x->>'id')::bigint id, x->>'job' job from jsonb_array_elements(p) x) q
  where r.id = q.id and r.village_id = v.id and r.status = 'morador' and r.role = 'civil' and not r.is_kage and r.job is distinct from q.job
    and kv_age(r.born_at) >= kv_cfg('adult_age') and coalesce(r.busy_until, now()) <= now() and r.id is distinct from v.director_id and not r.id = any(coalesce(v.prof_ids, '{}'));
  get diagnostics n = row_count;
  if n > 0 then perform kv_log_add(v.id, 'trabalho', format('%s de função para render mais.', case when n = 1 then '1 morador mudou' else n || ' moradores mudaram' end)); end if;
  return n;
end $$;

-- tira ninjas da função: viram civis desempregados, em qualquer idade. Quem não pode sair agora volta em "skipped", com o motivo.
create or replace function kv_ninjas_dismiss(p_ids bigint[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; why text; ok text[] := '{}'; no jsonb := '[]';
begin
  if coalesce(cardinality(p_ids), 0) = 0 then raise exception 'Escolha pelo menos um ninja.'; end if;
  if cardinality(p_ids) > 500 then raise exception 'São ninjas demais de uma vez.'; end if;
  perform 1 from kv_villages where id = v.id for update;
  perform kv_process(v.id);
  for r in select * from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' order by id for update loop
    why := case when r.is_kage then 'é o Kage'
      when kv_age(r.born_at) < kv_cfg('adult_age') then 'ainda não tem 16 anos'
      when r.busy_until > now() then 'está fora da vila'
      when exists (select 1 from kv_jonin_exams e where e.village_id = v.id and not e.applied and r.id = any(e.ids)) then 'está na Prova Jounin'
      when exists (select 1 from kv_beast_entries b join kv_beast_events e on e.id = b.event_id where b.village_id = v.id and e.status < 2 and r.id = any(b.ninja_ids)) then 'vai lutar contra a besta com cauda' end;
    if why is not null then no := no || jsonb_build_object('name', r.name, 'why', why); continue; end if;
    -- a vaga na equipe fica aberta, como quando alguém parte
    update kv_teams set member_ids = array_replace(member_ids, r.id, 0::bigint), leader_id = case when leader_id = r.id then 0 else leader_id end where village_id = v.id and (leader_id = r.id or r.id = any(member_ids));
    update kv_villages set director_id = nullif(director_id, r.id), prof_ids = array_remove(prof_ids, r.id) where id = v.id and (director_id = r.id or r.id = any(prof_ids));
    update kv_residents set role = 'civil', job = null, defender = false, medic = false, anbu = false where id = r.id;
    ok := ok || r.name;
  end loop;
  if cardinality(ok) > 0 then perform kv_log_add(v.id, 'trabalho', format('%s %s a função de ninja e %s sem trabalho.', case when cardinality(ok) <= 3 then array_to_string(ok, ', ') else cardinality(ok) || ' moradores' end,
    case when cardinality(ok) = 1 then 'deixou' else 'deixaram' end, case when cardinality(ok) = 1 then 'está' else 'estão' end)); end if;
  return jsonb_build_object('done', cardinality(ok), 'names', to_jsonb(ok), 'skipped', no);
end $$;

-- p = [{"leader": 1, "members": [2, 3, 4]}, ...]; vale tudo ou nada, com as mesmas regras de montar uma equipe
create or replace function kv_teams_save_many(p jsonb) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x jsonb; n int := 0;
begin
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) not between 1 and 60 then raise exception 'Lista inválida.'; end if;
  for x in select * from jsonb_array_elements(p) loop
    perform kv_team_save(null, (x->>'leader')::bigint, array(select m::bigint from jsonb_array_elements_text(x->'members') m), null); n := n + 1;
  end loop;
  return n;
end $$;

do $do$ declare f text; begin
  foreach f in array array['kv_jobs_set(jsonb)', 'kv_ninjas_dismiss(bigint[])', 'kv_teams_save_many(jsonb)'] loop
    execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $do$;
notify pgrst, 'reload schema';
