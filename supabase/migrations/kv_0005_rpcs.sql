-- KageVillage · ações do jogador (fases 1 a 4). Todas processam a vila antes de agir.

create or replace function kv_torre(v uuid) returns int language sql stable as $$ select kv_bld(v, 'torre') $$;
create or replace function kv_need_torre(v uuid, lvl int, what text) returns void language plpgsql stable as $$
begin
  if kv_torre(v) < lvl then raise exception '% exige a Torre do Kage nível % (%).', what, lvl,
    (array['Acampamento','Aldeia','Vila','Vila oculta','Grande vila','Nação ninja'])[lvl]; end if;
end $$;

-- Confere que os ninjas estão livres e deixa ocupados até p_until
create or replace function kv_take_ninjas(v uuid, p_ids bigint[], p_min int, p_max int, p_until timestamptz, p_min_rank int default 0, p_min_age int default 12)
returns void language plpgsql volatile as $$
declare n int := coalesce(array_length(p_ids, 1), 0);
begin
  if n < p_min or n > p_max then raise exception 'Escolha de % a % ninjas.', p_min, p_max; end if;
  if (select count(distinct id) from kv_residents where id = any(p_ids) and village_id = v and status = 'morador' and role = 'ninja'
      and kv_age(born_at) >= p_min_age and (busy_until is null or busy_until < now()) and (injured_until is null or injured_until < now())) <> n then
    raise exception 'Algum ninja escolhido está ocupado, ferido, é jovem demais ou não está disponível.';
  end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and rank < p_min_rank) then
    raise exception 'Essa missão exige patente %.', kv_rank_name(p_min_rank);
  end if;
  update kv_residents set busy_until = p_until where id = any(p_ids);
end $$;

-- ===================== Estado =====================
create or replace function kv_state() returns jsonb language plpgsql volatile security definer set search_path = public as $$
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
       'username', kv_username(v.id)),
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
end $$;

