-- Pacote da guerra, parte 4 de 6: forja.
--   A vila escolhe a arma, paga com os recursos que tem e escolhe quem vai receber. A Ferraria decide quantas encomendas cabem, quais armas saem e quanto demora.
--   Reforço: +1 a +5 na arma ou no amuleto, com fragmentos. Fusão: uma relíquia vai para dentro da arma e deixa um efeito nela para sempre; a relíquia some.
--   Fragmentos sobem de raridade: 5 de um viram 1 do seguinte.
--   Lendárias e míticas são únicas no mundo: enquanto uma existir ou estiver na forja de alguém, ninguém faz outra.
set local lock_timeout = '4s';
create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin
  if n <> 1 then raise exception '% tem % vezes o trecho: %', p_fn, n, left(p_de, 60); end if;
  execute replace(d, p_de, p_para);
end $$;

-- o que cada relíquia vira dentro de uma arma: amuleto deixa metade do efeito, relíquia da vila tem um efeito próprio
create or replace function kv_gem_fx(p_code text) returns jsonb language sql immutable set search_path to 'public' as $$
  select case kv_relic_defs()->p_code->>'kind' when 'amuleto' then (select jsonb_object_agg(k, round(x::numeric / 2, 3)) from jsonb_each_text(kv_relic_defs()->p_code->'fx') e(k, x)) when 'vila' then '{
    "arado": {"expe": 0.06}, "estatua": {"guarda": 0.08}, "incenso": {"guarda": 0.1}, "mapa_velho": {"expe": 0.1}, "tratado": {"guarda": 0.12},
    "chama": {"pw": 0.06}, "cofre": {"expe": 0.12}, "concha": {"pw": 0.03, "expe": 0.1}, "livro_bingo": {"pw": 0.07}, "selo_barreira": {"guarda": 0.18}, "semente": {"pw": 0.04, "guarda": 0.1},
    "fruto": {"pw": 0.12}, "gedo": {"pw": 0.1, "guarda": 0.12}, "tabua": {"pw": 0.11}, "tesouro_mar": {"pw": 0.04, "expe": 0.18}}'::jsonb->p_code end $$;
create or replace function kv_gear_calc(p_id bigint, p_forbidden text) returns jsonb language sql stable set search_path to 'public' as $$
  with g as (select code, plus, gem from kv_relics where resident_id = p_id and lot is null union all select p_forbidden, 0, null where p_forbidden is not null),
    d as (select code, plus, kv_relic_defs()->code j, kv_gem_fx(gem) k from g)
  select case when count(*) = 0 then null else jsonb_strip_nulls(jsonb_build_object('it', jsonb_agg(code order by j->>'kind'),
    'pw', coalesce(sum(coalesce((j->'fx'->>'pw')::numeric, 0) + 0.02 * plus + coalesce((k->>'pw')::numeric, 0)), 0),
    'guarda', least(0.7, coalesce(sum(coalesce((j->'fx'->>'guarda')::numeric, 0) + coalesce((k->>'guarda')::numeric, 0)), 0)),
    'expe', coalesce(sum(coalesce((j->'fx'->>'expe')::numeric, 0) + coalesce((k->>'expe')::numeric, 0)), 0),
    'mv', (select coalesce(jsonb_agg(m), '[]') from d d2, jsonb_array_elements_text(d2.j->'mv') m))) end from d $$;

create or replace function kv_forge_slots(p_lv int) returns int language sql immutable set search_path to 'public' as $$ select case when p_lv >= 7 then 3 when p_lv >= 4 then 2 when p_lv >= 1 then 1 else 0 end $$;
-- a Ferraria tira 5% do tempo por nível e cada ferreiro tira 1%, até 15%
create or replace function kv_forge_speed(v uuid) returns numeric language sql stable set search_path to 'public' as $$
  select round(1 - 0.05 * least(10, kv_bld(v, 'ferraria')) - 0.01 * least(15, (select count(*) from kv_residents where village_id = v and status = 'morador' and role = 'civil' and job = 'ferreiro')), 2) $$;
create or replace function kv_forge_kind(p_resident bigint, p_kind text, p_except bigint) returns void language plpgsql set search_path to 'public' as $$
begin update kv_relics set resident_id = null where resident_id = p_resident and id <> p_except and kv_relic_defs()->code->>'kind' = p_kind; end $$;

