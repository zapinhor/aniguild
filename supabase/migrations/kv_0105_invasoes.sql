-- Pacote da guerra, parte 2 de 6: invasões com alvo escolhido.
--   O alvo é uma pessoa de um clã, um lendário, o jinchuuriki ou uma relíquia (armas e pergaminhos entram aqui).
--   Em silêncio (sombra): 1 a 4 ninjas, 4 etapas (muro, guardas, alvo e fuga), demora mais, quase ninguém morre e a chance é maior. Uma falha é perdoada, a segunda entrega o grupo.
--     Muro e fuga pedem velocidade, guardas pedem carisma, achar o alvo pede inteligência. Do outro lado contam a inteligência e a velocidade de quem defende, muralha, polícia e Torre.
--   Lutando (assalto): 4 a 12 ninjas, só o tempo da viagem, mais mortes e chance menor. Vale a força contra metade da defesa da vila: ninguém chega a tempo inteiro.
--   Nunca é garantido: 85% no máximo em silêncio, 50% lutando.
set local lock_timeout = '4s';
create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin
  if n <> 1 then raise exception '% tem % vezes o trecho: %', p_fn, n, left(p_de, 60); end if;
  execute replace(d, p_de, p_para);
end $$;

create table if not exists kv_invasions(
  id bigint generated always as identity primary key, attacker uuid not null, defender uuid not null,
  kind text not null, ref bigint not null, label text not null, style text not null, plan text, ids bigint[] not null,
  started_at timestamptz not null default now(), arrives_at timestamptz not null, ends_at timestamptz not null,
  seen_at timestamptz, told boolean not null default false, est int, resolved boolean not null default false, win boolean, report jsonb, report_def jsonb);
create index if not exists kv_invasions_open on kv_invasions(ends_at) where not resolved;
create index if not exists kv_invasions_att on kv_invasions(attacker, id desc); create index if not exists kv_invasions_def on kv_invasions(defender, id desc);
alter table kv_invasions enable row level security;
alter table kv_attacks drop constraint if exists kv_attacks_objective_check;
alter table kv_attacks add constraint kv_attacks_objective_check check (objective in ('saque', 'sequestro', 'conquista', 'invasao'));
alter table kv_villages add column if not exists alert_until timestamptz;   -- guarda dobrada pelo Kage

---------------------------------------------------------------- contas
-- num grupo conta mais quem é melhor naquilo: 55% do melhor e 45% da média
create or replace function kv_spy(p_ids bigint[]) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('n', count(*), 'i', coalesce(round(0.55 * max(intel) + 0.45 * avg(intel), 1), 40), 'c', coalesce(round(0.55 * max(charisma) + 0.45 * avg(charisma), 1), 40), 's', coalesce(round(0.55 * max(speed) + 0.45 * avg(speed), 1), 40),
    'a', count(*) filter (where anbu), 'wi', (array_agg(name order by intel desc, id))[1], 'wc', (array_agg(name order by charisma desc, id))[1], 'ws', (array_agg(name order by speed desc, id))[1]) from kv_residents where id = any(p_ids) and status = 'morador' $$;
-- vigilância: quem está na defesa, os muros, a polícia e a Torre
create or replace function kv_watch(v uuid) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare d jsonb := kv_defense_power(v); g jsonb; m numeric; w int; al boolean;
begin
  g := kv_spy(array(select jsonb_array_elements_text(d->'ids')::bigint)); w := (d->>'wall')::int; al := coalesce((select alert_until > now() from kv_villages where id = v), false);
  m := (1 + kv_brew(v, 'vigia')) * case when al then 1.3 else 1 end;
  return jsonb_build_object('muro', round(((g->>'i')::numeric + (g->>'s')::numeric) / 2 * (1 + 0.06 * least(8, w)) * m), 'guardas', round(0.7 * (g->>'i')::numeric * (1 + least(0.25, (d->>'police')::int * 0.01)) * m),
    'alvo', round((g->>'i')::numeric * (1 + 0.02 * kv_torre(v)) * m), 'fuga', round((g->>'s')::numeric * m), 'total', (d->>'total')::numeric, 'ids', d->'ids', 'wall', w, 'police', (d->>'police')::int, 'n', (g->>'n')::int, 'alert', al, 'seal', kv_brew(v, 'vigia') > 0);
