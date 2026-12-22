-- KageVillage rodada 3: produção 3x, clãs fortes raros, novas construções, descanso após missões,
-- várias equipes em missões diferentes, vilas NPC no mercado e perfil do jogador.

insert into kv_config(key, value, note) values
  ('prod_mult', 3, 'multiplicador geral de produção (recursos e impostos)'),
  ('rest_factor', 0.3, 'descanso após missão = duração × fator × 60 / (20 + média de RES, VEL e CHK)')
on conflict (key) do update set value = excluded.value, note = excluded.note;

-- Raridade dos clãs (peso no sorteio: maior = mais comum)
alter table kv_clans add column if not exists rarity numeric not null default 6;
update kv_clans set rarity = case name when 'Uchiha' then 1 when 'Senju' then 1 when 'Hyuuga' then 2 when 'Uzumaki' then 2 when 'Kaguya' then 3
  when 'Hatake' then 4 when 'Sarutobi' then 5 when 'Nara' then 8 else 10 end;

create or replace function kv_random_clan(p_kekkei boolean default false, p_flat numeric default 1) returns int language sql volatile as $$
  select id from kv_clans where (not p_kekkei or kekkei is not null)
  order by -ln(1 - random()) / power(rarity, p_flat) limit 1
$$;

alter table kv_residents add column if not exists rest_until timestamptz;

