-- Economia: teto do cofre, salário dos ninjas, missões A/S com intervalo, e mais níveis nas construções.
insert into kv_config(key, value, note) values
  ('vault_torre', 15000, 'teto do cofre por nível da Torre'), ('vault_banco', 20000, 'teto do cofre por nível do Banco'),
  ('wage_genin', 30, 'salário por dia'), ('wage_chunin', 80, 'salário por dia'), ('wage_jounin', 240, 'salário por dia'), ('wage_elite', 500, 'salário por dia'),
  ('wage_floor', 3000, 'o salário nunca deixa o cofre abaixo disso'), ('wage_pop', 40, 'até esse tamanho a vila não paga salário')
on conflict (key) do update set value = excluded.value, note = excluded.note;
alter table kv_villages add column if not exists spilled numeric not null default 0;   -- ryō que não coube no cofre (total)
alter table kv_missions add column if not exists pay numeric;   -- pagamento combinado na saída, quando difere da tabela

-- teto do cofre; nulo = sem limite (primeiro dia da vila e vila Mestre)
create or replace function kv_vault(v uuid) returns numeric language sql stable set search_path to 'public' as $$
  select case when x.master or x.created_at > now() - interval '1 day' then null
    else kv_cfg('vault_torre') * kv_bld(x.id, 'torre') + kv_cfg('vault_banco') * kv_bld(x.id, 'banco') end from kv_villages x where x.id = v
$$;
-- renda que respeita o teto. Quem já tem mais que o teto não perde nada: só para de receber. Devolve quanto entrou.
create or replace function kv_earn(v uuid, q numeric) returns numeric language plpgsql set search_path to 'public' as $$
declare cap numeric := kv_vault(v); have numeric; got numeric;
begin
  if coalesce(q, 0) <= 0 then return 0; end if;
  select ryo into have from kv_villages where id = v for update;
  got := case when cap is null then q else least(q, greatest(0, cap - have)) end;
  update kv_villages set ryo = ryo + got, spilled = spilled + (q - got) where id = v;
  return got;
end $$;
-- folha de pagamento por dia
create or replace function kv_wages(v uuid) returns numeric language sql stable set search_path to 'public' as $$
  select case when (select master from kv_villages where id = v) or count(*) <= kv_cfg('wage_pop') then 0 else
    coalesce(sum(case when role = 'ninja' and rank >= 0 and not is_kage and captive_from is null then
      case when rank >= 3 then kv_cfg('wage_elite') when rank = 2 then kv_cfg('wage_jounin') when rank = 1 then kv_cfg('wage_chunin') else kv_cfg('wage_genin') end end), 0) end
  from kv_residents where village_id = v and status = 'morador'
$$;
-- níveis acima do antigo máximo valem só uma parte do efeito
create or replace function kv_soft(l int, m int, f numeric) returns numeric language sql immutable set search_path to 'public' as $$ select least(l, m) + f * greatest(0, l - m) $$;

-- quem já está na estrada recebe o que foi combinado
update kv_missions m set pay = (kv_mission_defs()->m.code->>'ryo')::numeric where not m.done and m.village_id is not null and kv_mission_defs()->m.code->>'rank' in ('A','S','B');

do $$
declare d text; s text; j jsonb;
begin
  select prosrc, pg_get_functiondef(oid) into strict s, d from pg_proc where proname = 'kv_mission_defs' and pronamespace = 'public'::regnamespace;
  select jsonb_object_agg(key, value || case value->>'rank'
      when 'S' then jsonb_build_object('ryo', round((value->>'ryo')::numeric / 2), 'cool', 7) when 'A' then jsonb_build_object('ryo', round((value->>'ryo')::numeric / 2), 'cool', 2)
      when 'B' then jsonb_build_object('ryo', round((value->>'ryo')::numeric * 0.6, -1)) else '{}' end) into j from jsonb_each(kv_mission_defs());
  execute replace(d, s, ' select ' || quote_literal(j::text) || '::jsonb ');
  select prosrc, pg_get_functiondef(oid) into strict s, d from pg_proc where proname = 'kv_build_defs' and pronamespace = 'public'::regnamespace;
  -- base = nível até onde o efeito é inteiro. Mercado e Delegacia ficam no 3: o nível deles não dá efeito nenhum.
  select jsonb_object_agg(key, value || case when key in ('casa','torre','mercado','delegacia') then '{}' else jsonb_build_object('max', (value->>'max')::int + 5, 'base', (value->>'max')::int) end) into j from jsonb_each(kv_build_defs());
  execute replace(d, s, ' select ' || quote_literal(j::text) || '::jsonb ');
