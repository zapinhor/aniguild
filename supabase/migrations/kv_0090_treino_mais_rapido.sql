-- Treino de patente: genin chega a 100% em 1 dia, chunin em 2 e jounin em 3. Ninguém leva mais que isso: equipe com bom líder termina antes. A academia não muda.
set local lock_timeout = '4s';
create or replace function kv_form_days(p_rank int) returns numeric language sql immutable set search_path to 'public' as $$ select (array[1, 2, 3, 12, 16])[least(greatest(p_rank, 0), 4) + 1]::numeric $$;

do $do$
declare p record; d text;
begin
  for p in select * from (values
    ('kv_teams_train', $a$case when m.q is not null then 0.7 + 0.008 * m.q when r.rank = 0 then 0.3 when r.rank = 1 then 0.5 when exists$a$, $b$case when m.q is not null then greatest(1, 0.7 + 0.008 * m.q) when exists$b$)) z(f, a, b) loop
    select pg_get_functiondef(q.oid) into strict d from pg_proc q where q.proname = p.f and q.pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, p.a, ''))) / length(p.a) <> 1 then raise exception '% mudou: %', p.f, left(p.a, 60); end if;
    execute replace(d, p.a, p.b);
  end loop;
end $do$;
select kv_feed_add('academia', 'Treino de patente mais rápido: genin chega a 100% em 1 dia, chunin em 2 e jounin em 3. Quem treina com um bom líder de equipe termina antes e ganha mais.');