CREATE OR REPLACE FUNCTION public.kv_process(p_village uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v kv_villages; h numeric; d numeric; jobs jsonb := kv_jobs();
  r kv_residents; m kv_missions; md jsonb; x record;
  pop int; adults int; houses int; cap int; police int; temple int; farm int; medics int;
  food_need numeric; prod_food numeric := 0; prod_wood numeric := 0; prod_stone numeric := 0; prod_reg numeric := 0; prod_arms numeric := 0;
  j jsonb; attrv numeric; amount numeric; mult numeric; region_mult numeric := 1;
  target numeric; tax_eff numeric; housing_eff numeric; security_eff numeric; food_eff numeric; legend_eff numeric;
  appr numeric; wsum numeric; asum numeric;
  pw numeric; chance numeric; ok boolean; casualty text; names text; it text; q numeric; xpm numeric;
  p_birth numeric; country_food numeric := 1; country_mine numeric := 1; country_fish numeric := 1;
  leaders bigint[]; minr int; iron numeric; early numeric; nb int; arrived int := 0; k int;
  b_serraria int; b_pedreira int; b_celeiro int; b_banco int; b_cha int; b_fonte int; b_biblio int; b_treino int; rest_mult numeric;
begin
  select * into v from kv_villages where id = p_village for update;
  if v.id is null or v.status <> 'ativa' then return; end if;
  h := extract(epoch from (now() - v.last_tick)) / 3600.0;
  if h < 0.003 then return; end if;
  h := least(h, 24 * 14); d := h / 24.0;
  country_food := case v.country when 'fogo' then 1.1 when 'vento' then 0.8 when 'terra' then 0.9 else 1 end;
  country_mine := case v.country when 'terra' then 1.1 else 1 end;
  country_fish := case v.country when 'agua' then 1.1 else 1 end;
  if v.alliance_id is not null then
    region_mult := 1 + least(0.2, 0.02 * (select count(*) from kv_regions where owner_alliance = v.alliance_id));
  end if;
  if kv_legend_bonus(v.id, 'producao') then region_mult := region_mult * 1.15; end if;
  early := kv_early(v.created_at); region_mult := region_mult * early * kv_cfg('prod_mult');
  b_serraria := kv_bld(v.id, 'serraria'); b_pedreira := kv_bld(v.id, 'pedreira'); b_celeiro := kv_bld(v.id, 'celeiro');
  b_banco := kv_bld(v.id, 'banco'); b_cha := kv_bld(v.id, 'casa_cha'); b_fonte := kv_bld(v.id, 'fonte_termal');
  b_biblio := kv_bld(v.id, 'biblioteca'); b_treino := kv_bld(v.id, 'campo_treino');
  rest_mult := greatest(0.3, 1 - 0.12 * b_treino - 0.08 * b_fonte);

  -- 1. Construções
  for x in select * from kv_buildings where village_id = v.id and building_until is not null and building_until <= now() loop
    update kv_buildings set level = level + 1, building_until = null where village_id = v.id and kind = x.kind;
    perform kv_log_add(v.id, 'construcao', format('Construção concluída: %s nível %s.', x.kind, x.level + 1));
    if x.kind = 'torre' then
      update kv_villages set kage_level = greatest(kage_level, x.level + 1) where id = v.id;
      if x.level + 1 >= 4 then perform kv_feed_add('vila', format('%s agora é uma %s.', v.name,
        (array['Acampamento','Aldeia','Vila','Vila oculta','Grande vila','Nação ninja'])[x.level + 1]), v.id); end if;
    end if;
  end loop;

  -- 2. Missões
  xpm := 1 + 0.25 * kv_bld(v.id, 'dojo');
  for m in select * from kv_missions where village_id = v.id and not done and ends_at <= now() loop
    md := kv_mission_defs() -> m.code;
    select coalesce(sum(kv_power(y)), 0), string_agg(y.name, ', ') into pw, names from kv_residents y where y.id = any(m.ninja_ids) and y.status = 'morador';
    pw := pw * kv_gear(v.id) * case when v.country = 'raio' then 1.1 else 1 end;
    chance := kv_clamp(pw / (md->>'diff')::numeric * 0.75 * case when kv_legend_bonus(v.id, 'missao') then 1.15 else 1 end * (1 + 0.05 * b_biblio), 0.05, 0.97);
    ok := random() < chance; casualty := null;
    if ok then
      update kv_villages set ryo = ryo + (md->>'ryo')::numeric, food = food + coalesce((md->>'food')::numeric, 0),
        wood = wood + coalesce((md->>'wood')::numeric, 0), stone = stone + coalesce((md->>'stone')::numeric, 0),
        prestige = prestige + coalesce((md->>'prestige')::int, 1) where id = v.id;
      for it, q in select key, value::numeric from jsonb_each_text(coalesce(md->'items', '{}')) loop perform kv_give(v.id, it, q); end loop;
      update kv_residents set xp = xp + ((md->>'xp')::int * xpm)::int, mood = mood + 2 where id = any(m.ninja_ids);
      -- pergaminho de convocação: raro, mais comum nas missões difíceis
      if random() < least(0.6, 0.06 + (md->>'diff')::numeric / 2000.0) then
        update kv_villages set scrolls = scrolls + 1 where id = v.id;
        perform kv_log_add(v.id, 'pergaminho', format('Os ninjas da missão "%s" trouxeram um Pergaminho de convocação!', md->>'name'));
      end if;
    else
      update kv_residents set xp = xp + ((md->>'xp')::int * xpm / 3)::int where id = any(m.ninja_ids);
      for r in select * from kv_residents where id = any(m.ninja_ids) and status = 'morador' loop
        if random() < (md->>'risk')::numeric * (case when r.kekkei = 'Controle de Sombras' then 0.5 else 1 end) then
          perform kv_lose_resident(r, 'morto', 'missão: ' || (md->>'name'));
          update kv_residents set mood = mood - 2 where village_id = v.id and status = 'morador';
          casualty := coalesce(casualty || ', ', '') || r.name || ' morreu';
          perform kv_log_add(v.id, 'morte', format('%s morreu na missão "%s". A família está de luto.', r.name, md->>'name'));
        elsif random() < 0.5 then
          update kv_residents set injured_until = now() + make_interval(hours => ((case when kv_bld(v.id,'hospital') > 0 then 12 else 24 end + floor(random()*24))
            / case when kv_legend_bonus(v.id, 'cura') then 2 else 1 end)::int) where id = r.id;
          casualty := coalesce(casualty || ', ', '') || r.name || ' ferido';
        end if;
      end loop;
    end if;
    -- descanso: quanto melhores RES, VEL e CHK, mais rápido o ninja se recupera
    update kv_residents set busy_until = null,
      rest_until = m.ends_at + make_interval(secs => (60 * least(180, greatest(2, (md->>'minutes')::numeric * kv_cfg('rest_factor')
        * 60 / (20 + (def + speed + chakra) / 3.0))) * rest_mult / early)::int)
    where id = any(m.ninja_ids) and status = 'morador';
    -- Chunin só pelo Exame; Jounin com 1500 XP; ANBU com 5000 XP
    update kv_residents set rank = case when rank >= 1 and xp >= 5000 then greatest(rank, 3) when rank >= 1 and xp >= 1500 then greatest(rank, 2) else rank end
      where id = any(m.ninja_ids) and status = 'morador';
    update kv_missions set done = true, result = jsonb_build_object('ok', ok, 'chance', round(chance*100), 'casualty', casualty) where id = m.id;
    perform kv_log_add(v.id, 'missao', format('%s "%s" (%s): %s', case when ok then 'Missão concluída' else 'Missão falhou' end,
      md->>'name', names, case when ok then '+' || (md->>'ryo') || ' ryō' else coalesce(casualty, 'voltaram de mãos vazias') end));
  end loop;

  -- 3. Expedições e ataques que chegaram
  for x in select id from kv_expeditions where village_id = v.id and not done and ends_at <= now() loop perform kv_resolve_expedition(x.id); end loop;
  for x in select id from kv_attacks where not resolved and arrives_at <= now() and (attacker = v.id or defender = v.id) loop perform kv_resolve_attack(x.id); end loop;

  -- 4. Envelhecimento e morte natural
  for r in select * from kv_residents where village_id = v.id and status = 'morador' and kv_age(born_at) >= lifespan loop
    perform kv_lose_resident(r, 'morto', 'velhice');
    perform kv_log_add(v.id, 'morte', format('%s morreu de velhice aos %s anos.', r.name, r.lifespan));
  end loop;

  -- 5. Nascimentos
  for r in select * from kv_residents where village_id = v.id and status = 'morador' and pregnant_until is not null and pregnant_until <= now() loop
    perform kv_birth(r);
  end loop;
  p_birth := 1 - power(1 - kv_cfg('birth_chance_year'), d);
  update kv_residents f set pregnant_until = now() + make_interval(secs => (kv_cfg('gestation_days') * 86400)::int)
  where f.village_id = v.id and f.status = 'morador' and f.sex = 'F' and f.pregnant_until is null
    and f.spouse_id is not null and f.children < kv_cfg('max_children')
    and kv_age(f.born_at) between kv_cfg('fertile_min') and kv_cfg('fertile_max')
    and exists (select 1 from kv_residents s where s.id = f.spouse_id and s.status = 'morador' and s.village_id = f.village_id)
    and random() < p_birth;

  -- 6. Cura: cada médico acelera a recuperação em 25%
  select count(*) into medics from kv_residents where village_id = v.id and status = 'morador' and job = 'medico';
  if b_fonte > 0 then
    update kv_residents set injured_until = injured_until - make_interval(secs => (h * 3600 * 0.25 * b_fonte)::int)
    where village_id = v.id and status = 'morador' and injured_until > now();
  end if;
  if medics > 0 then
    update kv_residents set injured_until = injured_until - make_interval(secs => (h * 3600 * 0.25 * least(medics, 4))::int)
    where village_id = v.id and status = 'morador' and injured_until > now();
  end if;

  -- 7. Produção
  select count(*), count(*) filter (where kv_age(born_at) >= kv_cfg('adult_age')) into pop, adults
    from kv_residents where village_id = v.id and status = 'morador';
  farm := kv_bld(v.id, 'fazenda');
  for r in select * from kv_residents where village_id = v.id and status = 'morador' and role = 'civil' and job is not null
      and kv_age(born_at) >= kv_cfg('adult_age') and (injured_until is null or injured_until < now()) loop
    j := jobs -> r.job;
    if j ->> 'res' is null then continue; end if;
    execute format('select ($1).%I', j->>'attr') into attrv using r;
    mult := (1 + attrv / 100.0) * (0.7 + 0.6 * r.happiness / 100.0) * region_mult
      * case when 'preguicoso' = any(r.traits) then 0.7 else 1 end
      * case when 'prodigio' = any(r.traits) then 1.1 else 1 end
      * case when v.approval < 40 then 0.9 else 1 end;
    amount := (j->>'base')::numeric * mult * d;
    if r.job = 'agricultor' then prod_food := prod_food + amount * country_food * (1 + 0.2 * farm) * (1 + 0.15 * b_celeiro);
    elsif r.job = 'pescador' then prod_food := prod_food + amount * country_fish * (1 + 0.15 * b_celeiro);
    elsif r.job = 'lenhador' then prod_wood := prod_wood + amount * case when v.country = 'agua' then 0.8 else 1 end * (1 + 0.2 * b_serraria);
    elsif r.job = 'mineiro' then prod_stone := prod_stone + amount * country_mine * (1 + 0.2 * b_pedreira);
    elsif r.job = 'coletor' then prod_reg := prod_reg + amount;
    elsif r.job = 'ferreiro' then prod_arms := prod_arms + amount * (1 + 0.25 * (kv_bld(v.id, 'ferraria') - 1));
    end if;
  end loop;
  food_need := (adults + (pop - adults) * 0.5) * kv_cfg('food_per_resident') * d;
  update kv_villages set food = greatest(0, food + prod_food - food_need), wood = wood + prod_wood, stone = stone + prod_stone,
    ryo = ryo + adults * kv_cfg('income_per_adult') * early * kv_cfg('prod_mult') * (1 + 0.15 * b_banco) * d * tax / 100.0
  where id = v.id;
  if prod_reg > 0 then perform kv_give(v.id, kv_regional(v.country), prod_reg); end if;
  if prod_arms > 0 then   -- cada arma gasta 1 ferro
    iron := kv_has(v.id, 'ferro'); prod_arms := least(prod_arms, iron);
    if prod_arms > 0 then perform kv_give(v.id, 'ferro', -prod_arms); perform kv_give(v.id, 'armas', prod_arms); end if;
  end if;
  select * into v from kv_villages where id = v.id;
  if v.food <= 0 and food_need > prod_food then
    if v.starving_since is null then update kv_villages set starving_since = now() where id = v.id; v.starving_since := now(); end if;
  elsif v.starving_since is not null then
    update kv_villages set starving_since = null where id = v.id; v.starving_since := null;
  end if;

  -- 8. Felicidade
  houses := kv_bld(v.id, 'casa');
  cap := houses * kv_cfg('house_capacity')::int;
  select count(*) into police from kv_residents where village_id = v.id and status = 'morador' and role = 'civil' and job = 'policial' and kv_age(born_at) >= kv_cfg('adult_age');
  temple := kv_bld(v.id, 'templo');
  food_eff := case when v.starving_since is null then 10 else -3 * greatest(1, ceil(extract(epoch from now() - v.starving_since) / 86400.0)) end;
  housing_eff := case when pop > cap then -10 else 5 end;
  security_eff := case when v.invaded_at > now() - interval '3 days' then -20
    when pop < 15 then 5 when police >= ceil(pop / 50.0) then 10 else -5 end;
  tax_eff := case when v.tax = 0 then 10 when v.tax <= 20 then 0 else -5 * ceil((v.tax - 20) / 10.0) end;
  legend_eff := case when exists (select 1 from kv_residents where village_id = v.id and status = 'morador' and is_legend) then 10 else 0 end;
  target := 45 + food_eff + housing_eff + security_eff + tax_eff + temple * 5 + b_cha * 4 + legend_eff;
  update kv_residents set
    mood = mood * power(0.5, d / 2.0),
    happiness = kv_clamp(happiness + (kv_clamp(target + mood
        + case when 'leal' = any(traits) then 3 else 0 end
        + case when 'ambicioso' = any(traits) and not is_kage and role = 'civil' then -5 else 0 end
        + case when is_kage then 10 else 0 end, 0, 100) - happiness) * least(1, d * 2), 0, 100)
  where village_id = v.id and status = 'morador';

  -- 9. Aprovação
  select array_agg(id) into leaders from (
    select distinct on (clan_id) id from kv_residents
    where village_id = v.id and status = 'morador' and clan_id is not null and kv_age(born_at) >= kv_cfg('adult_age')
    order by clan_id, born_at) l;
  select sum(happiness * case when id = any(coalesce(leaders, '{}')) then 3 else 1 end), sum(case when id = any(coalesce(leaders, '{}')) then 3 else 1 end)
    into asum, wsum from kv_residents where village_id = v.id and status = 'morador' and kv_age(born_at) >= 6;
  appr := coalesce(asum / nullif(wsum, 0), v.approval);
  if kv_legend_bonus(v.id, 'aprovacao') then appr := greatest(appr, 30); end if;
  update kv_villages set approval = round(appr, 2), last_tick = now(),
    low_since = case when appr < kv_cfg('coup_threshold') then coalesce(low_since, now()) else null end
  where id = v.id returning * into v;

  -- 10. Lendários infelizes desertam (mesmo sendo leais)
  for r in select * from kv_residents where village_id = v.id and status = 'morador' and is_legend and happiness < 20 loop
    perform kv_lose_resident(r, 'desertor', 'infeliz');
    perform kv_log_add(v.id, 'desercao', format('%s, infeliz, abandonou a vila.', r.name));
  end loop;

  -- 11. Deserção abaixo de 25%
  if v.approval < 25 then
    for r in select * from kv_residents where village_id = v.id and status = 'morador' and 'ambicioso' = any(traits)
        and not ('leal' = any(traits)) and not is_kage and random() < 1 - power(0.7, d) loop
      perform kv_lose_resident(r, 'desertor', 'baixa aprovação');
      select * into r from kv_residents where village_id = v.id and status = 'morador' and not is_kage
        and (id = r.spouse_id or father_id = r.id or mother_id = r.id) limit 1;
      if r.id is not null then perform kv_lose_resident(r, 'desertor', 'seguiu um parente'); end if;
      perform kv_log_add(v.id, 'desercao', 'Um morador ambicioso desertou da vila, levando um parente junto.');
    end loop;
  end if;

  -- 12. Golpe
  if v.low_since is not null and now() - v.low_since >= make_interval(days => kv_cfg('coup_days')::int) then
    update kv_villages set status = 'deposta', ended_at = now() where id = v.id;
    update kv_regions set kind = 'ruina_vila', name = 'Ruínas de ' || v.name where id = v.region_id;
    for r in select * from kv_residents where village_id = v.id and status = 'morador' and is_legend loop
      perform kv_release_legend(r.id, 'ficou sem vila depois do golpe');
      update kv_residents set status = 'desertor', is_legend = false where id = r.id;
    end loop;
    update kv_villages set alliance_id = null where id = v.id;
    update kv_alliances al set leader = (select x.id from kv_villages x where x.alliance_id = al.id and x.status = 'ativa' order by x.prestige desc limit 1) where al.leader = v.id;
    update kv_orders set open = false where village_id = v.id and open;
    update kv_routes set status = 'encerrada' where (a = v.id or b = v.id) and status <> 'encerrada';
    perform kv_log_add(v.id, 'golpe', 'O povo se revoltou. O Kage foi deposto e a vila caiu.');
    perform kv_feed_add('golpe', format('Golpe de Estado em %s! O Kage de %s foi deposto.', v.name, kv_username(v.id)), v.id);
    return;
  end if;

  -- 13. Viajantes: chegam em levas de 2 a 5; no começo a cada 5 min, depois cada vez mais espaçado
  while v.next_traveler_at <= now() loop
    nb := kv_cfg('traveler_batch_min')::int + floor(random() * (kv_cfg('traveler_batch_max') - kv_cfg('traveler_batch_min') + 1))::int;
    for k in 1..nb loop
      exit when (select count(*) from kv_residents where village_id = v.id and status = 'viajante') >= kv_cfg('traveler_queue');
      perform kv_new_stranger(v.id, 'viajante', 16 + floor(random() * 22),
        case when random() < 0.45 then kv_random_clan() else null end);
      arrived := arrived + 1;
    end loop;
    v.next_traveler_at := v.next_traveler_at + make_interval(secs => kv_traveler_secs(v.created_at));
    if v.next_traveler_at < now() - interval '1 day' then v.next_traveler_at := now(); end if;
  end loop;
  update kv_villages set next_traveler_at = v.next_traveler_at where id = v.id;
  if arrived > 0 then
    perform kv_log_add(v.id, 'viajantes', case when arrived = 1 then 'Um viajante chegou à entrada da vila.' else format('Chegaram %s viajantes à entrada da vila.', arrived) end);
  end if;

  -- 14. Conselho: pedidos novos uma vez por dia
  if v.council_at < now() - interval '1 day' then
    perform kv_council_gen(v.id);
    update kv_villages set council_at = now() where id = v.id;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.kv_production()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v kv_villages := kv_require_village(); region_mult numeric := 1;
begin
  if v.alliance_id is not null then
    region_mult := 1 + least(0.2, 0.02 * (select count(*) from kv_regions where owner_alliance = v.alliance_id));
  end if;
  if kv_legend_bonus(v.id, 'producao') then region_mult := region_mult * 1.15; end if;
  region_mult := region_mult * kv_early(v.created_at) * kv_cfg('prod_mult');
  return jsonb_build_object(
    'region_mult', region_mult,
    'approval_mult', case when v.approval < 40 then 0.9 else 1 end,
    'country_food', case v.country when 'fogo' then 1.1 when 'vento' then 0.8 when 'terra' then 0.9 else 1 end,
    'country_fish', case v.country when 'agua' then 1.1 else 1 end,
    'country_wood', case when v.country = 'agua' then 0.8 else 1 end,
    'country_mine', case v.country when 'terra' then 1.1 else 1 end,
    'farm', kv_bld(v.id, 'fazenda'), 'ferraria', kv_bld(v.id, 'ferraria'),
    'regional', kv_regional(v.country),
    'adult_age', kv_cfg('adult_age'), 'food_per_resident', kv_cfg('food_per_resident'), 'income_per_adult', kv_cfg('income_per_adult') * kv_early(v.created_at) * kv_cfg('prod_mult') * (1 + 0.15 * kv_bld(v.id, 'banco')),
    'serraria', kv_bld(v.id, 'serraria'), 'pedreira', kv_bld(v.id, 'pedreira'), 'celeiro', kv_bld(v.id, 'celeiro'), 'prod_mult', kv_cfg('prod_mult'), 'early', kv_early(v.created_at),
    'alliance_bonus', region_mult);
end $function$;

CREATE OR REPLACE FUNCTION public.kv_resolve_expedition(p_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  e kv_expeditions; v kv_villages; reg kv_regions; rd jsonb; danger int; g_int numeric; g_spd numeric; g_fight numeric; n int;
  chance numeric; ok boolean; loot jsonb := '{}'; it text; q numeric; mult numeric; r kv_residents; fates jsonb := '[]';
  refugee bigint; refname text; clue text; ev record;
begin
  select * into e from kv_expeditions where id = p_id and not done for update skip locked;
  if e.id is null then return; end if;
  select * into v from kv_villages where id = e.village_id;
  select * into reg from kv_regions where id = e.region_id;
  rd := kv_region_defs() -> reg.kind; danger := coalesce((rd->>'danger')::int, 1);
  select avg(intel), avg(speed), avg((atk + def) / 2.0), count(*) into g_int, g_spd, g_fight, n
    from kv_residents where id = any(e.ninja_ids) and status = 'morador';
  chance := kv_clamp((g_int * 0.5 + g_spd * 0.25 + g_fight * 0.25) * (1 + 0.1 * (n - 1)) / (20 + danger * 12)
    * case when kv_legend_bonus(v.id, 'expedicao') then 1.25 else 1 end * (1 + 0.08 * kv_bld(v.id, 'torre_vigia')), 0.1, 0.95);
  ok := random() < chance;
  mult := e.hours / 2.0;   -- 2h = 1×, 8h = 4×, 24h = 12×
  if ok then
    for it in select jsonb_array_elements_text(rd->'loot') loop
      if random() < 0.7 then
        q := case kv_item_defs()->it->>'kind' when 'raro' then greatest(1, floor(random() * mult / 3)) else
             ceil((5 + random() * 15) * mult * case when it = 'ryo' then 20 when it in ('food','wood','stone') then 3 else 1 end) end;
        if q > 0 then perform kv_give(v.id, it, q); loot := loot || jsonb_build_object(it, q); end if;
      end if;
    end loop;
    it := kv_regional(reg.country);
    q := ceil(random() * 4 * mult); perform kv_give(v.id, it, q); loot := loot || jsonb_build_object(it, coalesce((loot->>it)::numeric, 0) + q);
    -- refugiado ou órfão (às vezes um personagem do anime)
    if random() < least(0.8, 0.15 * mult + 0.1) then
      refugee := kv_new_stranger(v.id, 'viajante', 8 + floor(random()*25));
      select name into refname from kv_residents where id = refugee;
    end if;
    -- pista de lendário
    if random() < 0.15 * mult then
      select k.name, l.next_event_at into ev from kv_legends l join kv_characters k on k.id = l.char_id where l.status = 'disponivel' order by l.next_event_at, random() limit 1;
      if ev.name is not null then clue := format('Rumores dizem que %s vai aparecer em breve.', ev.name); end if;
    end if;
    update kv_residents set xp = xp + (20 * mult)::int, mood = mood + 2 where id = any(e.ninja_ids);
    -- pergaminho de convocação: raro (2h ≈ 15%, 8h ≈ 45%, 24h quase certo e às vezes 2)
    q := floor(random() + least(1.3, 0.08 + 0.07 * mult + danger * 0.02));
    if q > 0 then update kv_villages set scrolls = scrolls + q where id = v.id; loot := loot || jsonb_build_object('scrolls', q); end if;
    update kv_villages set prestige = prestige + danger where id = v.id;
  end if;
  -- perigos
  for r in select * from kv_residents where id = any(e.ninja_ids) and status = 'morador' loop
    if random() < (case when ok then 0.08 else 0.35 end) * danger / 2.0 then
      if rd->>'fail' = 'morte' and random() < 0.4 or rd->>'fail' = 'ferido_grave' and random() < 0.15 then
        perform kv_lose_resident(r, 'morto', 'expedição: ' || reg.name);
        perform kv_log_add(v.id, 'morte', format('%s morreu na expedição a %s.', r.name, reg.name));
        fates := fates || jsonb_build_object('name', r.name, 'fate', 'morto');
      elsif rd->>'fail' = 'captura' and random() < 0.5 then
        perform kv_lose_resident(r, 'capturado', 'capturado na fronteira');
        perform kv_log_add(v.id, 'guerra', format('%s foi capturado por uma patrulha na fronteira.', r.name));
        fates := fates || jsonb_build_object('name', r.name, 'fate', 'capturado');
      else
        update kv_residents set injured_until = now() + make_interval(hours => case when rd->>'fail' = 'ferido_grave' then 48 else 18 end
          / case when kv_legend_bonus(v.id, 'cura') or kv_bld(v.id, 'hospital') > 0 then 2 else 1 end) where id = r.id;
        fates := fates || jsonb_build_object('name', r.name, 'fate', 'ferido');
      end if;
    end if;
  end loop;
  update kv_residents set busy_until = null where id = any(e.ninja_ids);
  update kv_expeditions set done = true, result = jsonb_build_object('ok', ok, 'chance', round(chance * 100), 'loot', loot,
    'refugee', refname, 'clue', clue, 'fates', fates, 'peril', rd->>'peril') where id = e.id;
  perform kv_log_add(v.id, 'expedicao', format('Expedição a %s %s%s%s', reg.name, case when ok then 'voltou com espólios' else 'fracassou' end,
    case when refname is not null then '. Trouxe ' || refname || ' (na entrada da vila)' else '' end,
    case when clue is not null then '. ' || clue else '.' end));
end $function$;

CREATE OR REPLACE FUNCTION public.kv_send_mission(p_code text, p_ninjas bigint[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v kv_villages := kv_require_village(); md jsonb := kv_mission_defs() -> p_code; mins numeric; spd numeric;
begin
  perform kv_process(v.id);
  if md is null then raise exception 'Missão inválida.'; end if;
  if exists (select 1 from kv_missions where village_id = v.id and code = p_code and not done) then
    raise exception 'Já tem uma equipe nessa missão. Escolha outra missão para mandar mais uma equipe.';
  end if;
  perform kv_need_torre(v.id, (md->>'torre')::int, 'Missões rank ' || (md->>'rank'));
  if md->>'rank' <> 'D' and exists (select 1 from kv_residents where id = any(p_ninjas) and kv_age(born_at) < 16) then
    raise exception 'Só missões rank D aceitam crianças.';
  end if;
  select avg(speed) into spd from kv_residents where id = any(p_ninjas);
  mins := (md->>'minutes')::numeric * (1.15 - coalesce(spd, 0) / 200.0) * case when v.country = 'vento' then 0.9 else 1 end;
  mins := mins / kv_early(v.created_at);
  if p_code = 'd_gato' then mins := (md->>'minutes')::numeric; end if;
  perform kv_take_ninjas(v.id, p_ninjas, 1, 4, now() + make_interval(secs => (mins * 60)::int), (md->>'min_rank')::int);
  insert into kv_missions(village_id, code, ninja_ids, ends_at) values (v.id, p_code, p_ninjas, now() + make_interval(secs => (mins * 60)::int));
end $function$;

CREATE OR REPLACE FUNCTION public.kv_take_ninjas(v uuid, p_ids bigint[], p_min integer, p_max integer, p_until timestamp with time zone, p_min_rank integer DEFAULT 0, p_min_age integer DEFAULT 12)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare n int := coalesce(array_length(p_ids, 1), 0);
begin
  if n < p_min or n > p_max then raise exception 'Escolha de % a % ninjas.', p_min, p_max; end if;
  if (select count(distinct id) from kv_residents where id = any(p_ids) and village_id = v and status = 'morador' and role = 'ninja'
      and kv_age(born_at) >= p_min_age and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now())
      and (rest_until is null or rest_until < now())) <> n then
    raise exception 'Algum ninja escolhido está ocupado, descansando, ferido, é jovem demais ou não está disponível.';
  end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and rank < p_min_rank) then
    raise exception 'Essa missão exige patente %.', kv_rank_name(p_min_rank);
  end if;
  update kv_residents set busy_until = p_until where id = any(p_ids);
end $function$;

CREATE OR REPLACE FUNCTION public.kv_found(p_name text, p_country text, p_kage_name text, p_kage_sex text, p_survivor bigint DEFAULT NULL::bigint, p_invite text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v uuid; old kv_residents; kid bigint; clan int; rid int; prev kv_villages; inviter uuid;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if exists (select 1 from kv_villages where owner = auth.uid() and status = 'ativa') then raise exception 'Você já tem uma vila ativa.'; end if;
  if length(trim(coalesce(p_name,''))) not between 3 and 24 then raise exception 'O nome da vila precisa ter de 3 a 24 letras.'; end if;
  if length(trim(coalesce(p_kage_name,''))) not between 2 and 16 then raise exception 'O nome do Kage precisa ter de 2 a 16 letras.'; end if;
  if p_country not in ('fogo','vento','agua','terra','raio') then raise exception 'País inválido.'; end if;
  if exists (select 1 from kv_villages where lower(name) = lower(trim(p_name)) and status = 'ativa') then raise exception 'Já existe uma vila com esse nome.'; end if;
  select id into rid from kv_regions where country = p_country and kind = 'campo' and village_id is null order by random() limit 1 for update skip locked;
  if rid is null then select id into rid from kv_regions where country = p_country and village_id is null and kind in ('floresta','montanha') order by random() limit 1 for update skip locked; end if;
  if rid is null then raise exception 'Esse país está cheio. Escolha outro.'; end if;
  select * into prev from kv_villages where owner = auth.uid() and status = 'deposta' order by ended_at desc limit 1;

  insert into kv_villages(owner, name, country, food, wood, stone, ryo, approval, tax, region_id, protected_until, kage_level)
  values (auth.uid(), trim(p_name), p_country, kv_cfg('start_food'), kv_cfg('start_wood'), kv_cfg('start_stone'), kv_cfg('start_ryo'),
    kv_cfg('start_approval'), kv_cfg('tax_default'), rid, now() + make_interval(days => kv_cfg('beginner_days')::int), coalesce(prev.kage_level, 1))
  returning id into v;
  update kv_regions set kind = 'vila', village_id = v, name = trim(p_name) where id = rid;
  update kv_villages set scrolls = kv_cfg('start_scrolls')::int, next_traveler_at = now() + interval '1 minute' where id = v;
  insert into kv_buildings(village_id, kind, level) values (v, 'torre', 1), (v, 'casa', 2);

  kid := kv_new_stranger(v, 'morador', 24, null, case when p_kage_sex = 'F' then 'F' else 'M' end);
  update kv_residents set name = trim(p_kage_name), is_kage = true, role = 'ninja', rank = 1, xp = 400, char_id = null, image = null,
    atk = atk + 8, intel = intel + 8, charisma = charisma + 10, defender = true where id = kid;

  if p_survivor is not null then
    select * into old from kv_residents r where r.id = p_survivor and r.status = 'morador' and r.village_id = prev.id;
    if old.id is null then raise exception 'Esse sobrevivente não está disponível.'; end if;
    update kv_residents set village_id = v, spouse_id = null, busy_until = null, pregnant_until = null, mood = 0, happiness = 60 where id = old.id;
    update kv_residents set spouse_id = null where spouse_id = old.id;
    perform kv_log_add(v, 'chegada', format('%s sobreviveu à queda da vila antiga e veio junto.', old.name));
  end if;

  clan := kv_random_clan(true);
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*6), clan, 'M');
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*6), case when random() < 0.5 then kv_random_clan() else null end, 'F');
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*12), null, null);
  update kv_residents set role = 'civil' where village_id = v and not is_kage;

  perform kv_log_add(v, 'fundacao', format('A vila %s foi fundada no %s. Você é o Kage.', trim(p_name),
    case p_country when 'fogo' then 'País do Fogo' when 'vento' then 'País do Vento' when 'agua' then 'País da Água' when 'terra' then 'País da Terra' else 'País do Raio' end));
  perform kv_feed_add('vila', format('%s fundou %s no %s.', kv_username(v), trim(p_name),
    case p_country when 'fogo' then 'País do Fogo' when 'vento' then 'País do Vento' when 'agua' then 'País da Água' when 'terra' then 'País da Terra' else 'País do Raio' end), v);
  -- convite: só na primeira vila da conta
  if nullif(trim(coalesce(p_invite, '')), '') is not null and prev.id is null then
    select owner into inviter from kv_invites where code = upper(trim(p_invite));
    if inviter is null then raise exception 'Código de convite não encontrado.'; end if;
    if inviter <> auth.uid() and not exists (select 1 from kv_referrals where referred = auth.uid()) then
      insert into kv_referrals(referred, inviter, village_id) values (auth.uid(), inviter, v);
      update kv_villages set scrolls = scrolls + 2, ryo = ryo + 500 where id = v;
      perform kv_log_add(v, 'pergaminho', 'Você entrou com um convite: +2 Pergaminhos de convocação e +500 ryō.');
      perform kv_invite_reward(inviter, trim(p_name));
    end if;
  end if;
  return jsonb_build_object('id', v);
