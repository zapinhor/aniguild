-- KageVillage: vila sob embargo continua na lista da Reserva natural e dos Negócios, com o motivo, em vez de sumir
create or replace function kv_embargo_info(me uuid, other uuid) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('tag', a.tag, 'mine', a.leader = me) from kv_embargoes e join kv_alliances a on a.id = e.alliance_id join kv_villages x on x.alliance_id = e.alliance_id
  where (x.id = me and e.village_id = other) or (x.id = other and e.village_id = me) order by a.leader = me desc limit 1 $$;
revoke all on function kv_embargo_info(uuid, uuid) from public, anon, authenticated;
do $do$ declare f text; d text; a text := '''id'', x.id, ''name'', x.name, ''country'', x.country'; w text := ' and x.id <> v.id and not kv_embargoed(v.id, x.id)'; begin
  foreach f in array array['public.kv_reserva()', 'public.kv_negocios()'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('kv_embargo_info' in d) = 0 then
      if position(a in d) = 0 or position(w in d) = 0 then raise exception '% mudou', f; end if;
      execute replace(replace(d, a, a || ', ''embargo'', kv_embargo_info(v.id, x.id)'), w, ' and x.id <> v.id');
    end if;
  end loop;
end $do$;
