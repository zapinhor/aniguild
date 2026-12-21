-- KageVillage: início mais rápido e empolgante.
-- Levas de viajantes a cada 5 min (o intervalo dobra a cada dia de vila até 3h), produção e obras aceleradas na primeira semana,
-- recursos iniciais maiores, casamentos mais férteis, pergaminhos de convocação, códigos de resgate e convites.

update kv_config set value = 300 where key = 'start_food';
update kv_config set value = 500 where key = 'start_wood';
update kv_config set value = 300 where key = 'start_stone';
update kv_config set value = 1500 where key = 'start_ryo';
update kv_config set value = 12 where key = 'house_capacity';
update kv_config set value = 0.85 where key = 'birth_chance_year';
update kv_config set value = 0.25 where key = 'gestation_days';
update kv_config set value = 10 where key = 'traveler_queue';
insert into kv_config(key, value, note) values
  ('traveler_minutes', 5, 'minutos entre levas de viajantes no primeiro dia (dobra a cada dia de vila, até traveler_hours)'),
  ('traveler_batch_min', 2, 'viajantes por leva (mínimo)'),
  ('traveler_batch_max', 5, 'viajantes por leva (máximo)'),
  ('early_days', 7, 'dias de vila com produção e obras aceleradas'),
  ('early_boost', 1, 'bônus no primeiro dia (+100%), caindo até zero em early_days'),
  ('start_scrolls', 3, 'pergaminhos de convocação iniciais')
on conflict (key) do update set value = excluded.value, note = excluded.note;

alter table kv_villages add column if not exists scrolls int not null default 0;

-- Ritmo: 2× no primeiro dia, caindo até 1× no fim da primeira semana
create or replace function kv_early(p_created timestamptz) returns numeric language sql stable as $$
  select 1 + kv_cfg('early_boost') * greatest(0, 1 - extract(epoch from now() - p_created) / 86400.0 / kv_cfg('early_days'))
$$;
-- Intervalo entre levas: 5 min no 1º dia, dobrando a cada dia até 3 h
create or replace function kv_traveler_secs(p_created timestamptz) returns int language sql stable as $$
  select least(kv_cfg('traveler_hours') * 3600,
    kv_cfg('traveler_minutes') * 60 * power(2, floor(extract(epoch from now() - p_created) / 86400.0)))::int
$$;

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
  early := kv_early(v.created_at); region_mult := region_mult * early;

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
    chance := kv_clamp(pw / (md->>'diff')::numeric * 0.75 * case when kv_legend_bonus(v.id, 'missao') then 1.15 else 1 end, 0.05, 0.97);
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
    update kv_residents set busy_until = null where id = any(m.ninja_ids);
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
    if r.job = 'agricultor' then prod_food := prod_food + amount * country_food * (1 + 0.2 * farm);
    elsif r.job = 'pescador' then prod_food := prod_food + amount * country_fish;
    elsif r.job = 'lenhador' then prod_wood := prod_wood + amount * case when v.country = 'agua' then 0.8 else 1 end;
    elsif r.job = 'mineiro' then prod_stone := prod_stone + amount * country_mine;
    elsif r.job = 'coletor' then prod_reg := prod_reg + amount;
    elsif r.job = 'ferreiro' then prod_arms := prod_arms + amount * (1 + 0.25 * (kv_bld(v.id, 'ferraria') - 1));
    end if;
  end loop;
  food_need := (adults + (pop - adults) * 0.5) * kv_cfg('food_per_resident') * d;
  update kv_villages set food = greatest(0, food + prod_food - food_need), wood = wood + prod_wood, stone = stone + prod_stone,
    ryo = ryo + adults * kv_cfg('income_per_adult') * early * d * tax / 100.0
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
  target := 45 + food_eff + housing_eff + security_eff + tax_eff + temple * 5 + legend_eff;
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
        case when random() < 0.45 then (select id from kv_clans order by random() limit 1) else null end);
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

