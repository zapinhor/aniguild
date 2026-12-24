-- Quem trocava de ninja para civil pela ficha continuava marcado como ANBU: a tela mostrava 2 caçadores, mas o servidor contava 3 e recusava o próximo.
set local lock_timeout = '4s';
-- a máscara sai junto com a função de ninja, por qualquer caminho
create or replace function kv_medic_guard() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.medic and (new.is_kage or new.role <> 'ninja' or new.status <> 'morador') then new.medic := false; end if;
  if new.anbu and new.role <> 'ninja' then new.anbu := false; end if;
  return new;
end $$;
do $do$ declare d text := pg_get_functiondef('kv_anbu_set(bigint,boolean)'::regprocedure); a text := 'where village_id = v.id and status = ''morador'' and anbu) >= 3'; begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'kv_anbu_set mudou'; end if;
  execute replace(d, a, 'where village_id = v.id and status = ''morador'' and role = ''ninja'' and anbu) >= 3');
end $do$;
-- quem já estava preso nessa situação
update kv_residents set anbu = false where anbu and role <> 'ninja';
