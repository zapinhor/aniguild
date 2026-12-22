-- KageVillage 0025: nível de trabalho (quanto mais horas na função, mais rende), ninjas médicos e cura com pergaminhos no hospital, caçadas que acabam no minuto certo.
alter table kv_residents add column if not exists work jsonb not null default '{}', add column if not exists medic boolean not null default false;

-- horas acumuladas por função: nível 2 com 3 h, 3 com 12 h, 4 com 27 h… até o 10 com 243 h; cada nível dá +8%
create or replace function kv_work_lv(r kv_residents, p_job text) returns int language sql immutable set search_path = public as $$
  select least(10, 1 + floor(sqrt(coalesce((r.work->>p_job)::numeric, 0) / 3)))::int $$;
create or replace function kv_work_mult(r kv_residents, p_job text) returns numeric language sql immutable set search_path = public as $$
  select 1 + 0.08 * (kv_work_lv(r, p_job) - 1) $$;
-- soma e média do rendimento de quem está nessa função agora
create or replace function kv_work_sum(v uuid, p_job text) returns numeric language sql stable set search_path = public as $$
  select coalesce(sum(kv_work_mult(r, p_job)), 0) from kv_residents r where r.village_id = v and r.status = 'morador' and r.role = 'civil' and r.job = p_job $$;

create or replace function kv_fee(v uuid) returns numeric language sql stable as $$
  select coalesce((select kv_cfg('market_fee_merchant') * (1 - 0.05 * (max(kv_work_lv(r, 'comerciante')) - 1)) from kv_residents r where r.village_id = v and r.status = 'morador' and r.job = 'comerciante'), kv_cfg('market_fee')) / 100.0 $$;

-- quanto um ninja médico de plantão soma na velocidade da cura (um médico civil soma 25%)
create or replace function kv_medic_eff(r kv_residents) returns numeric language sql stable set search_path = public as $$
  select round((0.5 + (r.intel + r.chakra) / 200.0 + 0.1 * greatest(0, r.rank)) * kv_work_mult(r, 'medico_ninja') * case when kv_kit(r)::text ~ 'Palma Mística|Cem Curas|Mordida de Cura|Lesma' then 1.5 else 1 end, 2) $$;
create or replace function kv_medic_rate(v uuid) returns numeric language sql stable set search_path = public as $$
  select case when kv_bld(v, 'hospital') = 0 then 0 else
    coalesce((select sum(x) from (select 0.25 * kv_work_mult(r, 'medico') x from kv_residents r where r.village_id = v and r.status = 'morador' and r.role = 'civil' and r.job = 'medico' and coalesce(r.injured_until, now()) <= now() order by 1 desc limit 4) q), 0)
    + coalesce((select sum(kv_medic_eff(r)) from kv_residents r where r.village_id = v and r.status = 'morador' and r.medic and coalesce(r.injured_until, now()) <= now() and coalesce(r.busy_until, now()) <= now()), 0) end $$;
create or replace function kv_heal_rate(v uuid) returns numeric language sql stable set search_path = public as $$
  select 1 + 0.25 * kv_bld(v, 'fonte_termal') + kv_medic_rate(v) $$;
create or replace function kv_heal_cost(p_until timestamptz, p_rate numeric) returns int language sql stable set search_path = public as $$
  select greatest(1, ceil(extract(epoch from (p_until - now())) / 21600.0 / p_rate))::int $$;

-- plantão acaba sozinho quando a pessoa vira Kage, civil, sai da vila ou assume cargo na academia
create or replace function kv_medic_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if new.medic and (new.is_kage or new.role <> 'ninja' or new.status <> 'morador') then new.medic := false; end if;
  return new;
end $$;
drop trigger if exists kv_medic_guard on kv_residents;
create trigger kv_medic_guard before update of role, is_kage, status on kv_residents for each row execute function kv_medic_guard();
create or replace function kv_medic_school() returns trigger language plpgsql set search_path = public as $$
begin
  update kv_residents set medic = false where medic and (id = new.director_id or id = any(new.prof_ids)); return null;
end $$;
drop trigger if exists kv_medic_school on kv_villages;
create trigger kv_medic_school after update of director_id, prof_ids on kv_villages for each row when (new.director_id is distinct from old.director_id or new.prof_ids is distinct from old.prof_ids) execute function kv_medic_school();