-- ===================== Fundação =====================
create or replace function kv_found(p_name text, p_country text, p_kage_name text, p_kage_sex text, p_survivor bigint default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v uuid; old kv_residents; kid bigint; clan int; rid int; prev kv_villages;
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
  insert into kv_buildings(village_id, kind, level) values (v, 'torre', 1), (v, 'casa', 1);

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
  return jsonb_build_object('id', v);
end $$;

-- ===================== Moradores =====================
create or replace function kv_assign(p_id bigint, p_role text, p_job text) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; j jsonb;
begin
  perform kv_process(v.id);
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception '% ainda é criança.', r.name; end if;
  if r.busy_until is not null and r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
  if p_role not in ('civil','ninja') then raise exception 'Papel inválido.'; end if;
  if p_role <> r.role and kv_age(r.born_at) >= 30 and not r.is_legend then raise exception 'Só jovens (até 30 anos) podem trocar entre civil e ninja.'; end if;
  if r.is_kage and p_role = 'civil' then raise exception 'O Kage é sempre ninja.'; end if;
  if p_role = 'civil' and p_job is not null then
    j := kv_jobs() -> p_job;
    if j is null then raise exception 'Profissão inválida.'; end if;
    if j ? 'need' and kv_bld(v.id, j->>'need') = 0 then raise exception 'Essa profissão precisa de %.', j->>'need'; end if;
  end if;
  update kv_residents set role = p_role, job = case when p_role = 'civil' then p_job else null end,
    defender = case when p_role = 'civil' then false else defender end where id = r.id;
end $$;

create or replace function kv_set_defender(p_id bigint, p_on boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  update kv_residents set defender = p_on where id = p_id and village_id = v.id and status = 'morador' and role = 'ninja' and kv_age(born_at) >= 12;
  if not found then raise exception 'Só ninjas com 12 anos ou mais defendem a vila.'; end if;
end $$;

-- Pergaminhos e materiais raros: treinam um morador
create or replace function kv_use_item(p_id bigint, p_item text, p_attr text) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; gain int; a text;
begin
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if p_item = 'pergaminho' then a := p_attr; gain := 6;
  elsif p_item = 'cristal_chakra' then a := 'chakra'; gain := 8;
  elsif p_item = 'metal_meteoro' then a := 'atk'; gain := 8;
  else raise exception 'Esse item não treina ninguém.'; end if;
  if a not in ('atk','def','chakra','intel','speed','charisma') then raise exception 'Atributo inválido.'; end if;
  perform kv_take(v.id, p_item, 1);
  execute format('update kv_residents set %I = least(case when is_legend then 120 else 100 end, %I + $1), bonus_attr = bonus_attr || jsonb_build_object($2, coalesce((bonus_attr->>$2)::int, 0) + $1) where id = $3', a, a)
    using gain, a, r.id;
  perform kv_log_add(v.id, 'treino', format('%s estudou %s e ficou mais forte.', r.name, kv_item_defs()->p_item->>'name'));
end $$;

-- ===================== Construções =====================
create or replace function kv_build(p_kind text) returns void language plpgsql volatile security definer set search_path = public as $$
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
  if v.tutorial = 0 and p_kind = 'casa' then hours := 0.05; end if;
  update kv_villages set tutorial = greatest(tutorial, 1) where id = v.id;
  insert into kv_buildings(village_id, kind, level, building_until) values (v.id, p_kind, 0, now() + make_interval(secs => (hours * 3600)::int))
  on conflict (village_id, kind) do update set building_until = excluded.building_until;
end $$;

-- ===================== Missões =====================
create or replace function kv_send_mission(p_code text, p_ninjas bigint[]) returns void language plpgsql volatile security definer set search_path = public as $$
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
  if p_code = 'd_gato' then mins := (md->>'minutes')::numeric; end if;
  perform kv_take_ninjas(v.id, p_ninjas, 1, 4, now() + make_interval(secs => (mins * 60)::int), (md->>'min_rank')::int);
  insert into kv_missions(village_id, code, ninja_ids, ends_at) values (v.id, p_code, p_ninjas, now() + make_interval(secs => (mins * 60)::int));
end $$;

-- ===================== Conselho =====================
create or replace function kv_council_answer(p_id bigint, p_accept boolean) returns text language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); c kv_council; d jsonb; res text;
begin
  perform kv_process(v.id);
  select * into c from kv_council where id = p_id and village_id = v.id and not answered and expires_at > now();
  if c.id is null then raise exception 'Esse pedido já expirou.'; end if;
  d := c.data;
  if c.code = 'dojo' then
    if p_accept then perform kv_take(v.id, 'ryo', (d->>'cost')::numeric);
      update kv_residents set mood = mood + 10, xp = xp + 30 where village_id = v.id and status = 'morador' and clan_id = (d->>'clan')::int; res := 'O clã ficou grato (+10).';
    else update kv_residents set mood = mood - 8 where village_id = v.id and status = 'morador' and clan_id = (d->>'clan')::int; res := 'O clã ficou ressentido (−8).'; end if;
  elsif c.code = 'imposto' then
    if p_accept then update kv_villages set tax = greatest(0, tax - 5) where id = v.id;
      update kv_residents set mood = mood + 8 where village_id = v.id and status = 'morador' and job in ('agricultor','pescador'); res := 'Imposto −5. Os agricultores comemoram (+8).';
    else update kv_residents set mood = mood - 6 where village_id = v.id and status = 'morador' and job in ('agricultor','pescador'); res := 'Os agricultores reclamam (−6).'; end if;
  elsif c.code = 'vinganca' then
    if p_accept then update kv_residents set mood = mood + 8 where village_id = v.id and status = 'morador'; res := 'A vila apoia a vingança (+8). Ataque logo para não decepcionar.';
    else update kv_residents set mood = mood - 6 where village_id = v.id and status = 'morador'; res := 'As famílias se sentem abandonadas (−6).'; end if;
  elsif c.code = 'festival' then
    if p_accept then perform kv_take(v.id, 'ryo', (d->>'cost')::numeric); update kv_residents set mood = mood + 7 where village_id = v.id and status = 'morador'; res := 'Festa na praça (+7).';
    else update kv_residents set mood = mood - 3 where village_id = v.id and status = 'morador' and kv_age(born_at) < 30; res := 'Os jovens ficaram chateados (−3).'; end if;
  elsif c.code = 'casas' then
    if p_accept then perform kv_take(v.id, 'wood', (d->>'cost')::numeric);
      insert into kv_buildings(village_id, kind, level) values (v.id, 'casa', 1) on conflict (village_id, kind) do update set level = kv_buildings.level + 1;
      update kv_residents set mood = mood + 4 where village_id = v.id and status = 'morador'; res := 'Uma casa nova foi erguida em mutirão (+4).';
    else update kv_residents set mood = mood - 4 where village_id = v.id and status = 'morador' and spouse_id is not null; res := 'As famílias continuam apertadas (−4).'; end if;
  elsif c.code = 'remedios' then
    if p_accept then perform kv_take(v.id, 'ervas', (d->>'cost')::numeric);
      update kv_residents set injured_until = null, mood = mood + 6 where village_id = v.id and status = 'morador' and injured_until > now(); res := 'Os feridos se recuperaram.';
    else update kv_residents set mood = mood - 5 where village_id = v.id and status = 'morador' and injured_until > now(); res := 'Os feridos se sentem esquecidos (−5).'; end if;
  elsif c.code = 'rival' then
    if p_accept then update kv_residents set mood = mood + 8 where village_id = v.id and status = 'morador' and clan_id = (d->>'clan')::int;
      update kv_residents set mood = mood - 10 where village_id = v.id and status = 'morador' and clan_id = (d->>'rival')::int; res := 'Um clã comemora (+8), o rival se revolta (−10).';
    else update kv_residents set mood = mood - 5 where village_id = v.id and status = 'morador' and clan_id = (d->>'clan')::int; res := 'O clã se sente ignorado (−5).'; end if;
  elsif c.code = 'cargo' then
    if p_accept then perform kv_take(v.id, 'ryo', (d->>'cost')::numeric);
      update kv_residents set mood = mood + 25, traits = array_remove(traits, 'ambicioso') || 'leal' where id = (d->>'resident')::bigint; res := 'Satisfeito com o cargo, ele virou Leal.';
    else update kv_residents set mood = mood - 20 where id = (d->>'resident')::bigint; res := 'Ele saiu furioso (−20). Pode desertar se a aprovação cair.'; end if;
  elsif c.code = 'templo' then
    if p_accept then perform kv_take(v.id, 'ryo', (d->>'cost')::numeric); perform kv_take(v.id, 'stone', 50);
      update kv_residents set mood = mood + 5 where village_id = v.id and status = 'morador'; res := 'Os anciões abençoaram a vila (+5).';
    else update kv_residents set mood = mood - 4 where village_id = v.id and status = 'morador' and kv_age(born_at) >= 45; res := 'Os anciões estão decepcionados (−4).'; end if;
  end if;
  update kv_council set answered = true, choice = p_accept where id = c.id;
  perform kv_log_add(v.id, 'conselho', format('Conselho: %s %s %s', c.text, case when p_accept then '— atendido.' else '— recusado.' end, res));
  perform kv_process(v.id);
  return res;
end $$;

-- ===================== Mapa e visita =====================
create or replace function kv_map() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := (select id from kv_villages where owner = auth.uid() and status = 'ativa');
  mya int := (select alliance_id from kv_villages where id = me);
begin
  return jsonb_build_object('me', me, 'regions', (select jsonb_agg(jsonb_build_object(
    'id', g.id, 'x', g.x, 'y', g.y, 'country', g.country, 'kind', g.kind, 'name', g.name, 'owner_alliance', g.owner_alliance,
    'alliance_tag', (select tag from kv_alliances where id = g.owner_alliance),
    'village', case when x.id is null then null else jsonb_build_object('id', x.id, 'name', x.name, 'kage', kv_username(x.id),
      'torre', kv_bld(x.id, 'torre'), 'prestige', x.prestige, 'status', x.status,
      'alliance', (select tag from kv_alliances where id = x.alliance_id), 'ally', mya is not null and x.alliance_id = mya,
      'friend', exists (select 1 from kv_friends f where f.status = 'amigos' and ((f.a = me and f.b = x.id) or (f.b = me and f.a = x.id))),
      'protected', greatest(x.protected_until, x.created_at + make_interval(days => kv_cfg('beginner_days')::int)) > now(),
      'traitor', x.traitor_until > now()) end) order by g.y, g.x)
    from kv_regions g left join kv_villages x on x.id = g.village_id));
end $$;

create or replace function kv_visit(p_village uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare x kv_villages;
begin
  select * into x from kv_villages where id = p_village;
  if x.id is null then raise exception 'Vila não encontrada.'; end if;
  return jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'kage', kv_username(x.id), 'status', x.status,
    'prestige', x.prestige, 'approval', round(x.approval), 'titles', x.titles, 'torre', kv_bld(x.id, 'torre'),
    'alliance', (select jsonb_build_object('id', a.id, 'name', a.name, 'tag', a.tag) from kv_alliances a where a.id = x.alliance_id),
    'traitor', x.traitor_until > now(), 'created_at', x.created_at,
    'buildings', (select coalesce(jsonb_object_agg(kind, level), '{}') from kv_buildings where village_id = x.id),
    'population', (select count(*) from kv_residents where village_id = x.id and status = 'morador'),
    'residents', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'age', floor(kv_age(r.born_at)),
        'clan_id', r.clan_id, 'kekkei', r.kekkei, 'power', round(kv_power(r)), 'image', r.image, 'is_legend', r.is_legend, 'is_kage', r.is_kage,
        'single', r.spouse_id is null, 'role', r.role) order by r.is_kage desc, r.is_legend desc, kv_power(r) desc), '[]')
      from kv_residents r where r.village_id = x.id and r.status = 'morador'));
end $$;