end $$;

do $$
declare x record; d text;
begin
  for x in select * from (values
    ('kv_process', $a$b_treino int; rest_mult numeric;$a$, $b$b_treino int; rest_mult numeric; earned numeric; pay numeric; wage numeric; old_ryo numeric; vault numeric;$b$),
    ('kv_process', $a$xpm := 1 + 0.25 * kv_bld(v.id, 'dojo');$a$, $b$xpm := 1 + 0.25 * kv_soft(kv_bld(v.id, 'dojo'), 3, 0.4);$b$),
    ('kv_process', $a$(1 + 0.05 * b_biblio)$a$, $b$(1 + 0.05 * kv_soft(b_biblio, 3, 0.2))$b$),
    ('kv_process', $a$      perform kv_auto_income(v.id, (md->>'ryo')::numeric);
      update kv_villages set ryo = ryo + (md->>'ryo')::numeric, food$a$, $b$      pay := coalesce(m.pay, (md->>'ryo')::numeric); earned := kv_earn(v.id, pay); perform kv_auto_income(v.id, earned);
      update kv_villages set food$b$),
    ('kv_process', $a$'+' || (md->>'ryo') || ' ryō'$a$, $b$'+' || round(earned) || ' ryō' || case when earned < pay then ' (cofre cheio: ' || round(pay - earned) || ' ficaram de fora)' else '' end$b$),
    ('kv_process', $a$wood = wood + prod_wood, stone = stone + prod_stone,
    ryo = ryo + adults * kv_cfg('income_per_adult') * early * kv_cfg('prod_mult') * (1 + 0.15 * b_banco) * d * tax / 100.0
  where id = v.id;$a$, $b$wood = wood + prod_wood, stone = stone + prod_stone where id = v.id;
  -- impostos menos salários: o salário só sai do que passa do piso, e o que não cabe no cofre fica de fora
  select ryo into old_ryo from kv_villages where id = v.id; vault := kv_vault(v.id); wage := kv_wages(v.id) * d;
  earned := old_ryo + adults * kv_cfg('income_per_adult') * early * kv_cfg('prod_mult') * (1 + 0.15 * b_banco) * d * v.tax / 100.0;
  earned := greatest(least(earned, kv_cfg('wage_floor')), earned - wage);
  update kv_villages set ryo = least(earned, greatest(coalesce(vault, earned), old_ryo)), spilled = spilled + greatest(0, earned - greatest(coalesce(vault, earned), old_ryo)) where id = v.id;$b$),
    ('kv_process', $a$temple * 5 + b_cha * 4$a$, $b$kv_soft(temple, 3, 0.2) * 5 + kv_soft(b_cha, 3, 0.25) * 4$b$),
    ('kv_send_mission', $a$low int; young numeric;$a$, $b$low int; young numeric; again timestamptz;$b$),
    ('kv_send_mission', $a$  if exists (select 1 from kv_missions where village_id = v.id and team_id = t.id and not done)$a$, $b$  if md ? 'cool' then
    select max(ends_at) + make_interval(days => (md->>'cool')::int) into again from kv_missions where village_id = v.id and code = p_code;
    if again > now() then raise exception 'Essa missão só aparece de novo em % hora(s).', ceil(extract(epoch from again - now()) / 3600); end if;
  end if;
  if exists (select 1 from kv_missions where village_id = v.id and team_id = t.id and not done)$b$),
    ('kv_kage_done', $a$perform kv_give(k.village_id, 'ryo', ryo);$a$, $b$ryo := round(kv_earn(k.village_id, ryo));$b$),
    ('kv_resolve_expedition', $a$if q > 0 then perform kv_give(v.id, it, q); loot$a$, $b$if it = 'ryo' then q := floor(kv_earn(v.id, q)); elsif q > 0 then perform kv_give(v.id, it, q); end if;
        if q > 0 then loot$b$),
    ('kv_resolve_expedition', $a$0.08 * kv_bld(v.id, 'torre_vigia')$a$, $b$0.08 * kv_soft(kv_bld(v.id, 'torre_vigia'), 3, 0.25)$b$),
    ('kv_resolve_ambush', $a$if q > 0 then perform kv_give(va.id, it, q); loot$a$, $b$if it = 'ryo' then q := floor(kv_earn(va.id, q)); elsif q > 0 then perform kv_give(va.id, it, q); end if;
      if q > 0 then loot$b$),
    ('kv_auto_run', $a$q := floor(s.left_q - greatest(1, s.rate));$a$, $b$q := floor(s.left_q - greatest(1, s.rate));
    if kv_has(s.village_id, 'ryo') >= coalesce(kv_vault(s.village_id), 1e15) then continue; end if;   -- cofre cheio: guarda a mercadoria$b$),
    ('kv_defense_power', $a$0.15 * wall$a$, $b$0.15 * kv_soft(wall, 5, 0.33)$b$),
    ('kv_birth', $a$bonus := kv_bld(mom.village_id, 'academia') * 2$a$, $b$bonus := kv_soft(kv_bld(mom.village_id, 'academia'), 3, 0.5) * 2$b$),
    ('kv_proposal_view', $a$kv_bld(p.from_village, 'academia') * 2$a$, $b$kv_soft(kv_bld(p.from_village, 'academia'), 3, 0.5) * 2$b$),
    ('kv_build', $a$lvl + 1 > kv_torre(v.id) + 2 then$a$, $b$lvl + 1 > kv_torre(v.id) + 2 and kv_torre(v.id) < 6 then$b$),
    ('kv_build', $a$(d->>'wood')::numeric * n);$a$, $b$round((d->>'wood')::numeric * power(n::numeric, 1.3)));$b$),
    ('kv_build', $a$(d->>'stone')::numeric * n);$a$, $b$round((d->>'stone')::numeric * power(n::numeric, 1.3)));$b$),
    ('kv_build', $a$(d->>'ryo')::numeric * n);$a$, $b$(d->>'ryo')::numeric * n * n);$b$),
    ('kv_state', $a$    'missions', (select coalesce(jsonb_agg(to_jsonb(m)$a$, $b$    'vault', kv_vault(v.id), 'wages', kv_wages(v.id),
    'cooldowns', (select coalesce(jsonb_object_agg(z.code, z.t), '{}') from (select m.code, max(m.ends_at) + make_interval(days => (kv_mission_defs()->m.code->>'cool')::int) t from kv_missions m
      where m.village_id = v.id and m.ends_at > now() - interval '7 days' and kv_mission_defs()->m.code ? 'cool' group by m.code) z where z.t > now()),
    'missions', (select coalesce(jsonb_agg(to_jsonb(m)$b$)
  ) t(f, a, b) loop
    select pg_get_functiondef(oid) into strict d from pg_proc where proname = x.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, x.a, ''))) / length(x.a) <> 1 then raise exception 'Trecho não encontrado uma única vez em %: %', x.f, left(x.a, 60); end if;
    execute replace(d, x.a, x.b);
  end loop;
end $$;
create index if not exists kv_missions_recent on kv_missions(village_id, code, ends_at);

revoke all on function kv_vault(uuid), kv_earn(uuid, numeric), kv_wages(uuid), kv_soft(int, int, numeric) from public, anon, authenticated;

select count(kv_log_add(id, 'conselho', 'A economia mudou: o cofre agora tem um limite, que cresce com a Torre e o Banco; vilas com mais de 40 moradores pagam salário aos ninjas; as construções têm mais níveis; e missões A e S demoram a se repetir e pagam menos. Ninguém perdeu ryō.'))
from kv_villages where status = 'ativa' and owner is not null and not master;