end $$;
create or replace function kv_inv_plans() returns jsonb language sql immutable set search_path to 'public' as $$ select '{
  "noite": {"name": "Escalar à noite", "min": 1, "d": "Pelos telhados, no escuro. Muro +15%, guardas −10%."},
  "disfarce": {"name": "Entrar disfarçado", "min": 1, "d": "Como mercadores, pela porta da frente. O carisma também passa o muro. Guardas +20%, fuga −10%."},
  "isca": {"name": "Criar uma distração", "min": 3, "d": "Um grupo faz barulho longe do alvo. Achar o alvo +20% e 30% mais rápido, mas o dobro de feridos."}
}'::jsonb $$;
create or replace function kv_inv_calc(va uuid, vd uuid, p_kind text, p_ref bigint, p_style text, p_plan text, p_ids bigint[]) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare a kv_villages; d kv_villages; t jsonb := kv_spy(p_ids); w jsonb := kv_watch(vd); q numeric[]; p numeric[] := '{}'; tf numeric := 1; sz numeric; i int; x numeric; none numeric := 1; one numeric := 0; at numeric; df numeric; trip numeric; stay numeric := 0; win numeric;
begin
  select * into a from kv_villages where id = va; select * into d from kv_villages where id = vd;
  if p_kind = 'jinchuuriki' then tf := 1.3; elsif p_kind = 'reliquia' then tf := case when (select kv_relic_tier(code) from kv_relics where id = p_ref) >= 3 then 1.15 else 1 end;
  elsif p_kind = 'pessoa' then tf := case when (select is_legend from kv_residents where id = p_ref) then 1.15 else 1 end; end if;
  trip := (15 + 10 * kv_dist(a.region_id, d.region_id)) * kv_clamp(1.15 - (t->>'s')::numeric / 200, 0.4, 1.1) * case when a.country = 'vento' then 0.9 else 1 end;
  if p_style = 'sombra' then
    sz := (array[1.06, 1, 0.95, 0.9])[kv_clamp((t->>'n')::int, 1, 4)::int] * (1 + least(0.12, 0.04 * (t->>'a')::int));
    q := array[
      case p_plan when 'disfarce' then (t->>'c')::numeric * 1.25 when 'isca' then ((t->>'s')::numeric + (t->>'i')::numeric) / 2 else (t->>'s')::numeric * 1.15 end / greatest(1, (w->>'muro')::numeric),
      (t->>'c')::numeric * 1.15 * case p_plan when 'disfarce' then 1.2 when 'noite' then 0.9 else 1 end / greatest(1, (w->>'guardas')::numeric),
      (t->>'i')::numeric * case p_plan when 'isca' then 1.2 else 1 end / greatest(1, (w->>'alvo')::numeric),
      (t->>'s')::numeric * case p_plan when 'disfarce' then 0.9 else 1 end / greatest(1, (w->>'fuga')::numeric * tf)];
    for i in 1..4 loop x := round(kv_clamp(0.68 * power(q[i] * sz, 0.7), 0.2, 0.82), 3); p := p || x; one := one * x + none * (1 - x); none := none * x; end loop;
    win := none + one; stay := 180 * kv_clamp(100 / greatest(1, (t->>'s')::numeric), 0.6, 1.4) * case p_plan when 'isca' then 0.7 else 1 end;
  else
    at := kv_group_power(p_ids, va) * case when kv_legend_bonus(va, 'ataque') then 1.2 else 1 end * kv_beast_bonus(va) * case when a.country = 'raio' then 1.1 else 1 end * (1 + least(10, kv_has(va, 'polvora')) / 100);
    df := (w->>'total')::numeric * 0.5 * tf * case when (w->>'alert')::boolean then 1.15 else 1 end; win := round(kv_clamp(0.65 / (1 + power(greatest(1, df) / greatest(1, at), 1.2)), 0.05, 0.5), 3);
  end if;
  return jsonb_build_object('p', to_jsonb(p), 'win', round(win, 3), 'trip', round(greatest(8, trip)), 'stay', round(stay), 'att', round(at), 'def', round(df), 'hint', round(kv_clamp(0.35 * (w->>'alvo')::numeric / greatest(1, (t->>'i')::numeric), 0.1, 0.7), 2), 'spy', t, 'watch', w - 'ids');
end $$;

-- por que o alvo não pode ser levado; nulo = pode
create or replace function kv_inv_why(va uuid, vd uuid, p_kind text, p_ref bigint) returns text language plpgsql stable set search_path to 'public' as $$
declare r kv_residents; j kv_jin; x kv_relics;
begin
  case p_kind
    when 'cla' then if not exists (select 1 from kv_residents where village_id = vd and status = 'morador' and p_ref in (clan_id, clan2_id) and not is_kage and jin is null and kv_age(born_at) >= 16) then return 'Não há adultos desse clã na vila, fora o Kage.'; end if;
    when 'pessoa' then select * into r from kv_residents where id = p_ref;
      if r.id is null or r.status <> 'morador' or r.village_id <> vd then return 'Essa pessoa não está mais na vila.'; elsif r.is_kage then return 'O Kage nunca fica sozinho. Escolha outra pessoa.'; elsif r.jin is not null then return 'Essa pessoa guarda uma besta. Escolha o alvo Jinchuuriki.';
      elsif kv_age(r.born_at) < 16 and r.captive_from is distinct from va then return 'Menores de 16 anos não são alvo.'; end if;
    when 'jinchuuriki' then select * into j from kv_jin where village_id = vd and resident_id = p_ref;
      if j.tails is null then return 'Essa vila não tem jinchuuriki.'; elsif j.warn_until is not null then return 'O selo está fraco e a vila inteira vigia o jinchuuriki. Espere passar.'; elsif exists (select 1 from kv_beasts where village_id = va) then return 'Sua vila já guarda uma besta com cauda.';
      elsif (select is_kage from kv_residents where id = j.resident_id) then return 'O jinchuuriki é o Kage. Ele nunca fica sozinho.'; end if;
    when 'reliquia' then select * into x from kv_relics where id = p_ref; if x.id is null or x.village_id <> vd then return 'Essa relíquia não está mais na vila.'; elsif x.lot is not null then return 'Essa relíquia está em leilão.'; end if;
    else return 'Alvo inválido.'; end case;
  return null;