-- ===================== Expedições =====================
create or replace function kv_expedition(p_region int, p_ninjas bigint[], p_hours int) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); g kv_regions;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 3, 'Expedições');
  select * into g from kv_regions where id = p_region;
  if g.id is null or g.kind in ('vila') then raise exception 'Escolha uma região sem vila.'; end if;
  if p_hours not in (2, 8, 24) then raise exception 'Duração: 2, 8 ou 24 horas.'; end if;
  perform kv_take_ninjas(v.id, p_ninjas, 1, 4, now() + make_interval(hours => p_hours), 0, 14);
  insert into kv_expeditions(village_id, region_id, ninja_ids, hours, ends_at) values (v.id, p_region, p_ninjas, p_hours, now() + make_interval(hours => p_hours));
end $$;

-- ===================== Mercado =====================
create or replace function kv_fee(v uuid) returns numeric language sql stable as $$
  select (case when exists (select 1 from kv_residents where village_id = v and status = 'morador' and job = 'comerciante')
    then kv_cfg('market_fee_merchant') else kv_cfg('market_fee') end) / 100.0 $$;

create or replace function kv_embargoed(a uuid, b uuid) returns boolean language sql stable as $$
  select exists (select 1 from kv_embargoes e join kv_villages x on x.alliance_id = e.alliance_id
    where (x.id = a and e.village_id = b) or (x.id = b and e.village_id = a)) $$;

create or replace function kv_market(p_item text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); base numeric := (kv_item_defs()->p_item->>'price')::numeric; merchant boolean;
begin
  if base is null then raise exception 'Item inválido.'; end if;
  merchant := exists (select 1 from kv_residents where village_id = v.id and status = 'morador' and job = 'comerciante');
  return jsonb_build_object('item', p_item, 'fee', kv_fee(v.id), 'stock', kv_has(v.id, p_item), 'ryo', v.ryo,
    'npc_buy', case when kv_item_defs()->p_item->>'kind' = 'raro' then null else round(base * case when merchant then 1.3 else 1.5 end, 2) end,
    'npc_sell', round(base * 0.6, 2),
    'sells', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'qty', o.qty - o.filled, 'price', o.price, 'village', x.name, 'mine', o.village_id = v.id) order by o.price, o.id), '[]')
      from kv_orders o join kv_villages x on x.id = o.village_id where o.open and o.item = p_item and o.side = 'venda'),
    'buys', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'qty', o.qty - o.filled, 'price', o.price, 'village', x.name, 'mine', o.village_id = v.id) order by o.price desc, o.id), '[]')
      from kv_orders o join kv_villages x on x.id = o.village_id where o.open and o.item = p_item and o.side = 'compra'),
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('qty', qty, 'price', price, 'at', at) order by id desc), '[]')
      from (select * from kv_deals where item = p_item order by id desc limit 10) d),
    'mine', (select coalesce(jsonb_agg(to_jsonb(o) order by o.id desc), '[]') from kv_orders o where o.village_id = v.id and o.open));
end $$;

create or replace function kv_order(p_side text, p_item text, p_qty numeric, p_price numeric) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); o kv_orders; other kv_orders; left_q numeric; q numeric; filled_total numeric := 0;
  seller uuid; buyer uuid; fee numeric;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 2, 'O mercado');
  if kv_item_defs()->p_item is null then raise exception 'Item inválido.'; end if;
  p_qty := floor(p_qty); p_price := round(p_price, 2);
  if p_qty < 1 or p_price <= 0 then raise exception 'Quantidade e preço precisam ser positivos.'; end if;
  if p_side = 'venda' then perform kv_take(v.id, p_item, p_qty);
  elsif p_side = 'compra' then perform kv_take(v.id, 'ryo', p_qty * p_price);
  else raise exception 'Lado inválido.'; end if;
  insert into kv_orders(village_id, side, item, qty, price) values (v.id, p_side, p_item, p_qty, p_price) returning * into o;
  left_q := p_qty;
  for other in select * from kv_orders where open and item = p_item and side <> p_side and village_id <> v.id
      and ((p_side = 'compra' and price <= p_price) or (p_side = 'venda' and price >= p_price))
      order by case when p_side = 'compra' then price else -price end, id for update loop
    exit when left_q <= 0;
    if kv_embargoed(v.id, other.village_id) then continue; end if;
    q := least(left_q, other.qty - other.filled);
    seller := case when p_side = 'venda' then v.id else other.village_id end;
    buyer := case when p_side = 'compra' then v.id else other.village_id end;
    fee := kv_fee(seller);
    -- negócio sai pelo preço da ordem que já estava no livro
    perform kv_give(buyer, p_item, q);
    perform kv_give(seller, 'ryo', q * other.price * (1 - fee));
    if p_side = 'compra' and other.price < p_price then perform kv_give(v.id, 'ryo', q * (p_price - other.price)); end if;
    update kv_orders set filled = filled + q, open = (filled + q) < qty where id = other.id;
    insert into kv_deals(item, qty, price, seller, buyer) values (p_item, q, other.price, seller, buyer);
    perform kv_log_add(other.village_id, 'mercado', format('Mercado: %s %s %s por %s ryō cada.', case when other.side = 'venda' then 'vendeu' else 'comprou' end, q, kv_item_defs()->p_item->>'name', other.price));
    left_q := left_q - q; filled_total := filled_total + q;
  end loop;
  update kv_orders set filled = filled_total, open = filled_total < qty where id = o.id;
  return jsonb_build_object('filled', filled_total, 'left', left_q);
end $$;

create or replace function kv_order_cancel(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); o kv_orders;
begin
  select * into o from kv_orders where id = p_id and village_id = v.id and open for update;
  if o.id is null then raise exception 'Ordem não encontrada.'; end if;
  update kv_orders set open = false where id = o.id;
  if o.side = 'venda' then perform kv_give(v.id, o.item, o.qty - o.filled); else perform kv_give(v.id, 'ryo', (o.qty - o.filled) * o.price); end if;
end $$;

-- Comerciantes NPC: compram e vendem sempre, a preço base (garante que a economia nunca trava)
create or replace function kv_npc(p_side text, p_item text, p_qty numeric) returns numeric language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); m jsonb; total numeric;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 2, 'O mercado');
  p_qty := floor(p_qty); if p_qty < 1 then raise exception 'Quantidade inválida.'; end if;
  m := kv_market(p_item);
  if p_side = 'compra' then
    if m->>'npc_buy' is null then raise exception 'Os comerciantes não vendem itens raros. Procure no livro de ofertas.'; end if;
    total := ceil(p_qty * (m->>'npc_buy')::numeric);
    perform kv_take(v.id, 'ryo', total); perform kv_give(v.id, p_item, p_qty);
  else
    total := floor(p_qty * (m->>'npc_sell')::numeric);
    perform kv_take(v.id, p_item, p_qty); perform kv_give(v.id, 'ryo', total);
  end if;
  return total;
end $$;

