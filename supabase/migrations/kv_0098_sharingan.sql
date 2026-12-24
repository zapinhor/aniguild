-- Sharingan: ninguém nasce com ele. Dorme no sangue Uchiha e desperta com o que a pessoa vive, até o Mangekyō.
-- Mangekyō Eterno: os olhos de um parente de sangue. Rinnegan: Uchiha + células Senju e a beira da morte, como no anime.
-- A coluna olho: s = nível (0 dormindo, 1 a 3 tomoe, 4 Mangekyō, 5 Eterno, 6 Rinnegan), x = o que já viveu desde o último nível,
--   b = onde mora o sangue (1 kekkei, 2 kekkei2, 0 = não é Uchiha e não evolui), at = quando mudou, h = histórico, c = quando recebeu células Senju, n = já casou uma vez.
set local lock_timeout = '4s';

alter table kv_residents add column if not exists olho jsonb;
alter table kv_characters add column if not exists olho smallint;
-- o olho que cada personagem tem no anime
update kv_characters c set olho = z.s from (values (13, 6), (53901, 6), (3180, 6), (57883, 6), (126069, 6), (197843, 5), (14, 4), (85, 4), (3149, 4), (16406, 4), (16973, 4), (22893, 4), (23424, 4),
  (63189, 3), (22889, 3), (22891, 3), (22908, 3), (231418, 3)) z(id, s) where c.id = z.id and c.olho is distinct from z.s;

create or replace function kv_eye(p jsonb) returns int language sql immutable set search_path to 'public' as $$ select coalesce((p->>'s')::int, 0) $$;
create or replace function kv_eye_name(s int) returns text language sql immutable set search_path to 'public' as $$ select (array['Sharingan adormecido', 'Sharingan de 1 tomoe', 'Sharingan de 2 tomoe', 'Sharingan de 3 tomoe', 'Mangekyō Sharingan', 'Mangekyō Sharingan Eterno', 'Rinnegan'])[s + 1] $$;
-- o que cada nível dá na hora: genes (HP, ataque, resistência, chakra, inteligência, velocidade, carisma) e treino em cada atributo
create or replace function kv_eye_iv(s int) returns int[] language sql immutable set search_path to 'public' as $$ select case s when 1 then array[1, 1, 1, 1, 2, 2, 0] when 2 then array[1, 2, 1, 1, 2, 3, 0] when 3 then array[1, 3, 2, 2, 3, 3, 1] when 4 then array[3, 5, 3, 5, 4, 4, 2] when 5 then array[4, 4, 4, 4, 4, 4, 2] when 6 then array[8, 8, 8, 10, 8, 8, 6] else array[0, 0, 0, 0, 0, 0, 0] end $$;
create or replace function kv_eye_tr(s int) returns int language sql immutable set search_path to 'public' as $$ select (array[0, 2, 3, 5, 12, 10, 25])[s + 1] $$;
-- quanto o olho aumenta tudo o que se ganha dali em diante (academia, treino e Kage)
create or replace function kv_eye_ev(p jsonb) returns numeric language sql immutable set search_path to 'public' as $$ select (array[0, 0.05, 0.10, 0.15, 0.25, 0.35, 0.50])[coalesce((p->>'s')::int, 0) + 1] $$;
-- quanto é preciso viver para o próximo nível vir com certeza
create or replace function kv_eye_need(s int) returns int language sql immutable set search_path to 'public' as $$ select (array[30, 60, 110, 160, 160, 160, 160])[s + 1] $$;
-- técnicas do Mangekyō: cada pessoa tem a sua, sempre a mesma
create or replace function kv_eye_moves(p_id bigint, s int) returns text[] language sql immutable set search_path to 'public' as $$
  select case when s >= 4 then array[(array['Amaterasu', 'Tsukuyomi', 'Kamui'])[1 + p_id % 3], 'Susanoo'] else '{}' end || case when s >= 5 then array['Susanoo Perfeito'] else '{}' end || case when s >= 6 then array['Shinra Tensei', 'Chibaku Tensei'] else '{}' end $$;

