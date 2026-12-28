-- A força da equipe passa a decidir a missão, e quem é forte quase não se fere.
-- Pacote separado do passe (0119 a 0121): funciona aplicado antes ou depois deles.

-- p_x: poder da equipe com os bônus / dificuldade * 0.75. Até 75% nada muda; daí em diante a chance continua subindo e, com umas 2,3 vezes a dificuldade, o sucesso é certo.
-- p_cap: o teto antigo (0,85). O que passar dele é bônus e soma na chance: 0,05 da obra do país. Ninguém fica com chance menor do que tinha, e o que aparece como 100% não falha.
create or replace function kv_mission_curve(p_x numeric, p_cap numeric) returns numeric language sql immutable set search_path = public as $$
  select case when c >= 0.995 then 1 else c end from (select greatest(0.05, least(p_x, 0.85), 1 - 0.25 * exp(-4 * (greatest(p_x, 0) - 0.75))) + greatest(0, p_cap - 0.85) c) z $$;

-- Perigo de cada ninja quando a missão falha: 1 = igual ao de sempre. Compara o poder dele com a parte que cabia a ele (dificuldade / 4). Com 5 vezes a parte, não corre perigo.
create or replace function kv_mission_harm(p_power numeric, p_diff numeric) returns numeric language sql immutable set search_path = public as $$
  select case when s >= 5 then 0 when s <= 1 then 1 else power(s, -1.5) end from (select coalesce(p_power, 0) / greatest(p_diff / 4, 1) s) z $$;

revoke all on function kv_mission_curve(numeric, numeric), kv_mission_harm(numeric, numeric) from public, anon, authenticated;

do $m$
declare d text; n text;
begin
  -- a chance mostrada antes de sair
  d := pg_get_functiondef('public.kv_mission_chance(uuid,text,bigint[])'::regprocedure);
  n := replace(d, 'select kv_clamp(kv_group_power(', 'select kv_mission_curve(kv_group_power('); if n = d then raise exception 'kv_mission_chance: começo não encontrado'; end if; d := n;
  n := replace(d, E'0),\n    0.05, case when', E'0),\n    case when'); if n = d then raise exception 'kv_mission_chance: teto não encontrado'; end if;
  execute n;

  -- a volta da missão
  d := pg_get_functiondef('public.kv_process(uuid)'::regprocedure);
  n := replace(d, 'chance := kv_clamp(pw / (md->>''diff'')::numeric', 'chance := kv_mission_curve(pw / (md->>''diff'')::numeric'); if n = d then raise exception 'kv_process: chance não encontrada'; end if; d := n;
  n := replace(d, '0), 0.05, coalesce(m.max_chance, kv_cfg(''mission_cap'')))', '0), coalesce(m.max_chance, kv_cfg(''mission_cap'')))'); if n = d then raise exception 'kv_process: teto não encontrado'; end if; d := n;
  n := replace(d, 'random() < (md->>''risk'')::numeric * kv_frail(r) *', 'random() < (md->>''risk'')::numeric * kv_mission_harm(kv_power(r) * kv_gear(v.id), (md->>''diff'')::numeric) * kv_frail(r) *'); if n = d then raise exception 'kv_process: risco de morte não encontrado'; end if; d := n;
  n := replace(d, 'elsif md->>''rank'' <> ''D'' and random() < 0.5 * (1 -', 'elsif md->>''rank'' <> ''D'' and random() < 0.5 * kv_mission_harm(kv_power(r) * kv_gear(v.id), (md->>''diff'')::numeric) * (1 -'); if n = d then raise exception 'kv_process: ferimento não encontrado'; end if;
  execute n;

  -- aviso de obra pronta: o bônus agora soma na chance
  d := pg_get_functiondef('public.kv_work_check(bigint)'::regprocedure);
  n := replace(d, 'e missões com até '' || round((kv_cfg(''mission_cap'') + kv_cfg(''work_bonus'')) * 100) || ''% de chance.''', 'e +'' || round(kv_cfg(''work_bonus'') * 100) || ''% de chance nas missões.'''); if n = d then raise exception 'kv_work_check: aviso não encontrado'; end if;
  execute n;
end $m$;
