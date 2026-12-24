-- Dois poderes que qualquer vila pode buscar, sem depender de clã raro.
-- Selo Byakugou: o ninja médico de plantão, com controle de chakra fino, guarda chakra na testa por dias. Cheio, dá HP, poder, cura em dobro e salva a pessoa da morte uma vez.
--   coluna selo: c = chakra guardado (0 a 100), n = quantas vezes encheu, at = quando encheu pela última vez.
-- Oito Portões: quem tem corpo forte abre um portão por vez no Campo de Treino, até o 7º. O 8º é uma escolha sem volta: 3 horas com o triplo da força e a pessoa morre.
--   coluna portao: g = portões abertos (0 a 7), x = treino do próximo (0 a 100), on = está treinando, at = quando abriu o último, m = até quando vive depois do 8º.
set local lock_timeout = '4s';

alter table kv_residents add column if not exists selo jsonb;
alter table kv_residents add column if not exists portao jsonb;
create index if not exists kv_residents_poderes on kv_residents(village_id) where selo is not null or portao is not null;

---------------------------------------------------------------- contas dos dois poderes
create or replace function kv_selo_on(p jsonb) returns boolean language sql immutable set search_path to 'public' as $$ select coalesce((p->>'c')::numeric, 0) >= 100 $$;
create or replace function kv_gates(p jsonb) returns int language sql immutable set search_path to 'public' as $$ select coalesce((p->>'g')::int, 0) $$;
create or replace function kv_gate_name(g int) returns text language sql immutable set search_path to 'public' as $$
  select (array['Portão da Abertura', 'Portão da Cura', 'Portão da Vida', 'Portão da Dor', 'Portão do Limite', 'Portão da Visão', 'Portão da Maravilha', 'Portão da Morte'])[g] $$;
-- controle de chakra: média de inteligência e chakra. Shizune não formou o selo por falta dele
create or replace function kv_control(r kv_residents) returns numeric language sql immutable set search_path to 'public' as $$ select (coalesce(r.intel, 0) + coalesce(r.chakra, 0)) / 2.0 $$;
create or replace function kv_selo_need() returns int language sql immutable set search_path to 'public' as $$ select 105 $$;
-- % por dia: 10 dias para um genin, menos a cada patente e com mais controle. Quem já formou uma vez enche no dobro do ritmo
create or replace function kv_selo_rate(r kv_residents) returns numeric language sql immutable set search_path to 'public' as $$
  select 10 * (1 + 0.15 * least(4, greatest(0, coalesce(r.rank, 0)))) * least(1.5, greatest(1, kv_control(r) / kv_selo_need())) * case when coalesce((r.selo->>'n')::int, 0) > 0 then 2 else 1 end $$;
-- força física: ataque vale em dobro, com resistência e velocidade
create or replace function kv_body(r kv_residents) returns numeric language sql immutable set search_path to 'public' as $$ select (2 * coalesce(r.atk, 0) + coalesce(r.def, 0) + coalesce(r.speed, 0)) / 4.0 $$;
-- corpo que cada portão pede; no clã Might o corpo aguenta mais cedo
create or replace function kv_gate_need(g int, p_clan int) returns int language sql immutable set search_path to 'public' as $$ select (array[100, 104, 109, 115, 122, 130, 140])[g] - case when p_clan = 102 then 8 else 0 end $$;
-- % por dia do portão g: 1, 1, 1,5, 2, 2,5, 3 e 4 dias para um genin
create or replace function kv_gate_rate(r kv_residents, g int) returns numeric language sql immutable set search_path to 'public' as $$
  select 100 / (array[1, 1, 1.5, 2, 2.5, 3, 4])[g] * (1 + 0.15 * least(4, greatest(0, coalesce(r.rank, 0)))) * least(1.5, greatest(1, kv_body(r) / 100)) * case when r.clan_id = 102 then 1.25 else 1 end $$;
create or replace function kv_gate_moves(g int, p_oito boolean) returns text[] language sql immutable set search_path to 'public' as $$
  select case when g > 0 then array[kv_gate_name(case when p_oito then 8 else g end)] else '{}' end || case when g >= 1 then array['Lótus Primária'] else '{}' end || case when g >= 3 then array['Lótus Reversa'] else '{}' end
    || case when g >= 6 then array['Pavão da Manhã'] else '{}' end || case when g >= 7 then array['Tigre do Meio-Dia'] else '{}' end || case when p_oito then array['Elefante do Entardecer', 'Guy da Noite'] else '{}' end $$;
