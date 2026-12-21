-- KageVillage · regras das fases 2 a 4: definições, moradores e o tick da vila.

-- ===================== Definições =====================
create or replace function kv_jobs() returns jsonb language sql immutable as $$ select '{
  "agricultor": {"res":"food","base":4,"attr":"def"},
  "pescador":   {"res":"food","base":3.5,"attr":"speed"},
  "lenhador":   {"res":"wood","base":30,"attr":"def"},
  "mineiro":    {"res":"stone","base":20,"attr":"def"},
  "coletor":    {"res":"regional","base":3,"attr":"speed"},
  "ferreiro":   {"res":"armas","base":0.8,"attr":"intel","need":"ferraria"},
  "construtor": {"res":null,"base":0,"attr":"def"},
  "comerciante":{"res":null,"base":0,"attr":"charisma","need":"mercado"},
  "policial":   {"res":null,"base":0,"attr":"atk","need":"delegacia"},
  "medico":     {"res":null,"base":0,"attr":"intel","need":"hospital"},
  "professor":  {"res":null,"base":0,"attr":"intel","need":"academia"}
}'::jsonb $$;

-- Custo do próximo nível = base × (nível+1). Itens regionais: torre só a partir do nível 3.
create or replace function kv_build_defs() returns jsonb language sql immutable as $$ select '{
  "casa":      {"wood":50,"stone":0,"ryo":0,"hours":2,"max":99,"torre":1},
  "fazenda":   {"wood":40,"stone":20,"ryo":50,"hours":3,"max":5,"torre":1},
  "templo":    {"wood":60,"stone":60,"ryo":150,"hours":6,"max":3,"torre":1,"items":{"sal":4}},
  "torre":     {"wood":150,"stone":150,"ryo":400,"hours":8,"max":6,"torre":0,"items":{"papel_selo":4,"metal_condutor":3}},
  "academia":  {"wood":100,"stone":60,"ryo":200,"hours":6,"max":3,"torre":2},
  "ferraria":  {"wood":80,"stone":120,"ryo":250,"hours":6,"max":3,"torre":2,"items":{"ferro":10}},
  "mercado":   {"wood":100,"stone":50,"ryo":300,"hours":4,"max":3,"torre":2},
  "hospital":  {"wood":80,"stone":100,"ryo":300,"hours":8,"max":3,"torre":3,"items":{"ervas":10}},
  "delegacia": {"wood":80,"stone":80,"ryo":250,"hours":6,"max":3,"torre":3},
  "dojo":      {"wood":120,"stone":120,"ryo":500,"hours":10,"max":3,"torre":4,"items":{"seda":8}},
  "muralha":   {"wood":100,"stone":250,"ryo":300,"hours":10,"max":5,"torre":4,"items":{"ferro":15}}
}'::jsonb $$;

