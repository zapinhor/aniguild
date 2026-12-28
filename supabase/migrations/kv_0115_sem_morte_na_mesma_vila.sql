-- Exames: ninjas da mesma vila não se matam mais. Podem sair feridos, como antes.
do $m$
declare d text := pg_get_functiondef('public.kv_exam_step(integer)'::regprocedure); n text;
begin
  n := replace(d, $a$kv_exam_hurt(l.id, ph, case when ph = 3 then 0.06$a$, $b$kv_exam_hurt(l.id, ph, case when w.village_id = l.village_id then 0 when ph = 3 then 0.06$b$);
  if n = d then raise exception 'kv_exam_step: luta não encontrada'; end if; d := n;
  n := replace(d, $a$kv_exam_hurt(x.id, 2, case when ok then 0.03$a$, $b$kv_exam_hurt(x.id, 2, case when b is not null and not exists (select 1 from kv_exam_ninjas q where q.exam_id = e.id and q.team_key in (a, b) and q.village_id is distinct from x.village_id) then 0 when ok then 0.03$b$);
  if n = d then raise exception 'kv_exam_step: floresta não encontrada'; end if;
  execute n;
end $m$;

-- Exame que ainda não terminou: morte em luta entre ninjas da mesma vila, ainda não gravada na vila, vira ferimento.
do $m$
declare e kv_exams; u record;
begin
  select * into e from kv_exams where not resolved and phase > applied and phase >= 3 for update;
  if e.id is null then return; end if;
  for u in select z.o - 1 pos, z.d->>'i' i, l.id from jsonb_array_elements(e.show->'duels') with ordinality z(d, o)
      join kv_exam_ninjas l on l.id = case when z.d->>'w' = z.d->>'a' then (z.d->>'b')::bigint else (z.d->>'a')::bigint end join kv_exam_ninjas w on w.id = (z.d->>'w')::bigint
      where (z.d->>'p')::int = e.phase and z.d->>'f' = 'morto' and l.fate = 'morto' and l.village_id = w.village_id loop
    update kv_exam_ninjas set fate = 'ferido' where id = u.id;
    e.show := jsonb_set(e.show, array['duels', u.pos::text, 'f'], '"ferido"');
    e.log := (select jsonb_agg(case when g->>'d' = u.i then g || jsonb_build_object('k', 'ferido', 't', replace(g->>'t', ', que não resistiu ao golpe.', ', que saiu ferido.')) else g end order by o) from jsonb_array_elements(e.log) with ordinality q(g, o));
  end loop;
  update kv_exams set show = e.show, log = e.log where id = e.id;
end $m$;
