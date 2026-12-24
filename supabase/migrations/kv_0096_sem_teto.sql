-- Ninja não tem mais limite de atributo: formatura, treino de cada patente, exames e nomeação somam o ganho inteiro.
-- Antes, cada atributo parava em 100 a 150 pela pureza, mais 10 por patente, e o que passava disso se perdia.
-- Cada ganho continua acontecendo uma vez só por patente, então não há como repetir. O limite de nascença (kv_birth) e o do treino solo do Kage não mudam.
set local lock_timeout = '4s';

create or replace function kv_form_add(p_ids bigint[], p_pts numeric[], p_q numeric[]) returns bigint[] language plpgsql set search_path to 'public' as $$
declare done bigint[];
begin
  with i as (select id, sum(pts) pts, max(q) q from unnest(p_ids, p_pts, p_q) u(id, pts, q) group by 1),
    t as (select r.id, r.form f0, n.f1, floor(r.trained + 0.001) g0, round(r.trained + kv_form_gain(r.rank, i.q) * kv_ev_mult(r.clan_id, r.purity) * (n.f1 - r.form) / 100, 6) t1, (n.f1 - r.form) / 100 part, coalesce(r.base, kv_base_of(r)) b
      from i join kv_residents r on r.id = i.id, lateral (select round(least(100, r.form + i.pts * 3 / kv_form_days(r.rank)), 4) f1) n
      where r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.is_kage and r.form < 100 and i.pts > 0),
    u as (update kv_residents r set form = t.f1, trained = t.t1, base = t.b,
        atk = atk + g, def = def + g, chakra = chakra + g, speed = speed + g, intel = intel + g,
        teach_xp = greatest(teach_xp, least(40, round(teach_xp + t.part * (array[2, 4, 8, 8, 8])[least(rank, 4) + 1], 3))), rep_xp = greatest(rep_xp, least(60, round(rep_xp + t.part * (array[2, 3, 6, 6, 6])[least(rank, 4) + 1], 3)))
      from t, lateral (select (floor(t.t1 + 0.001) - t.g0)::int g) d where r.id = t.id returning r.id, t.f1)
  select array_agg(id) into done from u where f1 >= 100;
  return coalesce(done, '{}');
end $$;

create or replace function kv_score_gain(p_n jsonb, p_ids bigint[], p_base int) returns void language sql set search_path to 'public' as $$
  update kv_residents r set atk = atk + z.b, def = def + z.b, chakra = chakra + z.b, speed = speed + z.b, intel = intel + z.b
  from (select (x->>'id')::bigint id, p_base + round(least(100, coalesce((x->>'total')::numeric, 0)) / 10)::int b from jsonb_array_elements(p_n) x) z
  where r.id = z.id and r.id = any(p_ids) and r.status = 'morador' $$;

create or replace function kv_exam_boost(p_ids bigint[], p_base int, p_before jsonb) returns void language sql security definer set search_path to 'public' as $$
  update kv_residents r set iv = z.v, trained = r.trained + z.b, charisma = r.charisma + z.v[7] / 3 - r.iv[7] / 3,
    atk = r.atk + z.v[2] / 3 - r.iv[2] / 3 + z.b, def = r.def + z.v[3] / 3 - r.iv[3] / 3 + z.b, chakra = r.chakra + z.v[4] / 3 - r.iv[4] / 3 + z.b, intel = r.intel + z.v[5] / 3 - r.iv[5] / 3 + z.b, speed = r.speed + z.v[6] / 3 - r.iv[6] / 3 + z.b
  from (select q.id, n.b, (select array_agg(least(31, g + n.b) order by o) from unnest(q.iv) with ordinality u(g, o)) v
    from unnest(p_ids) with ordinality i(id, pos) join kv_residents q on q.id = i.id and q.status = 'morador' and q.rank > (p_before->(q.id::text)->>'k')::int, lateral (select p_base + case when i.pos = 1 then 2 when i.pos <= 3 then 1 else 0 end b) n) z
  where r.id = z.id $$;

