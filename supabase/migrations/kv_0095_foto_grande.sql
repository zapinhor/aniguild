-- Tocar na foto de um morador mostra a foto maior. A pequena (até 40 mil caracteres) segue nas listas; a grande só é baixada por quem abre.
set local lock_timeout = '4s';
alter table kv_resident_art add column if not exists big text;

-- igual à de antes, com uma diferença: trocar a pequena apaga a grande antiga, que era de outra imagem
create or replace function kv_resident_photo_set(p_id bigint, p_fase int, p_photo text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; mx int := 200; velha bigint;
begin
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Esta pessoa não mora na sua vila.'; end if;
  if r.loan_from is not null then raise exception '% está na sua vila por empréstimo. Só a vila de origem troca a foto.', r.name; end if;
  if p_fase is null or p_fase not between 0 and 2 then raise exception 'Escolha a foto de criança, de adolescente ou de adulto.'; end if;
  if coalesce(p_photo, '') = '' then delete from kv_resident_art where resident_id = r.id and fase = p_fase;
  else
    if p_fase < kv_photo_fase(r.born_at, null) then raise exception '% já passou dessa idade.', r.name; end if;
    if not kv_art_ok(p_photo, 40000) then raise exception 'Imagem inválida ou grande demais.'; end if;
    -- até 200 fotos por vila: no limite, as de quem já se foi há mais tempo dão lugar
    if not exists (select 1 from kv_resident_art where resident_id = r.id and fase = p_fase) and (select count(*) from kv_resident_art a join kv_residents x on x.id = a.resident_id where x.village_id = v.id) >= mx then
      select a.resident_id into velha from kv_resident_art a join kv_residents x on x.id = a.resident_id where x.village_id = v.id and x.status <> 'morador' order by a.at limit 1;
      if velha is null then raise exception 'A vila já tem % fotos escolhidas. Tire a foto de alguém antes.', mx; end if;
      delete from kv_resident_art where resident_id = velha;
    end if;
    insert into kv_resident_art(resident_id, fase, photo, at) values (r.id, p_fase, p_photo, clock_timestamp()) on conflict (resident_id, fase) do update set photo = excluded.photo, big = null, at = excluded.at;
  end if;
  return jsonb_build_object('ver', (select ver from kv_photo_now(array[r.id])));
end $$;

-- envio com as duas versões. A tabela passando de 120 MB, só a pequena é guardada, para o banco nunca lotar por causa de foto
create or replace function kv_resident_photo_send(p_id bigint, p_fase int, p_photo text, p_big text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare j jsonb;
begin
  if not kv_art_ok(p_big, 90000) then raise exception 'Imagem inválida ou grande demais.'; end if;
  j := kv_resident_photo_set(p_id, p_fase, p_photo);
  if coalesce(p_photo, '') <> '' and coalesce(p_big, '') <> '' and pg_total_relation_size('kv_resident_art') < 120 * 1024 * 1024 then update kv_resident_art set big = p_big where resident_id = p_id and fase = p_fase; end if;
  return j;
end $$;

-- a foto grande que vale agora (ou a pequena, se não houver grande)
create or replace function kv_resident_photos_big(p_ids bigint[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(a.resident_id, coalesce(a.big, a.photo)), '{}') from kv_photo_now(p_ids[1:4]) n join kv_resident_art a on a.resident_id = n.resident_id and a.fase = n.fase $$;

revoke all on function kv_resident_photo_set(bigint, int, text), kv_resident_photo_send(bigint, int, text, text), kv_resident_photos_big(bigint[]) from public, anon, authenticated;
grant execute on function kv_resident_photo_set(bigint, int, text), kv_resident_photo_send(bigint, int, text, text), kv_resident_photos_big(bigint[]) to authenticated;