end $$;
create or replace function kv_inv_block(v kv_villages, t kv_villages) returns text language sql stable set search_path to 'public' as $$
  select case when t.id is null or t.id = v.id or t.status <> 'ativa' or t.master or v.master then 'Vila inválida.' when kv_shield(t) > now() then t.name || ' está sob proteção.' when abs(kv_torre(t.id) - kv_torre(v.id)) > 1 then 'Só dá para invadir vilas de nível parecido (Torre ±1).'
    when v.alliance_id is not null and v.alliance_id = t.alliance_id then 'Não dá para invadir um aliado.' when kv_treaty_active(v.id, t.id) then format('Há um pacto de não agressão com %s. Quebre o pacto primeiro.', t.name)
    when exists (select 1 from kv_invasions where attacker = v.id and defender = t.id and win and ends_at > now() - interval '3 days') then format('Vocês já levaram algo de %s nos últimos 3 dias. Os vigias de lá estão atrás de vocês.', t.name) end $$;

---------------------------------------------------------------- telas
create or replace function kv_inv_targets(p_target uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_villages;
begin
  select * into t from kv_villages where id = p_target and status = 'ativa' and not master; if t.id is null then raise exception 'Vila inválida.'; end if;
  return jsonb_build_object('id', t.id, 'why', kv_inv_block(v, t),
    'clans', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'n', z.n) order by z.n, c.name), '[]') from (select k, count(*) n from kv_residents r, unnest(array[r.clan_id, r.clan2_id]) k where r.village_id = t.id and r.status = 'morador' and not r.is_kage and r.jin is null and kv_age(r.born_at) >= 16 and k is not null group by k) z join kv_clans c on c.id = z.k),
    'legends', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'image', r.image, 'sex', r.sex, 'power', round(kv_power(r)), 'tier', r.tier, 'legend', r.is_legend) order by r.is_legend desc, r.tier desc, kv_power(r) desc), '[]') from (select * from kv_residents q where q.village_id = t.id and q.status = 'morador' and q.char_id is not null and not q.is_kage and q.jin is null and kv_age(q.born_at) >= 16 order by q.is_legend desc, q.tier desc limit 80) r),
    'jin', (select jsonb_build_object('id', r.id, 'name', r.name, 'image', r.image, 'sex', r.sex, 'power', round(kv_power(r)), 'tails', j.tails, 'beast', b.name, 'why', kv_inv_why(v.id, t.id, 'jinchuuriki', r.id)) from kv_jin j join kv_residents r on r.id = j.resident_id join kv_beasts b on b.tails = j.tails where j.village_id = t.id),
    'relics', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'code', x.code, 'uses', x.uses, 'plus', nullif(x.plus, 0), 'holder', (select name from kv_residents where id = x.resident_id)) order by kv_relic_tier(x.code) desc, x.id), '[]') from kv_relics x where x.village_id = t.id and x.lot is null),
    'mine', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'image', r.image, 'sex', r.sex, 'power', round(kv_power(r)), 'until', r.captive_until) order by r.captive_until), '[]') from kv_residents r where r.village_id = t.id and r.captive_from = v.id and r.captive_until > now() and r.status = 'morador'));
