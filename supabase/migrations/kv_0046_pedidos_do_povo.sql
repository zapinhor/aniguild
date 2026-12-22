-- Pedidos do povo: um novo a cada 4 horas (até 3 abertos), e a resposta muda a felicidade e a aprovação na hora.
-- felicidade: o valor inteiro entra na hora; 40% dele fica no humor, que segura o efeito e some pela metade a cada 2 dias.

-- a aprovação de agora (mesma conta do kv_process: líder de clã vale 3). p_d soma um ajuste por morador, para prever o efeito.
create or replace function kv_approval(v uuid, p_d jsonb default '{}') returns numeric language sql stable set search_path to 'public' as $$
  with m as (select id, clan_id, born_at, kv_clamp(happiness + coalesce((p_d->>id::text)::numeric, 0), 0, 100) h from kv_residents where village_id = v and status = 'morador'),
  l as (select distinct on (clan_id) id from m where clan_id is not null and kv_age(born_at) >= kv_cfg('adult_age') order by clan_id, born_at)
  select round(greatest(coalesce(sum(h * w) / nullif(sum(w), 0), (select approval from kv_villages where id = v)), case when kv_legend_bonus(v, 'aprovacao') then 30 else 0 end), 2)
    from (select m.h, case when m.id in (select id from l) then 3 else 1 end w from m where kv_age(m.born_at) >= 6) z $$;

-- quem sente e quanto: s = atender, n = recusar. O resto da vila sente ±2 (o Kage ouve, ou não ouve, o povo)
create or replace function kv_council_defs() returns jsonb language sql immutable as $$ select '{
  "dojo": {"s":[["clan",10]],"n":[["clan",-8]],"sim":"O clã ficou grato.","nao":"O clã ficou ressentido."},
  "imposto": {"s":[["campo",8]],"n":[["campo",-6]],"sim":"O imposto baixou 5 pontos e o campo comemora.","nao":"Quem trabalha no campo reclama."},
  "vinganca": {"s":[["todos",8]],"n":[["todos",-6]],"sim":"A vila apoia a vingança. Ataque logo para não decepcionar.","nao":"As famílias se sentem abandonadas."},
  "festival": {"s":[["todos",7]],"n":[["jovens",-5]],"sim":"Festa na praça!","nao":"Os jovens ficaram chateados."},
  "casas": {"s":[["todos",4]],"n":[["casais",-6]],"sim":"Uma casa nova foi erguida em mutirão.","nao":"As famílias continuam apertadas."},
  "remedios": {"s":[["feridos",8]],"n":[["feridos",-6]],"sim":"Os feridos se recuperaram.","nao":"Os feridos se sentem esquecidos."},
  "rival": {"s":[["clan",8],["rival",-10]],"n":[["clan",-5]],"sim":"Um clã comemora e o rival se revolta.","nao":"O clã se sente ignorado."},
  "cargo": {"s":[["pessoa",25]],"n":[["pessoa",-20]],"sim":"Satisfeito com o cargo, virou Leal.","nao":"Saiu furioso. Pode desertar se a aprovação cair."},
  "templo": {"s":[["todos",5]],"n":[["anciaos",-5]],"sim":"Os anciões abençoaram a vila.","nao":"Os anciões estão decepcionados."},
  "livros": {"s":[["criancas",10]],"n":[["criancas",-6]],"sim":"A criançada saiu correndo com os livros novos.","nao":"As crianças ficaram tristes."},
  "banquete": {"s":[["todos",5]],"n":[["todos",-3]],"sim":"Mesa farta para todo mundo.","nao":"A vila foi dormir sem festa."},
  "ronda": {"s":[["trabalhadores",6]],"n":[["trabalhadores",-5]],"sim":"As ruas ficaram mais seguras à noite.","nao":"Quem trabalha volta para casa com medo."},
  "kunais": {"s":[["ninjas",8]],"n":[["ninjas",-6]],"sim":"Os ninjas testaram as armas novas no mesmo dia.","nao":"Os ninjas seguem com armas gastas."},
  "ferramentas": {"s":[["trabalhadores",7]],"n":[["trabalhadores",-5]],"sim":"Ferramentas novas e gente disposta.","nao":"Os trabalhadores seguem no improviso."},
  "ruas": {"s":[["todos",4]],"n":[["todos",-3]],"sim":"As ruas ficaram um brinco.","nao":"O povo continua pisando em buraco."},
  "memorial": {"s":[["todos",6]],"n":[["todos",-5]],"sim":"A vila honrou os que se foram.","nao":"As famílias sentem que os mortos foram esquecidos."}
}'::jsonb $$;
create or replace function kv_council_costs(c kv_council) returns jsonb language sql immutable set search_path to 'public' as $$
  select coalesce(c.data->'costs', case c.code when 'dojo' then jsonb_build_object('ryo', c.data->'cost') when 'festival' then jsonb_build_object('ryo', c.data->'cost') when 'cargo' then jsonb_build_object('ryo', c.data->'cost')
    when 'casas' then jsonb_build_object('wood', c.data->'cost') when 'remedios' then jsonb_build_object('ervas', c.data->'cost') when 'templo' then jsonb_build_object('ryo', c.data->'cost', 'stone', 50) else '{}' end) $$;