-- quem chega ou nasce com sangue Uchiha vem com o olho dormindo; personagem do anime chega com o olho que tem no anime
create or replace function kv_eye_set() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare b int;
begin
  if tg_op = 'INSERT' then
    if new.olho is not null then return new; end if;
  elsif new.char_id is not distinct from old.char_id and new.clan_id is not distinct from old.clan_id and new.clan2_id is not distinct from old.clan2_id then return new; end if;
  if new.char_id is not null then
    b := coalesce((select olho from kv_characters where id = new.char_id), case when new.clan_id = 5 then 1 end);
    new.olho := case when b is not null then jsonb_build_object('s', b, 'x', 0, 'b', case when new.clan_id = 5 then 1 else 0 end) end;
    return new;
  end if;
  b := case when new.clan_id = 5 or new.kekkei = 'Sharingan' then 1 when new.clan2_id = 5 or new.kekkei2 = 'Sharingan' then 2 end;
  if b is null then new.olho := null; return new; end if;
  -- trocou só o outro clã: o olho continua como está
  if tg_op = 'UPDATE' and (old.olho->>'b')::int = b then return new; end if;
  new.olho := jsonb_build_object('s', 0, 'x', 0, 'b', b);
  if b = 1 then new.kekkei := null; else new.kekkei2 := null; end if;
  return new;
end $$;
drop trigger if exists kv_zy_eye on kv_residents;
create trigger kv_zy_eye before insert or update of char_id, clan_id, clan2_id on kv_residents for each row execute function kv_eye_set();

-- sobe o olho: genes e treino entram na hora, abre a janela de evolução, avisa no sino e, do Mangekyō em diante, nas notícias
create or replace function kv_eye_up(p_id bigint, p_to int, p_why text) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare r kv_residents; n kv_residents; s0 int; b int := 0; g int[]; v int[]; i int; mv jsonb; vn text; nm text := kv_eye_name(p_to);
begin
  select * into r from kv_residents where id = p_id and status = 'morador' and olho is not null for update;
  s0 := kv_eye(r.olho);
  if r.id is null or p_to <= s0 or p_to > 6 then return false; end if;
  v := coalesce(r.iv, array_fill(15, array[7])); g := v;
  for i in s0 + 1..p_to loop b := b + kv_eye_tr(i); v := kv_gene_add(v, kv_eye_iv(i), 1); end loop;
  update kv_residents set iv = v, trained = trained + b, charisma = charisma + v[7] / 3 - g[7] / 3,
      atk = atk + v[2] / 3 - g[2] / 3 + b, def = def + v[3] / 3 - g[3] / 3 + b, chakra = chakra + v[4] / 3 - g[4] / 3 + b, intel = intel + v[5] / 3 - g[5] / 3 + b, speed = speed + v[6] / 3 - g[6] / 3 + b,
      kekkei = case when (r.olho->>'b')::int = 1 then case when p_to = 6 then 'Rinnegan' else 'Sharingan' end else kekkei end, kekkei2 = case when (r.olho->>'b')::int = 2 then case when p_to = 6 then 'Rinnegan' else 'Sharingan' end else kekkei2 end,
      olho = r.olho || jsonb_build_object('s', p_to, 'x', 0, 'at', now(), 'h', coalesce(r.olho->'h', '[]') || jsonb_build_object('s', p_to, 'at', now(), 'w', p_why)), mood = mood + case when p_to in (4, 6) then -10 else 5 end
    where id = r.id returning * into n;
  mv := (select jsonb_agg(j->'n') from jsonb_array_elements(kv_kit(n)->'jutsus') j where not exists (select 1 from jsonb_array_elements(kv_kit(r)->'jutsus') k where k->>'n' = j->>'n'));
  insert into kv_evo(village_id, kind, title, auto, who) values (r.village_id, 'olho', nm, false, jsonb_build_array(jsonb_build_object('id', r.id, 'n', r.name, 'a0', jsonb_build_array(r.atk, r.def, r.chakra, r.speed, r.intel), 'a1', jsonb_build_array(n.atk, n.def, n.chakra, n.speed, n.intel),
    'p0', round(kv_power(r)), 'p1', round(kv_power(n)), 't0', kv_teach(r), 't1', kv_teach(n), 'f0', round(r.form, 1), 'f1', round(n.form, 1), 'k0', r.rank, 'k1', n.rank, 'g0', kv_gene_pct(r.iv), 'g1', kv_gene_pct(n.iv), 'e0', r.trained, 'e1', n.trained, 'mv', mv, 'o0', s0, 'o1', p_to, 'w', p_why)));
  select name into vn from kv_villages where id = r.village_id;
  perform kv_log_add(r.village_id, 'olho', case when s0 = 0 then format('%s despertou o Sharingan %s! O olho já tem %s tomoe.', r.name, p_why, p_to) when p_to <= 3 then format('O Sharingan de %s evoluiu para %s tomoe %s.', r.name, p_to, p_why)
    else format('%s despertou o %s %s!', r.name, nm, p_why) end || format(' Poder %s → %s.', round(kv_power(r)), round(kv_power(n))));
  if r.loan_from is not null then perform kv_log_add(r.loan_from, 'olho', format('%s, que está emprestado, agora tem %s.', r.name, nm)); end if;
  if p_to >= 4 then perform kv_feed_add('olho', format('%s, de %s, despertou o %s.', r.name, vn, nm), r.village_id); end if;
  return true;