end $$;
create or replace function kv_inv_preview(p_target uuid, p_kind text, p_ref bigint, p_style text, p_plan text, p_ids bigint[]) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c jsonb;
begin
  p_ids := array(select id from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador'); if cardinality(p_ids) = 0 then return null; end if;
  if not exists (select 1 from kv_villages where id = p_target and status = 'ativa' and not master) then raise exception 'Vila inválida.'; end if;
  c := kv_inv_calc(v.id, p_target, p_kind, p_ref, case when p_style = 'assalto' then 'assalto' else 'sombra' end, p_plan, p_ids);
  -- palpite, não número exato: de 5 em 5
  return jsonb_build_object('win', round((c->>'win')::numeric * 20) * 5, 'steps', (select coalesce(jsonb_agg(round(x::numeric * 10) * 10), '[]') from jsonb_array_elements_text(c->'p') x), 'mins', (c->>'trip')::int + (c->>'stay')::int, 'trip', (c->>'trip')::int, 'spy', c->'spy');
end $$;

create or replace function kv_inv_start(p_target uuid, p_kind text, p_ref bigint, p_style text, p_plan text, p_ids bigint[]) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_villages; w text; c jsonb; arr timestamptz; fim timestamptz; lb text; n int; seen timestamptz;
begin
  perform kv_process(v.id); perform 1 from kv_villages where id = v.id for update; select * into v from kv_villages where id = v.id;
  perform kv_need_torre(v.id, 4, 'Invadir vilas');
  select * into t from kv_villages where id = p_target; w := kv_inv_block(v, t); if w is not null then raise exception '%', w; end if;
  if p_style not in ('sombra', 'assalto') then raise exception 'Escolha ir em silêncio ou lutando.'; end if;
  if p_style = 'sombra' and not kv_inv_plans() ? coalesce(p_plan, '') then raise exception 'Escolha um plano.'; end if;
  w := kv_inv_why(v.id, t.id, p_kind, p_ref); if w is not null then raise exception '%', w; end if;
  if (select count(*) from kv_invasions where attacker = v.id and not resolved) >= (case when kv_torre(v.id) >= 6 then 2 else 1 end) then raise exception 'Você já tem uma invasão em andamento. Espere o grupo voltar.'; end if;
  if p_kind in ('cla', 'pessoa', 'jinchuuriki') then perform kv_need_room(v.id); end if;
  p_ids := array(select distinct unnest(p_ids)); n := cardinality(p_ids);
  if exists (select 1 from kv_residents where id = any(p_ids) and is_kage) then raise exception 'O Kage não sai em invasão.'; end if;
  if exists (select 1 from kv_residents where id = any(p_ids) and (jin is not null or captive_from is not null or loan_from is not null)) then raise exception 'Jinchuuriki, prisioneiros e ninjas emprestados não vão em invasões.'; end if;
  if p_style = 'sombra' and n < (kv_inv_plans()->p_plan->>'min')::int then raise exception 'Esse plano pede pelo menos % ninjas.', kv_inv_plans()->p_plan->>'min'; end if;
  c := kv_inv_calc(v.id, t.id, p_kind, p_ref, p_style, p_plan, p_ids);
  arr := now() + make_interval(secs => ((c->>'trip')::numeric * 60)::int); fim := arr + make_interval(secs => ((c->>'stay')::numeric * 60)::int);
  perform kv_take_ninjas(v.id, p_ids, case p_style when 'sombra' then 1 else 4 end, case p_style when 'sombra' then 4 else 12 end, fim, 1, 16);
  update kv_residents set defender = false where id = any(p_ids) and defender;
  if v.created_at + make_interval(days => kv_cfg('beginner_days')::int) > now() then update kv_villages set protected_until = now(), shield_off = true where id = v.id; end if;   -- invadir encerra a própria proteção de iniciante
  lb := case p_kind when 'cla' then (select name from kv_clans where id = p_ref) when 'reliquia' then (select kv_relic_name(code) from kv_relics where id = p_ref) else (select name from kv_residents where id = p_ref) end;
  if p_style = 'assalto' then seen := now(); elsif random() < (c->>'hint')::numeric then seen := arr + (fim - arr) * (0.15 + random() * 0.6); end if;
  insert into kv_invasions(attacker, defender, kind, ref, label, style, plan, ids, arrives_at, ends_at, seen_at, told, est) values (v.id, t.id, p_kind, p_ref, lb, p_style, case when p_style = 'sombra' then p_plan end, p_ids, arr, fim, seen, p_style = 'assalto', round((c->>'win')::numeric * 100));
  if p_style = 'assalto' then
    perform kv_log_add(t.id, 'guerra', format('ALERTA: %s mandou %s ninjas contra a vila. Chegam em %s min. Escale a defesa e dobre a guarda na aba Guerra!', v.name, n, (c->>'trip')::int));
    if t.alliance_id is not null then insert into kv_alliance_chat(alliance_id, village_id, text) values (t.alliance_id, null, format('ALERTA: %s está atacando %s!', v.name, t.name)); end if;
  end if;
  return jsonb_build_object('ends_at', fim);
end $$;

create or replace function kv_inv_alert() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c numeric;
begin
  perform kv_process(v.id); select * into v from kv_villages where id = v.id for update;
  if v.alert_until > now() - interval '6 hours' then raise exception '%', case when v.alert_until > now() then 'A guarda já está dobrada.' else 'Os vigias estão exaustos. Dê 6 horas de descanso antes de dobrar a guarda de novo.' end; end if;
  c := 250 * greatest(1, kv_torre(v.id)); perform kv_take(v.id, 'ryo', c);
  update kv_villages set alert_until = now() + interval '6 hours' where id = v.id;
  update kv_residents set mood = mood - 2 where village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 0;
  return jsonb_build_object('until', now() + interval '6 hours', 'cost', c);
end $$;

---------------------------------------------------------------- jinchuuriki levado: a besta vai junto
select pg_temp.troca('kv_jin_leave()', $q$begin
  new.jin := null;$q$, $q$begin
  if current_setting('kv.jin_move', true) = '1' and new.status = 'morador' then return new; end if;   -- levado numa invasão ou de volta de um resgate
  new.jin := null;$q$);
select pg_temp.troca('kv_jin_beast()', $q$begin
  delete from kv_jin$q$, $q$begin
  if current_setting('kv.jin_move', true) = '1' then return new; end if;
  delete from kv_jin$q$);
create or replace function kv_jin_carry(p_res bigint, p_to uuid) returns boolean language plpgsql set search_path to 'public' as $$
declare j kv_jin;
begin
  select * into j from kv_jin where resident_id = p_res for update; if j.tails is null or exists (select 1 from kv_beasts where village_id = p_to and tails <> j.tails) then return false; end if;
  update kv_residents set busy_until = null where id = any(j.guard) and status = 'morador' and busy_until >= j.warn_until;
  perform set_config('kv.jin_move', '1', true);
  update kv_beasts set village_id = p_to, unleashed_until = null where tails = j.tails;
  update kv_jin set village_id = p_to, since = now(), control = greatest(5, control - 25), bond = greatest(0, bond - 15), guard = '{}', warn_at = null, warn_until = null, sign = null, calm_until = greatest(calm_until, now() + interval '12 hours'), tick_at = now() where tails = j.tails;
  return true;
end $$;
select pg_temp.troca('kv_ransom_home(kv_residents,numeric)', $q$perform kv_pact_move(r.id, h);$q$, $q$if r.jin is not null then perform kv_jin_carry(r.id, h); end if;
  perform kv_pact_move(r.id, h); perform set_config('kv.jin_move', '', true); if r.jin is not null then perform kv_jin_sync((r.jin->>'t')::int); end if;$q$);

-- leva alguém preso para outra vila: mesmas regras do sequestro antigo
create or replace function kv_capture(p_id bigint, p_to uuid) returns void language plpgsql set search_path to 'public' as $$
declare r kv_residents; o uuid; tails int;
begin
  select * into r from kv_residents where id = p_id for update; o := r.village_id; if r.jin is not null then tails := (r.jin->>'t')::int; perform kv_jin_carry(r.id, p_to); end if;
  delete from kv_teams where village_id = o and (leader_id = r.id or r.id = any(member_ids));
  update kv_villages set director_id = nullif(director_id, r.id), prof_ids = array_remove(prof_ids, r.id) where id = o and (director_id = r.id or r.id = any(prof_ids));
  update kv_residents set spouse_id = null where spouse_id = r.id;
  update kv_residents set village_id = p_to, spouse_id = null, defender = false, medic = false, anbu = false, busy_until = null, pregnant_until = null, pregnant_by = null, mood = -20, happiness = 30, job = null,
    captive_from = coalesce(r.loan_from, o), captive_until = now() + interval '7 days', ransom = null, loan_from = null, loan_until = null where id = r.id;
  perform set_config('kv.jin_move', '', true); if tails is not null then perform kv_jin_sync(tails); end if;
  if r.loan_from is not null then perform kv_log_add(r.loan_from, 'guerra', format('%s, que estava emprestado, foi levado por %s. Pague o resgate na aba Negócios.', r.name, (select name from kv_villages where id = p_to))); end if;
  if r.is_legend then update kv_legends set village_id = p_to where resident_id = r.id; end if;
  update kv_residents set mood = mood - 10 where village_id = o and status = 'morador' and (id in (r.father_id, r.mother_id) or father_id = r.id or mother_id = r.id);
end $$;
create or replace function kv_feel(p_ids bigint[], w numeric, why text) returns void language plpgsql set search_path to 'public' as $$
declare i bigint[] := array(select id from kv_residents where id = any(p_ids) and (olho is not null or dote is not null));
begin if cardinality(i) > 0 then perform kv_eye_event(i, w, why); perform kv_dote_event(i, w, why); end if; exception when others then raise warning 'poderes: %', sqlerrm; end $$;

---------------------------------------------------------------- resultado
create or replace function kv_inv_resolve(p_id bigint) returns void language plpgsql set search_path to 'public' as $$
declare i kv_invasions; va kv_villages; vd kv_villages; c jsonb; ks text[] := array['muro', 'guardas', 'alvo', 'fuga']; ws text[] := array['ws', 'wc', 'wi', 'ws']; st jsonb := '[]'; k int; ok boolean; falhas int := 0; why text; venceu boolean := false; r kv_residents; x kv_relics;
  fa jsonb := '[]'; fd jsonb := '[]'; got text; gid bigint; pres text[] := '{}'; f jsonb; silent boolean; home boolean := false; rds jsonb := '[]'; sa numeric := 0; sd numeric := 0; a numeric; b numeric; pw numeric; mortos int; defs bigint[];
begin
  select * into i from kv_invasions where id = p_id and not resolved for update skip locked; if i.id is null then return; end if;
  perform 1 from kv_villages where id in (i.attacker, i.defender) order by id for update;
  select * into va from kv_villages where id = i.attacker; select * into vd from kv_villages where id = i.defender;
  i.ids := array(select id from kv_residents where id = any(i.ids) and village_id = va.id and status = 'morador');
  update kv_residents set busy_until = null where id = any(i.ids);
  why := case when va.status <> 'ativa' or vd.status <> 'ativa' or cardinality(i.ids) = 0 then 'A missão foi cancelada.' when kv_shield(vd) > now() then vd.name || ' ficou sob proteção antes de o grupo entrar.' when va.alliance_id is not null and va.alliance_id = vd.alliance_id or kv_treaty_active(va.id, vd.id) then 'As duas vilas fizeram as pazes no caminho.' else kv_inv_why(va.id, vd.id, i.kind, i.ref) end;
  -- quem está em missão não está em casa para ser levado
  if why is null and i.kind = 'cla' then select id into gid from kv_residents where village_id = vd.id and status = 'morador' and i.ref in (clan_id, clan2_id) and not is_kage and jin is null and kv_age(born_at) >= 16 and (busy_until is null or busy_until <= now()) order by random() limit 1; if gid is null then why := 'Ninguém desse clã estava na vila.'; end if;
  elsif why is null and i.kind in ('pessoa', 'jinchuuriki') then gid := i.ref; if exists (select 1 from kv_residents where id = gid and busy_until > now()) then why := 'O alvo estava fora da vila.'; end if;
  elsif why is null then select * into x from kv_relics where id = i.ref; if x.resident_id is not null and exists (select 1 from kv_residents where id = x.resident_id and busy_until > now()) then why := 'A relíquia estava com um ninja fora da vila.'; end if; end if;
  if why is not null then
    update kv_invasions set resolved = true, win = false, report = jsonb_build_object('off', why) where id = i.id;
    if va.status = 'ativa' then perform kv_log_add(va.id, 'guerra', format('O grupo que foi a %s voltou de mãos vazias. %s', vd.name, why)); end if; return;
  end if;

  c := kv_inv_calc(va.id, vd.id, i.kind, case when i.kind = 'cla' then gid else i.ref end, i.style, i.plan, i.ids);
  defs := array(select jsonb_array_elements_text(kv_defense_power(vd.id)->'ids')::bigint);
  if i.style = 'sombra' then
    for k in 1..4 loop ok := random() < (c->'p'->>(k - 1))::numeric; st := st || jsonb_build_object('k', ks[k], 'ok', ok, 'who', c->'spy'->>(ws[k]), 'p', round((c->'p'->>(k - 1))::numeric * 100)); if not ok then falhas := falhas + 1; end if; exit when falhas >= 2; end loop;
    venceu := falhas < 2; silent := venceu and falhas = 0;
    fa := kv_battle_fates(i.ids, va.id, case when venceu then 0.003 else 0.05 end, case when venceu then 0.05 else 0.3 end * case when i.plan = 'isca' then 2 else 1 end, 18, 'invasão', 'numa invasão a ' || vd.name);
    if not venceu then fd := kv_battle_fates(defs, vd.id, 0.003, 0.08, 12, 'defendendo a vila', 'defendendo a vila'); end if;
  else
    pw := least(10, kv_has(va.id, 'polvora')); if pw > 0 then perform kv_give(va.id, 'polvora', -pw); end if;
    venceu := random() < (c->>'win')::numeric; silent := false; a := (c->>'att')::numeric; b := (c->>'def')::numeric;
    -- os três assaltos contam a mesma história do resultado
    for k in 1..3 loop sa := a * (0.8 + random() * 0.4); sd := b * (0.8 + random() * 0.4); if (k <> 2) and ((sa > sd) <> venceu) then f := to_jsonb(sa); sa := case when venceu then greatest(sa, sd) * 1.02 else least(sa, sd) * 0.98 end; sd := case when venceu then least((f#>>'{}')::numeric, sd) else greatest((f#>>'{}')::numeric, sd) end; end if; rds := rds || jsonb_build_object('atk', round(sa), 'def', round(sd)); end loop;
    fa := kv_battle_fates(i.ids, va.id, case when venceu then 0.04 else 0.1 end, case when venceu then 0.3 else 0.4 end, 24, 'invasão', 'numa invasão a ' || vd.name);
    fd := kv_battle_fates(defs, vd.id, case when venceu then 0.04 else 0.015 end, case when venceu then 0.25 else 0.12 end, 24, 'defendendo a vila', 'defendendo a vila');
  end if;
  -- quem falha pode ficar preso na outra vila
  if not venceu then
    for r in select q.* from kv_residents q where q.id in (select (z->>'id')::bigint from jsonb_array_elements(fa) z where z->>'fate' <> 'morto') and q.status = 'morador' and not q.is_kage loop
      if random() < (case i.style when 'sombra' then 0.12 else 0.06 end) and kv_room(vd.id) > 0 then perform kv_capture(r.id, vd.id); pres := pres || r.name; fa := (select jsonb_agg(case when (z->>'id')::bigint = r.id then z || '{"fate": "capturado"}' else z end) from jsonb_array_elements(fa) z); end if;
    end loop;
  else
    if i.kind = 'reliquia' then
      got := kv_relic_name(x.code); perform set_config('kv.relic_deal', '1', true);
      update kv_relics set village_id = va.id, resident_id = null, placed = false where id = x.id; perform set_config('kv.relic_deal', '', true);
      if x.resident_id is not null then perform kv_gear_sync(x.resident_id); end if;
    else
      select * into r from kv_residents where id = gid; got := r.name;
      if r.captive_from = va.id then home := true; perform kv_ransom_home(r, 0); else perform kv_capture(gid, va.id); end if;
    end if;
  end if;

  mortos := kv_fate_n(fa, 'morto') + kv_fate_n(fd, 'morto');
  update kv_villages set prestige = prestige + case when home then 8 when venceu then 12 else 0 end where id = va.id;
  update kv_villages set protected_until = greatest(protected_until, now() + case when venceu then interval '24 hours' else interval '4 hours' end), invaded_at = case when venceu then now() else invaded_at end, prestige = prestige + case when venceu then 0 else 10 end where id = vd.id;
  update kv_residents set mood = mood + case when venceu then -5 else 4 end where village_id = vd.id and status = 'morador';
  if i.style = 'assalto' and not home and not exists (select 1 from kv_attacks where attacker = vd.id and defender = va.id and started_at > now() - interval '7 days') then update kv_residents set mood = mood - 3 where village_id = va.id and status = 'morador'; end if;
  update kv_residents set xp = xp + case when venceu then 160 else 80 end, rest_until = greatest(coalesce(rest_until, now()), now() + interval '1 hour') where id = any(i.ids) and village_id = va.id and status = 'morador';
  perform kv_train(array(select id from kv_residents where id = any(i.ids) and village_id = va.id and status = 'morador'), 0.4, 25);
  perform kv_feel(i.ids, 3.5, 'na guerra'); if not silent then perform kv_feel(defs, case when venceu then 3.5 else 2 end, 'na defesa da vila'); end if;
  perform kv_tree_feed(case i.style when 'assalto' then 0.4 else 0.15 end + 0.1 * mortos);
  -- o histórico entre as vilas (relação, preços, pedidos do povo) lê kv_attacks
  insert into kv_attacks(attacker, defender, region_id, objective, ninja_ids, started_at, arrives_at, resolved, report) values (va.id, vd.id, vd.region_id, 'invasao', '{}', i.started_at, now(), true, jsonb_build_object('win', venceu));

  f := jsonb_build_object('win', venceu, 'style', i.style, 'plan', i.plan, 'steps', st, 'rounds', rds, 'silent', silent, 'got', got, 'home', home, 'taken', to_jsonb(pres), 'attackers', fa, 'defenders', fd, 'est', i.est, 'att', c->'att', 'def', c->'def');
  update kv_invasions set resolved = true, win = venceu, report = f, report_def = case when silent then jsonb_build_object('win', venceu, 'silent', true, 'got', got, 'home', home, 'style', i.style) else f - '{est,att,plan}'::text[] end where id = i.id;
  perform kv_log_add(va.id, 'guerra', case when home then format('Resgate completo! %s voltou de %s sem pagar nada.', got, vd.name) when venceu and silent then format('Ninguém viu. O grupo saiu de %s com %s.', vd.name, got) when venceu then format('O grupo venceu em %s e trouxe %s.', vd.name, got)
    else format('A invasão a %s falhou%s.', vd.name, case when cardinality(pres) > 0 then '. Ficou preso lá: ' || array_to_string(pres, ', ') else '' end) end);
  perform kv_log_add(vd.id, 'guerra', case when home then format('%s resgatou %s da sua vila.', va.name, got) when venceu and i.kind = 'reliquia' then format('%s levou %s da sua vila%s.', va.name, got, case when silent then ' durante a noite. Nenhum guarda viu' else '' end)
    when venceu then format('%s levou %s da sua vila%s. Pague o resgate na aba Negócios ou mande um grupo buscar na aba Guerra.', va.name, got, case when silent then ' durante a noite. Nenhum guarda viu' else '' end)
    else format('Seus guardas pegaram os invasores de %s%s.', va.name, case when cardinality(pres) > 0 then '. Preso: ' || array_to_string(pres, ', ') || '. Defina o resgate em Negócios' else '' end) end);
  perform kv_feed_add('guerra', case when home then format('%s resgatou %s, que estava preso em %s.', va.name, got, vd.name) when venceu and silent then format('Um grupo sem rosto entrou em %s e levou %s. Ninguém viu quem foi.', vd.name, got) when venceu then format('%s invadiu %s e levou %s.', va.name, vd.name, got) else format('%s pegou invasores de %s dentro dos muros.', vd.name, va.name) end, case when venceu and silent and not home then vd.id when venceu then va.id else vd.id end);
end $$;

create or replace function kv_inv_tick() returns void language plpgsql set search_path to 'public' as $$
declare i record;
begin
  if not pg_try_advisory_xact_lock(hashtext('kv_inv')) then return; end if;
  for i in select id, defender, ends_at from kv_invasions where not resolved and not told and seen_at <= now() and ends_at > now() + interval '1 minute' for update skip locked loop
    update kv_invasions set told = true where id = i.id;
    perform kv_log_add(i.defender, 'guerra', 'Os vigias ouviram passos onde não devia haver ninguém. Tem gente de fora dentro da vila! Dobre a guarda na aba Guerra.');
  end loop;
  for i in select id from kv_invasions where not resolved and ends_at <= now() order by ends_at limit 20 loop
    begin perform kv_inv_resolve(i.id); exception when others then raise warning 'invasão %: %', i.id, sqlerrm; end;
  end loop;
  delete from kv_invasions where resolved and ends_at < now() - interval '30 days';
end $$;
select pg_temp.troca('kv_minute()', $q$  begin perform kv_push_tick();$q$, $q$  begin perform kv_inv_tick(); exception when others then raise warning 'invasões: %', sqlerrm; end;
  begin perform kv_push_tick();$q$);

create or replace function kv_invasoes() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); w jsonb;
begin
  perform kv_process(v.id); select * into v from kv_villages where id = v.id; w := kv_watch(v.id);
  return jsonb_build_object('torre', kv_torre(v.id), 'watch', w, 'alert_until', v.alert_until, 'alert_cost', 250 * greatest(1, kv_torre(v.id)), 'plans', kv_inv_plans(), 'max', case when kv_torre(v.id) >= 6 then 2 else 1 end, 'room', kv_room(v.id), 'beast', exists (select 1 from kv_beasts where village_id = v.id), 'shield', kv_shield(v), 'novice', v.created_at + make_interval(days => kv_cfg('beginner_days')::int) > now() and not coalesce(v.shield_off, false),
    'out', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'to', (select name from kv_villages where id = i.defender), 'kind', i.kind, 'label', i.label, 'style', i.style, 'plan', i.plan, 'n', cardinality(i.ids), 'names', (select string_agg(name, ', ' order by name) from kv_residents where id = any(i.ids)), 'started_at', i.started_at, 'arrives_at', i.arrives_at, 'ends_at', i.ends_at, 'est', round(i.est / 5.0) * 5) order by i.ends_at), '[]') from kv_invasions i where i.attacker = v.id and not i.resolved),
    'in', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'from', case when i.style = 'assalto' then (select name from kv_villages where id = i.attacker) end, 'style', i.style, 'n', case when i.style = 'assalto' then cardinality(i.ids) end, 'ends_at', i.ends_at) order by i.ends_at), '[]') from kv_invasions i where i.defender = v.id and not i.resolved and i.seen_at <= now()),
    'reports', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'mine', q.attacker = v.id, 'other', (select name from kv_villages where id = case when q.attacker = v.id then q.defender else q.attacker end), 'kind', q.kind, 'label', case when q.attacker = v.id then q.label end, 'at', q.ends_at, 'report', case when q.attacker = v.id then q.report else q.report_def end) order by q.ends_at desc), '[]') from (select * from kv_invasions where resolved and (attacker = v.id or defender = v.id and report_def is not null) order by ends_at desc limit 20) q),
    'targets', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'kage', kv_username(x.id), 'country', x.country, 'torre', kv_torre(x.id), 'dist', kv_dist(v.region_id, x.region_id), 'why', kv_inv_block(v, x), 'relics', (select count(*) from kv_relics where village_id = x.id and lot is null), 'jin', exists (select 1 from kv_jin where village_id = x.id), 'mine', (select count(*) from kv_residents r where r.village_id = x.id and r.captive_from = v.id and r.captive_until > now() and r.status = 'morador')) order by kv_inv_block(v, x) is not null, kv_dist(v.region_id, x.region_id)), '[]') from kv_villages x where x.status = 'ativa' and not x.master and x.id <> v.id));