create or replace function kv_council_ids(v uuid, p_who text, d jsonb) returns bigint[] language sql stable set search_path to 'public' as $$
  select coalesce(array_agg(r.id), '{}') from kv_residents r where r.village_id = v and r.status = 'morador' and case p_who
    when 'todos' then true when 'clan' then r.clan_id = (d->>'clan')::int when 'rival' then r.clan_id = (d->>'rival')::int when 'pessoa' then r.id = (d->>'resident')::bigint
    when 'campo' then r.job in ('agricultor','pescador') when 'jovens' then kv_age(r.born_at) < 30 when 'casais' then r.spouse_id is not null when 'feridos' then r.injured_until > now()
    when 'anciaos' then kv_age(r.born_at) >= 45 when 'criancas' then kv_age(r.born_at) < 16 when 'trabalhadores' then r.role = 'civil' and r.job is not null when 'ninjas' then r.role = 'ninja' and r.rank >= 0 else false end $$;

-- {id do morador: pontos} de uma resposta
create or replace function kv_council_delta(c kv_council, p_accept boolean, p_scroll boolean default false) returns jsonb language plpgsql stable set search_path to 'public' as $$
declare e jsonb; out jsonb;
begin
  select coalesce(jsonb_object_agg(id::text, case when p_accept then 2 else -2 end), '{}') into out from kv_residents where village_id = c.village_id and status = 'morador';
  for e in select * from jsonb_array_elements(kv_council_defs()->c.code->case when p_accept then 's' else 'n' end) loop
    continue when p_scroll and e->>0 = 'rival';   -- com pergaminho o rival nem fica sabendo
    out := out || coalesce((select jsonb_object_agg(i::text, (e->>1)::numeric) from unnest(kv_council_ids(c.village_id, e->>0, c.data)) i), '{}');
  end loop;
  return out;
end $$;

-- aplica na hora e devolve a aprovação antes e depois
create or replace function kv_happy_now(v uuid, p_d jsonb) returns numeric[] language plpgsql set search_path to 'public' as $$
declare a numeric := kv_approval(v); b numeric;
begin
  update kv_residents r set happiness = kv_clamp(r.happiness + z.d, 0, 100), mood = r.mood + z.d * 0.4
    from (select key::bigint id, value::numeric d from jsonb_each_text(p_d)) z where r.id = z.id and r.village_id = v and r.status = 'morador';
  b := kv_approval(v); update kv_villages set approval = b where id = v;
  return array[a, b];
end $$;