create or replace function kv_medic_set(p_id bigint, p_on boolean) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; lv int;
begin
  perform 1 from kv_villages where id = v.id for update; perform kv_process(v.id);
  select * into v from kv_villages where id = v.id;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if not coalesce(p_on, false) then update kv_residents set medic = false where id = r.id; return; end if;
  lv := kv_bld(v.id, 'hospital');
  if lv = 0 then raise exception 'Construa o Hospital primeiro.'; end if;
  if r.medic then return; end if;
  if r.role <> 'ninja' or r.rank < 0 then raise exception 'Só ninjas formados podem ser ninjas médicos.'; end if;
  if r.is_kage then raise exception 'O Kage não pode ficar de plantão.'; end if;
  if r.id = v.director_id or r.id = any(v.prof_ids) then raise exception '% trabalha na academia. Tire do cargo antes.', r.name; end if;
  if exists (select 1 from kv_teams where village_id = v.id and (leader_id = r.id or r.id = any(member_ids))) then raise exception '% está em uma equipe. Tire da equipe antes.', r.name; end if;
  if r.busy_until > now() then raise exception '% está fora da vila.', r.name; end if;
  if r.injured_until > now() then raise exception '% está ferido e precisa ser tratado antes.', r.name; end if;
  if (select count(*) from kv_residents where village_id = v.id and status = 'morador' and medic) >= lv * 2 then raise exception 'O hospital nível % comporta % ninjas médicos. Melhore o hospital para ter mais.', lv, lv * 2; end if;
  update kv_residents set medic = true where id = r.id;
  perform kv_log_add(v.id, 'hospital', format('%s agora é ninja médico do hospital.', r.name));
end $$;

-- p_id nulo cura todos os feridos de uma vez
create or replace function kv_heal(p_id bigint default null) returns int language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); n int; k int; rt numeric; nm text;
begin
  perform 1 from kv_villages where id = v.id for update; perform kv_process(v.id);
  if kv_bld(v.id, 'hospital') = 0 then raise exception 'Construa o Hospital primeiro.'; end if;
  rt := kv_heal_rate(v.id);
  select sum(kv_heal_cost(injured_until, rt)), count(*), min(name) into n, k, nm from kv_residents where village_id = v.id and status = 'morador' and injured_until > now() and (p_id is null or id = p_id);
  if coalesce(k, 0) = 0 then raise exception 'Ninguém para curar.'; end if;
  perform kv_pay_scrolls(v.id, n);
  update kv_residents set injured_until = null, mood = mood + 2 where village_id = v.id and status = 'morador' and injured_until > now() and (p_id is null or id = p_id);
  perform kv_log_add(v.id, 'hospital', case when k = 1 then format('%s foi curado na hora com %s pergaminho(s).', nm, n) else format('%s feridos foram curados na hora com %s pergaminhos.', k, n) end);
  return k;
end $$;

create or replace function kv_hospital() returns jsonb language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); rt numeric; lv int;
begin
  perform kv_process(v.id); rt := kv_heal_rate(v.id); lv := kv_bld(v.id, 'hospital');
  return jsonb_build_object('now', now(), 'level', lv, 'slots', lv * 2, 'rate', round(rt, 2), 'fonte', 0.25 * kv_bld(v.id, 'fonte_termal'),
    'patients', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'eta', now() + (r.injured_until - now()) / rt, 'cost', kv_heal_cost(r.injured_until, rt)) order by r.injured_until), '[]') from kv_residents r where r.village_id = v.id and r.status = 'morador' and r.injured_until > now()),
    'medics', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'ninja', r.medic, 'eff', case when r.medic then kv_medic_eff(r) else round(0.25 * kv_work_mult(r, 'medico'), 2) end, 'lv', kv_work_lv(r, case when r.medic then 'medico_ninja' else 'medico' end), 'off', coalesce(r.injured_until, now()) > now()) order by r.medic desc, r.id), '[]')
      from kv_residents r where r.village_id = v.id and r.status = 'morador' and (r.medic or r.role = 'civil' and r.job = 'medico')),
    'options', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'eff', kv_medic_eff(r)) order by kv_medic_eff(r) desc), '[]') from kv_residents r where r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank >= 0 and not r.medic and not r.is_kage and kv_age(r.born_at) >= 12
      and r.id is distinct from v.director_id and not r.id = any(v.prof_ids)));
end $$;

create or replace function pg_temp.kv_patch(fn text, a text, b text) returns void language plpgsql as $$
declare d text; n int;
begin
  select pg_get_functiondef(oid) into d from pg_proc where proname = fn and pronamespace = 'public'::regnamespace;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  if n <> 1 then raise exception 'trecho de % apareceu % vezes: %', fn, n, left(a, 60); end if;
  execute replace(d, a, b);