-- ===================== Rotas comerciais =====================
create or replace function kv_route_propose(p_target uuid, p_give text, p_give_qty numeric, p_get text, p_get_qty numeric) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_need_torre(v.id, 3, 'Rotas comerciais');
  if p_target = v.id or not exists (select 1 from kv_villages where id = p_target and status = 'ativa') then raise exception 'Vila inválida.'; end if;
  if kv_item_defs()->p_give is null or kv_item_defs()->p_get is null or p_give_qty < 1 or p_get_qty < 1 then raise exception 'Itens ou quantidades inválidos.'; end if;
  if (select count(*) from kv_routes where (a = v.id or b = v.id) and status <> 'encerrada') >= 5 then raise exception 'Máximo de 5 rotas.'; end if;
  insert into kv_routes(a, b, give_item, give_qty, get_item, get_qty) values (v.id, p_target, p_give, floor(p_give_qty), p_get, floor(p_get_qty));
  perform kv_log_add(p_target, 'diplomacia', format('%s propôs uma rota comercial.', v.name));
end $$;

create or replace function kv_route_answer(p_id bigint, p_ok boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_routes;
begin
  select * into r from kv_routes where id = p_id and b = v.id and status = 'proposta';
  if r.id is null then raise exception 'Rota não encontrada.'; end if;
  update kv_routes set status = case when p_ok then 'ativa' else 'encerrada' end, last_run = now() - interval '23 hours' where id = r.id;
  perform kv_log_add(r.a, 'diplomacia', format('%s %s a rota comercial.', v.name, case when p_ok then 'aceitou' else 'recusou' end));
end $$;

create or replace function kv_route_cancel(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  update kv_routes set status = 'encerrada' where id = p_id and (a = v.id or b = v.id) and status <> 'encerrada';
  if not found then raise exception 'Rota não encontrada.'; end if;
end $$;

-- ===================== Amizades e presentes =====================
create or replace function kv_are_friends(x uuid, y uuid) returns boolean language sql stable as $$
  select exists (select 1 from kv_friends where status = 'amigos' and ((a = x and b = y) or (a = y and b = x))) $$;

create or replace function kv_friend_request(p_target uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_need_torre(v.id, 3, 'Amizades');
  if p_target = v.id or not exists (select 1 from kv_villages where id = p_target and status = 'ativa') then raise exception 'Vila inválida.'; end if;
  if exists (select 1 from kv_friends where (a = v.id and b = p_target) or (a = p_target and b = v.id)) then
    update kv_friends set status = 'amigos' where a = p_target and b = v.id and status = 'pedido';
    if found then perform kv_log_add(p_target, 'diplomacia', format('%s aceitou sua amizade.', v.name)); return; end if;
    raise exception 'Já existe um pedido ou amizade com essa vila.';
  end if;
  insert into kv_friends(a, b) values (v.id, p_target);
  perform kv_log_add(p_target, 'diplomacia', format('%s quer ser amiga da sua vila.', v.name));
end $$;

create or replace function kv_friend_answer(p_from uuid, p_ok boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  if p_ok then update kv_friends set status = 'amigos' where a = p_from and b = v.id and status = 'pedido';
  else delete from kv_friends where a = p_from and b = v.id and status = 'pedido'; end if;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if p_ok then perform kv_log_add(p_from, 'diplomacia', format('%s aceitou sua amizade.', v.name)); end if;
end $$;

create or replace function kv_friend_remove(p_target uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin delete from kv_friends where (a = v.id and b = p_target) or (a = p_target and b = v.id); end $$;

create or replace function kv_gift(p_target uuid, p_item text, p_qty numeric) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); t kv_villages;
begin
  select * into t from kv_villages where id = p_target and status = 'ativa';
  if t.id is null then raise exception 'Vila inválida.'; end if;
  if not kv_are_friends(v.id, t.id) and (v.alliance_id is null or v.alliance_id is distinct from t.alliance_id) then raise exception 'Só dá para presentear amigos e aliados.'; end if;
  if (select count(*) from kv_log where village_id = v.id and kind = 'presente' and at > now() - interval '1 day') >= kv_cfg('gift_daily') then
    raise exception 'Limite de % presentes por dia.', kv_cfg('gift_daily'); end if;
  p_qty := floor(p_qty);
  if p_qty < 1 or p_qty > 1000 then raise exception 'Presentes de 1 a 1000 unidades.'; end if;
  perform kv_take(v.id, p_item, p_qty); perform kv_give(t.id, p_item, p_qty);
  perform kv_log_add(v.id, 'presente', format('Você mandou %s %s para %s.', p_qty, kv_item_defs()->p_item->>'name', t.name));
  perform kv_log_add(t.id, 'diplomacia', format('%s mandou de presente %s %s.', v.name, p_qty, kv_item_defs()->p_item->>'name'));
end $$;

-- ===================== Alianças =====================
create or replace function kv_alliance_create(p_name text, p_tag text) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); aid int;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 5, 'Alianças');
  if v.alliance_id is not null then raise exception 'Você já está numa aliança.'; end if;
  if length(trim(p_name)) not between 3 and 24 or trim(p_tag) !~ '^[A-Za-z0-9]{2,5}$' then raise exception 'Nome de 3 a 24 letras e sigla de 2 a 5 letras/números.'; end if;
  perform kv_take(v.id, 'ryo', 1000);
  insert into kv_alliances(name, tag, leader) values (trim(p_name), upper(trim(p_tag)), v.id) returning id into aid;
  update kv_villages set alliance_id = aid where id = v.id;
  perform kv_feed_add('alianca', format('%s fundou a aliança [%s] %s.', v.name, upper(trim(p_tag)), trim(p_name)), v.id);
end $$;

create or replace function kv_alliance_apply(p_alliance int) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_need_torre(v.id, 5, 'Alianças');
  if v.alliance_id is not null then raise exception 'Saia da aliança atual primeiro.'; end if;
  insert into kv_alliance_requests(alliance_id, village_id) values (p_alliance, v.id) on conflict do nothing;
  perform kv_log_add((select leader from kv_alliances where id = p_alliance), 'diplomacia', format('%s pediu para entrar na aliança.', v.name));
end $$;

create or replace function kv_alliance_answer(p_village uuid, p_ok boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); al kv_alliances;
begin
  select * into al from kv_alliances where id = v.alliance_id;
  if al.leader is distinct from v.id then raise exception 'Só o líder da aliança decide.'; end if;
  delete from kv_alliance_requests where alliance_id = al.id and village_id = p_village;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if p_ok then
    if (select count(*) from kv_villages where alliance_id = al.id) >= kv_cfg('alliance_max') then raise exception 'A aliança está cheia (%).', kv_cfg('alliance_max'); end if;
    if (select alliance_id from kv_villages where id = p_village) is not null then raise exception 'Essa vila já entrou em outra aliança.'; end if;
    update kv_villages set alliance_id = al.id where id = p_village;
    delete from kv_alliance_requests where village_id = p_village;
    perform kv_log_add(p_village, 'diplomacia', format('Sua vila entrou na aliança [%s] %s.', al.tag, al.name));
    insert into kv_alliance_chat(alliance_id, village_id, text) values (al.id, null, (select name from kv_villages where id = p_village) || ' entrou na aliança.');
  end if;
end $$;

create or replace function kv_alliance_leave() returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); al kv_alliances; heir uuid;
begin
  select * into al from kv_alliances where id = v.alliance_id;
  if al.id is null then raise exception 'Você não está em aliança.'; end if;
  update kv_villages set alliance_id = null where id = v.id;
  insert into kv_alliance_chat(alliance_id, village_id, text) values (al.id, null, v.name || ' saiu da aliança.');
  if al.leader = v.id then
    select id into heir from kv_villages where alliance_id = al.id order by prestige desc limit 1;
    if heir is null then update kv_regions set owner_alliance = null where owner_alliance = al.id; delete from kv_alliances where id = al.id;
    else update kv_alliances set leader = heir where id = al.id; end if;
  end if;
end $$;

create or replace function kv_alliance_kick(p_village uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  if (select leader from kv_alliances where id = v.alliance_id) is distinct from v.id then raise exception 'Só o líder expulsa.'; end if;
  if p_village = v.id then raise exception 'Use "sair".'; end if;
  update kv_villages set alliance_id = null where id = p_village and alliance_id = v.alliance_id;
  perform kv_log_add(p_village, 'diplomacia', 'Sua vila foi expulsa da aliança.');
end $$;

create or replace function kv_alliance_say(p_text text) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  if v.alliance_id is null then raise exception 'Você não está em aliança.'; end if;
  if length(trim(p_text)) not between 1 and 400 then raise exception 'Mensagem de 1 a 400 letras.'; end if;
  insert into kv_alliance_chat(alliance_id, village_id, text) values (v.alliance_id, v.id, trim(p_text));
end $$;

create or replace function kv_alliance_deposit(p_item text, p_qty numeric) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  if v.alliance_id is null then raise exception 'Você não está em aliança.'; end if;
  p_qty := floor(p_qty); perform kv_take(v.id, p_item, p_qty);
  update kv_alliances set bank = jsonb_set(bank, array[p_item], to_jsonb(coalesce((bank->>p_item)::numeric, 0) + p_qty)) where id = v.alliance_id;
  insert into kv_alliance_chat(alliance_id, village_id, text) values (v.alliance_id, null, format('%s depositou %s %s no banco.', v.name, p_qty, kv_item_defs()->p_item->>'name'));
end $$;

create or replace function kv_alliance_withdraw(p_village uuid, p_item text, p_qty numeric) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); al kv_alliances;
begin
  select * into al from kv_alliances where id = v.alliance_id;
  if al.leader is distinct from v.id then raise exception 'Só o líder distribui o banco.'; end if;
  if (select alliance_id from kv_villages where id = p_village) is distinct from al.id then raise exception 'Essa vila não é da aliança.'; end if;
  p_qty := floor(p_qty);
  if coalesce((al.bank->>p_item)::numeric, 0) < p_qty or p_qty < 1 then raise exception 'O banco não tem isso.'; end if;
  update kv_alliances set bank = jsonb_set(bank, array[p_item], to_jsonb((bank->>p_item)::numeric - p_qty)) where id = al.id;
  perform kv_give(p_village, p_item, p_qty);
  insert into kv_alliance_chat(alliance_id, village_id, text) values (al.id, null, format('O líder enviou %s %s do banco para %s.', p_qty, kv_item_defs()->p_item->>'name', (select name from kv_villages where id = p_village)));
end $$;

create or replace function kv_embargo(p_village uuid, p_on boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  if (select leader from kv_alliances where id = v.alliance_id) is distinct from v.id then raise exception 'Só o líder decreta embargos.'; end if;
  if p_on then insert into kv_embargoes values (v.alliance_id, p_village) on conflict do nothing;
    perform kv_log_add(p_village, 'diplomacia', format('A aliança [%s] decretou embargo contra sua vila no mercado.', (select tag from kv_alliances where id = v.alliance_id)));
  else delete from kv_embargoes where alliance_id = v.alliance_id and village_id = p_village; end if;
end $$;

-- ===================== Tratados =====================
create or replace function kv_treaty_active(x uuid, y uuid) returns boolean language sql stable as $$
  select exists (select 1 from kv_treaties where status = 'ativo' and ((a = x and b = y) or (a = y and b = x))) $$;

create or replace function kv_treaty_propose(p_target uuid) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  if p_target = v.id then raise exception 'Vila inválida.'; end if;
  if exists (select 1 from kv_treaties where status in ('proposto','ativo') and ((a = v.id and b = p_target) or (a = p_target and b = v.id))) then raise exception 'Já existe um tratado.'; end if;
  insert into kv_treaties(a, b) values (v.id, p_target);
  perform kv_log_add(p_target, 'diplomacia', format('%s propôs um pacto de não agressão.', v.name));
end $$;

create or replace function kv_treaty_answer(p_id bigint, p_ok boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); t kv_treaties;
begin
  select * into t from kv_treaties where id = p_id and b = v.id and status = 'proposto';
  if t.id is null then raise exception 'Tratado não encontrado.'; end if;
  if p_ok then update kv_treaties set status = 'ativo' where id = t.id;
    perform kv_feed_add('diplomacia', format('%s e %s assinaram um pacto de não agressão.', (select name from kv_villages where id = t.a), v.name), v.id);
  else delete from kv_treaties where id = t.id; end if;
  perform kv_log_add(t.a, 'diplomacia', format('%s %s o pacto.', v.name, case when p_ok then 'assinou' else 'recusou' end));
end $$;

create or replace function kv_treaty_break(p_id bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); t kv_treaties; other uuid;
begin
  select * into t from kv_treaties where id = p_id and (a = v.id or b = v.id) and status = 'ativo';
  if t.id is null then raise exception 'Tratado não encontrado.'; end if;
  other := case when t.a = v.id then t.b else t.a end;
  update kv_treaties set status = 'quebrado' where id = t.id;
  update kv_villages set traitor_until = now() + interval '7 days' where id = v.id;
  update kv_residents set mood = mood - 15 where village_id = v.id and status = 'morador';
  perform kv_log_add(v.id, 'diplomacia', 'Você quebrou um tratado: o povo desaprova (−15) e a vila fica marcada como traidora por 7 dias.');
  perform kv_log_add(other, 'diplomacia', format('%s quebrou o pacto de não agressão com você!', v.name));
  perform kv_feed_add('diplomacia', format('%s traiu %s e quebrou um pacto.', v.name, (select name from kv_villages where id = other)), v.id);
end $$;

-- ===================== Casamentos arranjados entre vilas =====================
create or replace function kv_proposal(p_target uuid, p_mine bigint, p_theirs bigint, p_dowry numeric) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); a kv_residents; b kv_residents;
begin
  if not kv_are_friends(v.id, p_target) and (v.alliance_id is null or v.alliance_id is distinct from (select alliance_id from kv_villages where id = p_target)) then
    raise exception 'Casamentos arranjados só com amigos e aliados.'; end if;
  select * into a from kv_residents where id = p_mine and village_id = v.id and status = 'morador';
  select * into b from kv_residents where id = p_theirs and village_id = p_target and status = 'morador';
  if a.id is null or b.id is null then raise exception 'Morador não encontrado.'; end if;
  if a.sex = b.sex then raise exception 'O casal precisa ter um homem e uma mulher.'; end if;
  if a.spouse_id is not null or b.spouse_id is not null then raise exception 'Os dois precisam estar solteiros.'; end if;
  if kv_age(a.born_at) < 16 or kv_age(b.born_at) < 16 then raise exception 'Os dois precisam ter 16 anos ou mais.'; end if;
  if b.is_kage then raise exception 'O Kage não pode se mudar.'; end if;
  if p_dowry < 0 then raise exception 'Dote inválido.'; end if;
  perform kv_take(v.id, 'ryo', p_dowry);
  insert into kv_proposals(from_village, to_village, my_resident, their_resident, dowry) values (v.id, p_target, a.id, b.id, p_dowry);
  perform kv_log_add(p_target, 'diplomacia', format('%s pede a mão de %s para %s, com dote de %s ryō.', v.name, b.name, a.name, p_dowry));
end $$;

create or replace function kv_proposal_answer(p_id bigint, p_ok boolean) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); p kv_proposals; a kv_residents; b kv_residents;
begin
  select * into p from kv_proposals where id = p_id and to_village = v.id and status = 'aberta';
  if p.id is null then raise exception 'Proposta não encontrada.'; end if;
  if not p_ok then
    update kv_proposals set status = 'recusada' where id = p.id; perform kv_give(p.from_village, 'ryo', p.dowry);
    perform kv_log_add(p.from_village, 'diplomacia', format('%s recusou o casamento proposto. O dote voltou.', v.name)); return;
  end if;
  select * into a from kv_residents where id = p.my_resident and status = 'morador' and spouse_id is null;
  select * into b from kv_residents where id = p.their_resident and village_id = v.id and status = 'morador' and spouse_id is null;
  if a.id is null or b.id is null then raise exception 'Algum dos noivos não está mais disponível.'; end if;
  update kv_residents set village_id = p.from_village, spouse_id = a.id, mood = mood + 15, defender = false, job = null, busy_until = null where id = b.id;
  update kv_residents set spouse_id = b.id, mood = mood + 15 where id = a.id;
  update kv_proposals set status = 'aceita' where id = p.id;
  perform kv_give(v.id, 'ryo', p.dowry);
  update kv_residents set mood = mood - 4 where village_id = v.id and status = 'morador' and (id in (b.father_id, b.mother_id) or mother_id = b.mother_id);
  perform kv_log_add(v.id, 'casamento', format('%s se mudou para %s para casar com %s (+%s ryō de dote).', b.name, (select name from kv_villages where id = p.from_village), a.name, p.dowry));
  perform kv_log_add(p.from_village, 'casamento', format('%s chegou de %s e se casou com %s. Sangue novo na vila!', b.name, v.name, a.name));
  perform kv_feed_add('casamento', format('Casamento político: %s (%s) e %s (%s).', a.name, (select name from kv_villages where id = p.from_village), b.name, v.name), v.id);