end $$;

-- alguém com o sangue Hagoromo na vila: no anime foi ele quem deu o Rinnegan a Sasuke
create or replace function kv_eye_sage(p_v uuid) returns boolean language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from kv_residents where village_id = p_v and char_id = 57883 and status = 'morador') $$;
-- as duas linhagens no mesmo corpo: células implantadas há 5 dias, sangue Senju de nascença ou o Sábio dos Seis Caminhos
create or replace function kv_eye_ready(r kv_residents) returns boolean language sql stable security definer set search_path to 'public' as $$
  select kv_eye(r.olho) = 5 and (r.olho->>'c' is not null and (r.olho->>'c')::timestamptz <= now() - interval '5 days' or 'Liberação de Madeira' in (coalesce(r.kekkei, ''), coalesce(r.kekkei2, '')) or kv_eye_sage(r.village_id)) $$;

-- um acontecimento: soma o que a pessoa viveu e sorteia. Quanto mais viveu desde o último nível, maior a chance
create or replace function kv_eye_event(p_ids bigint[], p_w numeric, p_why text, p_near boolean default false) returns int language plpgsql security definer set search_path to 'public' as $$
declare r kv_residents; s int; x numeric; need int; p numeric; n int := 0; idade float8;
begin
  for r in select * from kv_residents where id = any(p_ids) and olho is not null and olho->>'b' <> '0' and status = 'morador' order by id for update loop
    s := kv_eye(r.olho); idade := kv_age(r.born_at);
    continue when s >= 6 or idade < 6;
    need := kv_eye_need(s); x := least(need, coalesce((r.olho->>'x')::numeric, 0) + p_w * (0.8 + random() * 0.4));
    p := case when s < 3 then case when x >= need then 1 else p_w * 1.6 / need * (0.5 + 1.5 * x / need) end
      when s = 3 then case when idade < 12 then 0 else p_w * 0.0007 * (0.5 + 1.5 * x / need) end
      when s = 5 and kv_eye_ready(r) then case when p_near then 0.12 when idade >= 60 then p_w * 0.02 else p_w * 0.001 end
      else 0 end;
    if random() < p then n := n + kv_eye_up(r.id, s + 1, case when s = 5 and p_near then 'à beira da morte' else p_why end)::int;
    else update kv_residents set olho = olho || jsonb_build_object('x', round(x, 1)) where id = r.id; end if;
  end loop;
  return n;
end $$;

-- perder alguém: é a dor que abre o Sharingan e, mais tarde, o Mangekyō. d = quem se foi, como estava antes
create or replace function kv_eye_loss(d kv_residents, p_k numeric, p_como text) returns void language plpgsql security definer set search_path to 'public' as $$
declare x record; s int; p numeric; why text;
begin
  for x in select * from (select r.id, r.olho, kv_age(r.born_at) idade, case
        when r.id = d.spouse_id or r.spouse_id = d.id then case d.sex when 'M' then 'o marido' else 'a esposa' end when d.id in (r.father_id, r.mother_id) then case d.sex when 'M' then 'o pai' else 'a mãe' end
        when r.id in (d.father_id, d.mother_id) then case d.sex when 'M' then 'o filho' else 'a filha' end
        when r.father_id = d.father_id or r.mother_id = d.mother_id then case d.sex when 'M' then 'o irmão' else 'a irmã' end
        when d.id in (select unnest(array[a.father_id, a.mother_id]) from kv_residents a where a.id in (r.father_id, r.mother_id)) then case d.sex when 'M' then 'o avô' else 'a avó' end
        when exists (select 1 from kv_teams t where t.village_id = d.village_id and d.id in (select t.leader_id union select unnest(t.member_ids)) and r.id in (select t.leader_id union select unnest(t.member_ids))) then 'equipe' end rel
      from kv_residents r where r.village_id = d.village_id and r.status = 'morador' and r.olho is not null and r.olho->>'b' <> '0' and r.id <> d.id) z where idade >= 6 order by id loop
    s := kv_eye(x.olho);
    if x.rel is null then perform kv_eye_event(array[x.id], 1.5 * p_k, 'no luto por ' || d.name); continue; end if;
    p := least(0.95, case when x.rel = 'equipe' then 0.28 when x.rel ~ ' av' then 0.2 when x.rel ~ 'marido|esposa|filh' then 0.45 else 0.4 end * p_k * coalesce((array[2.2, 1.9, 1.6, 1, 0, 0, 0])[s + 1], 0));
    why := format('ao %s %s', p_como, case x.rel when 'equipe' then d.name || ', da mesma equipe' else x.rel || ' ' || d.name end);
    if s = 3 and x.idade < 12 then p := 0; end if;
    -- a primeira dor pode ser tão forte que o olho já abre com 2 tomoe, como o de Obito
    if random() < p then perform kv_eye_up(x.id, s + 1 + (s = 0 and random() < 0.3)::int, why);
    else perform kv_eye_event(array[x.id], 20 * p_k, why); end if;
  end loop;
