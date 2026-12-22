-- O Kage sem clã sorteia 3 clãs do jogo (todos os do anime, com a mesma chance) e escolhe 1. O sorteio fica guardado: recarregar a página não muda os três.
alter table kv_residents add column if not exists clan_roll int[];

create or replace function kv_kage_clan_roll() returns int[] language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  select * into r from kv_residents where village_id = v.id and is_kage and status = 'morador' for update;
  if r.id is null then raise exception 'A vila está sem Kage.'; end if;
  if r.clan_id is not null then raise exception 'Seu Kage já tem um clã.'; end if;
  if r.clan_roll is null then
    select array_agg(id) into r.clan_roll from (select id from kv_clans where not coalesce(custom, false) order by random() limit 3) x;
    update kv_residents set clan_roll = r.clan_roll where id = r.id;
  end if;
  return r.clan_roll;
end $$;

create or replace function kv_kage_clan_pick(p_clan int) returns text language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; c kv_clans;
begin
  select * into r from kv_residents where village_id = v.id and is_kage and status = 'morador' for update;
  if r.id is null then raise exception 'A vila está sem Kage.'; end if;
  if r.clan_id is not null then raise exception 'Seu Kage já tem um clã.'; end if;
  if r.clan_roll is null or p_clan is null or not p_clan = any(r.clan_roll) then raise exception 'Escolha um dos três clãs sorteados.'; end if;
  select * into c from kv_clans where id = p_clan;
  if c.id is null then raise exception 'Clã não encontrado.'; end if;
  update kv_residents set clan_id = c.id, kekkei = c.kekkei, purity = case when c.kekkei is not null then 50 else 35 end where id = r.id;
  perform kv_log_add(v.id, 'kage', format('%s descobriu suas origens: é do clã %s%s.', r.name, c.name, coalesce(' e despertou ' || c.kekkei, '')));
  return c.name;
end $$;
revoke all on function kv_kage_clan_roll(), kv_kage_clan_pick(int) from public, anon;
grant execute on function kv_kage_clan_roll(), kv_kage_clan_pick(int) to authenticated;

-- vila nova: o Kage sempre nasce sem clã, para sortear
do $do$ declare d text; a text := 'char_id = null, image = null,
    atk = atk + 8'; b text := 'char_id = null, image = null, clan_id = null, kekkei = null,
    atk = atk + 8'; begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = 'kv_found';
  if position(b in d) > 0 then return; end if;
  if position(a in d) = 0 then raise exception 'kv_found: trecho não encontrado'; end if;
  execute replace(d, a, b);
end $do$;
