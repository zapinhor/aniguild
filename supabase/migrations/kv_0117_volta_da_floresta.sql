-- Correção única, pedida pelo dono do jogo: quem morreu na Floresta da Morte enfrentando uma equipe da própria vila, antes da 0115, volta à vila
-- com a mesma ficha e a experiência da fase em que parou. Se a pessoa com quem era casado já se casou de novo, volta solteiro.
do $m$
declare u record; n int := 0;
begin
  for u in select e.id exam, x.id nid, x.name, x.out_phase, r.id rid, r.village_id, z.spouse_id is not distinct from r.id casado from kv_exams e cross join jsonb_array_elements(e.show->'forest') f
      join kv_exam_ninjas x on x.exam_id = e.id and x.team_key = (f->>'k')::int and x.fate = 'morto' and x.fate_phase = 2
      join kv_residents r on r.id = x.resident_id and r.village_id = x.village_id and r.status = 'morto' and r.death_cause = 'Exame Chunin: Floresta da Morte'
      left join kv_residents z on z.id = r.spouse_id
      where e.resolved and f->>'vs' is not null and not exists (select 1 from kv_exam_ninjas q where q.exam_id = e.id and q.team_key = (f->>'vs')::int and q.village_id is distinct from x.village_id) loop
    n := n + 1; if n > 1 then raise exception 'Mais de um caso: conferir antes.'; end if;
    update kv_residents set status = 'morador', died_at = null, death_cause = null, busy_until = null, injured_until = null, spouse_id = case when u.casado then spouse_id end, xp = xp + 40 * u.out_phase where id = u.rid;
    update kv_exam_ninjas set fate = 'ferido' where id = u.nid;
    update kv_exams set results = jsonb_set(results, '{dead}', to_jsonb(greatest(0, (results->>'dead')::int - 1))),
      log = (select coalesce(jsonb_agg(g order by o), '[]') from jsonb_array_elements(log) with ordinality q(g, o) where (g->>'k' = 'morte' and g->>'p' = '2' and g->>'n' = u.nid::text) is not true) where id = u.exam;
    perform kv_log_add(u.village_id, 'exame', format('Correção no Exame Chunin: %s está de volta à vila. Ninjas da mesma vila não se matam mais no exame.', u.name));
  end loop;
end $m$;