-- rank mínimo: 0 genin, 1 chunin, 2 jounin, 3 ANBU
create or replace function kv_mission_defs() returns jsonb language sql immutable as $$ select '{
  "d_gato":     {"rank":"D","name":"Resgatar o gato do senhor feudal","minutes":5,"ryo":120,"xp":10,"diff":60,"risk":0,"torre":1,"min_rank":0,"prestige":1},
  "d_colheita": {"rank":"D","name":"Ajudar na colheita da vila vizinha","minutes":30,"ryo":220,"xp":25,"food":15,"diff":80,"risk":0,"torre":1,"min_rank":0,"prestige":1},
  "d_escolta":  {"rank":"D","name":"Escoltar um mercador até a estrada","minutes":120,"ryo":500,"xp":60,"diff":110,"risk":0.02,"torre":1,"min_rank":0,"prestige":1},
  "c_bandidos": {"rank":"C","name":"Expulsar bandidos da estrada","minutes":180,"ryo":900,"xp":120,"diff":220,"risk":0.06,"torre":2,"min_rank":0,"prestige":3},
  "c_ponte":    {"rank":"C","name":"Proteger o construtor da ponte","minutes":480,"ryo":2000,"xp":260,"wood":80,"stone":60,"diff":320,"risk":0.08,"torre":2,"min_rank":0,"prestige":3},
  "c_fronteira":{"rank":"C","name":"Patrulhar a fronteira por um dia","minutes":1440,"ryo":4200,"xp":500,"diff":380,"risk":0.1,"torre":2,"min_rank":0,"prestige":3},
  "b_espiao":   {"rank":"B","name":"Espionar o esconderijo de uma organização","minutes":360,"ryo":3000,"xp":400,"diff":600,"risk":0.12,"torre":4,"min_rank":1,"prestige":6},
  "b_refem":    {"rank":"B","name":"Resgatar um refém em território inimigo","minutes":720,"ryo":5500,"xp":700,"diff":800,"risk":0.15,"torre":4,"min_rank":1,"prestige":6,"items":{"seda":5}},
  "a_renegado": {"rank":"A","name":"Caçar um ninja renegado do Livro Bingo","minutes":720,"ryo":9000,"xp":1200,"diff":1300,"risk":0.2,"torre":5,"min_rank":2,"prestige":10,"items":{"pergaminho":1}},
  "a_daimyo":   {"rank":"A","name":"Escoltar o Daimyo até a capital","minutes":1440,"ryo":15000,"xp":2000,"diff":1600,"risk":0.15,"torre":5,"min_rank":2,"prestige":10},
  "s_bijuu":    {"rank":"S","name":"Conter uma besta com cauda","minutes":2880,"ryo":40000,"xp":5000,"diff":3000,"risk":0.3,"torre":6,"min_rank":3,"prestige":20,"items":{"cristal_chakra":2,"metal_meteoro":1}}
}'::jsonb $$;

-- Perigos por tipo de região (expedições): dificuldade e o que pode dar errado
create or replace function kv_region_defs() returns jsonb language sql immutable as $$ select '{
  "floresta":   {"danger":1,"name":"Floresta densa","peril":"Animais gigantes","fail":"ferido_leve","loot":["wood","ervas","food"]},
  "montanha":   {"danger":2,"name":"Montanha","peril":"Avalanche e frio","fail":"atraso","loot":["stone","ferro","cristal_chakra"]},
  "ruinas":     {"danger":3,"name":"Ruínas antigas","peril":"Armadilhas e selos","fail":"ferido_grave","loot":["pergaminho","papel_selo","metal_meteoro"]},
  "fronteira":  {"danger":3,"name":"Fronteira em guerra","peril":"Patrulhas inimigas","fail":"captura","loot":["armas","polvora","ryo"]},
  "covil":      {"danger":4,"name":"Covil de renegados","peril":"Combate pesado","fail":"morte","loot":["pergaminho","metal_meteoro","cristal_chakra","armas"]},
  "ilha":       {"danger":2,"name":"Ilha","peril":"Tempestades","fail":"atraso","loot":["sal","food","cristal_chakra"]},
  "ruina_vila": {"danger":2,"name":"Ruína de uma vila caída","peril":"Saqueadores","fail":"ferido_leve","loot":["ryo","armas","pergaminho","wood"]},
  "campo":      {"danger":1,"name":"Campo aberto","peril":"Bandidos","fail":"ferido_leve","loot":["food","wood","stone"]}
}'::jsonb $$;

create or replace function kv_rank_name(r int) returns text language sql immutable as $$
  select (array['Genin','Chunin','Jounin','ANBU','Sannin'])[least(r, 4) + 1] $$;

-- ===================== Moradores =====================
-- Viajante comum ou, às vezes, um personagem do anime (figurante) que ainda não vive em nenhuma vila.
create or replace function kv_new_stranger(v uuid, p_status text, p_age float8, p_clan int default null, p_sex text default null)
returns bigint language plpgsql volatile as $$
declare
  ch kv_characters; s text; names text[]; c kv_clans; tr text[] := kv_rand_traits();
  a int[] := array[]::int[]; i int; rid bigint; base int := 10; spread int := 31;