CREATE OR REPLACE FUNCTION public.kv_build(p_kind text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v kv_villages := kv_require_village(); d jsonb := kv_build_defs() -> p_kind; lvl int; n int; builders int; hours numeric; busy int; senju int;
  it text; q numeric; im int;
begin
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  if d is null then raise exception 'Construção inválida.'; end if;
  lvl := kv_bld(v.id, p_kind);
  if lvl >= (d->>'max')::int then raise exception 'Nível máximo.'; end if;
  if (d->>'torre')::int > kv_torre(v.id) then raise exception 'Precisa da Torre do Kage nível %.', d->>'torre'; end if;
  if p_kind not in ('torre','casa') and lvl + 1 > kv_torre(v.id) + 2 then raise exception 'Melhore a Torre do Kage primeiro.'; end if;
  if exists (select 1 from kv_buildings where village_id = v.id and kind = p_kind and building_until is not null) then raise exception 'Já está em obra.'; end if;
  select count(*) into busy from kv_buildings where village_id = v.id and building_until is not null;
  select count(*), count(*) filter (where kekkei = 'Liberação de Madeira') into builders, senju from kv_residents
    where village_id = v.id and status = 'morador' and role = 'civil' and job = 'construtor' and kv_age(born_at) >= kv_cfg('adult_age');
  if builders = 0 then raise exception 'Coloque pelo menos um morador como construtor.'; end if;
  if busy >= builders then raise exception 'Todos os construtores estão ocupados (% obra(s)). Coloque mais construtores.', busy; end if;
  n := case when p_kind = 'casa' then 1 else lvl + 1 end;
  im := case when p_kind = 'torre' then greatest(0, n - 2) else n end;
  perform kv_take(v.id, 'wood', (d->>'wood')::numeric * n);
  perform kv_take(v.id, 'stone', (d->>'stone')::numeric * n);
  perform kv_take(v.id, 'ryo', (d->>'ryo')::numeric * n);
  for it, q in select key, value::numeric from jsonb_each_text(coalesce(d->'items', '{}')) loop
    if p_kind = 'torre' and it = 'metal_condutor' then perform kv_take(v.id, it, q * greatest(0, n - 3));
    else perform kv_take(v.id, it, q * im); end if;
  end loop;
  hours := (d->>'hours')::numeric * n / (1 + 0.5 * (builders - busy - 1)) * case when senju > 0 then 0.7 else 1 end;
  hours := hours / kv_early(v.created_at);
  if v.tutorial = 0 and p_kind = 'casa' then hours := 0.05; end if;
  update kv_villages set tutorial = greatest(tutorial, 1) where id = v.id;
  insert into kv_buildings(village_id, kind, level, building_until) values (v.id, p_kind, 0, now() + make_interval(secs => (hours * 3600)::int))
  on conflict (village_id, kind) do update set building_until = excluded.building_until;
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
  region_mult := region_mult * kv_early(v.created_at);
  return jsonb_build_object(
    'region_mult', region_mult,
    'approval_mult', case when v.approval < 40 then 0.9 else 1 end,
    'country_food', case v.country when 'fogo' then 1.1 when 'vento' then 0.8 when 'terra' then 0.9 else 1 end,
    'country_fish', case v.country when 'agua' then 1.1 else 1 end,
    'country_wood', case when v.country = 'agua' then 0.8 else 1 end,
    'country_mine', case v.country when 'terra' then 1.1 else 1 end,
    'farm', kv_bld(v.id, 'fazenda'), 'ferraria', kv_bld(v.id, 'ferraria'),
    'regional', kv_regional(v.country),
    'adult_age', kv_cfg('adult_age'), 'food_per_resident', kv_cfg('food_per_resident'), 'income_per_adult', kv_cfg('income_per_adult') * kv_early(v.created_at), 'early', kv_early(v.created_at),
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
    * case when kv_legend_bonus(v.id, 'expedicao') then 1.25 else 1 end, 0.1, 0.95);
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

drop function if exists kv_found(text, text, text, text, bigint);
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

  clan := (select id from kv_clans where kekkei is not null order by random() limit 1);
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*6), clan, 'M');
  perform kv_new_stranger(v, 'morador', 18 + floor(random()*6), case when random() < 0.5 then (select id from kv_clans order by random() limit 1) else null end, 'F');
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

