-- O Kage é o personagem do jogador: não dá mais para trocar. Só existe sucessão quando a vila fica sem Kage (morte).
create or replace function kv_set_kage(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  perform 1 from kv_villages where id = v.id for update;
  if exists (select 1 from kv_residents where village_id = v.id and is_kage and status = 'morador') then
    raise exception 'O Kage é você: o cargo não pode ser passado para outro morador.'; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception 'O Kage precisa ser adulto.'; end if;
  update kv_residents set is_kage = false where village_id = v.id;
  update kv_residents set is_kage = true, role = 'ninja', job = null, rank = greatest(rank, 1) where id = r.id;
  perform kv_log_add(v.id, 'kage', format('%s assumiu como Kage da vila.', r.name));
end $$;
revoke all on function kv_set_kage(bigint) from public, anon;
grant execute on function kv_set_kage(bigint) to authenticated;
