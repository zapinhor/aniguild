-- KageVillage 0100: os enigmas dos lendários aceitam a resposta em português ou em inglês, com ou sem acento, sozinha ou numa resposta curta ("vontade do fogo")
set local lock_timeout = '4s';

create or replace function kv_puzzle_ok(p_certa text, p_dada text) returns boolean language sql immutable set search_path = public as $$
  with d as (select regexp_split_to_array(trim(regexp_replace(translate(lower(coalesce(p_dada, '')), 'áàâãäéèêëíìîïóòôõöōúùûüūç', 'aaaaaeeeeiiiioooooouuuuuc'), '[^a-z0-9]+', ' ', 'g')), ' ') as w)
  select cardinality(w) between 1 and 4 and w && (array[lower(p_certa)] || case lower(p_certa)
    when 'fogo' then array['fire'] when 'agua' then array['water'] when 'vento' then array['wind'] when 'lamen' then array['ramen', 'lamem']
    when 'clones' then array['clone'] when 'divina' then array['divine', 'shinju'] when 'eterno' then array['eternal'] when 'hyuuga' then array['hyuga']
    when 'chunin' then array['chuunin'] when '6' then array['seis', 'six'] else '{}'::text[] end) from d
$$;
revoke all on function kv_puzzle_ok(text, text) from public, anon, authenticated;

do $mig$
declare s text := pg_get_functiondef('kv_event_answer'::regproc); a text := 'if lower(trim(p_answer)) = lower(e.puzzle->>''answer'') then'; b text := 'if kv_puzzle_ok(e.puzzle->>''answer'', p_answer) then';
begin
  if position(b in s) > 0 then return; end if; -- já aplicada
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception '0100: trecho não encontrado em kv_event_answer'; end if;
  execute replace(s, a, b);
end $mig$;