end $$;

-- o sequestro sorteado deu lugar à escolha do alvo; a aba antiga continua para saque e regiões
select pg_temp.troca('kv_attack(uuid,text,bigint[])', $q$if p_objective not in ('saque','sequestro') then raise exception 'Objetivo inválido.'; end if;$q$, $q$if p_objective = 'sequestro' then raise exception 'Agora você escolhe quem levar. Recarregue a página e use a aba Invadir.'; end if;
  if p_objective <> 'saque' then raise exception 'Objetivo inválido.'; end if;$q$);
select pg_temp.troca('kv_war()', $q$from (select * from kv_attacks where resolved and$q$, $q$from (select * from kv_attacks where resolved and objective <> 'invasao' and$q$);
select pg_temp.troca('kv_state(jsonb)', $q$'n', array_length(a.ninja_ids, 1))), '[]')
        from kv_attacks a join kv_villages x on x.id = a.attacker where a.defender = v.id and not a.resolved),$q$, $q$'n', array_length(a.ninja_ids, 1))), '[]')
        from kv_attacks a join kv_villages x on x.id = a.attacker where a.defender = v.id and not a.resolved)
      || (select coalesce(jsonb_agg(jsonb_build_object('id', -i.id, 'from', case when i.style = 'assalto' then (select name from kv_villages where id = i.attacker) else 'desconhecidos' end, 'objective', case when i.style = 'assalto' then 'invasao' else 'espioes' end, 'arrives_at', i.ends_at, 'started_at', i.seen_at, 'from_id', case when i.style = 'assalto' then i.attacker end, 'n', case when i.style = 'assalto' then cardinality(i.ids) else 1 end)), '[]') from kv_invasions i where i.defender = v.id and not i.resolved and i.seen_at <= now()),$q$);