end $$;
do $do$ begin
  perform pg_temp.kv_patch('kv_process', $q$select count(*) into medics from kv_residents where village_id = v.id and status = 'morador' and job = 'medico';$q$, $q$amount := kv_medic_rate(v.id); medics := (amount > 0)::int;$q$);
  perform pg_temp.kv_patch('kv_process', $q$(h * 3600 * 0.25 * least(medics, 4))::int$q$, $q$(h * 3600 * amount)::int$q$);
  perform pg_temp.kv_patch('kv_process', $q$mult := (1 + attrv / 100.0) * $q$, $q$mult := kv_work_mult(r, r.job) * (1 + attrv / 100.0) * $q$);
  perform pg_temp.kv_patch('kv_process', $q$  food_need := (adults$q$, $q$  for r in update kv_residents w set work = w.work || jsonb_build_object(case when w.medic then 'medico_ninja' else w.job end, round(coalesce((w.work->>case when w.medic then 'medico_ninja' else w.job end)::numeric, 0) + h, 6))
      where w.village_id = v.id and w.status = 'morador' and (w.medic or w.role = 'civil' and w.job is not null and kv_age(w.born_at) >= kv_cfg('adult_age')) and (w.injured_until is null or w.injured_until < now()) returning * loop
    it := case when r.medic then 'medico_ninja' else r.job end; k := kv_work_lv(r, it);
    if k in (5, 10) and (r.work->>it)::numeric - h < 3 * (k - 1) * (k - 1) then
      perform kv_log_add(v.id, 'trabalho', format('%s chegou ao nível %s de trabalho como %s%s', r.name, k, case it when 'medico_ninja' then 'ninja médico' when 'medico' then 'médico' else it end, case when k = 10 then ': virou mestre no que faz!' else '.' end)); end if;
  end loop;
  food_need := (adults$q$);
  perform pg_temp.kv_patch('kv_build', $q$(1 + 0.5 * (builders - busy - 1))$q$, $q$((1 + 0.5 * (builders - busy - 1)) * kv_work_sum(v.id, 'construtor') / builders)$q$);
  perform pg_temp.kv_patch('kv_defense_power', $q$police * 20 + 50$q$, $q$kv_work_sum(v, 'policial') * 20 + 50$q$);
  perform pg_temp.kv_patch('kv_school', $q$'helpers', least(3,$q$, $q$'helpw', (select coalesce(round(sum(z.x), 2), 0) from (select kv_work_mult(p, 'professor') x from kv_residents p where p.village_id = v and p.status = 'morador' and p.job = 'professor' and p.id is distinct from (select director_id from kv_villages where id = v) and not p.id = any((select prof_ids from kv_villages where id = v)::bigint[]) order by 1 desc limit 3) z), 'helpers', least(3,$q$);
  perform pg_temp.kv_patch('kv_prep', $q$0.1 * (s->>'helpers')::int$q$, $q$0.1 * (s->>'helpw')::numeric$q$);
  perform pg_temp.kv_patch('kv_take_ninjas', $q$  if exists (select 1 from kv_villages where id = v and (director_id$q$, $q$  if exists (select 1 from kv_residents where id = any(p_ids) and medic) then raise exception 'Ninjas médicos ficam de plantão e não saem da vila. Tire do plantão primeiro (aba Hospital).'; end if;
  if exists (select 1 from kv_villages where id = v and (director_id$q$);
  perform pg_temp.kv_patch('kv_team_save', $q$  if not exists (select 1 from kv_residents where id = p_leader$q$, $q$  if exists (select 1 from kv_residents where medic and (id = p_leader or id = any(p_members))) then raise exception 'Ninjas médicos ficam de plantão no hospital e não entram em equipes.'; end if;
  if not exists (select 1 from kv_residents where id = p_leader$q$);
end $do$;

revoke all on function kv_work_lv(kv_residents, text), kv_work_mult(kv_residents, text), kv_work_sum(uuid, text), kv_medic_eff(kv_residents), kv_medic_rate(uuid), kv_heal_rate(uuid), kv_heal_cost(timestamptz, numeric), kv_medic_guard(), kv_medic_school() from public, anon, authenticated;
revoke all on function kv_medic_set(bigint, boolean), kv_heal(bigint), kv_hospital() from public, anon;
grant execute on function kv_medic_set(bigint, boolean), kv_heal(bigint), kv_hospital() to authenticated;
do $do$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.schedule('kv_lendarios', '* * * * *', 'select public.kv_resolve_events()'); end if; end $do$;
