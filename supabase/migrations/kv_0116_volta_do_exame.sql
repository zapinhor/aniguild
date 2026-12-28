-- Correção única, pedida pelo dono do jogo: quem morreu em luta do Exame Chunin contra alguém da própria vila, antes da 0115, volta à vila
-- como quem só saiu ferido: mesma ficha, casamento e treino, e a experiência da fase em que parou. O registro do exame passa a dizer "ferido".
do $m$
declare u record; n int := 0;
begin
  for u in select e.id exam, z.o - 1 pos, z.d->>'i' i, l.id nid, l.name, l.out_phase, r.id rid, r.village_id from kv_exams e cross join jsonb_array_elements(e.show->'duels') with ordinality z(d, o)
      join kv_exam_ninjas l on l.id = case when z.d->>'w' = z.d->>'a' then (z.d->>'b')::bigint else (z.d->>'a')::bigint end join kv_exam_ninjas w on w.id = (z.d->>'w')::bigint
      join kv_residents r on r.id = l.resident_id and r.village_id = l.village_id and r.status = 'morto' and r.death_cause like 'Exame Chunin:%'
      where e.resolved and z.d->>'f' = 'morto' and l.fate = 'morto' and l.village_id = w.village_id loop
    n := n + 1; if n > 1 then raise exception 'Mais de um caso: conferir antes.'; end if;
    update kv_residents set status = 'morador', died_at = null, death_cause = null, busy_until = null, injured_until = null, xp = xp + 40 * u.out_phase where id = u.rid;
    update kv_exam_ninjas set fate = 'ferido' where id = u.nid;
    update kv_exams set show = jsonb_set(show, array['duels', u.pos::text, 'f'], '"ferido"'), results = jsonb_set(results, '{dead}', to_jsonb(greatest(0, (results->>'dead')::int - 1))),
      log = (select jsonb_agg(case when g->>'d' = u.i then g || jsonb_build_object('k', 'ferido', 't', replace(g->>'t', ', que não resistiu ao golpe.', ', que saiu ferido.')) else g end order by o) from jsonb_array_elements(log) with ordinality q(g, o)) where id = u.exam;
    perform kv_log_add(u.village_id, 'exame', format('Correção no Exame Chunin: %s está de volta à vila. Ninjas da mesma vila não se matam mais no exame.', u.name));
  end loop;
end $m$;
