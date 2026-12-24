-- Fotos escolhidas pelo jogador para qualquer morador da vila (uma de criança, uma de adolescente e uma de adulto) e moradores favoritos.
-- A foto original (anime ou desenho) não é tocada: tirar a foto escolhida volta para ela.
set local lock_timeout = '4s';

-- favorito é de uma vila: quem muda de vila deixa de ser destaque, quem volta de um empréstimo continua sendo
alter table kv_residents add column if not exists fav_by uuid;

-- fase: 0 criança (até 11 anos), 1 adolescente (12 a 15), 2 adulto (16 em diante)
create table if not exists kv_resident_art (
  resident_id bigint not null references kv_residents(id) on delete cascade,
  fase smallint not null check (fase between 0 and 2),
  photo text not null,
  at timestamptz not null default now(),
  primary key (resident_id, fase)
);
alter table kv_resident_art enable row level security;
revoke all on kv_resident_art from public, anon, authenticated;

create or replace function kv_photo_fase(p_born timestamptz, p_died timestamptz) returns int language sql stable set search_path to 'public' as $$
  select case when a < 12 then 0 when a < 16 then 1 else 2 end from (select kv_age(p_born + (now() - coalesce(p_died, now()))) a) x $$;

-- a foto que vale agora: a da idade da pessoa ou, se faltar, a da fase anterior mais próxima. p_ids nulo = todo mundo
create or replace function kv_photo_now(p_ids bigint[]) returns table(resident_id bigint, fase smallint, ver text) language sql stable set search_path to 'public' as $$
  select distinct on (a.resident_id) a.resident_id, a.fase, a.fase || '.' || floor(extract(epoch from a.at) * 1000)::bigint
  from kv_resident_art a join kv_residents r on r.id = a.resident_id
  where (p_ids is null or a.resident_id = any(p_ids)) and a.fase <= kv_photo_fase(r.born_at, r.died_at) order by a.resident_id, a.fase desc $$;

create or replace function kv_fav_set(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); mx int := 30;
begin
  if not exists (select 1 from kv_residents where id = p_id and village_id = v.id and status = 'morador') then raise exception 'Esta pessoa não mora na sua vila.'; end if;
  if p_on and (select count(*) from kv_residents where village_id = v.id and status = 'morador' and fav_by = v.id and id <> p_id) >= mx then raise exception 'Você já tem % favoritos. Tire o destaque de alguém antes.', mx; end if;
  update kv_residents set fav_by = case when p_on then v.id end where id = p_id and fav_by is distinct from case when p_on then v.id end;
end $$;

-- troca a foto de uma fase ('' ou nulo tira) e devolve a versão da foto que passa a valer agora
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
    insert into kv_resident_art(resident_id, fase, photo, at) values (r.id, p_fase, p_photo, clock_timestamp()) on conflict (resident_id, fase) do update set photo = excluded.photo, at = excluded.at;
  end if;
  return jsonb_build_object('ver', (select ver from kv_photo_now(array[r.id])));
end $$;

-- as três fotos de um morador da própria vila, para a tela de troca
create or replace function kv_resident_album(p_id bigint) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return (select coalesce(jsonb_object_agg(a.fase, a.photo), '{}') from kv_resident_art a join kv_residents r on r.id = a.resident_id where a.resident_id = p_id and r.village_id = v.id);
end $$;

-- quem tem foto escolhida no mundo todo e a versão que vale agora. Se nada mudou desde p_v (nem idade), volta só a marca
create or replace function kv_photo_index(p_v text) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('v', x.v) || case when x.v = p_v then '{}'::jsonb else jsonb_build_object('f', x.f) end
  from (select md5(f::text) v, f from (select coalesce(jsonb_object_agg(resident_id, ver), '{}') f from kv_photo_now(null)) y) x $$;

-- as imagens que valem agora, só de quem está na tela
create or replace function kv_resident_photos(p_ids bigint[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(a.resident_id, a.photo), '{}') from kv_photo_now(p_ids[1:20]) n join kv_resident_art a on a.resident_id = n.resident_id and a.fase = n.fase $$;

revoke all on function kv_photo_fase(timestamptz, timestamptz), kv_photo_now(bigint[]), kv_fav_set(bigint, boolean), kv_resident_photo_set(bigint, int, text), kv_resident_album(bigint), kv_photo_index(text), kv_resident_photos(bigint[]) from public, anon, authenticated;
grant execute on function kv_fav_set(bigint, boolean), kv_resident_photo_set(bigint, int, text), kv_resident_album(bigint), kv_photo_index(text), kv_resident_photos(bigint[]) to authenticated;
