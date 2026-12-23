-- Clã criado por cruzamento cresce só por nascimento: nunca sai em sorteio (convocação, viajantes, refugiados, vila nova).
-- Outra vila só o tem se repetir o cruzamento dos mesmos dois clãs, ou se receber alguém dele em acordo com o dono.
create or replace function kv_random_clan(p_kekkei boolean default false, p_flat numeric default 1, p_country text default null) returns integer language sql set search_path to 'public' as $$
  select id from kv_clans where rarity > 0 and not coalesce(custom, false) and (not p_kekkei or p_flat < 1 or kekkei is not null) and (p_country is null or country is null or country = p_country)
  order by -ln(1 - random()) / (power(rarity, p_flat) * case when p_kekkei and kekkei is not null then 3 else 1 end) limit 1 $$;