begin
  if p_status = 'viajante' and p_clan is null and p_sex is null and random() < kv_cfg('figurante_chance') then
    select * into ch from kv_characters k where not k.is_legend
      and not exists (select 1 from kv_residents r where r.char_id = k.id and r.status in ('morador','viajante','capturado'))
    order by random() limit 1;
  end if;
  if ch.id is not null then
    s := case when ch.gender = 'Female' then 'F' else 'M' end;
    p_clan := ch.clan_id; base := 25; spread := 36;
  else
    s := coalesce(p_sex, case when random() < 0.5 then 'M' else 'F' end);
  end if;
  names := kv_first_names(s);
  if p_clan is not null then select * into c from kv_clans where id = p_clan; end if;
  for i in 1..6 loop a := a || (base + floor(random()*spread))::int; end loop;
  if c.id is not null then
    a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.specialty)] :=
      a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.specialty)] + 10;
    if c.kekkei_attr is not null then
      a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.kekkei_attr)] :=
        a[array_position(array['atk','def','chakra','intel','speed','charisma'], c.kekkei_attr)] + 5;
    end if;
  end if;
  insert into kv_residents(village_id, status, name, sex, born_at, lifespan, clan_id, kekkei,
      atk, def, chakra, intel, speed, charisma, traits, role, happiness, char_id, image)
  values (v, p_status, coalesce(ch.name, names[1 + floor(random()*array_length(names,1))::int]), s,
      now() - make_interval(secs => (p_age * 86400)::int),
      kv_lifespan(tr) + case when c.name = 'Uzumaki' then 10 else 0 end, c.id, c.kekkei,
      a[1], a[2], a[3], a[4], a[5], a[6], tr,
      case when ch.id is not null or random() < 0.4 then 'ninja' else 'civil' end, 60, ch.id, ch.image)
  returning id into rid;
  return rid;
end $$;

-- Lendário entra na vila como morador único
create or replace function kv_spawn_legend(p_char int, v uuid) returns bigint language plpgsql volatile as $$
declare ch kv_characters; l kv_legends; c kv_clans; rid bigint; ag int := 18 + floor(random()*15);
begin
  select * into ch from kv_characters where id = p_char;
  select * into l from kv_legends where char_id = p_char;
  select * into c from kv_clans where id = ch.clan_id;
  insert into kv_residents(village_id, status, name, sex, born_at, lifespan, clan_id, kekkei, generation,
      atk, def, chakra, intel, speed, charisma, traits, role, rank, xp, happiness, char_id, image, is_legend)
  values (v, 'morador', ch.name, case when ch.gender = 'Female' then 'F' else 'M' end,
      now() - make_interval(days => ag), 75 + floor(random()*20)::int, c.id, c.kekkei, 1,
      (l.attrs->>'atk')::int, (l.attrs->>'def')::int, (l.attrs->>'chakra')::int, (l.attrs->>'intel')::int,
      (l.attrs->>'speed')::int, (l.attrs->>'charisma')::int, array['sangue_lendario','leal'], 'ninja', 4, 6000, 80,
      ch.id, ch.image, true)
  returning id into rid;
  update kv_legends set status = 'vila', village_id = v, resident_id = rid where char_id = p_char;
  return rid;
end $$;

-- Libera o lendário quando ele morre, deserta ou some
create or replace function kv_release_legend(p_resident bigint, p_reason text) returns void language plpgsql volatile as $$
declare l kv_legends; nm text;
begin
  select * into l from kv_legends where resident_id = p_resident;
  if l.char_id is null then return; end if;
  select name into nm from kv_characters where id = l.char_id;
  update kv_legends set status = 'disponivel', village_id = null, resident_id = null,
    next_event_at = now() + interval '2 days' where char_id = l.char_id;
  perform kv_feed_add('lendario', format('%s %s. O lendário voltará a aparecer no mundo em breve.', nm, p_reason), l.village_id);
end $$;

create or replace function kv_birth(mom kv_residents) returns bigint language plpgsql volatile as $$
declare
  dad kv_residents; cm kv_clans; cd kv_clans;
  child_clan int; child_kk text := null;
  s text := case when random() < 0.5 then 'M' else 'F' end;
  names text[] := kv_first_names(s);
  inb int := 0; tr text[];
  attrs text[] := array['atk','def','chakra','intel','speed','charisma'];
  vals int[] := '{}';
  i int; pa numeric; ma numeric; val numeric; bonus numeric; profs int;
  legend boolean; rid bigint; nm text; ck kv_clans;