-- o que aparece no cartão de cada pedido antes de responder
create or replace function kv_council_info() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a numeric := kv_approval(v.id);
begin
  return (select jsonb_build_object('approval', a, 'every', 4, 'next', case when count(c.id) >= 3 then null else greatest(v.council_at + interval '4 hours', now()) end,
    'items', coalesce(jsonb_object_agg(c.id::text, jsonb_build_object('costs', kv_council_costs(c),
      'yes', jsonb_build_object('fx', (select jsonb_agg(jsonb_build_object('who', e->>0, 'v', e->1, 'n', cardinality(kv_council_ids(v.id, e->>0, c.data)))) from jsonb_array_elements(kv_council_defs()->c.code->'s') e), 'approval', kv_approval(v.id, kv_council_delta(c, true)) - a),
      'no', jsonb_build_object('fx', (select jsonb_agg(jsonb_build_object('who', e->>0, 'v', e->1, 'n', cardinality(kv_council_ids(v.id, e->>0, c.data)))) from jsonb_array_elements(kv_council_defs()->c.code->'n') e), 'approval', kv_approval(v.id, kv_council_delta(c, false)) - a))) filter (where c.id is not null), '{}'))
    from (select 1) u left join kv_council c on c.village_id = v.id and not c.answered and c.expires_at > now());
end $$;

create or replace function kv_council_answer(p_id bigint, p_accept boolean, p_scroll boolean default false) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c kv_council; df jsonb; res text; it text; q numeric; ap numeric[]; dl jsonb;
begin
  perform kv_process(v.id);
  select * into c from kv_council where id = p_id and village_id = v.id and not answered and expires_at > now() for update;
  if c.id is null then raise exception 'Esse pedido já expirou.'; end if;
  df := kv_council_defs()->c.code; p_scroll := coalesce(p_scroll, false) and p_accept;
  if p_scroll then perform kv_pay_scrolls(v.id, 1);
  elsif p_accept then for it, q in select key, value::numeric from jsonb_each_text(kv_council_costs(c)) loop perform kv_take(v.id, it, q); end loop; end if;
  dl := kv_council_delta(c, p_accept, p_scroll); res := df->>case when p_accept then 'sim' else 'nao' end;
  if p_accept then
    if c.code = 'dojo' then update kv_residents set xp = xp + 30 where village_id = v.id and status = 'morador' and clan_id = (c.data->>'clan')::int;
    elsif c.code = 'livros' then update kv_residents set xp = xp + 20 where village_id = v.id and status = 'morador' and kv_age(born_at) < 16;
    elsif c.code = 'imposto' then if p_scroll then res := 'O campo comemora, e o imposto continua igual.'; else update kv_villages set tax = greatest(0, tax - 5) where id = v.id; end if;
    elsif c.code = 'casas' then insert into kv_buildings(village_id, kind, level) values (v.id, 'casa', 1) on conflict (village_id, kind) do update set level = kv_buildings.level + 1;
    elsif c.code = 'remedios' then update kv_residents set injured_until = null where village_id = v.id and status = 'morador' and injured_until > now();
    elsif c.code = 'rival' and p_scroll then res := 'O clã comemora e o rival nem ficou sabendo.';
    elsif c.code = 'cargo' then update kv_residents set traits = array_append(array_remove(array_remove(traits, 'ambicioso'), 'leal'), 'leal') where id = (c.data->>'resident')::bigint and village_id = v.id; end if;
  end if;
  ap := kv_happy_now(v.id, dl);
  res := format('%s Aprovação: %s%% → %s%%.', res, replace(round(ap[1], 1)::text, '.', ','), replace(round(ap[2], 1)::text, '.', ','));
  update kv_council set answered = true, choice = p_accept where id = c.id;
  perform kv_log_add(v.id, 'conselho', format('Conselho: %s %s %s', c.text, case when p_accept then case when p_scroll then '— atendido com um pergaminho.' else '— atendido.' end else '— recusado.' end, res));
  return res;
end $$;

