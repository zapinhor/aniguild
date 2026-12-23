-- Treino AFK do Kage: um atributo sobe sozinho até o limite. Do zero ao limite leva no máximo 28 h por atributo,
-- ou seja, os seis cabem em uma semana. Campo de Treino e Disciplina ninja encurtam. Sem risco de ferimento.
alter table kv_kage add column if not exists afk jsonb;

-- até onde vai, em quantas horas, quanto custa e quanto XP dá (o XP ganho pode subir o nível e o limite)
create or replace function kv_kage_afk_plan(r kv_residents, a text, p_xp int, campo int) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare val int := (to_jsonb(r)->>a)::int; alvo int := 100 + 4 * kv_kage_level(p_xp); h numeric := 0; novo int; ritmo numeric := (1 + 0.1 * campo) * (1 + 0.1 * kv_kage_skill_of(r.id, 'disciplina'));
begin
  if val >= alvo then return jsonb_build_object('from', val, 'to', val, 'h', 0, 'ryo', 0, 'xp', 0); end if;
  for i in 1..8 loop
    h := 28.0 * (alvo - val) / alvo / ritmo;
    novo := 100 + 4 * kv_kage_level(p_xp + round(10 * h)::int);
    exit when novo <= alvo;
    alvo := novo;
  end loop;
  h := 28.0 * (alvo - val) / alvo / ritmo;
  return jsonb_build_object('from', val, 'to', alvo, 'h', round(h, 4), 'ryo', ceil(40 * h), 'xp', round(10 * h));
end $$;

-- entrega o que já foi treinado; termina no prazo ou quando o jogador manda parar (devolve o ryō não usado)
create or replace function kv_kage_afk(p_resident bigint, p_stop boolean default false) returns void language plpgsql set search_path to 'public' as $$
declare k kv_kage; r kv_residents; frac numeric; pts int; xpt int; add int; total int; l0 int; l1 int; volta numeric := 0; fim boolean; nome text;
begin
  select * into k from kv_kage where resident_id = p_resident and afk is not null for update;
  if k.resident_id is null then return; end if;
  select * into r from kv_residents where id = p_resident for update;
  if r.status <> 'morador' then update kv_kage set act = null, act_code = null, act_level = null, act_start = null, act_end = null, afk = null where resident_id = p_resident; return; end if;
  frac := case when now() >= k.act_end then 1 else greatest(0, extract(epoch from now() - k.act_start) / greatest(1, extract(epoch from k.act_end - k.act_start))) end;
  fim := frac >= 1 or p_stop;
  pts := floor(((k.afk->>'to')::int - (k.afk->>'from')::int) * frac); xpt := floor((k.afk->>'xp')::numeric * frac);
  if not fim and pts <= (k.afk->>'done')::int then return; end if;
  add := greatest(0, least(pts - (k.afk->>'done')::int, (k.afk->>'to')::int - (to_jsonb(r)->>k.act_code)::int));
  total := (k.afk->>'gain')::int + add; l0 := kv_kage_level(k.xp); k.xp := k.xp + greatest(0, xpt - (k.afk->>'xpdone')::int); l1 := kv_kage_level(k.xp);
  execute format('update kv_residents set %I = %I + $1, rank = greatest(rank, $2) where id = $3', k.act_code, k.act_code) using add, case when l1 >= 20 then 4 when l1 >= 12 then 3 when l1 >= 5 then 2 else 0 end, r.id;
  if l1 > l0 then perform kv_log_add(k.village_id, 'kage', format('%s subiu para o nível %s de Kage! Um ponto de técnica para usar.', r.name, l1)); end if;
  if not fim then
    update kv_kage set xp = k.xp, afk = afk || jsonb_build_object('done', pts, 'xpdone', xpt, 'gain', total) where resident_id = r.id;
    return;
  end if;
  if frac < 1 then volta := floor((k.afk->>'ryo')::numeric * (1 - frac)); if volta > 0 then perform kv_give(k.village_id, 'ryo', volta); end if; end if;
  update kv_residents set busy_until = null where id = r.id;
  update kv_kage set xp = k.xp, act = null, act_code = null, act_level = null, act_start = null, act_end = null, afk = null,
    reports = (select coalesce(jsonb_agg(e), '[]') from (select e from jsonb_array_elements(jsonb_build_array(jsonb_build_object('kind', 'treino', 'code', k.act_code, 'level', 0, 'gain', total, 'xp', xpt, 'hurt', false, 'afk', true, 'at', least(now(), k.act_end),
      'up', case when l1 > (k.afk->>'lv')::int then l1 end)) || k.reports) with ordinality z(e, o) order by o limit 8) y) where resident_id = r.id;
  nome := case k.act_code when 'atk' then 'ataque' when 'def' then 'resistência' when 'chakra' then 'chakra' when 'intel' then 'inteligência' when 'speed' then 'velocidade' else 'carisma' end;
  perform kv_log_add(k.village_id, 'kage', case when frac >= 1 then format('%s terminou o treino AFK: +%s de %s, chegou ao limite.', r.name, total, nome)
    else format('%s parou o treino AFK: +%s de %s.%s', r.name, total, nome, case when volta > 0 then format(' Voltaram %s ryō.', volta) else '' end) end);