end $$;

-- ===================== Guerra =====================
create or replace function kv_attack(p_target uuid, p_objective text, p_ninjas bigint[]) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); t kv_villages; mins numeric; arr timestamptz; spd numeric;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 4, 'Ataques');
  select * into t from kv_villages where id = p_target and status = 'ativa';
  if t.id is null or t.id = v.id then raise exception 'Alvo inválido.'; end if;
  if p_objective not in ('saque','sequestro') then raise exception 'Objetivo inválido.'; end if;
  if greatest(t.protected_until, t.created_at + make_interval(days => kv_cfg('beginner_days')::int)) > now() then raise exception '% está sob proteção.', t.name; end if;
  if v.created_at + make_interval(days => kv_cfg('beginner_days')::int) > now() then
    update kv_villages set protected_until = now() where id = v.id;   -- atacar encerra a própria proteção de iniciante
  end if;
  if abs(kv_torre(t.id) - kv_torre(v.id)) > 1 then raise exception 'Só dá para atacar vilas de nível parecido (Torre ±1).'; end if;
  if v.alliance_id is not null and v.alliance_id = t.alliance_id then raise exception 'Não dá para atacar um aliado.'; end if;
  if kv_treaty_active(v.id, t.id) then raise exception 'Há um pacto de não agressão com %. Quebre o pacto primeiro.', t.name; end if;
  select avg(speed) into spd from kv_residents where id = any(p_ninjas);
  mins := (15 + 10 * kv_dist(v.region_id, t.region_id)) * (1.15 - coalesce(spd, 0) / 200.0) * case when v.country = 'vento' then 0.9 else 1 end;
  arr := now() + make_interval(secs => (mins * 60)::int);
  perform kv_take_ninjas(v.id, p_ninjas, 1, 8, arr, 0, 16);
  update kv_residents set defender = false where id = any(p_ninjas);
  insert into kv_attacks(attacker, defender, region_id, objective, ninja_ids, arrives_at) values (v.id, t.id, t.region_id, p_objective, p_ninjas, arr);
  perform kv_log_add(t.id, 'guerra', format('ALERTA: %s enviou %s ninja(s) para %s a vila. Chegam em %s min. Escale a defesa e peça reforço à aliança!',
    v.name, array_length(p_ninjas, 1), case p_objective when 'saque' then 'saquear' else 'sequestrar alguém de' end, round(mins)));
  if t.alliance_id is not null then
    insert into kv_alliance_chat(alliance_id, village_id, text) values (t.alliance_id, null, format('ALERTA: %s está atacando %s!', v.name, t.name));
  end if;
  return jsonb_build_object('arrives_at', arr);
