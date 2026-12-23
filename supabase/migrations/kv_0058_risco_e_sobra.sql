-- Missões: chance máxima de 85%, com risco de morte dividido por 4. Cofre cheio: a sobra compra madeira e pedra.
insert into kv_config(key, value, note) values
  ('mission_cap', 0.85, 'chance máxima de sucesso das missões'), ('spill_price', 12, 'ryō da sobra por unidade de madeira ou pedra'), ('spill_max', 250, 'unidades por dia, por nível da Torre')
on conflict (key) do update set value = excluded.value, note = excluded.note;
alter table kv_missions add column if not exists max_chance numeric;   -- nulo = kv_cfg('mission_cap')
update kv_missions set max_chance = 0.97 where not done and village_id is not null;   -- quem já saiu mantém a chance que viu
alter table kv_villages add column if not exists spill_bank numeric not null default 0, add column if not exists spill_at timestamptz not null default now(), add column if not exists spill_mat numeric not null default 0;

-- a sobra vira metade madeira, metade pedra, até o limite do dia; o resto fica de fora
create or replace function kv_spill(v uuid, x numeric) returns void language plpgsql set search_path to 'public' as $$
declare r kv_villages; mx numeric; bank numeric; u numeric;
begin
  if coalesce(x, 0) <= 0 then return; end if;
  select * into r from kv_villages where id = v for update;
  mx := kv_cfg('spill_max') * kv_bld(v, 'torre');
  bank := least(mx, r.spill_bank + mx * extract(epoch from now() - r.spill_at) / 86400.0);
  u := least(bank, x / kv_cfg('spill_price'));
  update kv_villages set wood = wood + u / 2, stone = stone + u / 2, spill_mat = spill_mat + u, spill_bank = bank - u, spill_at = now(), spilled = spilled + (x - u * kv_cfg('spill_price')) where id = v;
end $$;
create or replace function kv_earn(v uuid, q numeric) returns numeric language plpgsql set search_path to 'public' as $$
declare cap numeric := kv_vault(v); have numeric; got numeric;
begin
  if coalesce(q, 0) <= 0 then return 0; end if;
  select ryo into have from kv_villages where id = v for update;
  got := case when cap is null then q else least(q, greatest(0, cap - have)) end;
  update kv_villages set ryo = ryo + got where id = v;
  perform kv_spill(v, q - got);
  return got;
end $$;
-- "perigosa" acompanha a nova escala do risco
create or replace function kv_dangerous(p_code text) returns boolean language sql immutable set search_path to 'public' as $$
  select coalesce((kv_mission_defs()->p_code->>'risk')::numeric, 0) >= 0.015
$$;

do $$
declare x record; d text; s text; j jsonb;
begin
  select prosrc, pg_get_functiondef(oid) into strict s, d from pg_proc where proname = 'kv_mission_defs' and pronamespace = 'public'::regnamespace;
  select jsonb_object_agg(key, value || jsonb_build_object('risk', trim_scale((value->>'risk')::numeric / 4))) into j from jsonb_each(kv_mission_defs());
  execute replace(d, s, ' select ' || quote_literal(j::text) || '::jsonb ');
  for x in select * from (values
    ('kv_process', $a$where kg.village_id = v.id and kg.is_kage and kg.status = 'morador' limit 1), 0), 0.05, 0.97);$a$, $b$where kg.village_id = v.id and kg.is_kage and kg.status = 'morador' limit 1), 0), 0.05, coalesce(m.max_chance, kv_cfg('mission_cap')));$b$),
    ('kv_process', $a$        elsif random() < 0.5 then$a$, $b$        elsif md->>'rank' <> 'D' and random() < 0.5 then$b$),
    ('kv_process', $a$' ficaram de fora)'$a$, $b$' não couberam)'$b$),
    ('kv_process', $a$, spilled = spilled + greatest(0, earned - greatest(coalesce(vault, earned), old_ryo)) where id = v.id;$a$, $b$ where id = v.id;
  perform kv_spill(v.id, earned - greatest(coalesce(vault, earned), old_ryo));$b$),
    ('kv_send_mission', $a$insert into kv_missions(village_id, code, ninja_ids, team_id, team_name, route, ends_at) values (v.id, p_code, ids, t.id, t.name, kv_pick_route(v.country, p_code, v.id), now() + make_interval(secs => (mins * 60)::int));$a$,
      $b$insert into kv_missions(village_id, code, ninja_ids, team_id, team_name, route, ends_at, max_chance) values (v.id, p_code, ids, t.id, t.name, kv_pick_route(v.country, p_code, v.id), now() + make_interval(secs => (mins * 60)::int), case when p_code = 'd_gato' then 0.97 end);$b$)
  ) t(f, a, b) loop
    select pg_get_functiondef(oid) into strict d from pg_proc where proname = x.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, x.a, ''))) / length(x.a) <> 1 then raise exception 'Trecho não encontrado uma única vez em %: %', x.f, left(x.a, 60); end if;
    execute replace(d, x.a, x.b);
  end loop;
end $$;
revoke all on function kv_spill(uuid, numeric), kv_earn(uuid, numeric) from public, anon, authenticated;

select count(kv_log_add(id, 'conselho', 'Missões agora têm chance máxima de 85%, mas o risco de morte caiu para um quarto e missões D não ferem mais. Com o cofre cheio, a sobra de ryō compra madeira e pedra sozinha.'))
from kv_villages where status = 'ativa' and owner is not null and not master;
