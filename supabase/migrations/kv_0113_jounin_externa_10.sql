-- Prova Jounin externa: os 10 primeiros passam sempre. Sai o limite de metade dos participantes (entrou na 0081).
do $m$
declare d text := pg_get_functiondef('public.kv_jonin_ext_tick()'::regprocedure); n text;
begin
  n := replace(d, 'slots = least(slots, cardinality(ids) / 2)', 'slots = least(slots, cardinality(ids))');
  if n = d then raise exception 'kv_jonin_ext_tick: trecho não encontrado'; end if;
  execute n;
end $m$;

-- Correção da prova de 27/12: do 7º ao 10º lugar viram jounin, com os mesmos ganhos dos outros aprovados. Só roda uma vez.
do $m$
declare e kv_jonin_ext; w bigint[]; novos bigint[]; antes jsonb; r record; nomes text;
begin
  select * into e from kv_jonin_ext where id = 2 and status = 2 and slots = 6 and (starts_at at time zone 'America/Sao_Paulo')::date = date '2026-12-27' for update;
  if e.id is null then return; end if;
  w := array(select (x->>'id')::bigint from jsonb_array_elements(e.show->'n') x where (x->>'place')::int <= 10 order by (x->>'place')::int);
  perform 1 from kv_villages where id in (select village_id from kv_residents where id = any(w[7:10])) order by id for update;
  novos := array(select q.id from kv_residents q, jsonb_array_elements(e.show->'n') x where q.id = (x->>'id')::bigint and q.id = any(w[7:10]) and q.village_id::text = x->>'village_id' and q.status = 'morador' and q.rank = 1);
  antes := kv_snap(novos);
  update kv_residents set rank = greatest(rank, 2), xp = greatest(xp, 1500), mood = mood + 25, rep_xp = greatest(rep_xp, least(60, rep_xp + 6)), teach_xp = greatest(teach_xp, least(40, teach_xp + 2)) where id = any(novos);
  perform kv_score_gain(e.show->'n', novos, 6);
  perform kv_exam_boost(w, kv_cfg('ext_boost_jonin')::int, antes);   -- a lista inteira guarda o lugar de cada um; quem já tinha passado não está em "antes" e não ganha de novo
  for r in select village_id, string_agg(name, ', ' order by array_position(w, id)) names, count(*) n from kv_residents where id = any(novos) group by 1 loop
    perform kv_evo_add(r.village_id, 'exame', 'Prova Jounin externa', antes);
    update kv_villages set prestige = prestige + 20 * r.n where id = r.village_id;
    perform kv_exam_boost_log(r.village_id, novos, antes);
    perform kv_log_add(r.village_id, 'exame', format('Prova Jounin externa: %s %s jounin! (+%s prestígio)', r.names, case when r.n > 1 then 'viraram' else 'virou' end, 20 * r.n));
  end loop;
  select string_agg(format('%s (%s)', q.name, v.name), ', ' order by array_position(w, q.id)) into nomes from kv_residents q join kv_villages v on v.id = q.village_id where q.id = any(novos);
  update kv_jonin_ext set slots = 10 where id = e.id;
  insert into kv_log(village_id, kind, text) select id, 'exame', format('Correção na Prova Jounin externa: os 10 primeiros voltam a passar sempre, sem o limite de metade dos participantes. Por isso, do 7º ao 10º lugar de 27/12 também viraram jounin: %s.', nomes) from kv_villages where status = 'ativa';
end $m$;
