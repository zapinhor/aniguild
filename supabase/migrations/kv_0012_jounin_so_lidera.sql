-- KageVillage 0012: jounin (ou mais) só entra em equipe como líder; membros são genins ou chunins.
-- A missão rank S pedia membros jounin: agora pede chunin ou mais (o líder continua ANBU+).
do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('kv_team_save', 'and rank >= 0 and not is_kage and kv_age(born_at) >= 12', 'and rank between 0 and 1 and not is_kage and kv_age(born_at) >= 12'),
    ('kv_team_save', 'A equipe precisa de 3 ninjas formados (genin ou mais), além do líder.', 'A equipe precisa de 3 membros genins ou chunins. Jounin só entra como líder.'),
    ('kv_send_mission', 'if low < need - 1 then raise exception ''Essa missão exige que todos na equipe sejam % ou mais.'', kv_rank_name(need - 1); end if;',
      'if low < least(need - 1, 1) then raise exception ''Essa missão exige que todos na equipe sejam % ou mais.'', kv_rank_name(least(need - 1, 1)); end if;')
  ) x(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado uma única vez: %', r.f, r.a; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;