end $$;

-- a vida de cada um: patente, ferimento, casamento, filho e treino completo; e a perda de quem morreu, fugiu ou foi levado
create or replace function kv_eye_life() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  begin
    if tg_argv[0] = 'perda' then
      if not exists (select 1 from kv_residents where village_id = old.village_id and olho is not null and status = 'morador') then return null; end if;
      if new.status = 'morto' then perform kv_eye_loss(old, case when new.death_cause = 'velhice' then 0.5 else 1 end, 'perder');
      elsif new.status = 'desertor' then perform kv_eye_loss(old, 0.4, 'ver partir');
      else perform kv_eye_loss(old, 0.6, 'ver levarem'); end if;
      return null;
    end if;
    if new.rank > old.rank then perform kv_eye_event(array[new.id], 5, 'ao virar ' || (array['genin', 'chunin', 'jounin', 'jounin de elite', 'nível Kage'])[new.rank + 1]); end if;
    if new.injured_until > greatest(coalesce(old.injured_until, now()), now()) and coalesce(current_setting('kv.cirurgia', true), '') = '' then perform kv_eye_event(array[new.id], 4, 'ao cair ferido em combate', true); end if;
    if new.spouse_id is not null and old.spouse_id is null and new.olho->>'n' is null then   -- só o primeiro casamento conta
      update kv_residents set olho = olho || '{"n": 1}' where id = new.id; perform kv_eye_event(array[new.id], 3, 'no dia do casamento'); end if;
    if new.children > old.children then perform kv_eye_event(array[new.id], 5, 'ao ver nascer um filho'); end if;
    if new.form >= 100 and old.form < 100 then perform kv_eye_event(array[new.id], 3, 'ao completar o treino da patente'); end if;
  exception when others then raise warning 'olho (vida): %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists kv_eye_vida on kv_residents;
create trigger kv_eye_vida after update of rank, injured_until, spouse_id, children, form on kv_residents for each row
  when (new.olho is not null and new.status = 'morador' and (new.rank > old.rank or new.injured_until > coalesce(old.injured_until, '-infinity') or new.spouse_id is not null and old.spouse_id is null or new.children > old.children or new.form >= 100 and old.form < 100)) execute function kv_eye_life('vida');
drop trigger if exists kv_eye_perda on kv_residents;
create trigger kv_eye_perda after update of status, captive_from on kv_residents for each row
  when (old.status = 'morador' and (new.status in ('morto', 'desertor') or new.captive_from is not null and old.captive_from is null)) execute function kv_eye_life('perda');