begin
  select * into dad from kv_residents where id = mom.spouse_id;
  if dad.id is null then return null; end if;
  select * into cm from kv_clans where id = mom.clan_id;
  select * into cd from kv_clans where id = dad.clan_id;
  if cm.id is not null and cd.id is not null and cm.id = cd.id then
    child_clan := cm.id;
    inb := greatest(mom.inbreeding, dad.inbreeding) + 1;
    if cm.kekkei is not null and random() < 0.9 then child_kk := cm.kekkei; end if;
  elsif cm.id is not null and cd.id is not null then
    if random() < 0.5 then child_clan := cd.id; child_kk := dad.kekkei; else child_clan := cm.id; child_kk := mom.kekkei; end if;
    if (mom.kekkei is not null or dad.kekkei is not null) and random() < 0.05 then
      child_kk := 'Mutação: ' || coalesce(split_part(dad.kekkei,' ',1), 'Sangue') || ' + ' || coalesce(split_part(mom.kekkei,' ',1), 'Sangue');
    end if;
  elsif cm.id is not null or cd.id is not null then
    child_clan := coalesce(cm.id, cd.id);
    if coalesce(mom.kekkei, dad.kekkei) is not null and random() < 0.4 then child_kk := coalesce(mom.kekkei, dad.kekkei); end if;
  end if;
  tr := kv_rand_traits(inb, mom.traits || dad.traits);
  legend := 'sangue_lendario' = any(mom.traits || dad.traits);
  if legend and not 'sangue_lendario' = any(tr) then tr := ('sangue_lendario' || tr)[1:2]; end if;
  select count(*) into profs from kv_residents where village_id = mom.village_id and status = 'morador' and job = 'professor';
  bonus := kv_bld(mom.village_id, 'academia') * 2 + least(profs, 3);
  select * into ck from kv_clans where id = child_clan;
  for i in 1..6 loop
    execute format('select ($1).%I, ($2).%I', attrs[i], attrs[i]) into pa, ma using mom, dad;
    val := (pa + ma) / 2.0 * (1 + (-0.10 + random() * 0.25)) + bonus;
    if legend then val := val * 1.2; end if;
    if child_kk is not null and ck.kekkei = child_kk and ck.kekkei_attr = attrs[i] then val := val + 3; end if;
    if child_kk like 'Mutação%' then val := val + 4; end if;
    vals := vals || kv_clamp(round(val), 1, case when legend then 120 else 100 end)::int;
  end loop;
  nm := names[1 + floor(random()*array_length(names,1))::int];
  insert into kv_residents(village_id, name, sex, born_at, lifespan, father_id, mother_id, clan_id, kekkei, generation, inbreeding,
      atk, def, chakra, intel, speed, charisma, traits, role, happiness)
  values (mom.village_id, nm, s, now(), kv_lifespan(tr) + case when ck.name = 'Uzumaki' then 10 else 0 end,
      dad.id, mom.id, child_clan, child_kk, greatest(mom.generation, dad.generation) + 1, inb,
      vals[1], vals[2], vals[3], vals[4], vals[5], vals[6], tr, 'civil', 70)
  returning id into rid;
  update kv_residents set children = children + 1, pregnant_until = null where id = mom.id;
  update kv_residents set children = children + 1 where id = dad.id;
  update kv_residents set mood = mood + 8 where id in (mom.id, dad.id);
  perform kv_log_add(mom.village_id, 'nascimento',
    format('%s nasceu, filh%s de %s e %s%s.%s', nm, case when s='M' then 'o' else 'a' end, dad.name, mom.name,
      case when child_kk is not null then ' — herdou ' || child_kk else '' end,
      case when 'prodigio' = any(tr) then ' Um prodígio!' else '' end));
  if 'prodigio' = any(tr) or child_kk like 'Mutação%' or legend then
    perform kv_feed_add('nascimento', format('Nasceu %s em %s%s.', nm, (select name from kv_villages where id = mom.village_id),
      case when child_kk like 'Mutação%' then ', com uma kekkei genkai mutante (' || child_kk || ')'
           when legend then ', com sangue de lendário' else ', um prodígio' end), mom.village_id);
  end if;
  update kv_villages set record = jsonb_set(record, '{births}', to_jsonb(coalesce((record->>'births')::int,0) + 1)) where id = mom.village_id;
  return rid;
