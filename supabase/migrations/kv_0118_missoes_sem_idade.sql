-- Missões de qualquer rank deixam de ter idade mínima. Continuam valendo patente, líder e quantidade de ninjas.
do $m$
declare d text := pg_get_functiondef('public.kv_mission_go(uuid,text,bigint[],bigint,bigint,text,integer)'::regprocedure); n text;
begin
  n := replace(d, $a$  if md->>'rank' not in ('D', 'C') and young < 16 then raise exception 'Menores de 16 anos só vão em missões rank D e C.'; end if;
$a$, ''); if n = d then raise exception 'kv_mission_go: regra dos 16 anos não encontrada'; end if; d := n;
  n := replace(d, $a$perform kv_take_ninjas(v.id, ids, p_min, 4, now() + make_interval(secs => (mins * 60)::int));$a$, $b$perform kv_take_ninjas(v.id, ids, p_min, 4, now() + make_interval(secs => (mins * 60)::int), 0, 0);$b$);
  if n = d then raise exception 'kv_mission_go: envio não encontrado'; end if; d := n;
  n := replace(replace(d, ', min(kv_age(born_at)) into spd, low, lead, young from', ' into spd, low, lead from'), ' young numeric;', '');
  if n like '%young%' then raise exception 'kv_mission_go: sobrou conta de idade'; end if;
  execute n;
end $m$;
