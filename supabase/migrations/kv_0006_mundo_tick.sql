-- KageVillage · relógio do mundo: eventos de lendários, Exame Chunin, rotas, temporada.

create or replace function kv_puzzles() returns jsonb language sql immutable as $$ select '[
  {"q":"Sou a vontade que passa de geração em geração na Folha. Que vontade sou eu?","a":"fogo"},
  {"q":"Tenho nove caudas e vivi dentro de três Uzumaki. Qual é meu nome?","a":"kurama"},
  {"q":"Olho que copia jutsus, herança dos Uchiha. Como se chama?","a":"sharingan"},
  {"q":"Esfera de chakra girando na palma da mão, criada pelo Quarto Hokage. Que jutsu é?","a":"rasengan"},
  {"q":"Mil pássaros cantando na mão de quem tem o Sharingan. Que jutsu é?","a":"chidori"},
  {"q":"Organização de capas negras com nuvens vermelhas. Qual é o nome?","a":"akatsuki"},
  {"q":"Quantos Hokages governaram a Folha até Naruto assumir? (número)","a":"6"},
  {"q":"Peixe que vive no bolso de Kisame? Não: qual é a espada viva que ele carrega?","a":"samehada"},
  {"q":"Prova de ninjas da Areia, da Folha e de outras vilas para virar Chunin. Que exame é?","a":"chunin"},
  {"q":"O sapo gigante convocado por Jiraiya. Qual é o nome?","a":"gamabunta"},
  {"q":"Clã cujos olhos veem 360 graus e os pontos de chakra. Qual é?","a":"hyuuga"},
  {"q":"Lendária mulher do clã Senju, a maior ninja médica. Quem é?","a":"tsunade"},
  {"q":"Lendário sannin das cobras, que busca a imortalidade. Quem é?","a":"orochimaru"},
  {"q":"Prato favorito de Naruto no Ichiraku. Qual é?","a":"lamen"},
  {"q":"Jutsu proibido que cria cópias reais de si mesmo. Como se chama em português? (palavra-chave)","a":"clones"},
  {"q":"Vila escondida na Névoa: qual é o país dela?","a":"agua"},
  {"q":"Vila escondida na Areia: qual é o país dela?","a":"vento"},
  {"q":"Ele controla as sombras e acha tudo problemático. Qual é o clã?","a":"nara"},
  {"q":"Árvore gigante cujo fruto deu origem ao chakra. Qual é o nome?","a":"divina"},
  {"q":"Último estágio do olho Uchiha, despertado por Sasuke ao receber os olhos de Itachi. (Mangekyou ...)","a":"eterno"}
]'::jsonb $$;

-- Lendário vai para quem venceu o evento
create or replace function kv_finish_event(p_event int, p_winner uuid) returns void language plpgsql volatile as $$
declare e kv_events; nm text; vn text;
begin
  select * into e from kv_events where id = p_event and not resolved for update;
  if e.id is null then return; end if;
  select name into nm from kv_characters where id = e.char_id;
  update kv_events set resolved = true, winner = p_winner where id = e.id;
  if p_winner is null then
    update kv_legends set status = 'disponivel', next_event_at = now() + interval '1 day' where char_id = e.char_id;
    perform kv_feed_add('lendario', format('%s partiu sem se juntar a nenhuma vila.', nm));
    return;
  end if;
  select name into vn from kv_villages where id = p_winner;
  perform kv_spawn_legend(e.char_id, p_winner);
  update kv_villages set prestige = prestige + 100 where id = p_winner;
  update kv_residents set mood = mood + 10 where village_id = p_winner and status = 'morador';
  perform kv_log_add(p_winner, 'lendario', format('LENDÁRIO! %s se juntou à vila (+100 prestígio).', nm));
  perform kv_feed_add('lendario', format('%s agora vive em %s!', nm, vn), p_winner);
end $$;