-- os acontecimentos do jogo: cada tabela avisa quando algo termina, e quem estava lá sente
create or replace function kv_eye_watch() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare ids bigint[]; w numeric; why text; j jsonb := to_jsonb(new); md jsonb;
begin
  begin
    if tg_table_name in ('kv_missions', 'kv_expeditions', 'kv_attacks', 'kv_ambushes') then ids := array(select x::bigint from jsonb_array_elements_text(j->'ninja_ids') x);
    elsif tg_table_name = 'kv_threat_groups' then ids := array(select x::bigint from jsonb_array_elements_text(j->'ids') x);
    elsif tg_table_name = 'kv_jonin_exams' then ids := array(select x::bigint from jsonb_array_elements_text(j->'ids') x);
    elsif tg_table_name = 'kv_jonin_ext' then ids := array(select (x->>'id')::bigint from jsonb_array_elements(j->'show'->'n') x where x->>'village_id' is not null);
    elsif tg_table_name = 'kv_exams' then ids := array(select resident_id from kv_exam_ninjas where exam_id = (j->>'id')::int and resident_id is not null and coalesce(out_phase, 9) >= (j->>'applied')::int);
    elsif tg_table_name = 'kv_beast_events' then ids := array(select unnest(ninja_ids) from kv_beast_entries where event_id = (j->>'id')::int);
    elsif tg_table_name = 'kv_events' then ids := array(select unnest(ninja_ids) from kv_event_entries where event_id = (j->>'id')::int);
    elsif tg_table_name = 'kv_kage' then ids := array[(j->>'resident_id')::bigint];
    elsif tg_table_name = 'kv_log' then ids := array(select id from kv_residents where village_id = (j->>'village_id')::uuid and status = 'morador' and olho is not null); end if;
    ids := array(select id from kv_residents where id = any(ids) and olho is not null);
    if tg_table_name = 'kv_attacks' and j->>'defender' is not null then   -- a vila atacada inteira sente a guerra
      perform kv_eye_event(array(select id from kv_residents where village_id = (j->>'defender')::uuid and status = 'morador' and olho is not null and not id = any(ids)), case when (j->'report'->>'win')::boolean then 3.5 else 2 end, 'na defesa da vila');
    elsif tg_table_name = 'kv_ambushes' and j->>'mission_id' is not null then
      perform kv_eye_event(array(select r.id from kv_missions m join kv_residents r on r.id = any(m.ninja_ids) and r.olho is not null where m.id = (j->>'mission_id')::bigint), 2.5, 'numa emboscada');
    end if;
    if cardinality(ids) = 0 then return null; end if;
    case tg_table_name
      when 'kv_missions' then md := kv_mission_defs()->(j->>'code'); w := case md->>'rank' when 'D' then 0.4 when 'C' then 0.8 when 'B' then 1.5 when 'A' then 2.5 else 4 end * case when (j->'result'->>'ok')::boolean then 1 else 1.5 end; why := format('na missão "%s"', md->>'name');
      when 'kv_expeditions' then w := least(3, 1 + coalesce((j->>'hours')::numeric, 4) / 8); why := format('na expedição a %s', coalesce((select name from kv_regions where id = (j->>'region_id')::int), 'terras distantes'));
      when 'kv_attacks' then w := 3.5; why := 'na guerra';
      when 'kv_ambushes' then w := 2.5; why := 'numa emboscada';
      when 'kv_threat_groups' then w := 2.5; why := format('na luta contra %s', (select name from kv_threats where id = (j->>'threat_id')::bigint));
      when 'kv_jonin_exams' then w := 3; why := case when j->>'kind' = 'chunin' then 'no Exame Chunin interno' else 'na Prova Jounin interna' end;
      when 'kv_jonin_ext' then w := 4; why := 'na Prova Jounin externa';
      when 'kv_exams' then w := 2 + (j->>'applied')::int * 0.5; why := 'no Exame Chunin';
      when 'kv_beast_events' then w := 6; why := 'na luta contra a besta com cauda';
      when 'kv_events' then w := 1.5; why := 'atrás de um lendário';
      when 'kv_kage' then w := case when (j->>'losses')::int > old.losses then 3 when (j->>'wins')::int > old.wins then 2 else 1 end; why := case when w = 1 then 'num treino do Kage' else 'numa batalha do Kage' end;
      else w := 0.6; why := 'no festival da vila';
    end case;
    perform kv_eye_event(ids, w, why);
  exception when others then raise warning 'olho (%): %', tg_table_name, sqlerrm; end;
  return null;
end $$;
do $mig$
declare t record;
begin
  for t in select * from (values
    ('kv_missions', 'after update of done', 'new.done and not old.done'), ('kv_expeditions', 'after update of done', 'new.done and not old.done'), ('kv_attacks', 'after update of resolved', 'new.resolved and not old.resolved'),
    ('kv_ambushes', 'after update of resolved', 'new.resolved and not old.resolved and new.report->>''escaped'' is null'), ('kv_threat_groups', 'after update of dmg', 'new.dmg is not null and old.dmg is null'), ('kv_jonin_exams', 'after update of applied', 'new.applied and not old.applied'),
    ('kv_jonin_ext', 'after update of status', 'new.status = 2 and old.status = 1'), ('kv_exams', 'after update of applied', 'new.applied > old.applied'), ('kv_beast_events', 'after update of status', 'new.status = 2 and old.status = 1'),
    ('kv_events', 'after update of resolved', 'new.resolved and not old.resolved'), ('kv_kage', 'after update of act, wins, losses', 'new.wins > old.wins or new.losses > old.losses or old.act = ''treino'' and new.act is null and old.act_end <= now()'), ('kv_log', 'after insert', 'new.kind = ''festival''')) z(tb, ev, cond) loop
    execute format('drop trigger if exists kv_eye_watch on %I', t.tb);
    execute format('create trigger kv_eye_watch %s on %I for each row when (%s) execute function kv_eye_watch()', t.ev, t.tb, t.cond);
  end loop;