end $function$;

CREATE OR REPLACE FUNCTION public.kv_summon()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v kv_villages := kv_require_village(); rid bigint; r kv_residents; roll numeric := random(); tier text;
begin
  if v.scrolls < 1 then raise exception 'Você não tem Pergaminhos de convocação. Eles vêm de missões e expedições.'; end if;
  update kv_villages set scrolls = scrolls - 1 where id = v.id;
  if roll < 0.35 then
    rid := kv_known_resident(v.id, 200); tier := 'conhecido';
  end if;
  if rid is null then
    rid := kv_new_stranger(v.id, 'morador', 16 + floor(random() * 14),
      kv_random_clan(random() < 0.5, 0.5), null);
    tier := case when roll > 0.9 then 'raro' else 'comum' end;
    update kv_residents set role = 'ninja', arrived_at = now(), char_id = null, image = null,
      atk = least(100, atk + case when tier = 'raro' then 32 else 20 end), def = least(100, def + case when tier = 'raro' then 32 else 20 end),
      chakra = least(100, chakra + case when tier = 'raro' then 32 else 20 end), intel = least(100, intel + case when tier = 'raro' then 32 else 20 end),
      speed = least(100, speed + case when tier = 'raro' then 32 else 20 end), charisma = least(100, charisma + case when tier = 'raro' then 32 else 20 end),
      traits = case when tier = 'raro' and not 'prodigio' = any(traits) then (array['prodigio'] || traits)[1:2] else traits end
    where id = rid;
  end if;
  select * into r from kv_residents where id = rid;
  perform kv_log_add(v.id, 'convocacao', format('Convocação! %s%s atendeu ao chamado e veio morar na vila.', r.name,
    coalesce(' do clã ' || (select name from kv_clans where id = r.clan_id), '')));
  return jsonb_build_object('id', r.id, 'name', r.name, 'image', r.image, 'sex', r.sex, 'tier', tier, 'power', round(kv_power(r)),
    'clan', (select name from kv_clans where id = r.clan_id), 'kekkei', r.kekkei, 'traits', r.traits,
    'attrs', jsonb_build_object('atk', r.atk, 'def', r.def, 'chakra', r.chakra, 'intel', r.intel, 'speed', r.speed, 'charisma', r.charisma));