end $$;

-- Mata ou tira um morador da vila e cuida das consequências
create or replace function kv_lose_resident(r kv_residents, p_status text, p_cause text) returns void language plpgsql volatile as $$
begin
  update kv_residents set status = p_status, died_at = now(), death_cause = p_cause, busy_until = null, defender = false,
    is_kage = case when p_status = 'morto' then is_kage else false end where id = r.id;
  if p_status = 'morto' then
    update kv_residents set mood = mood - 8 where village_id = r.village_id and status = 'morador'
      and (id in (r.father_id, r.mother_id, r.spouse_id) or father_id = r.id or mother_id = r.id);
  end if;
  if r.is_legend then
    perform kv_release_legend(r.id, case p_status when 'morto' then 'morreu' when 'desertor' then 'desertou da vila ' || (select name from kv_villages where id = r.village_id) else 'sumiu' end);
  end if;
  if r.is_kage then
    update kv_residents set is_kage = false where id = r.id;
    perform kv_log_add(r.village_id, 'kage', 'A vila ficou sem Kage. Escolha um sucessor na lista de moradores.');
  end if;
end $$;

-- ===================== Batalha =====================
-- Poder de ataque/defesa de um grupo, com equipamento e bônus da vila
create or replace function kv_group_power(p_ids bigint[], v uuid) returns numeric language sql stable as $$
  select coalesce(sum(kv_power(r)), 0) * kv_gear(v) from kv_residents r where r.id = any(p_ids) and r.status = 'morador' $$;

create or replace function kv_defense_power(v uuid) returns jsonb language plpgsql stable as $$
declare ids bigint[]; base numeric; wall int; police int; allies numeric := 0; total numeric;
begin
  select coalesce(array_agg(id), '{}') into ids from kv_residents where village_id = v and status = 'morador' and defender
    and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now());
  base := kv_group_power(ids, v);
  wall := kv_bld(v, 'muralha');
  select count(*) into police from kv_residents where village_id = v and status = 'morador' and job = 'policial';
  -- reforço da aliança: 25% da defesa escalada de cada aliado
  select coalesce(sum(kv_group_power(array(select id from kv_residents x where x.village_id = a.id and x.status = 'morador' and x.defender), a.id)), 0) * 0.25
    into allies from kv_villages a, kv_villages me
    where me.id = v and me.alliance_id is not null and a.alliance_id = me.alliance_id and a.id <> v and a.status = 'ativa';
  total := (base + police * 20 + 50) * (1 + 0.15 * wall) * case when kv_legend_bonus(v, 'defesa') then 1.2 else 1 end + allies;
  return jsonb_build_object('ids', to_jsonb(ids), 'base', round(base), 'wall', wall, 'police', police, 'allies', round(allies), 'total', round(total));
end $$;