-- Um morador "conhecido": personagem do anime que não é lendário e não está em nenhuma vila
create or replace function kv_known_resident(v uuid, p_top int default 120) returns bigint language plpgsql volatile as $$
declare ch kv_characters; rid bigint;
begin
  select * into ch from (select * from kv_characters k where not k.is_legend
      and not exists (select 1 from kv_residents r where r.char_id = k.id and r.status in ('morador','viajante','capturado'))
      order by k.favourites desc nulls last limit p_top) t order by random() limit 1;
  if ch.id is null then return null; end if;
  rid := kv_new_stranger(v, 'morador', 17 + floor(random() * 14), ch.clan_id, case when ch.gender = 'Female' then 'F' else 'M' end);
  update kv_residents set name = ch.name, char_id = ch.id, image = ch.image, role = 'ninja', rank = greatest(rank, 1), arrived_at = now(),
    atk = least(100, atk + 25), def = least(100, def + 25), chakra = least(100, chakra + 25), intel = least(100, intel + 25),
    speed = least(100, speed + 25), charisma = least(100, charisma + 25),
    traits = array(select t from unnest(traits) t where t not in ('preguicoso','doente','fraco'))
  where id = rid;
  return rid;
end $$;

-- Convocação: gasta 1 pergaminho e traz direto para a vila um morador acima da média (às vezes um personagem do anime)
create or replace function kv_summon() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); rid bigint; r kv_residents; roll numeric := random(); tier text;
begin
  if v.scrolls < 1 then raise exception 'Você não tem Pergaminhos de convocação. Eles vêm de missões e expedições.'; end if;
  update kv_villages set scrolls = scrolls - 1 where id = v.id;
  if roll < 0.35 then
    rid := kv_known_resident(v.id, 200); tier := 'conhecido';
  end if;
  if rid is null then
    rid := kv_new_stranger(v.id, 'morador', 16 + floor(random() * 14),
      (select id from kv_clans where (random() < 0.5 or kekkei is not null) order by random() limit 1), null);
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
end $$;

-- Códigos de resgate: cada conta resgata cada código uma vez
create table if not exists kv_codes (code text primary key, reward jsonb not null, note text, active boolean not null default true,
  expires_at timestamptz, max_uses int, uses int not null default 0, created_at timestamptz not null default now());
create table if not exists kv_code_uses (code text not null references kv_codes(code), owner uuid not null, village_id uuid,
  at timestamptz not null default now(), primary key (code, owner));
alter table kv_codes enable row level security;
alter table kv_code_uses enable row level security;
insert into kv_codes(code, reward, note) values
  ('BEMVINDO', '{"ryo":1000,"food":200,"wood":200,"stone":200,"scrolls":2}', 'boas-vindas'),
  ('DATTEBAYO', '{"ryo":500,"scrolls":3}', 'lançamento'),
  ('KAGEVILLAGE', '{"ryo":2000,"food":300,"scrolls":1}', 'lançamento')
on conflict (code) do nothing;

create or replace function kv_redeem(p_code text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); c kv_codes; it text; q numeric;
begin
  select * into c from kv_codes where code = upper(trim(coalesce(p_code, ''))) for update;
  if c.code is null or not c.active or (c.expires_at is not null and c.expires_at < now()) then raise exception 'Código inválido ou expirado.'; end if;
  if c.max_uses is not null and c.uses >= c.max_uses then raise exception 'Esse código já foi usado o máximo de vezes.'; end if;
  if exists (select 1 from kv_code_uses where code = c.code and owner = auth.uid()) then raise exception 'Você já resgatou esse código.'; end if;
  insert into kv_code_uses(code, owner, village_id) values (c.code, auth.uid(), v.id);
  update kv_codes set uses = uses + 1 where code = c.code;
  for it, q in select key, value::numeric from jsonb_each_text(c.reward) loop
    if it = 'scrolls' then update kv_villages set scrolls = scrolls + q::int where id = v.id;
    elsif it in ('ryo','food','wood','stone') then execute format('update kv_villages set %I = %I + $1 where id = $2', it, it) using q, v.id;
    else perform kv_give(v.id, it, q); end if;
  end loop;
  perform kv_log_add(v.id, 'codigo', format('Código %s resgatado!', c.code));
  return c.reward;