end $function$;

CREATE OR REPLACE FUNCTION public.kv_state()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v kv_villages; last kv_villages;
begin
  select * into v from kv_villages where owner = auth.uid() and status = 'ativa';
  if v.id is null then
    select * into last from kv_villages where owner = auth.uid() order by created_at desc limit 1;
    return jsonb_build_object('village', null, 'fallen', case when last.id is null then null else jsonb_build_object(
      'id', last.id, 'name', last.name, 'ended_at', last.ended_at, 'created_at', last.created_at, 'record', last.record,
      'kage_level', last.kage_level, 'prestige', last.prestige,
      'generations', (select max(generation) from kv_residents where village_id = last.id),
      'population', (select count(*) from kv_residents where village_id = last.id and status <> 'viajante'),
      'legends', (select coalesce(jsonb_agg(name), '[]') from kv_residents where village_id = last.id and is_legend),
      'survivors', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'clan', (select name from kv_clans where id = clan_id),
          'age', floor(kv_age(born_at)), 'power', round(kv_power(r)), 'image', image)), '[]')
        from kv_residents r where village_id = last.id and status = 'morador' and kv_age(born_at) >= 6)
    ) end);
  end if;
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  if v.status <> 'ativa' then return kv_state(); end if;
  return jsonb_build_object(
    'now', now(),
    'village', to_jsonb(v) || jsonb_build_object('region', (select to_jsonb(g) from kv_regions g where g.id = v.region_id),
       'alliance', (select jsonb_build_object('id', a.id, 'name', a.name, 'tag', a.tag) from kv_alliances a where a.id = v.alliance_id),
       'username', kv_username(v.id),
       'avatar', (select c.image from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = v.owner)),
    'buildings', (select coalesce(jsonb_object_agg(kind, jsonb_build_object('level', level, 'building_until', building_until)), '{}') from kv_buildings where village_id = v.id),
    'residents', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('age', round(kv_age(r.born_at), 2), 'power', round(kv_power(r)))
        order by r.is_kage desc, r.born_at), '[]') from kv_residents r where r.village_id = v.id and r.status in ('morador','viajante')),
    'dead', (select count(*) from kv_residents where village_id = v.id and status in ('morto','desertor','capturado')),
    'missions', (select coalesce(jsonb_agg(to_jsonb(m) order by m.id desc), '[]') from (select * from kv_missions where village_id = v.id order by id desc limit 15) m),
    'expeditions', (select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object('region', (select name from kv_regions where id = e.region_id)) order by e.id desc), '[]')
        from (select * from kv_expeditions where village_id = v.id order by id desc limit 12) e),
    'incoming', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'from', x.name, 'objective', a.objective, 'arrives_at', a.arrives_at, 'n', array_length(a.ninja_ids, 1))), '[]')
        from kv_attacks a join kv_villages x on x.id = a.attacker where a.defender = v.id and not a.resolved),
    'council', (select coalesce(jsonb_agg(to_jsonb(c) order by c.id), '[]') from kv_council c where c.village_id = v.id and not c.answered and c.expires_at > now()),
    'log', (select coalesce(jsonb_agg(to_jsonb(l) order by l.id desc), '[]') from (select * from kv_log where village_id = v.id order by id desc limit 40) l),
    'clans', (select jsonb_agg(to_jsonb(c) order by c.id) from kv_clans c),
    'config', (select jsonb_object_agg(key, value) from kv_config),
    'defs', jsonb_build_object('jobs', kv_jobs(), 'buildings', kv_build_defs(), 'missions', kv_mission_defs(), 'items', kv_item_defs(), 'regions', kv_region_defs())
  );