-- a força de sempre, sem o triplo do 8º portão: é a que vale nos rankings e no preço
create or replace function kv_power_base(r kv_residents) returns numeric language sql stable set search_path to 'public' as $$ select kv_power(r) / case when r.portao ? 'm' then 3 else 1 end $$;

---------------------------------------------------------------- quem chega
-- personagem do anime chega com o que tem no anime; quem muda de vila ou entra no plantão deixa a vaga do treino
create or replace function kv_dom_set() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' then
    if (new.village_id is distinct from old.village_id or new.medic and not old.medic) and new.portao is not null then new.portao := new.portao - 'on'; end if;
    if new.char_id is not distinct from old.char_id then return new; end if;
  end if;
  if new.char_id is not null then
    if new.selo is null and new.char_id in (145, 2767, 56691) then new.selo := '{"c": 100, "n": 1}'; end if;   -- Sakura, Tsunade e Mito
    if new.portao is null then new.portao := case new.char_id when 307 then '{"g": 7, "x": 0}' when 149716 then '{"g": 7, "x": 0}' when 306 then '{"g": 6, "x": 0}' when 85 then '{"g": 1, "x": 0}' end::jsonb; end if;   -- Guy, Duy, Lee e Kakashi
  end if;
  if tg_op = 'INSERT' and new.portao is not null then new.portao := new.portao - 'on' - 'm'; end if;
  return new;
end $$;
drop trigger if exists kv_zy_dom on kv_residents;
create trigger kv_zy_dom before insert or update of char_id, village_id, medic on kv_residents for each row execute function kv_dom_set();
update kv_residents set selo = '{"c": 100, "n": 1}' where char_id in (145, 2767, 56691) and selo is null;
update kv_residents set portao = case char_id when 306 then '{"g": 6, "x": 0}' when 85 then '{"g": 1, "x": 0}' else '{"g": 7, "x": 0}' end::jsonb where char_id in (307, 149716, 306, 85) and portao is null;