end $mig$;

-- Mangekyō Eterno: os olhos de um parente de sangue (pai, mãe, filho ou irmão) que também despertou o Mangekyō, vivo ou morto
create or replace function kv_eye_donors(r kv_residents) returns setof kv_residents language sql stable security definer set search_path to 'public' as $$
  select d.* from kv_residents d where d.village_id = r.village_id and d.id <> r.id and d.status in ('morador', 'morto') and kv_eye(d.olho) in (4, 5) and not d.is_kage and d.loan_from is null and d.captive_from is null
    and (d.id in (r.father_id, r.mother_id) or r.id in (d.father_id, d.mother_id) or d.father_id = r.father_id or d.mother_id = r.mother_id) $$;
-- células Senju: alguém da vila com a Liberação de Madeira
create or replace function kv_eye_cells(r kv_residents) returns setof kv_residents language sql stable security definer set search_path to 'public' as $$
  select d.* from kv_residents d where d.village_id = r.village_id and d.id <> r.id and d.status = 'morador' and 'Liberação de Madeira' in (coalesce(d.kekkei, ''), coalesce(d.kekkei2, '')) and d.loan_from is null and d.captive_from is null $$;

create or replace function kv_eye_info(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  select * into r from kv_residents where id = p_id and village_id = v.id;
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  return jsonb_build_object('hospital', kv_bld(v.id, 'hospital'), 'sage', kv_eye_sage(v.id), 'ready', kv_eye_ready(r), 'two', 'Liberação de Madeira' in (coalesce(r.kekkei, ''), coalesce(r.kekkei2, '')),
    'donors', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'dead', d.status = 'morto', 'rel', case when d.id = r.father_id then 'pai' when d.id = r.mother_id then 'mãe' when r.id in (d.father_id, d.mother_id) then case d.sex when 'M' then 'filho' else 'filha' end else case d.sex when 'M' then 'irmão' else 'irmã' end end) order by d.status desc, d.id), '[]') from kv_eye_donors(r) d where kv_eye(r.olho) = 4),
    'cells', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name) order by d.id), '[]') from kv_eye_cells(r) d where kv_eye(r.olho) = 5));
end $$;