-- cria 1 pedido que faça sentido para a vila agora. O custo cresce com o tamanho da vila
create or replace function kv_council_gen(v uuid) returns void language plpgsql set search_path to 'public' as $$
declare vl kv_villages; pop int; k numeric; cl kv_clans; r kv_residents; o kv_villages; txt text; dat jsonb; cc text; cs jsonb;
begin
  select * into vl from kv_villages where id = v; select count(*) into pop from kv_residents where village_id = v and status = 'morador'; k := kv_clamp(round(pop / 12.0), 1, 8);
  if (select count(*) from kv_council where village_id = v and not answered) >= 3 then return; end if;
  for cc in select z from jsonb_object_keys(kv_council_defs()) z where not exists (select 1 from kv_council c where c.village_id = v and c.code = z and (not c.answered or c.created_at > now() - interval '20 hours')) order by random() loop
    dat := '{}'; txt := null; cs := '{}';
    if cc = 'dojo' then select c.* into cl from kv_clans c where exists (select 1 from kv_residents x where x.village_id = v and x.status = 'morador' and x.clan_id = c.id) order by random() limit 1;
      if cl.id is not null then dat := jsonb_build_object('clan', cl.id); cs := jsonb_build_object('ryo', 300 * k); txt := format('O clã %s quer treinar seus jovens e pede %s ryō para um dojo próprio.', cl.name, 300 * k); end if;
    elsif cc = 'imposto' then if vl.tax >= 5 and cardinality(kv_council_ids(v, 'campo', '{}')) > 0 then txt := 'Quem trabalha no campo pede que o imposto baixe 5 pontos.'; end if;
    elsif cc = 'vinganca' then select x.* into o from kv_attacks a join kv_villages x on x.id = a.attacker and x.status = 'ativa' where a.defender = v and a.resolved and a.started_at > now() - interval '7 days' order by a.id desc limit 1;
      if o.id is not null then dat := jsonb_build_object('village', o.id); txt := format('As famílias feridas querem vingança contra %s. Prometa um ataque em até 3 dias.', o.name); end if;
    elsif cc = 'festival' then cs := jsonb_build_object('ryo', 200 * k); txt := format('Os jovens pedem um festival na praça (%s ryō).', 200 * k);
    elsif cc = 'casas' then if cardinality(kv_council_ids(v, 'casais', '{}')) > 0 and pop > kv_bld(v, 'casa') * kv_cfg('house_capacity') * 0.7 then cs := '{"wood":80}'; txt := 'Famílias reclamam do aperto e pedem mais uma casa (80 madeira).'; end if;
    elsif cc = 'remedios' then if cardinality(kv_council_ids(v, 'feridos', '{}')) > 0 then cs := '{"ervas":8}'; txt := 'Os feridos pedem remédios (8 ervas medicinais).'; end if;
    elsif cc = 'rival' then select c.* into cl from kv_clans c where c.rival_id is not null and exists (select 1 from kv_residents x where x.village_id = v and x.status = 'morador' and x.clan_id = c.id) order by random() limit 1;
      if cl.id is not null then dat := jsonb_build_object('clan', cl.id, 'rival', cl.rival_id); txt := format('O clã %s pede que os %s sejam vigiados pela polícia.', cl.name, (select name from kv_clans where id = cl.rival_id)); end if;
    elsif cc = 'cargo' then select x.* into r from kv_residents x where x.village_id = v and x.status = 'morador' and 'ambicioso' = any(x.traits) and not x.is_kage order by random() limit 1;
      if r.id is not null then dat := jsonb_build_object('resident', r.id); cs := jsonb_build_object('ryo', 150 * k); txt := format('%s, ambicioso, pede um cargo no conselho e um salário de %s ryō.', r.name, 150 * k); end if;
    elsif cc = 'templo' then cs := jsonb_build_object('ryo', 100 * k, 'stone', 50 * k); txt := format('Os anciões pedem oferendas no templo (%s ryō e %s pedra).', 100 * k, 50 * k);
    elsif cc = 'livros' then if cardinality(kv_council_ids(v, 'criancas', '{}')) > 0 then cs := jsonb_build_object('ryo', 120 * k); txt := format('As crianças pedem livros novos de histórias ninja (%s ryō).', 120 * k); end if;
    elsif cc = 'banquete' then cs := jsonb_build_object('food', 60 * k); txt := format('O povo pede um banquete na praça (%s comida).', 60 * k);
    elsif cc = 'ronda' then if cardinality(kv_council_ids(v, 'trabalhadores', '{}')) > 0 then cs := jsonb_build_object('ryo', 150 * k); txt := format('Os trabalhadores pedem lanternas e ronda à noite (%s ryō).', 150 * k); end if;
    elsif cc = 'kunais' then if cardinality(kv_council_ids(v, 'ninjas', '{}')) > 0 then cs := jsonb_build_object('armas', 2 * k); txt := format('Os ninjas pedem armas novas para treinar (%s kunais e shurikens).', 2 * k); end if;
    elsif cc = 'ferramentas' then if cardinality(kv_council_ids(v, 'trabalhadores', '{}')) > 0 then cs := jsonb_build_object('wood', 40 * k, 'stone', 20 * k); txt := format('Os trabalhadores pedem ferramentas novas (%s madeira e %s pedra).', 40 * k, 20 * k); end if;
    elsif cc = 'ruas' then cs := jsonb_build_object('stone', 60 * k); txt := format('Os moradores pedem o conserto das ruas (%s pedra).', 60 * k);
    elsif cc = 'memorial' then if exists (select 1 from kv_log where village_id = v and kind = 'morte' and at > now() - interval '3 days') then cs := jsonb_build_object('stone', 80 * k); txt := format('As famílias enlutadas pedem um memorial para os mortos (%s pedra).', 80 * k); end if;
    end if;
    if txt is not null then
      insert into kv_council(village_id, code, text, data, expires_at) values (v, cc, txt, dat || jsonb_build_object('costs', cs), now() + interval '1 day');
      perform kv_log_add(v, 'conselho', 'Pedido do povo: ' || txt); return;
    end if;
  end loop;
