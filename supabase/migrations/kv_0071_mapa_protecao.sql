-- Mapa: kv_regions tem uma coluna "x", então kv_shield(x) recebia a coordenada em vez da vila.
do $mig$
declare r record; src text; n int;
begin
  for r in select * from (values ('kv_map', 'kv_shield(x)', 'kv_shield(x.*)'), ('kv_war', 'kv_shield(x)', 'kv_shield(x.*)')) t(fn, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes', r.fn, n; end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;