-- Cria eventos até manter N ativos
create or replace function kv_spawn_events() returns void language plpgsql volatile as $$
declare l kv_legends; g int; pz jsonb; n int;
begin
  n := kv_cfg('events_active')::int - (select count(*) from kv_events where not resolved);
  while n > 0 loop
    select * into l from kv_legends where status = 'disponivel' and next_event_at <= now() order by random() limit 1;
    exit when l.char_id is null;
    select id into g from kv_regions where kind in ('floresta','montanha','ruinas','covil','ilha','fronteira') order by random() limit 1;
    pz := null;
    if l.method = 'estrategia' then
      pz := kv_puzzles() -> floor(random() * jsonb_array_length(kv_puzzles()))::int;
      pz := jsonb_build_object('question', pz->>'q', 'answer', pz->>'a');
    end if;
    insert into kv_events(char_id, method, region_id, ends_at, puzzle) values (l.char_id, l.method, g, now() + make_interval(hours => kv_cfg('event_hours')::int), pz);
    update kv_legends set status = 'evento' where char_id = l.char_id;
    perform kv_feed_add('lendario', format('%s foi visto em %s! Prova: %s.', (select name from kv_characters where id = l.char_id),
      (select name from kv_regions where id = g),
      case l.method when 'duelo' then 'duelo — mande seu ninja mais forte' when 'estrategia' then 'enigma — o primeiro a acertar leva'
        when 'cura' then 'cura — ele está ferido, mande médicos e ninjas inteligentes' when 'felicidade' then 'felicidade — ele escolhe a vila mais feliz'
        else 'comboio — escolte-o com ninjas resistentes' end));
    n := n - 1;
  end loop;
end $$;

create or replace function kv_resolve_events() returns void language plpgsql volatile as $$
declare e kv_events; w uuid;
begin
  for e in select * from kv_events where not resolved and ends_at <= now() loop
    if e.method = 'felicidade' then
      select en.village_id into w from kv_event_entries en join kv_villages x on x.id = en.village_id
        where en.event_id = e.id and x.status = 'ativa'
        and (select count(*) from kv_residents where village_id = x.id and status = 'morador' and is_legend) < kv_cfg('max_legends')
        order by (select avg(happiness) from kv_residents where village_id = x.id and status = 'morador') desc nulls last limit 1;
    elsif e.method = 'estrategia' then w := null;
    else
      select en.village_id into w from kv_event_entries en join kv_villages x on x.id = en.village_id
        where en.event_id = e.id and x.status = 'ativa' and en.score > 0
        and (select count(*) from kv_residents where village_id = x.id and status = 'morador' and is_legend) < kv_cfg('max_legends')
        order by en.score * (0.85 + random() * 0.3) desc limit 1;
    end if;
    perform kv_finish_event(e.id, w);
  end loop;
end $$;

-- Exame Chunin: torneio individual. Quem vence ao menos uma luta vira Chunin.
create or replace function kv_resolve_exam(p_id int) returns void language plpgsql volatile as $$
declare e kv_exams; pool jsonb := '[]'; en record; rid bigint; r kv_residents; i int; a jsonb; b jsonb; wins jsonb := '{}';
  round_n int := 0; fights jsonb := '[]'; nxt jsonb; promoted jsonb := '[]'; champ jsonb; pa numeric; pb numeric;
  npc text[] := array['Kotetsu','Izumo','Tenten','Kiba','Shino','Choji','Ino','Lee','Neji','Temari','Kankuro','Zaku','Dosu','Kin','Kabuto','Yoroi','Misumi','Tsurugi'];