---------------------------------------------------------------- treino
-- a janela de evolução de uma pessoa só: z = como estava, n = como ficou
create or replace function kv_evo_one(p_kind text, p_title text, z kv_residents, n kv_residents, p_extra jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare mv jsonb;
begin
  mv := (select jsonb_agg(j->'n') from jsonb_array_elements(kv_kit(n)->'jutsus') j where not exists (select 1 from jsonb_array_elements(kv_kit(z)->'jutsus') k where k->>'n' = j->>'n'));
  insert into kv_evo(village_id, kind, title, auto, who) values (n.village_id, p_kind, p_title, false, jsonb_build_array(jsonb_build_object('id', n.id, 'n', n.name, 'a0', jsonb_build_array(z.atk, z.def, z.chakra, z.speed, z.intel), 'a1', jsonb_build_array(n.atk, n.def, n.chakra, n.speed, n.intel),
    'p0', round(kv_power(z)), 'p1', round(kv_power(n)), 't0', kv_teach(z), 't1', kv_teach(n), 'f0', round(n.form, 1), 'f1', round(n.form, 1), 'k0', n.rank, 'k1', n.rank, 'g0', kv_gene_pct(z.iv), 'g1', kv_gene_pct(n.iv), 'h0', kv_hp(z), 'h1', kv_hp(n), 'mv', mv) || p_extra));
end $$;

-- um dia de selo e de portões, junto com o treino diário da vila
create or replace function kv_dom_train(p_v uuid, p_days numeric) returns void language plpgsql security definer set search_path to 'public' as $$
declare r kv_residents; n kv_residents; z kv_residents; c0 numeric; c1 numeric; nv int; m numeric; d numeric; x numeric; g int; g0 int; f numeric; ivn int[]; vn text; ca int; ci int;
begin
  -- Selo Byakugou
  for r in select q.* from kv_residents q where q.village_id = p_v and q.status = 'morador' and q.role = 'ninja' and q.rank >= 0 and not kv_selo_on(q.selo)
      and (coalesce((q.selo->>'n')::int, 0) > 0 or q.medic and coalesce(q.injured_until, now()) <= now() and kv_control(q) >= kv_selo_need()) order by q.id for update loop
    c0 := coalesce((r.selo->>'c')::numeric, 0); nv := coalesce((r.selo->>'n')::int, 0); c1 := round(least(100, c0 + greatest(0, p_days) * kv_selo_rate(r)), 4);
    -- só a primeira vez ensina: chakra e inteligência sobem junto com a barra, e os genes no fim
    m := kv_ev_mult(r.clan_id, r.purity) + kv_eye_ev(r.olho); ca := 0; ci := 0; ivn := coalesce(r.iv, array_fill(15, array[7]));
    if nv = 0 then
      ca := greatest(0, floor(16 * m * c1 / 100 + 0.001) - floor(16 * m * c0 / 100 + 0.001)); ci := greatest(0, floor(10 * m * c1 / 100 + 0.001) - floor(10 * m * c0 / 100 + 0.001));
      if c1 >= 100 then ivn := kv_gene_add(ivn, array[3, 0, 0, 3, 3, 0, 0], 1); ca := ca + ivn[4] / 3 - coalesce(r.iv[4], 15) / 3; ci := ci + ivn[5] / 3 - coalesce(r.iv[5], 15) / 3; end if;
    end if;
    update kv_residents set chakra = chakra + ca, intel = intel + ci, iv = case when nv = 0 and c1 >= 100 then ivn else iv end,
      selo = jsonb_build_object('c', c1, 'n', nv + (c1 >= 100)::int) || case when c1 >= 100 then jsonb_build_object('at', now()) when r.selo ? 'at' then jsonb_build_object('at', r.selo->'at') else '{}' end where id = r.id returning * into n;
    continue when c1 < 100;
    if nv > 0 then perform kv_log_add(p_v, 'selo', format('O Selo Byakugou de %s está cheio de novo. Poder %s → %s.', n.name, round(kv_power(r)), round(kv_power(n)))); continue; end if;
    z := n; z.selo := null; z.chakra := n.chakra - floor(16 * m) - (n.iv[4] / 3 - coalesce(r.iv[4], 15) / 3); z.intel := n.intel - floor(10 * m) - (n.iv[5] / 3 - coalesce(r.iv[5], 15) / 3); z.iv := r.iv;
    perform kv_evo_one('selo', 'Selo Byakugou', z, n, '{}');
    select name into vn from kv_villages where id = p_v;
    perform kv_log_add(p_v, 'selo', format('%s formou o Selo Byakugou! Todo o chakra guardado agora protege a sua vida. Poder %s → %s.', n.name, round(kv_power(z)), round(kv_power(n))));
    perform kv_feed_add('selo', format('%s, de %s, formou o Selo Byakugou.', n.name, vn), p_v);
  end loop;
  -- Oito Portões. Sem o Campo de Treino (vila que recomeçou a temporada), ninguém treina
  if exists (select 1 from kv_residents where village_id = p_v and portao ? 'on') and kv_gate_slots(p_v) = 0 then update kv_residents set portao = portao - 'on' where village_id = p_v and portao ? 'on'; return; end if;
  for r in select q.* from kv_residents q where q.village_id = p_v and q.status = 'morador' and q.role = 'ninja' and q.rank >= 0 and q.portao->>'on' = 'true' and not q.medic order by q.id for update loop
    d := greatest(0, p_days); g0 := kv_gates(r.portao); g := g0; x := coalesce((r.portao->>'x')::numeric, 0); m := kv_ev_mult(r.clan_id, r.purity) + kv_eye_ev(r.olho); n := r;
    while g < 7 and d > 0 and kv_body(n) >= kv_gate_need(g + 1, r.clan_id) loop
      f := (100 - x) / kv_gate_rate(n, g + 1);
      if d < f then x := x + d * kv_gate_rate(n, g + 1); d := 0; exit; end if;
      d := d - f; g := g + 1; x := 0; ivn := kv_gene_add(coalesce(n.iv, array_fill(15, array[7])), array[1, 1, 1, 0, 0, 1, 0], 1);
      n.atk := n.atk + round(4 * m) + ivn[2] / 3 - coalesce(n.iv[2], 15) / 3; n.def := n.def + round(2 * m) + ivn[3] / 3 - coalesce(n.iv[3], 15) / 3; n.speed := n.speed + round(3 * m) + ivn[6] / 3 - coalesce(n.iv[6], 15) / 3; n.iv := ivn;
    end loop;
    n.portao := jsonb_build_object('g', g, 'x', round(x, 4)) || case when g < 7 then '{"on": true}'::jsonb else '{}' end || case when g > g0 then jsonb_build_object('at', now()) when r.portao ? 'at' then jsonb_build_object('at', r.portao->'at') else '{}' end;
    update kv_residents set portao = n.portao, atk = n.atk, def = n.def, speed = n.speed, iv = n.iv where id = r.id;
    continue when g = g0;
    perform kv_evo_one('portao', format('%sº portão aberto', g), r, n, jsonb_build_object('o0', g0, 'o1', g));
    perform kv_log_add(p_v, 'portao', format('%s abriu o %sº portão, o %s! Poder %s → %s.', n.name, g, kv_gate_name(g), round(kv_power(r)), round(kv_power(n))) || case when g = 7 then ' O próximo é o último, e não tem volta.' else '' end);
    if g >= 6 then select name into vn from kv_villages where id = p_v; perform kv_feed_add('portao', format('%s, de %s, abriu o %sº dos Oito Portões.', n.name, vn, g), p_v); end if;
  end loop;
end $$;

---------------------------------------------------------------- o selo salva a vida uma vez
create or replace function kv_selo_save(r kv_residents, p_where text) returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if r.selo is null then return false; end if;
  update kv_residents set selo = selo || '{"c": 0}', injured_until = greatest(coalesce(injured_until, now()), now() + interval '24 hours') where id = r.id and status = 'morador' and kv_selo_on(selo);
  if not found then return false; end if;
  perform kv_log_add(r.village_id, 'selo', format('%s ia morrer %s, mas o Selo Byakugou se abriu e curou as feridas. Agora ele guarda chakra de novo, no dobro do ritmo.', r.name, p_where));
  return true;
end $$;

---------------------------------------------------------------- vagas do treino dos portões e o 8º
create or replace function kv_gate_slots(p_v uuid) returns int language sql stable set search_path to 'public' as $$ select 2 * kv_bld(p_v, 'campo_treino') $$;

create or replace function kv_gate_set(p_id bigint, p_on boolean) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; g int; n int;
begin
  perform 1 from kv_villages where id = v.id for update; perform kv_process(v.id);
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador' for update;
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if not coalesce(p_on, false) then update kv_residents set portao = portao - 'on' where id = r.id and portao is not null; return '{"on": false}'; end if;
  n := kv_gate_slots(v.id); g := kv_gates(r.portao);
  if n = 0 then raise exception 'Construa o Campo de Treino primeiro.'; end if;
  if r.portao->>'on' = 'true' then return '{"on": true}'; end if;
  if r.role <> 'ninja' or r.rank < 0 then raise exception 'Só ninjas formados treinam os portões.'; end if;
  if kv_age(r.born_at) < 12 then raise exception 'O treino dos portões começa aos 12 anos.'; end if;
  if r.loan_from is not null or r.captive_from is not null then raise exception '% não é morador fixo da vila.', r.name; end if;
  if r.medic then raise exception '% está de plantão no hospital.', r.name; end if;
  if g >= 7 then raise exception '% já abriu os 7 portões que o treino alcança.', r.name; end if;
  if kv_body(r) < kv_gate_need(g + 1, r.clan_id) then raise exception 'O corpo de % ainda não aguenta: força física % de %.', r.name, floor(kv_body(r)), kv_gate_need(g + 1, r.clan_id); end if;
  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and role = 'ninja' and portao->>'on' = 'true') >= n then raise exception 'As % vagas do Campo de Treino estão ocupadas. Melhore o prédio para ter mais.', n; end if;
  update kv_residents set portao = coalesce(portao, '{"g": 0, "x": 0}') || '{"on": true}' where id = r.id;
  perform kv_log_add(v.id, 'portao', format('%s começou a treinar o %sº portão, o %s.', r.name, g + 1, kv_gate_name(g + 1)));
  return '{"on": true}';