create or replace function kv_forge_start(p_code text, p_resident bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d jsonb := kv_relic_defs()->p_code; l int; r kv_residents; k text; q numeric; fim timestamptz;
begin
  if d is null or not d ? 'rec' then raise exception 'Essa peça não sai da forja.'; end if;
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; l := kv_bld(v.id, 'ferraria');
  if l < 1 then raise exception 'Construa a Ferraria primeiro (aba Construções).'; end if;
  if l < (d->>'fl')::int then raise exception '% exige a Ferraria nível %.', d->>'name', d->>'fl'; end if;
  if (select count(*) from kv_forge where village_id = v.id) >= kv_forge_slots(l) then raise exception 'Todas as bigornas estão ocupadas. Espere uma peça ficar pronta ou melhore a Ferraria.'; end if;
  if (d->>'tier')::int >= 3 then perform pg_advisory_xact_lock(hashtext('kv_relic3')); if not kv_relic_free_code(p_code) then raise exception 'Peça única no mundo: %. Ela já tem dono. Negocie ou vá buscar.', d->>'name'; end if; end if;
  if p_resident is not null then
    select * into r from kv_residents where id = p_resident and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0; if r.id is null then raise exception 'Escolha um ninja formado da vila.'; end if;
    if exists (select 1 from kv_forge f where f.resident_id = r.id and kv_relic_defs()->f.code->>'kind' = d->>'kind') then raise exception 'A forja já está fazendo uma peça dessas para %.', r.name; end if;
  end if;
  for k, q in select key, value::numeric from jsonb_each_text(d->'rec') loop perform kv_take(v.id, k, q); end loop;
  fim := now() + make_interval(secs => ((d->>'fh')::numeric * 3600 * kv_forge_speed(v.id))::int);
  insert into kv_forge(village_id, code, resident_id, ends_at) values (v.id, p_code, p_resident, fim); return jsonb_build_object('ends_at', fim);
end $$;
create or replace function kv_forge_cancel(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); f kv_forge; k text; q numeric;
begin
  perform 1 from kv_villages where id = v.id for update; delete from kv_forge where id = p_id and village_id = v.id and ends_at > now() returning * into f; if f.id is null then raise exception 'Essa encomenda não está mais na forja.'; end if;
  for k, q in select key, value::numeric from jsonb_each_text(kv_relic_defs()->f.code->'rec') loop perform kv_give(v.id, k, floor(q / 2)); end loop;
end $$;
create or replace function kv_forge_tick() returns void language plpgsql set search_path to 'public' as $$
declare f kv_forge; d jsonb; n bigint; r kv_residents; ok boolean;
begin
  for f in select * from kv_forge where ends_at <= now() order by ends_at limit 40 for update skip locked loop
    begin
      if exists (select 1 from kv_villages where id = f.village_id and status = 'ativa') then
        d := kv_relic_defs()->f.code; r := null; select * into r from kv_residents where id = f.resident_id and village_id = f.village_id and status = 'morador' and role = 'ninja' and rank >= 0 and captive_from is null and loan_from is null; ok := r.id is not null;
        insert into kv_relics(code, village_id, finder, place) values (f.code, f.village_id, 'os ferreiros da vila', 'forja') returning id into n;
        if ok then perform kv_forge_kind(r.id, d->>'kind', n); update kv_relics set resident_id = r.id where id = n; perform kv_gear_sync(r.id); end if;
        perform kv_log_add(f.village_id, 'forja', format('Saiu da forja: %s.', d->>'name') || case when ok then format(' Já está com %s.', r.name) when f.resident_id is not null then ' Quem ia receber não está mais na vila. A peça ficou guardada.' else ' A peça está guardada em Relíquias.' end);
      end if;
      delete from kv_forge where id = f.id;
    exception when others then raise warning 'forja %: %', f.id, sqlerrm; end;
  end loop;
end $$;

-- reforço: custo do próximo nível
create or replace function kv_forge_plus_cost(p_code text, p_plus int) returns jsonb language sql immutable set search_path to 'public' as $$
  select jsonb_build_object('frag' || (kv_relic_tier(p_code) + 1), (p_plus + 1) * case when kv_relic_tier(p_code) >= 3 then 1 else 2 end, 'ferro', 25 * (p_plus + 1), 'ryo', 800 * (kv_relic_tier(p_code) + 1) * (p_plus + 1)) $$;
create or replace function kv_forge_plus(p_id bigint) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_relics; k text; q numeric;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; x := kv_relic_mine(p_id, v.id);
  if kv_relic_defs()->x.code->>'kind' not in ('arma', 'amuleto') then raise exception 'Só armas e amuletos recebem reforço.'; end if;
  if x.plus >= 5 then raise exception 'Essa peça já está no reforço máximo.'; end if;
  if kv_bld(v.id, 'ferraria') < x.plus + 1 then raise exception 'O reforço +% exige a Ferraria nível %.', x.plus + 1, x.plus + 1; end if;
  for k, q in select key, value::numeric from jsonb_each_text(kv_forge_plus_cost(x.code, x.plus)) loop perform kv_take(v.id, k, q); end loop;
  update kv_relics set plus = plus + 1 where id = x.id; if x.resident_id is not null then perform kv_gear_sync(x.resident_id); end if; return x.plus + 1;
end $$;
create or replace function kv_forge_gem(p_id bigint, p_gem bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); x kv_relics; g kv_relics;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; if p_id = p_gem then raise exception 'Escolha duas relíquias diferentes.'; end if; x := kv_relic_mine(p_id, v.id); g := kv_relic_mine(p_gem, v.id);
  if kv_relic_defs()->x.code->>'kind' <> 'arma' then raise exception 'Só uma arma recebe outra relíquia.'; end if;
  if kv_gem_fx(g.code) is null then raise exception 'Armas e pergaminhos não entram em outra arma.'; end if;
  if g.resident_id is not null or g.placed then raise exception 'Guarde a relíquia antes de levar à forja.'; end if;
  if kv_bld(v.id, 'ferraria') < 3 then raise exception 'Fundir uma relíquia exige a Ferraria nível 3.'; end if;
  perform kv_take(v.id, 'ryo', 3000 * greatest(1, kv_relic_tier(g.code))); perform kv_take(v.id, 'liga_takumi', 5 * greatest(1, kv_relic_tier(g.code)));
  delete from kv_relics where id = g.id; update kv_relics set gem = g.code where id = x.id; if x.resident_id is not null then perform kv_gear_sync(x.resident_id); end if;
  perform kv_log_add(v.id, 'forja', format('%s agora vive dentro de %s.', kv_relic_name(g.code), kv_relic_name(x.code)));
end $$;
create or replace function kv_frag_up(p_from int, p_n int) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if p_from is null or p_from not between 1 and 4 then raise exception 'Esse fragmento não sobe mais.'; end if; if p_n is null or p_n < 1 or p_n > 1000 then raise exception 'Quantidade inválida.'; end if;
  perform 1 from kv_villages where id = v.id for update; if kv_bld(v.id, 'ferraria') < p_from then raise exception 'Juntar esses fragmentos exige a Ferraria nível %.', p_from; end if;
  perform kv_take(v.id, 'frag' || p_from, 5 * p_n); perform kv_give(v.id, 'frag' || (p_from + 1), p_n);
end $$;
create or replace function kv_forja() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); l int := kv_bld(v.id, 'ferraria');
begin
  return jsonb_build_object('level', l, 'slots', kv_forge_slots(l), 'speed', kv_forge_speed(v.id), 'smiths', (select count(*) from kv_residents where village_id = v.id and status = 'morador' and role = 'civil' and job = 'ferreiro'),
    'orders', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'code', f.code, 'to', (select name from kv_residents where id = f.resident_id), 'resident_id', f.resident_id, 'started_at', f.started_at, 'ends_at', f.ends_at) order by f.ends_at), '[]') from kv_forge f where f.village_id = v.id),
    'recipes', (select jsonb_object_agg(k, jsonb_build_object('rec', d->'rec', 'fh', d->'fh', 'fl', d->'fl')) from jsonb_each(kv_relic_defs()) e(k, d) where d ? 'rec'),
    'taken', (select coalesce(jsonb_object_agg(z.code, z.who), '{}') from (select distinct on (x.code) x.code, coalesce((select name from kv_villages where id = x.village_id), '?') who from kv_relics x where kv_relic_tier(x.code) >= 3 and x.village_id <> v.id union all select f.code, 'forja' from kv_forge f where kv_relic_tier(f.code) >= 3 and f.village_id <> v.id) z),
    'gems', (select jsonb_object_agg(k, kv_gem_fx(k)) from jsonb_object_keys(kv_relic_defs()) k where kv_gem_fx(k) is not null),
    'plus', (select coalesce(jsonb_object_agg(x.id, kv_forge_plus_cost(x.code, x.plus)), '{}') from kv_relics x where x.village_id = v.id and x.plus < 5 and kv_relic_defs()->x.code->>'kind' in ('arma', 'amuleto')));