end $$;

create or replace function kv_conquer(p_region int, p_ninjas bigint[]) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); g kv_regions; mins numeric; arr timestamptz;
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 6, 'Conquistar regiões');
  if v.alliance_id is null then raise exception 'Só alianças conquistam regiões.'; end if;
  select * into g from kv_regions where id = p_region;
  if g.id is null or g.kind in ('vila','ruina_vila') then raise exception 'Essa região não pode ser conquistada.'; end if;
  if g.owner_alliance = v.alliance_id then raise exception 'A região já é da sua aliança.'; end if;
  mins := 20 + 10 * kv_dist(v.region_id, g.id); arr := now() + make_interval(secs => (mins * 60)::int);
  perform kv_take_ninjas(v.id, p_ninjas, 2, 8, arr, 1, 16);
  insert into kv_attacks(attacker, defender, region_id, objective, ninja_ids, arrives_at) values (v.id, null, g.id, 'conquista', p_ninjas, arr);
end $$;

create or replace function kv_war() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  return jsonb_build_object(
    'defense', kv_defense_power(v.id), 'gear', kv_gear(v.id), 'powder', kv_has(v.id, 'polvora'), 'torre', kv_torre(v.id),
    'protected_until', greatest(v.protected_until, v.created_at + make_interval(days => kv_cfg('beginner_days')::int)),
    'outgoing', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'target', coalesce(x.name, g.name), 'objective', a.objective, 'arrives_at', a.arrives_at, 'n', array_length(a.ninja_ids,1)) order by a.arrives_at), '[]')
      from kv_attacks a left join kv_villages x on x.id = a.defender left join kv_regions g on g.id = a.region_id where a.attacker = v.id and not a.resolved),
    'incoming', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'from', x.name, 'objective', a.objective, 'arrives_at', a.arrives_at, 'n', array_length(a.ninja_ids,1)) order by a.arrives_at), '[]')
      from kv_attacks a join kv_villages x on x.id = a.attacker where a.defender = v.id and not a.resolved),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'mine', a.attacker = v.id, 'objective', a.objective, 'at', a.arrives_at, 'report', a.report) order by a.arrives_at desc), '[]')
      from (select * from kv_attacks where resolved and (attacker = v.id or defender = v.id) order by arrives_at desc limit 20) a),
    'targets', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'kage', kv_username(x.id), 'torre', kv_bld(x.id, 'torre'),
        'dist', kv_dist(v.region_id, x.region_id), 'prestige', x.prestige, 'alliance', (select tag from kv_alliances where id = x.alliance_id),
        'protected', greatest(x.protected_until, x.created_at + make_interval(days => kv_cfg('beginner_days')::int)) > now(),
        'treaty', kv_treaty_active(v.id, x.id), 'ally', v.alliance_id is not null and x.alliance_id = v.alliance_id, 'traitor', x.traitor_until > now())
        order by kv_dist(v.region_id, x.region_id)), '[]')
      from kv_villages x where x.status = 'ativa' and x.id <> v.id));