create or replace function kv_resolve_attack(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare
  a kv_attacks; va kv_villages; vd kv_villages; g_atk numeric; g_def jsonb; dtot numeric;
  ra numeric; rd numeric; sa numeric := 0; sd numeric := 0; rounds jsonb := '[]'; i int; win boolean;
  r kv_residents; fates jsonb := '[]'; dfates jsonb := '[]'; loot jsonb := '{}'; it text; q numeric;
  captured text; hl text; best kv_residents; powder numeric; reg kv_regions; ok_inj numeric; ok_die numeric;
begin
  select * into a from kv_attacks where id = p_id and not resolved for update skip locked;
  if a.id is null then return; end if;
  select * into va from kv_villages where id = a.attacker;
  g_atk := kv_group_power(a.ninja_ids, va.id) * case when kv_legend_bonus(va.id, 'ataque') then 1.2 else 1 end
         * case when va.country = 'raio' then 1.1 else 1 end;
  powder := least(10, kv_has(va.id, 'polvora'));
  if powder > 0 then perform kv_give(va.id, 'polvora', -powder); g_atk := g_atk * (1 + powder / 100.0); end if;

  if a.objective = 'conquista' then
    select * into reg from kv_regions where id = a.region_id;
    if reg.owner_alliance is not null then
      select coalesce(sum((kv_defense_power(x.id)->>'base')::numeric), 0) * 0.3 + 300 into dtot from kv_villages x where x.alliance_id = reg.owner_alliance and x.status = 'ativa';
    else dtot := 250 + 150 * coalesce((kv_region_defs()->reg.kind->>'danger')::int, 1); end if;
    g_def := jsonb_build_object('total', round(dtot), 'ids', '[]'::jsonb);
  else
    select * into vd from kv_villages where id = a.defender;
    g_def := kv_defense_power(vd.id); dtot := (g_def->>'total')::numeric;
  end if;

  for i in 1..3 loop
    ra := g_atk * (0.8 + random() * 0.4); rd := dtot * (0.8 + random() * 0.4);
    sa := sa + ra; sd := sd + rd;
    rounds := rounds || jsonb_build_object('atk', round(ra), 'def', round(rd));
  end loop;
  win := sa > sd;
  ok_inj := case when win then 0.15 else 0.4 end; ok_die := case when win then 0.03 else 0.1 end;

  select x.* into best from kv_residents x where x.id = any(a.ninja_ids) and x.status = 'morador' order by kv_power(x) desc limit 1;
  for r in select * from kv_residents where id = any(a.ninja_ids) and status = 'morador' loop
    if random() < ok_die then
      perform kv_lose_resident(r, 'morto', 'batalha');
      perform kv_log_add(va.id, 'morte', format('%s morreu em batalha.', r.name));
      fates := fates || jsonb_build_object('name', r.name, 'fate', 'morto');
    elsif random() < ok_inj then
      update kv_residents set injured_until = now() + interval '1 day' where id = r.id;
      fates := fates || jsonb_build_object('name', r.name, 'fate', 'ferido');
    else fates := fates || jsonb_build_object('name', r.name, 'fate', 'ileso'); end if;
  end loop;
  update kv_residents set busy_until = null where id = any(a.ninja_ids);

  if vd.id is not null then
    for r in select * from kv_residents where id in (select jsonb_array_elements_text(g_def->'ids')::bigint) and status = 'morador' loop
      if random() < (case when win then 0.08 else 0.02 end) then
        perform kv_lose_resident(r, 'morto', 'defendendo a vila');
        perform kv_log_add(vd.id, 'morte', format('%s morreu defendendo a vila.', r.name));
        dfates := dfates || jsonb_build_object('name', r.name, 'fate', 'morto');
      elsif random() < (case when win then 0.35 else 0.12 end) then
        update kv_residents set injured_until = now() + interval '1 day' where id = r.id;
        dfates := dfates || jsonb_build_object('name', r.name, 'fate', 'ferido');
      else dfates := dfates || jsonb_build_object('name', r.name, 'fate', 'ileso'); end if;
    end loop;
  end if;

  if win and best.id is not null then
    hl := format('%s, de %s, derrubou %s inimigo(s).', best.name, va.name, 1 + floor(random() * greatest(1, jsonb_array_length(g_def->'ids') + 2)));
  elsif vd.id is not null then
    hl := format('A defesa de %s segurou o ataque%s.', vd.name, case when (g_def->>'wall')::int > 0 then ' com a muralha' else '' end);
  end if;

  if win and a.objective = 'saque' then
    foreach it in array array['ryo','food','wood','stone'] loop
      q := floor(kv_has(vd.id, it) * 0.2);
      if q > 0 then perform kv_give(vd.id, it, -q); perform kv_give(va.id, it, q); loot := loot || jsonb_build_object(it, q); end if;
    end loop;
    for it in select key from jsonb_each(vd.items) loop
      q := floor(kv_has(vd.id, it) * 0.2);
      if q > 0 then perform kv_give(vd.id, it, -q); perform kv_give(va.id, it, q); loot := loot || jsonb_build_object(it, q); end if;
    end loop;
  elsif win and a.objective = 'sequestro' then
    select * into r from kv_residents where village_id = vd.id and status = 'morador' and not is_kage
      order by (is_legend and random() < 0.35) desc, random() limit 1;
    if r.id is not null then
      update kv_residents set spouse_id = null where spouse_id = r.id;
      update kv_residents set village_id = va.id, spouse_id = null, defender = false, busy_until = null, pregnant_until = null,
        mood = -20, happiness = 30, job = null where id = r.id;
      if r.is_legend then update kv_legends set village_id = va.id where resident_id = r.id; end if;
      update kv_residents set mood = mood - 10 where village_id = vd.id and status = 'morador'
        and (id in (r.father_id, r.mother_id) or father_id = r.id or mother_id = r.id);
      captured := r.name;
    end if;
  elsif win and a.objective = 'conquista' then
    update kv_regions set owner_alliance = va.alliance_id where id = a.region_id;
    perform kv_feed_add('guerra', format('A aliança de %s conquistou %s.', va.name, reg.name), va.id);
  end if;

  if vd.id is not null then
    update kv_villages set protected_until = now() + make_interval(hours => kv_cfg('protect_hours')::int),
      invaded_at = case when win then now() else invaded_at end,
      prestige = prestige + case when win then 0 else 10 end where id = vd.id;
    update kv_residents set mood = mood + case when win then -8 else 5 end where village_id = vd.id and status = 'morador';
    perform kv_log_add(vd.id, 'guerra', case when win
      then format('%s invadiu a vila (%s)%s%s.', va.name, a.objective, case when captured is not null then ' e levou ' || captured else '' end,
        case when loot <> '{}' then ' e saqueou recursos' else '' end)
      else format('A vila repeliu o ataque de %s!', va.name) end);
  end if;
  update kv_villages set prestige = prestige + case when win then 15 else 0 end where id = va.id;
  -- cansaço de guerra: quem ataca sem ter sido atacado pelo alvo nos últimos 7 dias perde humor
  if vd.id is not null and not exists (select 1 from kv_attacks x where x.attacker = vd.id and x.defender = va.id and x.started_at > now() - interval '7 days') then
    update kv_residents set mood = mood - 3 where village_id = va.id and status = 'morador';
  end if;
  perform kv_log_add(va.id, 'guerra', format('%s contra %s (%s)%s.', case when win then 'Vitória' else 'Derrota' end,
    coalesce(vd.name, reg.name), a.objective, case when captured is not null then ': ' || captured || ' foi trazido para a vila' else '' end));
  if a.objective <> 'conquista' or not win then perform kv_feed_add('guerra', format('%s %s %s.', va.name, case when win then 'venceu um ataque contra' else 'foi repelida por' end, coalesce(vd.name, reg.name)), va.id); end if;

  update kv_attacks set resolved = true, report = jsonb_build_object(
    'win', win, 'attack', round(g_atk), 'defense', round(dtot), 'rounds', rounds, 'attackers', fates, 'defenders', dfates,
    'loot', loot, 'captured', captured, 'highlight', hl, 'powder', powder, 'wall', g_def->'wall', 'allies', g_def->'allies',
    'attacker_name', va.name, 'defender_name', coalesce(vd.name, reg.name)) where id = a.id;
end $$;

-- ===================== Expedição =====================
create or replace function kv_resolve_expedition(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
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
end $$;

-- ===================== Conselho: pedidos do povo =====================
create or replace function kv_council_gen(v uuid) returns void language plpgsql volatile as $$
declare n int := 1 + floor(random() * 3)::int; i int; t int; cl kv_clans; r kv_residents; other kv_villages; txt text; dat jsonb; ccode text;
begin
  delete from kv_council where village_id = v and not answered and expires_at < now();
  if (select count(*) from kv_council where village_id = v and not answered) >= 3 then return; end if;
  for i in 1..n loop
    t := floor(random() * 9)::int; dat := '{}'; txt := null; ccode := null;
    if t = 0 then
      select c.* into cl from kv_clans c where exists (select 1 from kv_residents x where x.village_id = v and x.status = 'morador' and x.clan_id = c.id) order by random() limit 1;
      if cl.id is not null then ccode := 'dojo'; dat := jsonb_build_object('clan', cl.id, 'cost', 300);
        txt := format('O clã %s quer treinar seus jovens e pede 300 ryō para um dojo próprio.', cl.name); end if;
    elsif t = 1 then ccode := 'imposto'; txt := 'Os agricultores pedem que o imposto baixe 5 pontos.';
    elsif t = 2 then
      select x.* into other from kv_attacks a join kv_villages x on x.id = a.attacker where a.defender = v and a.resolved and a.started_at > now() - interval '7 days' order by a.id desc limit 1;
      if other.id is not null then ccode := 'vinganca'; dat := jsonb_build_object('village', other.id);
        txt := format('As famílias feridas querem vingança contra %s. Prometa um ataque em até 3 dias.', other.name); end if;
    elsif t = 3 then ccode := 'festival'; dat := jsonb_build_object('cost', 200); txt := 'Os jovens pedem um festival de verão (200 ryō).';
    elsif t = 4 then ccode := 'casas'; dat := jsonb_build_object('cost', 80); txt := 'Famílias reclamam do aperto e pedem mais uma casa (80 madeira).';
    elsif t = 5 then ccode := 'remedios'; dat := jsonb_build_object('cost', 8); txt := 'Os feridos pedem remédios (8 ervas medicinais).';
    elsif t = 6 then
      select c.* into cl from kv_clans c where c.rival_id is not null and exists (select 1 from kv_residents x where x.village_id = v and x.status = 'morador' and x.clan_id = c.id) order by random() limit 1;
      if cl.id is not null then ccode := 'rival'; dat := jsonb_build_object('clan', cl.id, 'rival', cl.rival_id);
        txt := format('O clã %s pede que os %s sejam vigiados pela polícia.', cl.name, (select name from kv_clans where id = cl.rival_id)); end if;
    elsif t = 7 then
      select x.* into r from kv_residents x where x.village_id = v and x.status = 'morador' and 'ambicioso' = any(x.traits) and not x.is_kage order by random() limit 1;
      if r.id is not null then ccode := 'cargo'; dat := jsonb_build_object('resident', r.id, 'cost', 150);
        txt := format('%s, ambicioso, pede um cargo no conselho e um salário de 150 ryō.', r.name); end if;
    else ccode := 'templo'; dat := jsonb_build_object('cost', 100); txt := 'Os anciões pedem oferendas no templo (100 ryō e 50 pedra).';
    end if;
    if ccode is not null and not exists (select 1 from kv_council c where c.village_id = v and not c.answered and c.code = ccode) then
      insert into kv_council(village_id, code, text, data, expires_at) values (v, ccode, txt, dat, now() + interval '1 day');
    end if;
  end loop;
end $$;

-- ===================== Tick de uma vila =====================
create or replace function kv_process(p_village uuid) returns void language plpgsql volatile security definer set search_path = public as $$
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
  leaders bigint[]; minr int; iron numeric;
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
    ryo = ryo + adults * kv_cfg('income_per_adult') * d * tax / 100.0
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

  -- 13. Viajantes
  while v.next_traveler_at <= now() loop
    if (select count(*) from kv_residents where village_id = v.id and status = 'viajante') < kv_cfg('traveler_queue') then
      perform kv_new_stranger(v.id, 'viajante', 16 + floor(random() * 22),
        case when random() < 0.45 then (select id from kv_clans order by random() limit 1) else null end);
    end if;
    v.next_traveler_at := v.next_traveler_at + make_interval(secs => (kv_cfg('traveler_hours') * 3600)::int);
  end loop;
  update kv_villages set next_traveler_at = v.next_traveler_at where id = v.id;

  -- 14. Conselho: pedidos novos uma vez por dia
  if v.council_at < now() - interval '1 day' then
    perform kv_council_gen(v.id);
    update kv_villages set council_at = now() where id = v.id;
  end if;
end $$;
revoke all on function kv_process(uuid) from public, anon, authenticated;