end $$;
select pg_temp.troca('kv_relic_merge(bigint[])', $q$if x.resident_id is not null or x.placed then$q$, $q$if x.plus > 0 or x.gem is not null then raise exception 'Uma dessas já foi reforçada. Escolha outra.'; end if; if x.resident_id is not null or x.placed then$q$);
select pg_temp.troca('kv_minute()', $q$  begin perform kv_push_tick();$q$, $q$  begin perform kv_forge_tick(); exception when others then raise warning 'forja: %', sqlerrm; end;
  begin perform kv_push_tick();$q$);
select pg_temp.troca('kv_push_kind(text,text)', $q$when k in ('exame', 'temporada') then 'exame'$q$, $q$when k = 'forja' and t like 'Saiu da forja%' then 'missao' when k in ('exame', 'temporada') then 'exame'$q$);
revoke all on function kv_gem_fx(text), kv_forge_speed(uuid), kv_forge_kind(bigint,text,bigint), kv_forge_tick() from public, anon, authenticated;
revoke all on function kv_forge_start(text,bigint), kv_forge_cancel(bigint), kv_forge_plus(bigint), kv_forge_gem(bigint,bigint), kv_frag_up(int,int), kv_forja() from public, anon;
grant execute on function kv_forge_start(text,bigint), kv_forge_cancel(bigint), kv_forge_plus(bigint), kv_forge_gem(bigint,bigint), kv_frag_up(int,int), kv_forja() to authenticated;
