-- Aparência montada do Kage: só enfeite. Vazio (null) = a foto ou o desenho de sempre.
alter table kv_residents add column if not exists look jsonb;

create or replace function kv_kage_look(p_look jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); k text; n jsonb := '{}'; opts jsonb := '{
  "pele":["clara","dourada","morena","castanha","escura"],
  "corte":["curto","espetado","longo","rabo","chanel","cacheado"],
  "cabelo":["nanquim","castanho","cobre","prata","azul","musgo"],
  "roupa":["manto-1","manto-2","manto-3","manto-4","armadura-1","armadura-2","armadura-3","armadura-4","quimono-1","quimono-2","quimono-3","quimono-4"],
  "olhar":["firme","calmo","vivo"],
  "iris":["castanho","ambar","azul","verde","violeta"],
  "boca":["serio","meio-sorriso","sorriso","grito"],
  "chapeu":["vermelho","azul","verde","ocre","turquesa","sem"]}';
begin
  if p_look is null or jsonb_typeof(p_look) = 'null' then n := null;
  elsif jsonb_typeof(p_look) <> 'object' then raise exception 'Aparência inválida.';
  else
    for k in select jsonb_object_keys(opts) loop
      if p_look ->> k is null or not (opts -> k) ? (p_look ->> k) then raise exception 'Aparência inválida: %.', k; end if;
      n := n || jsonb_build_object(k, p_look ->> k);
    end loop;
  end if;
  update kv_residents set look = n where village_id = v.id and is_kage and status = 'morador';
  if not found then raise exception 'A vila está sem Kage.'; end if;
  return n;
end $$;
revoke all on function kv_kage_look(jsonb) from public, anon;
grant execute on function kv_kage_look(jsonb) to authenticated;

-- quem visita a vila também vê
do $do$ declare d text; a text := $q$'image', r.image, 'is_legend'$q$; b text := $q$'image', r.image, 'look', r.look, 'is_legend'$q$; begin
  select pg_get_functiondef('public.kv_visit(uuid)'::regprocedure) into d;
  if position(b in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'kv_visit: trecho não encontrado'; end if;
  execute replace(d, a, b);
end $do$;
