-- KageVillage rodada 4: idade real dos personagens do anime (fixa, não morrem de velhice), código de recursos e tipo da região nas expedições (cena ao vivo).

alter table kv_characters add column if not exists age int;
update kv_characters c set age = x.age from (values (145,17),(306,17),(307,30),(728,26),(809,24),(1555,16),(1694,17),(1900,35),(1901,17),(1902,19),(1903,17),(2006,26),(2008,16),(2009,19),(2011,26),(2174,19),(2405,23),(2455,51),(2535,24),(2672,32),(2767,55),(2792,22),(3149,31),(3151,21),(3178,90),(3179,35),(3180,35),(3428,16),(3438,15),(3495,17),(3710,17),(3889,13),(4643,31),(4694,18),(4773,31),(4775,31),(7302,24),(7571,69),(12464,30),(12465,30),(12563,13),(14082,13),(17312,43),(18056,38),(18473,31),(22893,16),(23050,16),(23219,25),(23478,31),(53901,30),(3052,14),(3150,30),(3152,19),(7310,16),(7738,23),(10697,40),(10791,30),(12676,73),(13454,13),(14032,29),(15045,25),(15072,40),(15073,18),(15074,34),(15362,25),(16304,29),(16973,40),(17310,20),(20013,22),(20741,25),(20894,35),(21122,35),(22872,17),(22873,29),(22874,17),(22876,30),(22881,25),(22894,47),(22923,35),(23220,17),(23222,19),(23418,18),(23424,72),(23474,18),(23475,78),(23476,26),(23569,25),(24486,60),(30084,16),(33736,29),(56691,35),(57883,60),(63791,25),(65135,40),(126069,30),(149716,35),(165868,55),(197843,25),(231418,14),(269851,25),(5737,25),(8497,25),(8760,14),(9244,25),(9680,14),(10699,40),(13017,25),(13483,25),(15039,40),(15177,25),(16406,24),(17197,55),(17298,25),(17414,25),(17539,25),(17553,25),(19253,26),(20621,25),(21365,13),(22880,32),(22920,25),(23053,25),(23055,50),(23150,25),(23420,46),(23473,20),(23477,25),(23647,25),(23830,60),(24487,25),(26933,25),(30924,25),(34075,25),(34114,25),(34115,25),(40418,25),(52053,25),(57877,25),(62645,25),(63189,25),(63973,25),(64453,25),(64455,25),(64459,25),(65133,45),(77005,25),(77693,25),(78095,25),(84621,73),(84627,25),(8495,25),(8997,25),(10524,25),(15077,25),(15081,32),(15178,25),(16321,25),(17199,25),(17535,25),(17546,25),(22000,25),(22247,25),(22248,25),(22648,25),(22817,25),(22884,25),(22996,25),(23006,25),(23052,25),(23143,25),(23149,25),(23215,25),(23221,25),(23223,25),(27688,25),(31197,25),(31831,25),(33619,25),(34172,25),(39604,25),(41366,25),(43972,16),(48839,25),(49681,25),(50553,25),(52055,25),(63979,25),(64447,25),(65139,25),(65141,25),(67285,25),(67289,25),(70989,25),(73781,25),(77433,25),(82609,25),(84623,25),(269534,31),(280254,25),(285875,67),(6598,25),(8771,25),(13929,25),(15179,19),(15364,25),(15365,25),(15759,25),(16976,25),(17165,25),(17200,25),(17305,25),(17316,25),(17536,25),(17540,25),(17545,25),(17547,25),(17552,25),(17666,25),(22184,25),(22649,25),(22922,25),(22931,25),(23080,25),(23083,25),(23140,25),(23144,25),(23145,25),(23154,25),(23156,25),(24324,25),(30189,25),(31818,25),(31825,25),(31830,25),(33790,25),(39573,25),(40403,25),(40689,25),(41211,25),(41212,25),(46605,25),(50957,25),(52031,25),(53251,25),(54685,25),(56693,25),(63793,25),(67287,25),(83755,25),(84625,25),(9699,25),(10698,25),(10700,25),(15145,25),(15176,25),(16164,25),(16165,25),(16974,25),(16975,25),(17302,25),(17307,25),(17313,25),(17424,25),(17425,25),(17541,25),(17542,25),(17543,25),(17548,25),(17549,25),(17551,25),(17557,25),(17619,25),(20274,25),(20278,25),(20645,25),(22889,25),(22898,25),(23008,25),(30185,25),(30427,25),(33618,25),(33791,25),(33792,25),(33793,25),(38456,25),(38643,25),(39605,25),(41210,25),(41213,25),(41215,25),(50459,25),(50545,25),(50555,25),(56689,25),(62129,25),(62641,25),(64457,25),(77437,25),(77441,25),(245331,25),(14,21),(22891,25),(22908,25),(22921,25),(22988,25),(23054,25),(23056,25),(23057,25),(23081,25),(23151,25),(23152,25),(23153,25),(23155,25),(23759,25),(30186,25),(30187,25),(30188,25),(30190,25),(31268,25),(31269,25),(31828,25),(31829,25),(38453,25),(38454,25),(38455,25),(38457,25),(38458,25),(38459,25),(38460,25),(38461,25),(39570,25),(39571,25),(39572,25),(39606,25),(40727,25),(40785,25),(41208,25),(41209,25),(41214,25),(43923,25),(43924,25),(44981,25),(50461,25),(52029,25),(52051,25),(52959,25),(60103,25),(60105,25),(60107,25),(391282,25),(13,17),(17,17),(85,30),(1662,16),(2007,17),(2039,15),(2423,54),(62631,25),(62633,25),(62635,25),(62637,25),(62639,25),(62643,25),(62647,25),(64449,25),(64451,25),(64461,25),(66541,25),(77443,25),(84619,25),(245330,25),(280255,25),(280256,25)) as x(id, age) where c.id = x.id;
update kv_characters set age = 25 where age is null;
update kv_characters set age = case name when 'Homura Mitokado' then 70 when 'Koharu Utatane' then 70 when 'Ukon' then 14 when 'Jiroubou' then 14 when 'Tayuya' then 14 when 'Nekobaa' then 60 when 'Duy Might' then 35 when 'Rock Lee' then 17 when 'Tenten' then 17 else age end
where name in ('Homura Mitokado','Koharu Utatane','Ukon','Jiroubou','Tayuya','Nekobaa','Duy Might','Rock Lee','Tenten');
-- já aplica nas vilas existentes
update kv_residents kr set born_at = now() - make_interval(secs => (kc.age * 86400)::int), lifespan = 999
from kv_characters kc where kc.id = kr.char_id and kr.status in ('morador','viajante');

insert into kv_codes(code, reward, note) values ('KAGE2000', '{"ryo": 2000, "food": 2000, "wood": 2000, "stone": 2000}', '2000 de cada recurso essencial')
on conflict (code) do update set reward = excluded.reward, active = true;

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

  -- 4. Personagens do anime são permanentes: idade fixa do anime e não morrem de velhice
  update kv_residents kr set born_at = now() - make_interval(secs => (kc.age * 86400)::int), lifespan = 999
  from kv_characters kc where kc.id = kr.char_id and kc.age is not null and kr.village_id = v.id and kr.status in ('morador', 'viajante')
    and (kr.lifespan <> 999 or abs(extract(epoch from (now() - kr.born_at)) / 86400.0 - kc.age) > 0.01);
  -- Envelhecimento e morte natural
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
    'expeditions', (select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object('region', (select name from kv_regions where id = e.region_id), 'kind', (select kind from kv_regions where id = e.region_id)) order by e.id desc), '[]')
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