end $$;

-- ===================== Exame Chunin =====================
create or replace function kv_exam_current() returns kv_exams language plpgsql volatile as $$
declare e kv_exams;
begin
  select * into e from kv_exams where not resolved order by ends_at limit 1;
  if e.id is null then
    -- termina no próximo domingo às 21h (horário de Brasília = 00h UTC de segunda)
    insert into kv_exams(ends_at) values (date_trunc('week', now()) + interval '7 days') returning * into e;
  end if;
  return e;
end $$;

create or replace function kv_exam_enter(p_ids bigint[]) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_exams := kv_exam_current();
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 4, 'O Exame Chunin');
  if coalesce(array_length(p_ids, 1), 0) <> 3 then raise exception 'Inscreva exatamente 3 genins.'; end if;
  if (select count(distinct id) from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank = 0 and kv_age(born_at) >= 12) <> 3 then
    raise exception 'Os 3 precisam ser genins (ninjas sem patente) com 12 anos ou mais.'; end if;
  insert into kv_exam_entries(exam_id, village_id, resident_ids) values (e.id, v.id, p_ids)
  on conflict (exam_id, village_id) do update set resident_ids = excluded.resident_ids;
end $$;

-- ===================== Lendários =====================
create or replace function kv_legends_info() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := (select x from kv_villages x where owner = auth.uid() and status = 'ativa');
begin
  return jsonb_build_object(
    'mine', v.id, 'torre', case when v.id is null then 0 else kv_torre(v.id) end,
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'char', to_jsonb(k), 'method', e.method, 'region', g.name, 'region_id', g.id,
        'ends_at', e.ends_at, 'question', e.puzzle->>'question', 'bonus', l.bonus, 'strength', l.strength,
        'entries', (select count(*) from kv_event_entries where event_id = e.id),
        'my', (select jsonb_build_object('score', score, 'tries', tries, 'last_try', last_try, 'ninjas', ninja_ids) from kv_event_entries where event_id = e.id and village_id = v.id),
        'leader', (select x.name from kv_event_entries en join kv_villages x on x.id = en.village_id where en.event_id = e.id and e.method <> 'estrategia' order by en.score desc limit 1)
      ) order by e.ends_at), '[]')
      from kv_events e join kv_characters k on k.id = e.char_id join kv_legends l on l.char_id = e.char_id left join kv_regions g on g.id = e.region_id where not e.resolved),
    'legends', (select coalesce(jsonb_agg(jsonb_build_object('char', to_jsonb(k), 'status', l.status, 'method', l.method, 'bonus', l.bonus, 'strength', l.strength,
        'village', x.name, 'village_id', x.id, 'mine', x.id = v.id, 'next_event_at', l.next_event_at) order by k.favourites desc), '[]')
      from kv_legends l join kv_characters k on k.id = l.char_id left join kv_villages x on x.id = l.village_id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('name', k.name, 'winner', x.name, 'at', e.ends_at) order by e.ends_at desc), '[]')
      from (select * from kv_events where resolved order by ends_at desc limit 10) e join kv_characters k on k.id = e.char_id left join kv_villages x on x.id = e.winner));
end $$;

create or replace function kv_event_enter(p_event int, p_ninjas bigint[]) returns void language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_events; sc numeric; until_t timestamptz := now() + interval '6 hours';
begin
  perform kv_process(v.id);
  perform kv_need_torre(v.id, 5, 'Eventos de lendários');
  select * into e from kv_events where id = p_event and not resolved and ends_at > now();
  if e.id is null then raise exception 'Esse evento já terminou.'; end if;
  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and is_legend) >= kv_cfg('max_legends') then
    raise exception 'Sua vila já tem % lendários vivos.', kv_cfg('max_legends'); end if;
  if e.method = 'estrategia' then raise exception 'Este lendário se conquista resolvendo o enigma.'; end if;
  if exists (select 1 from kv_event_entries where event_id = e.id and village_id = v.id and cardinality(ninja_ids) > 0) then raise exception 'Sua vila já participa.'; end if;
  if e.method = 'duelo' then
    perform kv_take_ninjas(v.id, p_ninjas, 1, 1, until_t, 0, 16);
    select kv_power(r) * kv_gear(v.id) into sc from kv_residents r where r.id = p_ninjas[1];
  elsif e.method = 'comboio' then
    perform kv_take_ninjas(v.id, p_ninjas, 1, 4, until_t, 0, 16);
    select sum(def * 2 + atk) + kv_bld(v.id, 'muralha') * 40 into sc from kv_residents where id = any(p_ninjas);
  elsif e.method = 'cura' then
    perform kv_take_ninjas(v.id, p_ninjas, 1, 4, until_t, 0, 14);
    select sum(intel * 2 + chakra) + kv_bld(v.id, 'hospital') * 60
      + 30 * (select count(*) from kv_residents where village_id = v.id and status = 'morador' and job = 'medico') into sc from kv_residents where id = any(p_ninjas);
  else -- felicidade: só se inscreve; a pontuação é a felicidade média no fim
    p_ninjas := '{}'; sc := 0;
  end if;
  insert into kv_event_entries(event_id, village_id, ninja_ids, score) values (e.id, v.id, p_ninjas, sc)
  on conflict (event_id, village_id) do update set ninja_ids = excluded.ninja_ids, score = excluded.score;
end $$;