end $function$;

create or replace function kv_build_defs() returns jsonb language sql immutable as $$ select '{"casa": {"wood": 50, "stone": 0, "ryo": 0, "hours": 2, "max": 99, "torre": 1}, "fazenda": {"wood": 40, "stone": 20, "ryo": 50, "hours": 3, "max": 5, "torre": 1}, "templo": {"wood": 60, "stone": 60, "ryo": 150, "hours": 6, "max": 3, "torre": 1, "items": {"sal": 4}}, "torre": {"wood": 150, "stone": 150, "ryo": 400, "hours": 8, "max": 6, "torre": 0, "items": {"papel_selo": 4, "metal_condutor": 3}}, "academia": {"wood": 100, "stone": 60, "ryo": 200, "hours": 6, "max": 3, "torre": 2}, "ferraria": {"wood": 80, "stone": 120, "ryo": 250, "hours": 6, "max": 3, "torre": 2, "items": {"ferro": 10}}, "mercado": {"wood": 100, "stone": 50, "ryo": 300, "hours": 4, "max": 3, "torre": 2}, "hospital": {"wood": 80, "stone": 100, "ryo": 300, "hours": 8, "max": 3, "torre": 3, "items": {"ervas": 10}}, "delegacia": {"wood": 80, "stone": 80, "ryo": 250, "hours": 6, "max": 3, "torre": 3}, "dojo": {"wood": 120, "stone": 120, "ryo": 500, "hours": 10, "max": 3, "torre": 4, "items": {"seda": 8}}, "muralha": {"wood": 100, "stone": 250, "ryo": 300, "hours": 10, "max": 5, "torre": 4, "items": {"ferro": 15}}, "serraria": {"max": 5, "ryo": 150, "wood": 40, "stone": 80, "hours": 3, "torre": 1}, "pedreira": {"max": 5, "ryo": 150, "wood": 100, "stone": 30, "hours": 3, "torre": 1}, "celeiro": {"max": 5, "ryo": 120, "wood": 120, "stone": 40, "hours": 3, "torre": 1}, "casa_cha": {"max": 3, "ryo": 300, "wood": 120, "stone": 60, "hours": 5, "torre": 2, "items": {"ervas": 6}}, "campo_treino": {"max": 5, "ryo": 250, "wood": 150, "stone": 100, "hours": 5, "torre": 2}, "fonte_termal": {"max": 3, "ryo": 400, "wood": 80, "stone": 200, "hours": 6, "torre": 3, "items": {"sal": 6}}, "banco": {"max": 3, "ryo": 800, "wood": 100, "stone": 200, "hours": 8, "torre": 3, "items": {"ferro": 8}}, "biblioteca": {"max": 3, "ryo": 500, "wood": 200, "stone": 100, "hours": 8, "torre": 3, "items": {"papel_selo": 6}}, "torre_vigia": {"max": 3, "ryo": 300, "wood": 150, "stone": 150, "hours": 6, "torre": 3, "items": {"polvora": 5}}}'::jsonb $$;

