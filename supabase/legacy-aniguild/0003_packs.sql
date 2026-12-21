-- Pacotes de 5 personagens (substituem a invocação de 10).
-- Aventureiro 450: L2 E8 R30 C60, 5ª carta Rara+
-- Herói      1200: L5 E20 R45 C30, 5ª carta Épica+
-- Lenda      3500: L12 E33 R55 C0, 5ª carta Épica+

-- Sorteia um personagem da raridade dada e entrega ao jogador (uso interno).
create or replace function public.grant_card(p_user uuid, p_username text, p_rarity text) returns json
language plpgsql security definer set search_path = public as $$
declare ch characters; owned user_characters; shards_gain integer := 0; is_new boolean := true;
begin
  select * into ch from characters where rarity = p_rarity order by random() limit 1;
  if ch.id is null then select * into ch from characters order by random() limit 1; end if;
  if ch.id is null then raise exception 'Nenhum personagem cadastrado ainda. Rode o seed.'; end if;

  select * into owned from user_characters where user_id = p_user and character_id = ch.id;
  if owned.user_id is null then
    insert into user_characters (user_id, character_id) values (p_user, ch.id);
  else
    shards_gain := case ch.rarity when 'L' then 8 when 'E' then 4 when 'R' then 2 else 1 end;
    update user_characters set shards = shards + shards_gain where user_id = p_user and character_id = ch.id;
    is_new := false;
  end if;
  if ch.rarity in ('E','L') then
    insert into feed (user_id, kind, message)
    values (p_user, 'summon', p_username || ' invocou ' || ch.name || case when ch.rarity = 'L' then ' (Lendário)!' else ' (Épico)!' end);
  end if;
  return json_build_object('id', ch.id, 'name', ch.name, 'image_url', ch.image_url, 'anime_id', ch.anime_id,
    'anime_title', ch.anime_title, 'rarity', ch.rarity, 'base_power', ch.base_power, 'new', is_new, 'shards', shards_gain);
end $$;
revoke execute on function public.grant_card(uuid, text, text) from public, anon, authenticated;

create or replace function public.roll_rarity(l numeric, e numeric, r numeric) returns text
language sql volatile as $$
  select case when x < l then 'L' when x < l + e then 'E' when x < l + e + r then 'R' else 'C' end
  from (select random() as x) s
$$;

-- Invocação simples: grátis 1x por dia (horário de Brasília), depois 100 moedas
create or replace function public.summon(p_count integer default 1) returns json
language plpgsql security definer set search_path = public as $$
declare v uuid := public.require_user(); prof profiles; cost integer;
begin
  if p_count <> 1 then raise exception 'A invocação múltipla virou pacote: abra um pacote de 5.'; end if;
  select * into prof from profiles where id = v for update;
  if prof.last_free_summon is distinct from public.game_today() then
    cost := 0;
    update profiles set last_free_summon = public.game_today() where id = v;
  else
    cost := 100;
    if prof.coins < cost then raise exception 'Moedas insuficientes (precisa de %).', cost; end if;
    update profiles set coins = coins - cost where id = v;
  end if;
  return json_build_object('cost', cost, 'cards',
    json_build_array(public.grant_card(v, prof.username, public.roll_rarity(0.02, 0.08, 0.30))));
end $$;

create or replace function public.open_pack(p_pack text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); prof profiles;
  cost integer; l numeric; e numeric; r numeric; floor_r text;
  results json[] := '{}'; i integer; rar text;
begin
  case p_pack
    when 'aventureiro' then cost := 450;  l := 0.02; e := 0.08; r := 0.30; floor_r := 'R';
    when 'heroi'       then cost := 1200; l := 0.05; e := 0.20; r := 0.45; floor_r := 'E';
    when 'lenda'       then cost := 3500; l := 0.12; e := 0.33; r := 0.55; floor_r := 'E';
    else raise exception 'Pacote desconhecido.';
  end case;
  select * into prof from profiles where id = v for update;
  if prof.coins < cost then raise exception 'Moedas insuficientes (precisa de %).', cost; end if;
  update profiles set coins = coins - cost where id = v;

  for i in 1..5 loop
    rar := public.roll_rarity(l, e, r);
    if i = 5 then
      if floor_r = 'R' and rar = 'C' then rar := 'R'; end if;
      if floor_r = 'E' and rar in ('C','R') then rar := 'E'; end if;
    end if;
    results := results || public.grant_card(v, prof.username, rar);
  end loop;
  return json_build_object('cost', cost, 'pack', p_pack, 'cards', to_json(results));
end $$;
