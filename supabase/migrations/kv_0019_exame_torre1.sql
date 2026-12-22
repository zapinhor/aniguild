-- O Exame Chunin aceita vilas com qualquer nível de Torre do Kage.
do $do$
declare d text; a text := '  perform kv_need_torre(v.id, 2, ''O Exame Chunin'');';
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kv_exam_enter' and pronamespace = 'public'::regnamespace;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'kv_exam_enter: trecho não encontrado'; end if;
  execute replace(d, a || E'\n', '');
end $do$;