end $$;

create or replace function kv_gate_eighth(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; n kv_residents; fim timestamptz := now() + interval '3 hours';
begin
  perform 1 from kv_villages where id = v.id for update; perform kv_process(v.id);
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador' for update;
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if r.portao ? 'm' then raise exception 'O 8º portão de % já está aberto.', r.name; end if;
  if kv_gates(r.portao) < 7 or r.role <> 'ninja' then raise exception 'É preciso ter os 7 portões abertos.'; end if;
  if kv_age(r.born_at) < 18 then raise exception 'Só um adulto pode fazer essa escolha.'; end if;
  if r.is_kage then raise exception 'O Kage não pode abandonar a vila assim.'; end if;
  if r.loan_from is not null or r.captive_from is not null then raise exception '% não é morador fixo da vila.', r.name; end if;
  if r.jin is not null then raise exception '% guarda uma besta com cauda e não pode abrir o 8º portão.', r.name; end if;
  if exists (select 1 from kv_keep where owner = v.owner and resident_id = r.id) then raise exception '% foi escolhido para ficar na próxima temporada. Escolha outra pessoa em Moradores antes.', r.name; end if;
  if r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
  if r.injured_until > now() then raise exception '% está ferido.', r.name; end if;
  update kv_residents set portao = (portao - 'on') || jsonb_build_object('m', fim, 'at', now()), rest_until = null where id = r.id returning * into n;
  perform kv_evo_one('portao', '8º portão aberto', r, n, '{"o0": 7, "o1": 8}');
  perform kv_log_add(v.id, 'portao', format('%s abriu o 8º portão, o Portão da Morte. Poder %s → %s por 3 horas. Depois, não volta mais.', r.name, round(kv_power(r)), round(kv_power(n))));
  perform kv_feed_add('portao', format('%s, de %s, abriu o Portão da Morte.', r.name, v.name), v.id);
  return jsonb_build_object('until', fim, 'power', round(kv_power(n)));
end $$;

-- acabou o tempo do 8º portão: quem está fora aguenta até voltar da luta
create or replace function kv_gate_end(p_v uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare r kv_residents;
begin
  for r in select * from kv_residents where village_id = p_v and portao ? 'm' and status = 'morador' and (portao->>'m')::timestamptz <= now() and coalesce(busy_until, '-infinity') <= now() - interval '5 minutes' for update loop
    perform kv_lose_resident(r, 'morto', 'Portão da Morte');
    perform kv_log_add(p_v, 'morte', format('%s abriu os Oito Portões e lutou até virar cinzas. A vila inteira se lembra.', r.name));
    update kv_villages set prestige = prestige + 10 where id = p_v;
  end loop;
end $$;

---------------------------------------------------------------- as funções que já existem passam a olhar para os dois poderes
do $mig$
declare t record; src text; n int; lb text := chr(10);
begin
  for t in select * from (values
    ('kv_power', '    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, ''poder'') else 1 end', '    * case when kv_selo_on(r.selo) then 1.08 else 1 end * (1 + 0.05 * kv_gates(r.portao)) * case when r.portao ? ''m'' then 3 else 1 end' || lb || '    * case when r.is_kage then 1 + 0.05 * kv_kage_skill_of(r.id, ''poder'') else 1 end'),
    ('kv_hp', '    * case when r.is_kage then', '    * case when kv_selo_on(r.selo) then 1.15 else 1 end * case when r.is_kage then'),
    ('kv_medic_eff', 'case when kv_kit(r)::text ~', 'case when kv_selo_on(r.selo) then 2 when kv_kit(r)::text ~'),
    ('kv_kit', '  if r.gear is not null then js := js ||', '  if kv_selo_on(r.selo) then js := js || ''{"n": "Selo Byakugou: Cem Curas", "own": true}''::jsonb; end if;' || lb
      || '  if kv_gates(r.portao) > 0 then js := js || coalesce((select jsonb_agg(jsonb_build_object(''n'', m, ''own'', true) order by o) from unnest(kv_gate_moves(kv_gates(r.portao), r.portao ? ''m'')) with ordinality q5(m, o) where not exists (select 1 from jsonb_array_elements(js) jt(jx) where lower(jx->>''n'') = lower(m))), ''[]''); end if;' || lb || '  if r.gear is not null then js := js ||'),
    ('kv_move_fx', 'when s ~ ''modo sábio|kata dos sapos'' then', 'when s ~ ''^portão d'' then ''portoes'' when s ~ ''^selo byakugou'' then ''byakugou'' when s ~ ''modo sábio|kata dos sapos'' then'),
    ('kv_move_info', 'when s ~ ''mil anos|', 'when s ~ ''^portão da (abertura|cura)'' then 2 when s ~ ''^portão da (vida|dor)'' then 3 when s ~ ''^portão d[ao] (limite|visão)'' then 4 when s ~ ''^portão d'' then 5 when s ~ ''mil anos|'),
    ('kv_move_info', 'case when s !~ ''fogo|', 'case when s ~ ''^portão d'' then ''f'' when s !~ ''fogo|'),
    ('kv_card', '''olho'', r.olho - ''h'',', '''olho'', r.olho - ''h'', ''selo'', r.selo, ''portao'', r.portao - ''on'','),
    ('kv_worth', '(250 + kv_power(r) * 3', '(250 + kv_power_base(r) * 3 + case when coalesce((r.selo->>''n'')::int, 0) > 0 then 1500 else 0 end + (array[0, 100, 250, 450, 750, 1200, 1800, 2600])[kv_gates(r.portao) + 1]'),
    ('kv_pact_why', 'when r.jin is not null then', 'when r.portao ? ''m'' then ''abriu o Portão da Morte'' when r.jin is not null then'),
    ('kv_keep_ok', 'and not r.is_kage and', 'and not r.is_kage and not coalesce(r.portao ? ''m'', false) and'),
    ('kv_rank_build', 'then kv_power(r) end pw', 'then kv_power_base(r) end pw'),
    ('kv_awards_calc', 'round(avg(kv_power(r)))', 'round(avg(kv_power_base(r)))'),
    ('kv_ranking', 'round(avg(kv_power(r)))', 'round(avg(kv_power_base(r)))'),
    ('kv_ranking', 'order by avg(kv_power(r)) desc', 'order by avg(kv_power_base(r)) desc'),
    ('kv_push_kind', '''olho'') then ''missao''', '''olho'', ''selo'', ''portao'') then ''missao'''),
    ('kv_teams_train', '  perform kv_sage_train(v, dias);', '  perform kv_sage_train(v, dias);' || lb || '  perform kv_dom_train(v, dias);'),
    -- os portões cobram do corpo: 5% a mais de descanso por portão depois de cada missão
    ('kv_process', '* rest_mult / early)::int)', '* rest_mult / early * (1 + 0.05 * kv_gates(portao)))::int)'),
    ('kv_process', '  begin perform kv_auto_graduate(v.id);', '  perform kv_gate_end(v.id);' || lb || '  begin perform kv_auto_graduate(v.id);'),
    ('kv_process', '          perform kv_lose_resident(r, ''morto'', ''missão: ''', '          if kv_selo_save(r, ''na missão'') then casualty := coalesce(casualty || '', '', '''') || r.name || '' ferido (o Selo Byakugou salvou da morte)''; continue; end if;' || lb || '          perform kv_lose_resident(r, ''morto'', ''missão: '''),
    ('kv_resolve_expedition', '        perform kv_lose_resident(r, ''morto'',', '        if kv_selo_save(r, ''na expedição'') then fates := fates || jsonb_build_object(''name'', r.name, ''fate'', ''ferido''); continue; end if;' || lb || '        perform kv_lose_resident(r, ''morto'','),
    ('kv_resolve_ambush', '      perform kv_lose_resident(r, ''morto'', ''emboscada'');', '      if kv_selo_save(r, ''numa emboscada'') then fa := fa || jsonb_build_object(''name'', r.name, ''fate'', ''ferido''); continue; end if;' || lb || '      perform kv_lose_resident(r, ''morto'', ''emboscada'');'),
    ('kv_resolve_ambush', '        perform kv_lose_resident(r, ''morto'', ''emboscada de ''', '        if kv_selo_save(r, ''numa emboscada'') then dead := coalesce(dead || '', '', '''') || r.name || '' ferido (o Selo Byakugou salvou da morte)''; fd := fd || jsonb_build_object(''name'', r.name, ''fate'', ''ferido''); continue; end if;' || lb || '        perform kv_lose_resident(r, ''morto'', ''emboscada de '''),
    ('kv_resolve_attack', '      perform kv_lose_resident(r, ''morto'', ''batalha'');', '      if kv_selo_save(r, ''na batalha'') then fates := fates || jsonb_build_object(''name'', r.name, ''fate'', ''ferido''); continue; end if;' || lb || '      perform kv_lose_resident(r, ''morto'', ''batalha'');'),
    ('kv_resolve_attack', '        perform kv_lose_resident(r, ''morto'', ''defendendo a vila'');', '        if kv_selo_save(r, ''defendendo a vila'') then dfates := dfates || jsonb_build_object(''name'', r.name, ''fate'', ''ferido''); continue; end if;' || lb || '        perform kv_lose_resident(r, ''morto'', ''defendendo a vila'');'),
    ('kv_jin_resolve', '    perform kv_lose_resident(x, ''morto'',', '    if kv_selo_save(x, ''no ataque da besta'') then feridos := feridos + 1; continue; end if;' || lb || '    perform kv_lose_resident(x, ''morto'','),
    ('kv_exam_apply', '    if x.fate = ''morto'' then', '    if x.fate = ''morto'' and kv_selo_save(r, ''no Exame Chunin'') then update kv_exam_ninjas set fate = ''ferido'' where id = x.id;' || lb || '    elsif x.fate = ''morto'' then'),
    -- as lutas ao vivo: o portão bate muito mais forte e cobra vida de quem usa; o selo cura e, uma vez por luta, não deixa cair
    ('kv_fight', 'sg text[] := array['''', ''''];', 'sg text[] := array['''', '''']; bk boolean[] := array[false, false]; abriu boolean[] := array[false, false]; gt int;'),
    ('kv_fight', '    sg[i] := coalesce(', '    bk[i] := ''byakugou'' = any(fx); gt := coalesce((select max(z) from generate_series(1, 8) z where kv_gate_name(z) = any(nm)), 0);' || lb
      || '    if gt > 0 then fo[i] := fo[i] * (1 + 0.06 * gt); sx[i] := sx[i] * (1 + 0.04 * gt); sp[i] := sp[i] * (1 + 0.02 * gt); end if;   -- portões abertos: mais força, fôlego e velocidade' || lb || '    sg[i] := coalesce('),
    ('kv_fight', 'not (fx[j] in (''cura'', ''lesmas'')', 'not (fx[j] in (''cura'', ''lesmas'', ''byakugou'')'),
    ('kv_fight', 'when fx[j] in (''sapos'', ''cobras'', ''lesmas'') then 4', 'when fx[j] in (''sapos'', ''cobras'', ''lesmas'', ''portoes'') then 4'),
    ('kv_fight', 'case f when ''sapos'' then 1.25', 'case f when ''portoes'' then 1.55 when ''byakugou'' then 0.65 when ''sapos'' then 1.25'),
    ('kv_fight', '      hp[o] := greatest(0, hp[o] - d);', '      hp[o] := greatest(0, hp[o] - d);' || lb || '      if hp[o] <= 0 and bk[o] and not abriu[o] then abriu[o] := true; hp[o] := mx[o] * 0.1; e := ''renasce''; end if;'),
    ('kv_fight', 'elsif f in (''cura'', ''lesmas'') then hp[s] := least(mx[s], hp[s] + mx[s] * 0.1);', 'elsif f in (''cura'', ''lesmas'', ''byakugou'') then hp[s] := least(mx[s], hp[s] + mx[s] * 0.1);'),
    ('kv_fight', '    ev := ev || jsonb_build_array(', '    if f = ''portoes'' then hp[s] := greatest(least(hp[s], 1), hp[s] - mx[s] * (0.01 + 0.02 * rk[g] / 5.0)); end if;' || lb || '    ev := ev || jsonb_build_array(')
  ) z(f, a, b) loop
    select pg_get_functiondef(oid) into src from pg_proc where proname = t.f and pronamespace = 'public'::regnamespace;
    n := (length(src) - length(replace(src, t.a, ''))) / length(t.a);
    if n is distinct from 1 then raise exception 'kv_0102: trecho de % apareceu % vezes: %', t.f, n, t.a; end if;
    execute replace(src, t.a, t.b);
  end loop;
end $mig$;

do $mig$
declare f record;
begin
  for f in select oid::regprocedure p from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'kv\_selo%' or proname like 'kv\_gate%' or proname like 'kv\_dom\_%' or proname in ('kv_control', 'kv_body', 'kv_power_base', 'kv_evo_one')) loop execute format('revoke all on function %s from public, anon, authenticated', f.p); end loop;
end $mig$;
grant execute on function kv_gate_set(bigint, boolean), kv_gate_eighth(bigint) to authenticated;