select pg_temp.troca('kv_push_kind(text,text)', $q$t like 'A vila repeliu%')$q$, $q$t like 'A vila repeliu%' or t like 'Os vigias ouviram%' or t like '%da sua vila%' or t like 'Seus guardas pegaram%' or t like 'Resgate completo%' or t like 'Ninguém viu. O grupo%' or t like 'O grupo venceu em%' or t like 'A invasão a%')$q$);

revoke all on function kv_spy(bigint[]), kv_watch(uuid), kv_inv_calc(uuid,uuid,text,bigint,text,text,bigint[]), kv_inv_why(uuid,uuid,text,bigint), kv_inv_block(kv_villages,kv_villages), kv_jin_carry(bigint,uuid), kv_capture(bigint,uuid), kv_feel(bigint[],numeric,text), kv_inv_resolve(bigint), kv_inv_tick() from public, anon, authenticated;
revoke all on function kv_inv_targets(uuid), kv_inv_preview(uuid,text,bigint,text,text,bigint[]), kv_inv_start(uuid,text,bigint,text,text,bigint[]), kv_inv_alert(), kv_invasoes() from public, anon;
grant execute on function kv_inv_targets(uuid), kv_inv_preview(uuid,text,bigint,text,text,bigint[]), kv_inv_start(uuid,text,bigint,text,text,bigint[]), kv_inv_alert(), kv_invasoes() to authenticated;