-- Vilas NPC: produzem sempre, vendem caro e compram barato (para valer mais a pena negociar entre jogadores)
create table if not exists kv_npc_villages (id serial primary key, name text not null unique, land text not null,
  sells jsonb not null, buys text[] not null, stock jsonb not null default '{}', last_tick timestamptz not null default now());
alter table kv_npc_villages enable row level security;
insert into kv_npc_villages(name, land, sells, buys) values
  ('Vila do Arroz', 'som', '{"food":400,"seda":10}', '{ferro,armas,sal}'),
  ('Porto das Ondas', 'ondas', '{"sal":60,"food":200}', '{wood,stone,papel_selo}'),
  ('Vila da Cachoeira', 'cachoeira', '{"ervas":50,"wood":300}', '{polvora,metal_condutor,ferro}'),
  ('Vila da Chuva', 'chuva', '{"seda":40,"papel_selo":30}', '{food,ervas,armas}'),
  ('Vila da Grama', 'grama', '{"papel_selo":40,"stone":300}', '{sal,seda,wood}'),
  ('Forja do Ferro Negro', 'geada', '{"ferro":60,"metal_condutor":30,"polvora":30}', '{food,stone,ervas}'),
  ('Vila das Fontes Termais', 'termas', '{"armas":15,"ervas":20}', '{seda,pergaminho,metal_meteoro,cristal_chakra}')