end $$;

create or replace function kv_kage_afk_start(p_attr text) returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; k kv_kage; p jsonb;
begin
  perform kv_process(v.id);
  if p_attr is null or not (kv_kage_defs()->'treinos') ? p_attr then raise exception 'Treino inválido.'; end if;
  r := kv_kage_ready(v.id);
  select * into k from kv_kage where resident_id = r.id;
  p := kv_kage_afk_plan(r, p_attr, k.xp, kv_bld(v.id, 'campo_treino'));
  if (p->>'to')::int <= (p->>'from')::int then raise exception 'Esse atributo está no limite. Suba o nível do Kage para passar dele.'; end if;
  perform kv_take(v.id, 'ryo', (p->>'ryo')::numeric);
  perform kv_kage_go(r, 'treino', p_attr, 0, (p->>'h')::numeric * 60);
  update kv_kage set afk = p || jsonb_build_object('done', 0, 'xpdone', 0, 'gain', 0, 'lv', kv_kage_level(k.xp)) where resident_id = r.id;
end $$;

create or replace function kv_kage_afk_stop() returns void language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); id bigint;
begin
  perform kv_process(v.id);
  select resident_id into id from kv_kage where village_id = v.id and afk is not null order by act_end limit 1;
  if id is null then raise exception 'O Kage não está em treino AFK.'; end if;
  perform kv_kage_afk(id, true);
end $$;

do $do$ declare d text; r record; begin
  for r in select * from (values
    ('kv_process(uuid)', $a$from kv_kage where village_id = v.id and act is not null and act_end <= now() loop$a$, $b$from kv_kage where village_id = v.id and act is not null and (act_end <= now() or afk is not null) loop$b$),
    ('kv_kage_done(bigint)', $a$  select * into k from kv_kage where resident_id = p_resident and act is not null and act_end <= now() for update skip locked;$a$,
      $b$  if exists (select 1 from kv_kage where resident_id = p_resident and afk is not null) then perform kv_kage_afk(p_resident); return; end if;
  select * into k from kv_kage where resident_id = p_resident and act is not null and act_end <= now() for update skip locked;$b$),
    ('kv_kage_now()', $a$  perform kv_pay_scrolls(v.id, kv_rush_cost(k.act_end));$a$,
      $b$  if k.afk is not null then raise exception 'O treino AFK não pode ser adiantado com pergaminhos. Você pode parar quando quiser.'; end if;
  perform kv_pay_scrolls(v.id, kv_rush_cost(k.act_end));$b$),
    ('kv_my_kage()', $a$'end', k.act_end)$a$, $b$'end', k.act_end, 'afk', k.afk)$b$),
    ('kv_my_kage()', $a$    'gains', ($a$, $b$    'afk', (select jsonb_object_agg(a, kv_kage_afk_plan(r, a, k.xp, campo)) from unnest(array['atk','def','chakra','intel','speed','charisma']) a),
    'gains', ($b$)) z(f, a, b) loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado: %', r.f, left(r.a, 60); end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_kage_afk_plan(kv_residents, text, int, int), kv_kage_afk(bigint, boolean) from public, anon, authenticated;
revoke all on function kv_kage_afk_start(text), kv_kage_afk_stop() from public, anon;
grant execute on function kv_kage_afk_start(text), kv_kage_afk_stop() to authenticated;
