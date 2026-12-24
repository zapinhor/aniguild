-- Ranking de puro sangue só com ninjas nascidos ou criados no jogo (sem personagens do anime nem lendários)
-- e ranking de clãs e kekkei genkai só com os que a vila descobriu por mutação.
do $do$
declare d text; x record;
begin
  select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.proname = 'kv_rank_build' and p.pronamespace = 'public'::regnamespace;
  for x in select * from (values
    ($a$r.role = 'ninja' and r.clan_id is not null and r.purity > 0 order by$a$, $b$r.role = 'ninja' and r.char_id is null and not r.is_legend and r.clan_id is not null and r.purity > 0 order by$b$),
    ($a$
      count(distinct clan_id) clas, count(distinct kekkei) kk, count(*)$a$, $b$
      count(*)$b$),
    ($a$  c as (select village_id,$a$, $b$  mu as (select founder_village village_id, count(*) n, count(distinct kekkei) kk, jsonb_agg(jsonb_build_object('name', case when named then name end, 'kk', kekkei, 'color', color) order by found_at desc) l from kv_clans where custom and founder_village is not null group by 1),
  c as (select village_id,$b$),
    ($a$'clans', coalesce(g.clas, 0), 'kekkei', coalesce(g.kk, 0),$a$, $b$'clans', coalesce(mu.n, 0), 'kekkei', coalesce(mu.kk, 0), 'muts', coalesce(mu.l, '[]'),$b$),
    ($a$left join c on c.village_id = v.id$a$, $b$left join mu on mu.village_id = v.id left join c on c.village_id = v.id$b$)
  ) z(a, b) loop
    if (length(d) - length(replace(d, x.a, ''))) / length(x.a) <> 1 then raise exception 'kv_rank_build mudou: %', left(x.a, 60); end if;
    d := replace(d, x.a, x.b);
  end loop;
  execute d;
end $do$;
update kv_rank_cache set at = '-infinity';