on conflict (name) do nothing;
update kv_npc_villages set stock = (select jsonb_object_agg(key, value::numeric * 3) from jsonb_each_text(sells)) where stock = '{}';

-- estoque atual (cresce com o tempo até 3 dias de produção)
create or replace function kv_npc_stock(n kv_npc_villages, it text) returns numeric language sql stable as $$
  select case when n.sells ? it then floor(least((n.sells->>it)::numeric * 3,
    coalesce((n.stock->>it)::numeric, 0) + (n.sells->>it)::numeric * extract(epoch from now() - n.last_tick) / 86400.0)) else 0 end
$$;

create or replace function kv_npc_prices(v uuid, p_item text) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'buy', case when kv_item_defs()->p_item->>'kind' = 'raro' then null
      else round((kv_item_defs()->p_item->>'price')::numeric * case when exists (select 1 from kv_residents where village_id = v and status = 'morador' and job = 'comerciante') then 1.8 else 2.0 end, 2) end,
    'sell', round((kv_item_defs()->p_item->>'price')::numeric * case when exists (select 1 from kv_residents where village_id = v and status = 'morador' and job = 'comerciante') then 0.4 else 0.35 end, 2))
$$;

drop function if exists kv_npc(text, text, numeric);
create or replace function kv_npc(p_side text, p_item text, p_qty numeric, p_npc int default null) returns numeric
language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); pr jsonb; total numeric; n kv_npc_villages; have numeric; it text; ns jsonb := '{}';
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 2, 'O mercado');
  p_qty := floor(p_qty); if p_qty < 1 then raise exception 'Quantidade inválida.'; end if;
  if kv_item_defs()->p_item is null then raise exception 'Item inválido.'; end if;
  pr := kv_npc_prices(v.id, p_item);
  if p_side = 'compra' then
    if pr->>'buy' is null then raise exception 'As vilas NPC não vendem itens raros. Procure no livro de ofertas.'; end if;
    select * into n from kv_npc_villages x where (p_npc is null or x.id = p_npc) and x.sells ? p_item order by kv_npc_stock(x, p_item) desc limit 1 for update;
    if n.id is null then raise exception 'Nenhuma vila NPC vende esse item.'; end if;
    have := kv_npc_stock(n, p_item);
    if have < p_qty then raise exception '% só tem % em estoque agora. O estoque repõe com o tempo.', n.name, have; end if;
    total := ceil(p_qty * (pr->>'buy')::numeric);
    perform kv_take(v.id, 'ryo', total); perform kv_give(v.id, p_item, p_qty);
    for it in select jsonb_object_keys(n.sells) loop ns := ns || jsonb_build_object(it, kv_npc_stock(n, it) - case when it = p_item then p_qty else 0 end); end loop;
    update kv_npc_villages set stock = ns, last_tick = now() where id = n.id;
  else
    select * into n from kv_npc_villages x where (p_npc is null or x.id = p_npc) and p_item = any(x.buys) order by random() limit 1;
    if n.id is null then raise exception 'Nenhuma vila NPC compra esse item.'; end if;
    total := floor(p_qty * (pr->>'sell')::numeric);
    perform kv_take(v.id, p_item, p_qty); perform kv_give(v.id, 'ryo', total);
  end if;
  return total;