begin
  select * into e from kv_exams where id = p_id and not resolved for update;
  if e.id is null then return; end if;
  for en in select * from kv_exam_entries where exam_id = e.id loop
    foreach rid in array en.resident_ids loop
      select * into r from kv_residents where id = rid and village_id = en.village_id and status = 'morador';
      if r.id is not null then
        pool := pool || jsonb_build_object('id', r.id, 'name', r.name, 'village', en.village_id, 'vname', (select name from kv_villages where id = en.village_id), 'power', kv_power(r));
      end if;
    end loop;
  end loop;
  if jsonb_array_length(pool) = 0 then
    update kv_exams set resolved = true, results = jsonb_build_object('fights', '[]', 'promoted', '[]') where id = e.id; return;
  end if;
  -- completa com genins de vilas NPC até a próxima potência de 2 (mínimo 8)
  i := 1;
  while jsonb_array_length(pool) < greatest(8, power(2, ceil(ln(jsonb_array_length(pool)) / ln(2)))::int) loop
    pool := pool || jsonb_build_object('id', null, 'name', npc[1 + (i % array_length(npc, 1))] || ' (NPC)', 'village', null, 'vname', 'Vila neutra', 'power', 25 + random() * 45);
    i := i + 1;
  end loop;
  select jsonb_agg(x order by random()) into pool from jsonb_array_elements(pool) x;
  while jsonb_array_length(pool) > 1 loop
    round_n := round_n + 1; nxt := '[]';
    for i in 0 .. jsonb_array_length(pool) / 2 - 1 loop
      a := pool -> (2*i); b := pool -> (2*i + 1);
      pa := (a->>'power')::numeric * (0.75 + random() * 0.5); pb := (b->>'power')::numeric * (0.75 + random() * 0.5);
      if pb > pa then champ := a; a := b; b := champ; end if;
      fights := fights || jsonb_build_object('round', round_n, 'winner', a->>'name', 'wv', a->>'vname', 'loser', b->>'name', 'lv', b->>'vname');
      nxt := nxt || a;
      if a->>'id' is not null and not (promoted @> jsonb_build_array(a->'id')) then promoted := promoted || (a->'id'); end if;
      if b->>'id' is not null then update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '2 hours'), xp = xp + 40 where id = (b->>'id')::bigint; end if;
    end loop;
    pool := nxt;
  end loop;
  champ := pool -> 0;
  update kv_residents set rank = greatest(rank, 1), xp = xp + 150, mood = mood + 20 where id in (select (x #>> '{}')::bigint from jsonb_array_elements(promoted) x);
  for en in select village_id, count(*) n from kv_residents where id in (select (x #>> '{}')::bigint from jsonb_array_elements(promoted) x) group by village_id loop
    update kv_villages set prestige = prestige + 20 * en.n where id = en.village_id;
    perform kv_log_add(en.village_id, 'exame', format('Exame Chunin: %s ninja(s) da vila foram promovidos a Chunin (+%s prestígio).', en.n, 20 * en.n));
  end loop;
  if champ->>'village' is not null then
    update kv_villages set prestige = prestige + 60 where id = (champ->>'village')::uuid;
    perform kv_log_add((champ->>'village')::uuid, 'exame', format('%s venceu o torneio final do Exame Chunin! (+60 prestígio)', champ->>'name'));
  end if;
  perform kv_feed_add('exame', format('Exame Chunin encerrado: %s (%s) venceu o torneio. %s genin(s) viraram Chunin.', champ->>'name', champ->>'vname', jsonb_array_length(promoted)),
    (champ->>'village')::uuid);
  update kv_exams set resolved = true, results = jsonb_build_object('fights', fights, 'promoted', jsonb_array_length(promoted), 'champion', champ - 'power') where id = e.id;
end $$;

-- Rotas comerciais: uma troca por dia
create or replace function kv_run_routes() returns void language plpgsql volatile as $$
declare r kv_routes;
begin
  for r in select * from kv_routes where status = 'ativa' and (last_run is null or last_run <= now() - interval '1 day') for update skip locked loop
    if (select status from kv_villages where id = r.a) <> 'ativa' or (select status from kv_villages where id = r.b) <> 'ativa' then
      update kv_routes set status = 'encerrada' where id = r.id; continue;
    end if;
    if kv_has(r.a, r.give_item) < r.give_qty or kv_has(r.b, r.get_item) < r.get_qty then
      update kv_routes set last_run = now() where id = r.id;
      perform kv_log_add(r.a, 'rota', 'A caravana da rota comercial não saiu: faltou mercadoria de um dos lados.');
      perform kv_log_add(r.b, 'rota', 'A caravana da rota comercial não saiu: faltou mercadoria de um dos lados.');
      continue;
    end if;
    perform kv_take(r.a, r.give_item, r.give_qty); perform kv_give(r.b, r.give_item, r.give_qty);
    perform kv_take(r.b, r.get_item, r.get_qty); perform kv_give(r.a, r.get_item, r.get_qty);
    -- bônus de comércio: os dois ganham 5% em ryō sobre o valor trocado
    perform kv_give(r.a, 'ryo', round(r.give_qty * coalesce((kv_item_defs()->r.give_item->>'price')::numeric, 1) * 0.05));
    perform kv_give(r.b, 'ryo', round(r.get_qty * coalesce((kv_item_defs()->r.get_item->>'price')::numeric, 1) * 0.05));
    update kv_routes set last_run = now(), runs = runs + 1 where id = r.id;
  end loop;
end $$;

-- Temporada de 90 dias: pódio ganha títulos, prestígio zera
create or replace function kv_close_season() returns void language plpgsql volatile as $$
declare s kv_seasons; pod jsonb := '[]'; x record; i int := 0; t text;
begin
  select * into s from kv_seasons where not closed and ends_at <= now() order by id limit 1 for update;
  if s.id is null then return; end if;
  for x in select id, name, prestige from kv_villages where status = 'ativa' and prestige > 0 order by prestige desc limit 3 loop
    i := i + 1;
    t := (array['Vila Lendária','Vila Ilustre','Vila Notável'])[i] || ' · T' || s.id;
    update kv_villages set titles = titles || t where id = x.id;
    pod := pod || jsonb_build_object('pos', i, 'name', x.name, 'prestige', x.prestige, 'title', t);
  end loop;
  update kv_seasons set closed = true, podium = pod where id = s.id;
  update kv_villages set prestige = 0 where status = 'ativa';
  insert into kv_seasons(ends_at) values (now() + interval '90 days');
  perform kv_feed_add('temporada', format('Fim da temporada %s! %s', s.id,
    coalesce((select string_agg(format('%sº %s (%s)', p->>'pos', p->>'name', p->>'prestige'), ', ') from jsonb_array_elements(pod) p), 'Ninguém pontuou.')));
end $$;

create or replace function kv_world_tick() returns int language plpgsql security definer set search_path = public as $$
declare e kv_exams;
begin
  perform kv_resolve_events();
  perform kv_spawn_events();
  for e in select * from kv_exams where not resolved and ends_at <= now() loop perform kv_resolve_exam(e.id); end loop;
  perform kv_exam_current();
  perform kv_run_routes();
  perform kv_close_season();
  delete from kv_feed where at < now() - interval '30 days';
  delete from kv_alliance_chat where at < now() - interval '14 days';
  return kv_tick_all();
end $$;

-- Ninguém chama as funções internas direto
do $$ declare f text; begin
  foreach f in array array['kv_world_tick()','kv_finish_event(int, uuid)','kv_spawn_events()','kv_resolve_events()','kv_resolve_exam(int)',
    'kv_run_routes()','kv_close_season()','kv_exam_current()','kv_take_ninjas(uuid, bigint[], int, int, timestamptz, int, int)',
    'kv_resolve_attack(bigint)','kv_resolve_expedition(bigint)','kv_spawn_legend(int, uuid)','kv_release_legend(bigint, text)',
    'kv_lose_resident(kv_residents, text, text)','kv_council_gen(uuid)','kv_give(uuid, text, numeric)','kv_take(uuid, text, numeric)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;

do $$ begin
  perform cron.unschedule('kv_tick') where exists (select 1 from cron.job where jobname = 'kv_tick');
  perform cron.schedule('kv_tick', '*/10 * * * *', 'select public.kv_world_tick()');
end $$;