create or replace function kv_event_answer(p_event int, p_answer text) returns boolean language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_events; en kv_event_entries;
begin
  perform kv_need_torre(v.id, 5, 'Eventos de lendários');
  select * into e from kv_events where id = p_event and not resolved and ends_at > now() for update;
  if e.id is null then raise exception 'Esse evento já terminou.'; end if;
  if e.method <> 'estrategia' then raise exception 'Esse evento não tem enigma.'; end if;
  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and is_legend) >= kv_cfg('max_legends') then
    raise exception 'Sua vila já tem % lendários vivos.', kv_cfg('max_legends'); end if;
  insert into kv_event_entries(event_id, village_id) values (e.id, v.id) on conflict do nothing;
  select * into en from kv_event_entries where event_id = e.id and village_id = v.id;
  if en.last_try > now() - interval '10 minutes' then raise exception 'Espere 10 minutos entre tentativas.'; end if;
  update kv_event_entries set tries = tries + 1, last_try = now() where event_id = e.id and village_id = v.id;
  if lower(trim(p_answer)) = lower(e.puzzle->>'answer') then
    update kv_event_entries set score = 1 where event_id = e.id and village_id = v.id;
    perform kv_finish_event(e.id, v.id);
    return true;
  end if;
  return false;
end $$;

-- ===================== Feed e ranking =====================
create or replace function kv_feed_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(f) order by f.id desc), '[]') from (select * from kv_feed order by id desc limit 60) f $$;

create or replace function kv_ranking() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'season', (select to_jsonb(s) from kv_seasons s where not closed order by id desc limit 1),
    'villages', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'kage', kv_username(x.id), 'prestige', x.prestige, 'torre', kv_bld(x.id, 'torre'),
        'country', x.country, 'titles', x.titles, 'alliance', (select tag from kv_alliances where id = x.alliance_id),
        'pop', (select count(*) from kv_residents where village_id = x.id and status = 'morador'),
        'legends', (select count(*) from kv_residents where village_id = x.id and status = 'morador' and is_legend)) order by x.prestige desc), '[]')
      from kv_villages x where x.status = 'ativa'),
    'alliances', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'tag', a.tag,
        'territories', (select count(*) from kv_regions where owner_alliance = a.id),
        'members', (select count(*) from kv_villages where alliance_id = a.id),
        'prestige', (select coalesce(sum(prestige), 0) from kv_villages where alliance_id = a.id))
        order by (select count(*) from kv_regions where owner_alliance = a.id) desc, (select coalesce(sum(prestige), 0) from kv_villages where alliance_id = a.id) desc), '[]')
      from kv_alliances a),
    'lineages', (select coalesce(jsonb_agg(l order by (l->>'avg')::numeric desc), '[]') from (
      select jsonb_build_object('clan', c.name, 'color', c.color, 'village', x.name, 'n', count(*), 'avg', round(avg(kv_power(r)))) l
      from kv_residents r join kv_clans c on c.id = r.clan_id join kv_villages x on x.id = r.village_id
      where r.status = 'morador' and x.status = 'ativa' group by c.name, c.color, x.name having count(*) >= 2 order by avg(kv_power(r)) desc limit 20) t)) $$;

-- ===================== Diplomacia (tela) =====================
create or replace function kv_diplomacy() returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); al kv_alliances;
begin
  perform kv_process(v.id);
  perform kv_exam_current();
  select * into v from kv_villages where id = v.id;
  select * into al from kv_alliances where id = v.alliance_id;
  return jsonb_build_object(
    'me', v.id, 'torre', kv_torre(v.id),
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'kage', kv_username(x.id), 'status', f.status, 'incoming', f.b = v.id)), '[]')
      from kv_friends f join kv_villages x on x.id = case when f.a = v.id then f.b else f.a end where (f.a = v.id or f.b = v.id) and x.status = 'ativa'),
    'alliance', case when al.id is null then null else jsonb_build_object('id', al.id, 'name', al.name, 'tag', al.tag, 'leader', al.leader, 'bank', al.bank,
      'members', (select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'kage', kv_username(x.id), 'prestige', x.prestige, 'torre', kv_bld(x.id, 'torre')) order by x.prestige desc) from kv_villages x where x.alliance_id = al.id),
      'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'prestige', x.prestige)), '[]') from kv_alliance_requests r join kv_villages x on x.id = r.village_id where r.alliance_id = al.id),
      'chat', (select coalesce(jsonb_agg(jsonb_build_object('at', c.at, 'text', c.text, 'from', x.name) order by c.id), '[]') from (select * from kv_alliance_chat where alliance_id = al.id order by id desc limit 50) c left join kv_villages x on x.id = c.village_id),
      'embargoes', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name)), '[]') from kv_embargoes e join kv_villages x on x.id = e.village_id where e.alliance_id = al.id),
      'territories', (select count(*) from kv_regions where owner_alliance = al.id)) end,
    'alliances', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'tag', a.tag, 'members', (select count(*) from kv_villages where alliance_id = a.id),
        'requested', exists (select 1 from kv_alliance_requests where alliance_id = a.id and village_id = v.id))), '[]') from kv_alliances a),
    'treaties', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'status', t.status, 'incoming', t.b = v.id,
        'other', (select name from kv_villages where id = case when t.a = v.id then t.b else t.a end))), '[]')
      from kv_treaties t where (t.a = v.id or t.b = v.id) and t.status in ('proposto','ativo')),
    'routes', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'status', r.status, 'incoming', r.b = v.id, 'runs', r.runs, 'last_run', r.last_run,
        'other', (select name from kv_villages where id = case when r.a = v.id then r.b else r.a end),
        'give_item', case when r.a = v.id then r.give_item else r.get_item end, 'give_qty', case when r.a = v.id then r.give_qty else r.get_qty end,
        'get_item', case when r.a = v.id then r.get_item else r.give_item end, 'get_qty', case when r.a = v.id then r.get_qty else r.give_qty end)), '[]')
      from kv_routes r where (r.a = v.id or r.b = v.id) and r.status <> 'encerrada'),
    'proposals', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'incoming', p.to_village = v.id, 'dowry', p.dowry,
        'from', (select name from kv_villages where id = p.from_village), 'to', (select name from kv_villages where id = p.to_village),
        'mine', (select name from kv_residents where id = p.my_resident), 'theirs', (select name from kv_residents where id = p.their_resident))), '[]')
      from kv_proposals p where (p.from_village = v.id or p.to_village = v.id) and p.status = 'aberta'),
    'gifts_left', kv_cfg('gift_daily') - (select count(*) from kv_log where village_id = v.id and kind = 'presente' and at > now() - interval '1 day'),
    'exam', (select jsonb_build_object('id', e.id, 'ends_at', e.ends_at,
        'entrants', (select count(*) from kv_exam_entries where exam_id = e.id),
        'mine', (select to_jsonb(resident_ids) from kv_exam_entries where exam_id = e.id and village_id = v.id),
        'last', (select results from kv_exams where resolved order by id desc limit 1)) from kv_exams e where not e.resolved order by ends_at limit 1)
  );
end $$;