end $$;

create or replace function kv_my_codes() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', u.code, 'at', u.at, 'reward', c.reward) order by u.at desc), '[]')
  from kv_code_uses u join kv_codes c on c.code = u.code where u.owner = auth.uid()
$$;

-- Convites
create table if not exists kv_invites (owner uuid primary key, code text not null unique, created_at timestamptz not null default now());
create table if not exists kv_referrals (referred uuid primary key, inviter uuid not null, village_id uuid, created_at timestamptz not null default now());
alter table kv_invites enable row level security;
alter table kv_referrals enable row level security;

create or replace function kv_invite_reward(p_inviter uuid, p_village_name text) returns void language plpgsql volatile as $$
declare iv kv_villages; rid bigint; nm text; n int;
begin
  select * into iv from kv_villages where owner = p_inviter and status = 'ativa';
  if iv.id is null then return; end if;
  select count(*) into n from kv_referrals where inviter = p_inviter;
  if n > 30 then return; end if;   -- recompensa nos 30 primeiros convites
  update kv_villages set ryo = ryo + 1500, food = food + 300, wood = wood + 300, stone = stone + 300, scrolls = scrolls + 2 where id = iv.id;
  rid := kv_known_resident(iv.id, 120);
  select name into nm from kv_residents where id = rid;
  perform kv_log_add(iv.id, 'convite', format('Um amigo fundou %s com seu convite! +1500 ryō, +300 comida, madeira e pedra, +2 pergaminhos%s.',
    p_village_name, coalesce(' e ' || nm || ' veio morar na sua vila', '')));
end $$;

create or replace function kv_my_invite() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  select code into c from kv_invites where owner = auth.uid();
  if c is null then
    loop
      c := upper(substr(translate(md5(random()::text || clock_timestamp()::text), '01', ''), 1, 6));
      exit when length(c) = 6 and not exists (select 1 from kv_invites where code = c);
    end loop;
    insert into kv_invites(owner, code) values (auth.uid(), c);
  end if;
  return jsonb_build_object('code', c,
    'invited', (select coalesce(jsonb_agg(jsonb_build_object('village', x.name, 'username', kv_username(x.id), 'at', f.created_at) order by f.created_at desc), '[]')
      from kv_referrals f left join kv_villages x on x.id = f.village_id where f.inviter = auth.uid()));
end $$;

grant execute on function kv_summon(), kv_redeem(text), kv_my_codes(), kv_my_invite() to authenticated;
grant execute on function kv_found(text, text, text, text, bigint, text) to authenticated;

-- Vilas existentes: pergaminhos iniciais, casa maior e próxima leva já
update kv_villages set scrolls = greatest(scrolls, 3), next_traveler_at = least(next_traveler_at, now() + interval '1 minute') where status = 'ativa';
insert into kv_buildings(village_id, kind, level) select id, 'casa', 2 from kv_villages where status = 'ativa'
on conflict (village_id, kind) do update set level = greatest(kv_buildings.level, 2);

-- Aceitar todos os viajantes da entrada de uma vez
create or replace function kv_traveler_all() returns int language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); n int;
begin
  update kv_residents set status = 'morador', arrived_at = now(), role = 'civil' where village_id = v.id and status = 'viajante';
  get diagnostics n = row_count;
  if n > 0 then perform kv_log_add(v.id, 'chegada', format('%s viajantes foram aceitos e passaram a morar na vila.', n)); end if;
  if v.tutorial < 2 then update kv_villages set tutorial = 2 where id = v.id; end if;
  return n;
end $$;
grant execute on function kv_traveler_all() to authenticated;

-- Funções internas não podem ser chamadas pelo cliente
revoke execute on function kv_known_resident(uuid, int), kv_invite_reward(uuid, text), kv_early(timestamptz), kv_traveler_secs(timestamptz) from public, anon, authenticated;
