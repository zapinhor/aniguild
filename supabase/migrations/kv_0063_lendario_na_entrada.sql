-- Lendário que chega como viajante: se for recusado, volta a ficar disponível no mundo.
do $$ declare d text; a text := 'delete from kv_residents where id = r.id;'; begin
  select pg_get_functiondef(oid) into strict d from pg_proc where proname = 'kv_traveler' and pronamespace = 'public'::regnamespace;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'trecho não encontrado'; end if;
  execute replace(d, a, 'if r.is_legend then perform kv_release_legend(r.id, ''seguiu viagem''); end if;
    ' || a);
end $$;