end $$;

create or replace function kv_market(p_item text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); base numeric := (kv_item_defs()->p_item->>'price')::numeric; pr jsonb;
begin
  if base is null then raise exception 'Item inválido.'; end if;
  pr := kv_npc_prices(v.id, p_item);
  return jsonb_build_object('item', p_item, 'fee', kv_fee(v.id), 'stock', kv_has(v.id, p_item), 'ryo', v.ryo,
    'npc_buy', pr->'buy', 'npc_sell', pr->'sell',
    'npcs', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'name', n.name, 'land', n.land,
        'stock', kv_npc_stock(n, p_item), 'max', coalesce((n.sells->>p_item)::numeric * 3, 0), 'sells', n.sells ? p_item, 'buys', p_item = any(n.buys)) order by n.sells ? p_item desc, n.name), '[]')
      from kv_npc_villages n where n.sells ? p_item or p_item = any(n.buys)),
    'sells', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'qty', o.qty - o.filled, 'price', o.price, 'village', x.name, 'mine', o.village_id = v.id) order by o.price, o.id), '[]')
      from kv_orders o join kv_villages x on x.id = o.village_id where o.open and o.item = p_item and o.side = 'venda'),
    'buys', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'qty', o.qty - o.filled, 'price', o.price, 'village', x.name, 'mine', o.village_id = v.id) order by o.price desc, o.id), '[]')
      from kv_orders o join kv_villages x on x.id = o.village_id where o.open and o.item = p_item and o.side = 'compra'),
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('qty', qty, 'price', price, 'at', at) order by id desc), '[]')
      from (select * from kv_deals where item = p_item order by id desc limit 10) d),
    'mine', (select coalesce(jsonb_agg(to_jsonb(o) order by o.id desc), '[]') from kv_orders o where o.village_id = v.id and o.open));
end $$;

-- Perfil do jogador
create table if not exists kv_profiles (owner uuid primary key, char_id int references kv_characters(id), updated_at timestamptz not null default now());
alter table kv_profiles enable row level security;

create or replace function kv_characters_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'image', k.image, 'legend', k.is_legend,
    'clan', (select name from kv_clans where id = k.clan_id)) order by k.favourites desc nulls last), '[]')
  from kv_characters k where k.image is not null
$$;

create or replace function kv_set_avatar(p_char int) returns void language plpgsql volatile security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not exists (select 1 from kv_characters where id = p_char) then raise exception 'Personagem não encontrado.'; end if;
  insert into kv_profiles(owner, char_id) values (auth.uid(), p_char)
  on conflict (owner) do update set char_id = excluded.char_id, updated_at = now();
end $$;

create or replace function kv_profile() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); me uuid := auth.uid(); vs uuid[]; k kv_residents; st jsonb; rep numeric;
begin
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  select array_agg(id) into vs from kv_villages where owner = me;
  select * into k from kv_residents where village_id = v.id and is_kage and status = 'morador' limit 1;
  st := jsonb_build_object(
    'missions_ok', (select count(*) from kv_missions where village_id = any(vs) and done and (result->>'ok')::boolean),
    'missions_fail', (select count(*) from kv_missions where village_id = any(vs) and done and not (result->>'ok')::boolean),
    'missions_s', (select count(*) from kv_missions where village_id = any(vs) and done and (result->>'ok')::boolean and code like 's\_%'),
    'expeditions_ok', (select count(*) from kv_expeditions where village_id = any(vs) and done and (result->>'ok')::boolean),
    'attacks_won', (select count(*) from kv_attacks where resolved and ((attacker = any(vs) and (report->>'win')::boolean) or (defender = any(vs) and not (report->>'win')::boolean))),
    'attacks_lost', (select count(*) from kv_attacks where resolved and ((attacker = any(vs) and not (report->>'win')::boolean) or (defender = any(vs) and (report->>'win')::boolean))),
    'births', (select count(*) from kv_residents where village_id = any(vs) and mother_id is not null),
    'legends', (select count(*) from kv_residents where village_id = any(vs) and char_id in (select id from kv_characters where is_legend)),
    'known', (select count(*) from kv_residents where village_id = any(vs) and char_id is not null),
    'generations', (select coalesce(max(generation), 1) from kv_residents where village_id = v.id),
    'population', (select count(*) from kv_residents where village_id = v.id and status = 'morador'),
    'ninjas', (select count(*) from kv_residents where village_id = v.id and status = 'morador' and role = 'ninja'),
    'buildings', (select coalesce(sum(level), 0) from kv_buildings where village_id = v.id),
    'villages', array_length(vs, 1),
    'fallen', (select count(*) from kv_villages where owner = me and status = 'deposta'),
    'invites', (select count(*) from kv_referrals where inviter = me),
    'codes', (select count(*) from kv_code_uses where owner = me),
    'days', floor(extract(epoch from now() - v.created_at) / 86400.0));
  rep := v.prestige + (st->>'missions_ok')::int * 2 + (st->>'expeditions_ok')::int * 3 + (st->>'attacks_won')::int * 10
    + (st->>'legends')::int * 40 + (st->>'known')::int * 5 + v.kage_level * 25 + (st->>'generations')::int * 15 + (st->>'buildings')::int;
  return jsonb_build_object(
    'username', kv_username(v.id),
    'avatar', (select jsonb_build_object('id', c.id, 'name', c.name, 'image', c.image) from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = me),
    'village', jsonb_build_object('name', v.name, 'country', v.country, 'created_at', v.created_at, 'kage_level', v.kage_level,
      'prestige', v.prestige, 'approval', v.approval, 'titles', to_jsonb(v.titles), 'alliance', (select name from kv_alliances where id = v.alliance_id)),
    'kage', case when k.id is null then null else (to_jsonb(k) - 'mood') || jsonb_build_object('happiness', round(k.happiness), 'age', round(kv_age(k.born_at), 1), 'power', round(kv_power(k)),
      'clan', (select name from kv_clans where id = k.clan_id)) end,
    'stats', st,
    'reputation', round(rep),
    'rank_pos', (select count(*) + 1 from kv_villages x where x.status = 'ativa' and x.prestige > v.prestige));
end $$;

grant execute on function kv_npc(text, text, numeric, int), kv_market(text), kv_characters_list(), kv_set_avatar(int), kv_profile() to authenticated;
revoke execute on function kv_random_clan(boolean, numeric), kv_npc_stock(kv_npc_villages, text), kv_npc_prices(uuid, text) from public, anon, authenticated;