end $$;

-- roda dentro do kv_process: pedido que venceu sem resposta conta como descaso (−2 para todos, nunca abaixo de 40% de aprovação, para não derrubar quem ficou longe)
create or replace function kv_council_tick(p_v uuid) returns void language plpgsql set search_path to 'public' as $$
declare n int; ap numeric[];
begin
  with x as (update kv_council set answered = true where village_id = p_v and not answered and expires_at <= now() returning 1) select count(*) into n from x;
  if n > 0 and kv_approval(p_v) >= 42 then
    ap := kv_happy_now(p_v, (select jsonb_object_agg(id::text, -2) from kv_residents where village_id = p_v and status = 'morador'));
    perform kv_log_add(p_v, 'conselho', format('%s sem resposta. O povo se sentiu ignorado (−2). Aprovação: %s%% → %s%%.', case when n = 1 then 'Um pedido venceu' else n || ' pedidos venceram' end, replace(round(ap[1], 1)::text, '.', ','), replace(round(ap[2], 1)::text, '.', ',')));
  end if;
  if (select council_at from kv_villages where id = p_v) <= now() - interval '4 hours' and (select count(*) from kv_council where village_id = p_v and not answered) < 3 then
    perform kv_council_gen(p_v); update kv_villages set council_at = now() where id = p_v; end if;
end $$;

do $do$ declare d text := pg_get_functiondef('public.kv_process(uuid)'::regprocedure); a int; b int; begin
  if position('kv_council_tick' in d) > 0 then return; end if;
  a := position('  if v.council_at < now() - interval ''1 day'' then' in d); b := position('end $function$' in d);
  if a = 0 or b < a or b - a > 400 then raise exception 'kv_process: trecho do conselho não encontrado'; end if;
  execute substr(d, 1, a - 1) || E'  perform kv_council_tick(v.id);   -- um pedido do povo a cada 4 horas\n' || substr(d, b);
end $do$;

revoke all on function kv_approval(uuid, jsonb), kv_council_defs(), kv_council_costs(kv_council), kv_council_ids(uuid, text, jsonb), kv_council_delta(kv_council, boolean, boolean), kv_happy_now(uuid, jsonb), kv_council_gen(uuid), kv_council_tick(uuid) from public, anon, authenticated;
revoke all on function kv_council_info(), kv_council_answer(bigint, boolean, boolean) from public, anon; grant execute on function kv_council_info(), kv_council_answer(bigint, boolean, boolean) to authenticated;
