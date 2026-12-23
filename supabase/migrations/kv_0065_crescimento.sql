-- Crescimento por fase: até os 12 anos, 4 anos por dia real; dos 12 aos 25, 2 por dia; depois, 1 por dia.
-- A curva é côncava, então a idade é o menor dos três trechos (e o tempo vivido, o maior dos três).
create or replace function kv_age_at(b timestamptz, t timestamptz) returns numeric language sql immutable as $$
  select least(extract(epoch from (t - b)) / 21600.0, 6 + extract(epoch from (t - b)) / 43200.0, 15.5 + extract(epoch from (t - b)) / 86400.0) $$;
create or replace function kv_age(b timestamptz) returns numeric language sql stable as $$
  select least(extract(epoch from (now() - b)) / 21600.0, 6 + extract(epoch from (now() - b)) / 43200.0, 15.5 + extract(epoch from (now() - b)) / 86400.0) $$;
-- quanto tempo real alguém vive até chegar nessa idade
create or replace function kv_age_span(p_age double precision) returns interval language sql immutable as $$
  select make_interval(secs => (greatest(p_age / 4, (p_age - 6) / 2, p_age - 15.5) * 86400)) $$;
revoke all on function kv_age_at(timestamptz, timestamptz), kv_age_span(double precision) from public, anon, authenticated;

do $mig$
declare r record; src text; n int;
begin
  for r in select * from (values
    ('kv_new_stranger', 'now() - make_interval(secs => (p_age * 86400)::int)', 'now() - kv_age_span(p_age)'),
    ('kv_spawn_legend', 'now() - make_interval(days => ag)', 'now() - kv_age_span(ag)'),
    ('kv_master_setup', 'now() - make_interval(days => coalesce(c.age, 25))', 'now() - kv_age_span(coalesce(c.age, 25))'),
    ('kv_process', 'now() - make_interval(secs => (kc.age * 86400)::int)', 'now() - kv_age_span(kc.age)'),
    ('kv_process', 'abs(extract(epoch from (now() - kr.born_at)) / 86400.0 - kc.age)', 'abs(kv_age(kr.born_at) - kc.age)'),
    ('kv_family', 'floor(kv_age(coalesce(r.born_at, now())) - case when r.died_at is not null then kv_age(r.died_at) else 0 end)', 'floor(kv_age_at(r.born_at, coalesce(r.died_at, now())))')
  ) t(fn, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.proname = r.fn;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho encontrado % vezes', r.fn, n; end if;
    execute replace(src, r.a, r.b);
  end loop;
end $mig$;

-- converte quem já existe: cada um continua exatamente com a idade que tinha
update kv_residents set born_at = coalesce(died_at, now()) - kv_age_span((extract(epoch from (coalesce(died_at, now()) - born_at)) / 86400.0)::double precision) where born_at is not null;