create or replace function kv_graduate_in(p_v uuid, p_ids bigint[], p_auto boolean) returns int language plpgsql set search_path to 'public' as $$
declare s jsonb := kv_school(p_v); mst boolean := (select master from kv_villages where id = p_v); r kv_residents; q numeric := (s->>'q')::numeric; b int; n int := 0; names text; g jsonb; antes jsonb := kv_snap(p_ids);
begin
  select coalesce(jsonb_object_agg(k, n0), '{}') into g from (select e->>'best' k, sum(round((e->>'eff')::numeric / 10)) n0 from jsonb_array_elements(s->'profs') e group by 1) z;
  for r in select * from kv_residents where id = any(p_ids) and village_id = p_v and status = 'morador' and role = 'ninja' and rank < 0 order by id for update loop
    if kv_age(r.born_at) < 12 then raise exception '% ainda é jovem demais: só dá para se formar com 12 anos.', r.name; end if;
    b := round((2 + floor(coalesce(kv_prep_in(r, s, mst), 0) * 0.13)) * (1 + q / 100) * (s->>'power')::numeric * kv_ev_mult(r.clan_id, r.purity));
    update kv_residents set rank = 0, xp = 0, student_since = null, mood = mood + 10, school = b,
      atk = atk + b + coalesce((g->>'atk')::int, 0), def = def + b + coalesce((g->>'def')::int, 0), chakra = chakra + b + coalesce((g->>'chakra')::int, 0),
      speed = speed + b + coalesce((g->>'speed')::int, 0), intel = intel + ceil(b / 2.0)::int + coalesce((g->>'intel')::int, 0)
    where id = r.id;
    n := n + 1; if n <= 8 then names := coalesce(names || ', ', '') || r.name; end if;
  end loop;
  if n = 0 then return 0; end if;
  perform kv_evo_add(p_v, 'academia', case when p_auto then 'Formatura automática' else 'Formatura na academia' end, antes, p_auto);
  update kv_residents set teach_xp = least(40, teach_xp + n), rep_xp = least(60, rep_xp + n * 0.5) where id in (select (e->>'id')::bigint from jsonb_array_elements(s->'profs') e) or id = (s->>'director')::bigint;
  perform kv_log_add(p_v, 'academia', format('Formatura %s: %s%s %s genin.', case when p_auto then 'automática' else 'na academia' end, names, case when n > 8 then format(' e mais %s', n - 8) else '' end, case when n = 1 then 'agora é' else 'agora são' end));
  return n;
end $$;

create or replace function kv_pick_jonin(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; antes jsonb := kv_snap(array[p_id]);
begin
  select * into v from kv_villages where id = v.id for update;
  if v.jonin_picks < 1 then raise exception 'Você já usou todas as nomeações. Os próximos jounins saem das Provas Jounin.'; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if r.is_kage then raise exception 'O Kage já comanda a vila; escolha outra pessoa.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception '% ainda é jovem demais para ser jounin.', r.name; end if;
  if r.rank >= 2 then raise exception '% já é jounin ou mais.', r.name; end if;
  update kv_residents set role = 'ninja', job = null, rank = 2, xp = greatest(xp, 1500), student_since = null, mood = mood + 15,
    atk = atk + 10, def = def + 10, chakra = chakra + 10, speed = speed + 10, intel = intel + 10 where id = r.id;
  perform kv_evo_add(v.id, 'jounin', 'Nomeação de jounin', antes);
  update kv_villages set jonin_picks = jonin_picks - 1 where id = v.id;
  perform kv_log_add(v.id, 'academia', format('%s foi nomead%s jounin e já pode liderar uma equipe de genins.', r.name, case when r.sex = 'F' then 'a' else 'o' end));
end $$;

revoke all on function kv_form_add(bigint[], numeric[], numeric[]), kv_score_gain(jsonb, bigint[], int), kv_exam_boost(bigint[], int, jsonb), kv_graduate_in(uuid, bigint[], boolean), kv_pick_jonin(bigint) from public, anon, authenticated;
grant execute on function kv_pick_jonin(bigint) to authenticated;