create or replace function kv_eye_surgery(p_id bigint, p_donor bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; d kv_residents; s int;
begin
  perform 1 from kv_villages where id = v.id for update; perform kv_process(v.id);
  perform 1 from kv_residents where id in (p_id, p_donor) and village_id = v.id order by id for update;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador'; s := kv_eye(r.olho);
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if s not in (4, 5) or r.olho->>'b' = '0' then raise exception 'Só quem tem o Mangekyō passa por essa cirurgia.'; end if;
  if r.loan_from is not null or r.captive_from is not null then raise exception '% não é morador fixo da vila.', r.name; end if;
  if r.busy_until > now() then raise exception '% está em missão.', r.name; end if;
  if r.injured_until > now() then raise exception '% precisa se recuperar primeiro.', r.name; end if;
  if kv_bld(v.id, 'hospital') < 2 then raise exception 'A cirurgia pede um Hospital de nível 2.'; end if;
  perform set_config('kv.cirurgia', '1', true);   -- a recuperação de um dia não conta como ferimento de combate
  if s = 4 then
    select * into d from kv_eye_donors(r) z where z.id = p_donor;
    if d.id is null then raise exception 'Os olhos precisam ser de pai, mãe, filho ou irmão com Mangekyō.'; end if;
    if d.busy_until > now() then raise exception '% está em missão.', d.name; end if;
    -- quem doa fica sem o olho e não desperta de novo
    update kv_residents set olho = jsonb_build_object('s', 0, 'x', 0, 'b', 0, 'h', coalesce(olho->'h', '[]') || jsonb_build_object('s', 0, 'at', now(), 'w', 'deu os olhos a ' || r.name)),
      kekkei = case when (d.olho->>'b')::int = 1 then null else kekkei end, kekkei2 = case when (d.olho->>'b')::int = 2 then null else kekkei2 end, injured_until = case when status = 'morador' then now() + interval '24 hours' else injured_until end where id = d.id;
    perform kv_eye_up(r.id, 5, 'com os olhos de ' || d.name);
  else
    if r.olho->>'c' is not null or kv_eye_ready(r) then raise exception '% já carrega as duas linhagens.', r.name; end if;
    select * into d from kv_eye_cells(r) z where z.id = p_donor;
    if d.id is null then raise exception 'As células precisam ser de alguém da vila com a Liberação de Madeira.'; end if;
    update kv_residents set olho = olho || jsonb_build_object('c', now(), 'h', coalesce(olho->'h', '[]') || jsonb_build_object('s', 5, 'at', now(), 'w', 'recebeu as células Senju de ' || d.name)) where id = r.id;
    perform kv_log_add(v.id, 'olho', format('%s recebeu as células Senju de %s. As linhagens de Indra e Asura agora vivem no mesmo corpo.', r.name, d.name));
  end if;
  update kv_residents set injured_until = now() + interval '24 hours', defender = false where id = r.id;
  perform set_config('kv.cirurgia', '', true);
  return jsonb_build_object('s', kv_eye((select olho from kv_residents where id = r.id)));
end $$;

-- as funções que já existem passam a olhar para o olho
do $mig$
declare t record; src text; n int;
begin
  for t in select * from (values
    ('kv_blood_set', 'when new.kekkei is not null then 50 else 35', 'when new.kekkei is not null or new.olho->>''b'' = ''1'' then 50 else 35'),
    ('kv_ev', 'kv_ev_mult(r.clan_id, r.purity)', '(kv_ev_mult(r.clan_id, r.purity) + kv_eye_ev(r.olho))'),
    ('kv_form_add', 'kv_ev_mult(r.clan_id, r.purity)', '(kv_ev_mult(r.clan_id, r.purity) + kv_eye_ev(r.olho))'),
    ('kv_kage_gain', 'kv_ev_mult(r.clan_id, r.purity)', '(kv_ev_mult(r.clan_id, r.purity) + kv_eye_ev(r.olho))'),
    ('kv_graduate_in', 'kv_ev_mult(r.clan_id, r.purity)', '(kv_ev_mult(r.clan_id, r.purity) + kv_eye_ev(r.olho))'),
    ('kv_card', '''kekkei2'', r.kekkei2,', '''kekkei2'', r.kekkei2, ''olho'', r.olho - ''h'','),
    ('kv_slim', 'p_lite then j else jsonb_strip_nulls(j - ''{look,bonus_attr,teach_xp,rep_xp,blood}''::text[])', 'p_lite then j else jsonb_strip_nulls((j - ''{look,bonus_attr,teach_xp,rep_xp,blood}''::text[]) #- ''{olho,h}'')'),
    ('kv_worth', '+ greatest(0, coalesce(r.purity, 0) - 50) * 20', '+ (array[0, 0, 200, 500, 2500, 4500, 10000])[kv_eye(r.olho) + 1] + greatest(0, coalesce(r.purity, 0) - 50) * 20'),
    ('kv_push_kind', 'when k in (''missao'', ''expedicao'') then ''missao''', 'when k in (''missao'', ''expedicao'', ''olho'') then ''missao'''),
    ('kv_kage_clan_pick', 'coalesce(' || ''' e despertou '' || c.kekkei, ''''' || ')', 'case when c.id = 5 then '' (o Sharingan dorme e pode despertar com o que o Kage viver)'' else coalesce('' e despertou '' || c.kekkei, '''') end'),
    ('kv_kit', '  if r.kekkei2 is not null then js := js ||', '  if r.char_id is null and kv_eye(r.olho) >= 4 then js := js || coalesce((select jsonb_agg(jsonb_build_object(''n'', m, ''own'', true) order by o) from unnest(kv_eye_moves(r.id, kv_eye(r.olho))) with ordinality q4(m, o) where not js @> jsonb_build_array(jsonb_build_object(''n'', m))), ''[]''); end if;' || chr(10) || '  if r.kekkei2 is not null then js := js ||'),
    -- o sangue passa para os filhos mesmo quando o olho dos pais ainda dorme
    ('kv_birth', '  select * into cm from kv_clans where id = mom.clan_id;', '  if mom.char_id is null and mom.olho->>''b'' = ''1'' then mom.kekkei := ''Sharingan''; elsif mom.olho->>''b'' = ''2'' then mom.kekkei2 := ''Sharingan''; end if;' || chr(10) || '  if dad.char_id is null and dad.olho->>''b'' = ''1'' then dad.kekkei := ''Sharingan''; elsif dad.olho->>''b'' = ''2'' then dad.kekkei2 := ''Sharingan''; end if;' || chr(10) || '  select * into cm from kv_clans where id = mom.clan_id;'),
    ('kv_birth', '  returning id into rid;', '  returning id into rid;' || chr(10) || '  if child_kk = ''Sharingan'' then child_kk := ''o Sharingan adormecido''; end if; if kk2 = ''Sharingan'' then kk2 := ''o Sharingan adormecido''; end if;')
  ) z(f, a, b) loop
    select pg_get_functiondef(oid) into src from pg_proc where proname = t.f and pronamespace = 'public'::regnamespace;
    n := (length(src) - length(replace(src, t.a, ''))) / length(t.a);
    if n <> 1 then raise exception 'kv_0098: trecho de % apareceu % vezes', t.f, n; end if;
    execute replace(src, t.a, t.b);
  end loop;
end $mig$;

-- quem já tinha o Sharingan não perde: começa com 1 tomoe e recebe o que ele dá. Quem não tinha começa com o olho dormindo
update kv_residents r set olho = jsonb_build_object('s', coalesce(c.olho, 1), 'x', 0, 'b', case when r.clan_id = 5 then 1 else 0 end) from kv_characters c where c.id = r.char_id and r.olho is null and (c.olho is not null or r.clan_id = 5);
update kv_residents r set olho = jsonb_build_object('s', z.s, 'x', 0, 'b', z.b) || case when z.s = 1 then jsonb_build_object('h', jsonb_build_array(jsonb_build_object('s', 1, 'at', now(), 'w', 'já tinha o olho aberto'))) else '{}' end,
    iv = z.v, trained = trained + z.t, atk = atk + z.v[2] / 3 - z.g[2] / 3 + z.t, def = def + z.v[3] / 3 - z.g[3] / 3 + z.t, chakra = chakra + z.v[4] / 3 - z.g[4] / 3 + z.t, intel = intel + z.v[5] / 3 - z.g[5] / 3 + z.t, speed = speed + z.v[6] / 3 - z.g[6] / 3 + z.t, charisma = charisma + z.v[7] / 3 - z.g[7] / 3
  from (select q.id, q.b, q.s, q.g, kv_eye_tr(q.s) t, kv_gene_add(q.g, kv_eye_iv(q.s), 1) v from (select y.id, coalesce(y.iv, array_fill(15, array[7])) g, case when y.clan_id = 5 or y.kekkei = 'Sharingan' then 1 else 2 end b, ('Sharingan' in (coalesce(y.kekkei, ''), coalesce(y.kekkei2, '')))::int s
      from kv_residents y where y.char_id is null and y.olho is null and y.status in ('morador', 'viajante') and (y.clan_id = 5 or y.clan2_id = 5 or y.kekkei = 'Sharingan' or y.kekkei2 = 'Sharingan')) q) z where z.id = r.id;
create index if not exists kv_residents_olho on kv_residents(village_id) where olho is not null;

insert into kv_log(village_id, kind, text) select v.id, 'olho', format('O Sharingan mudou: agora ele desperta e evolui com o que cada Uchiha vive. Na sua vila, %s já %s o olho aberto e %s com ele dormindo. Veja na ficha.', z.a, case when z.a = 1 then 'tem' else 'têm' end, z.d || case when z.d = 1 then ' está' else ' estão' end)
  from kv_villages v join lateral (select count(*) filter (where kv_eye(r.olho) > 0) a, count(*) filter (where kv_eye(r.olho) = 0) d from kv_residents r where r.village_id = v.id and r.olho is not null and r.olho->>'b' <> '0' and r.status = 'morador') z on z.a + z.d > 0 where v.status = 'ativa';

do $mig$
declare f record;
begin
  for f in select oid::regprocedure p from pg_proc where pronamespace = 'public'::regnamespace and proname like 'kv\_eye%' loop execute format('revoke all on function %s from public, anon, authenticated', f.p); end loop;
end $mig$;
grant execute on function kv_eye_info(bigint), kv_eye_surgery(bigint, bigint) to authenticated;
