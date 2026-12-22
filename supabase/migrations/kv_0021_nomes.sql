-- KageVillage 0021: mais de 2000 nomes, sem repetir dentro da mesma vila
create table if not exists kv_names (sex text not null check (sex in ('M','F')), name text not null, primary key (sex, name));
alter table kv_names enable row level security;
insert into kv_names(sex, name) select 'M', unnest(kv_first_names('M')) on conflict do nothing;
insert into kv_names(sex, name) select 'F', unnest(kv_first_names('F')) on conflict do nothing;
insert into kv_names(sex, name)
select 'M', a || b from unnest(array['Aki','Haru','Hide','Hiro','Kazu','Masa','Nobu','Tada','Taka','Tomo','Toshi','Yasu','Yoshi','Yuki','Shige','Mitsu','Naga','Nori','Kiyo','Katsu','Michi','Mune','Sada','Fumi','Teru','Moto','Kuni','Tsune','Haya','Atsu','Kage','Iwa','Rai','Ryu','Tetsu','Gen','Jun','Shin','Ken','Dai','Ei','Sei','Kai','Tai','Ao','Kuro','Shiro','Tora','Taki','Hoshi','Kiri','Yama','Kawa','Mori','Oto','Suzu','Fuji','Asa','Kura','Mina','Naru','Hisa','Mori','Ura','Tama']) a,
  unnest(array['to','ki','ro','shi','aki','o','hiro','nori','yuki','masa','nobu','hiko','suke','taro','ya','ma','ji','haru','kazu','michi','ichi','zo']) b
where right(a, 1) <> left(b, 1) and lower(a) <> b and not (right(a, 1) in ('a','i','u','e','o') and b in ('o','ichi') and right(a,1) = left(b,1)) on conflict do nothing;
insert into kv_names(sex, name)
select 'F', a || b from unnest(array['Aki','Haru','Hana','Kiyo','Yuki','Mitsu','Natsu','Fuyu','Chi','Sachi','Tomo','Yoshi','Mi','Ma','Ka','Sa','Yu','Aya','Asa','Kazu','Nao','Rei','Ri','Shi','Sumi','Tama','Waka','Kiku','Ume','Ren','No','E','Masa','Nana','Kana','Mina','Hika','Hoshi','Tsuki','Kiri','Saku','Moe','Koto','Fumi','Chika','Hisa','Shizu','Tera','Ito','Miya','Suzu','Yura','Hono','Mizu','Iro','Kasu','Ao','Beni','Sora','Hina','Nozo','Yume','Ai','Kao','Maki','Riku','Toki','Uta']) a,
  unnest(array['ko','mi','e','ka','na','yo','ho','ri','no','sa','ha','ne','se','ki','ra','me','mo']) b
where right(a, 1) <> left(b, 1) and lower(a) <> b on conflict do nothing;

-- nome de personagem do anime fica só para o personagem
delete from kv_names n where exists (select 1 from kv_characters c where c.is_legend and split_part(c.name, ' ', 1) = n.name);

create or replace function kv_first_names(p_sex text) returns text[] language sql stable security definer set search_path = public as $$
  select array_agg(name) from kv_names where sex = p_sex $$;
-- um nome que ninguém vivo da vila esteja usando
create or replace function kv_pick_name(v uuid, p_sex text) returns text language sql volatile security definer set search_path = public as $$
  select n.name from kv_names n where n.sex = p_sex
    and not exists (select 1 from kv_residents r where r.village_id = v and r.status in ('morador', 'viajante') and r.name = n.name) order by random() limit 1 $$;
revoke all on function kv_first_names(text), kv_pick_name(uuid, text) from public, anon, authenticated;

do $do$
declare d text; a text; b text; i int;
begin
  for i in 1..2 loop
    a := (array['names[1 + floor(random()*array_length(names,1))::int]', 'names[1 + floor(random()*array_length(names,1))::int]'])[i];
    b := (array['kv_pick_name(v, s)', 'kv_pick_name(mom.village_id, s)'])[i];
    select pg_get_functiondef(oid) into d from pg_proc where proname = (array['kv_new_stranger', 'kv_birth'])[i] and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'âncora %', i; end if;
    execute replace(d, a, b);
  end loop;
end $do$;
