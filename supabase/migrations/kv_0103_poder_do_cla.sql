-- O poder dos clãs criados: quem fundou um clã de mutação monta a kekkei genkai dele, como os traços do Project Zomboid.
-- Tipo (dōjutsu, corpo, jutsu, armas, manto ou transformação), aparência (desenho ou imagem), como desperta, benefícios que custam pontos e malefícios que devolvem pontos.
--   kv_clans.poder: t = tipo, v = estilo da técnica, d = descrição, cor, e = desenho, ea = quando a imagem foi enviada, m/mc = manto e cor, f = como desperta, tr = traços, g1/g2 = técnicas,
--                   k = soma dos efeitos, pt = pontos que sobraram, at = quando as regras mudaram, a0 = começo da hora de correção.
--   kv_residents.dote: c = clã, s = 0 dormindo, 1 desperto, 2 forma plena, x = barra até o próximo, p/h/t/r = % de poder, HP, treino e descanso que já valem, at/w = quando e como.
-- O sangue continua dando a força de sempre a todos: o poder vem por cima. Desperto vale metade dos traços; na forma plena valem inteiros.
set local lock_timeout = '4s';

alter table kv_clans add column if not exists poder jsonb;
alter table kv_clan_art add column if not exists poder text;
alter table kv_residents add column if not exists dote jsonb;
create index if not exists kv_residents_dote on kv_residents((dote->>'c')) where dote is not null;

---------------------------------------------------------------- tabelas do poder (as mesmas de lib/dote.ts)
-- pt negativo = custa (benefício); positivo = devolve (malefício); contra = não combina com o outro; grupo = só um deles
create or replace function kv_dote_traits() returns table(id text, pt int, k jsonb, contra text, grupo text) language sql immutable set search_path to 'public' as $$
  values ('sangue_forte', -4, '{"pw": 10}'::jsonb, null::text, null::text), ('corpo_resistente', -3, '{"hp": 12}', 'corpo_fragil', null), ('aprende_rapido', -3, '{"tr": 15}', 'treino_lento', null), ('incansavel', -2, '{"re": -30}', 'cansaco', null),
    ('punho_pesado', -3, '{"fo": 20}', 'punho_leve', null), ('chakra_denso', -3, '{"ju": 22}', 'jutsu_fraco', null), ('reflexo', -3, '{"sp": 15, "es": 3}', 'passo_pesado', null), ('certeiro', -2, '{"cr": 12}', null, null),
    ('regenera', -3, '{"rg": 2}', null, null), ('pele_dura', -3, '{"dr": -10}', 'guarda_aberta', null), ('folego', -2, '{"cc": -40, "cs": -40}', 'gasto_alto', null), ('vontade', -4, '{"rs": 12}', null, null), ('manto', -4, '{"mt": 4}', null, null), ('talento', -1, '{"dm": 50}', 'dificil', null),
    ('tec_queima', -1, '{"fx": "queima"}', null, 'fx'), ('tec_prende', -2, '{"fx": "prende"}', null, 'fx'), ('tec_cura', -1, '{"fx": "cura"}', null, 'fx'), ('tec_perfura', -1, '{"fx": "perfura"}', null, 'fx'),
    ('gasto_alto', 2, '{"cc": 50, "cs": 50}', 'folego', null), ('corpo_fragil', 2, '{"hp": -7}', 'corpo_resistente', null), ('guarda_aberta', 2, '{"dr": 8}', 'pele_dura', null), ('passo_pesado', 2, '{"sp": -8, "es": -2}', 'reflexo', null),
    ('instavel', 2, '{"in": 9}', null, null), ('treino_lento', 2, '{"tr": -10}', 'aprende_rapido', null), ('cansaco', 2, '{"re": 40}', 'incansavel', null), ('visao_falha', 2, '{"er": 8}', null, null), ('demora', 2, '{"fr": 18}', null, null),
    ('jutsu_fraco', 2, '{"ju": -12}', 'chakra_denso', null), ('punho_leve', 2, '{"fo": -12}', 'punho_pesado', null), ('dificil', 1, '{"dm": -40}', 'talento', null) $$;
-- como desperta: quanto mais difícil, mais pontos
create or replace function kv_dote_formas() returns jsonb language sql immutable set search_path to 'public' as $$ select '{"imediato": 0, "idade": 1, "treino": 2, "ritual": 2, "batalha": 3, "feito": 3, "sangue": 4, "morte": 5, "perda": 6}'::jsonb $$;
-- o que cada tipo já traz: pontos de base e um efeito próprio
create or replace function kv_dote_tipos() returns jsonb language sql immutable set search_path to 'public' as $$
  select '{"olho": {"pt": 6, "tp": "j", "k": {"cr": 4}}, "corpo": {"pt": 6, "tp": "f", "k": {"fo": 4}}, "jutsu": {"pt": 6, "tp": "j", "k": {"ju": 4}}, "arma": {"pt": 6, "tp": "f", "k": {"cr": 4}}, "manto": {"pt": 3, "tp": "j", "k": {"mt": 4}}, "forma": {"pt": 6, "tp": "f", "k": {"hp": 4}}}'::jsonb $$;

create or replace function kv_dote(p jsonb) returns int language sql immutable set search_path to 'public' as $$ select coalesce((p->>'s')::int, 0) $$;
create or replace function kv_dote_ev(p jsonb) returns numeric language sql immutable set search_path to 'public' as $$ select coalesce((p->>'t')::numeric, 0) / 100 $$;
-- o que vale em cada nível: 3% de poder por nível, mais metade dos traços ao despertar e inteiros na forma plena
create or replace function kv_dote_calc(p jsonb, s int) returns jsonb language sql immutable set search_path to 'public' as $$
  select jsonb_build_object('p', trim_scale(3 * s + coalesce((p->'k'->>'pw')::numeric, 0) * s / 2), 'h', trim_scale(coalesce((p->'k'->>'hp')::numeric, 0) * s / 2), 't', trim_scale(coalesce((p->'k'->>'tr')::numeric, 0) * s / 2), 'r', trim_scale(coalesce((p->'k'->>'re')::numeric, 0) * s / 2)) $$;
-- as técnicas próprias: a do despertar (rank B, e A na forma plena) e a da forma plena (rank S)
create or replace function kv_dote_tec(p jsonb) returns jsonb language sql stable set search_path to 'public' as $$
  select coalesce((select jsonb_build_array(jsonb_build_object('n', c.poder->>'g1', 'own', true, 'fx', coalesce(c.poder->'k'->>'fx', 'impacto'), 'rk', 2 + kv_dote(p), 'tp', kv_dote_tipos()->(c.poder->>'t')->>'tp'))
      || case when kv_dote(p) >= 2 then jsonb_build_array(jsonb_build_object('n', c.poder->>'g2', 'own', true, 'fx', case when c.poder->'k' ? 'mt' then 'manto' else coalesce(c.poder->'k'->>'fx', 'impacto') end, 'rk', 5, 'tp', kv_dote_tipos()->(c.poder->>'t')->>'tp')) else '[]' end
    from kv_clans c where c.id = (p->>'c')::int and c.poder is not null and kv_dote(p) > 0), '[]') $$;

---------------------------------------------------------------- quem carrega o sangue
create or replace function kv_dote_set() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare pd jsonb; cl int;
begin
  if new.clan_id is null and new.clan2_id is null then new.dote := null; return new; end if;
  if new.kekkei is not null then select id, poder into cl, pd from kv_clans where id = new.clan_id and poder is not null; end if;
  if cl is null and new.kekkei2 is not null then select id, poder into cl, pd from kv_clans where id = new.clan2_id and poder is not null; end if;
  if cl is null then new.dote := null; return new; end if;
  if (new.dote->>'c')::int = cl then return new; end if;   -- mesmo sangue: continua como está
  new.dote := jsonb_build_object('c', cl, 's', 0, 'x', 0);
  if pd->>'f' = 'imediato' then new.dote := new.dote || jsonb_build_object('s', 1, 'at', now(), 'w', 'ao nascer') || kv_dote_calc(pd, 1); end if;
  return new;
end $$;
drop trigger if exists kv_zzy_dote on kv_residents;
create trigger kv_zzy_dote before insert or update of char_id, clan_id, clan2_id, kekkei, kekkei2 on kv_residents for each row execute function kv_dote_set();

---------------------------------------------------------------- despertar e forma plena
create or replace function kv_dote_up(p_ids bigint[], p_to int, p_why text) returns int language plpgsql security definer set search_path to 'public' as $$
declare g record; r kv_residents; n kv_residents; who jsonb; nomes text[]; total int := 0; c kv_clans; kk text; p0 int; p1 int; vn text;
begin
  for g in select village_id vid, (dote->>'c')::int cid, array_agg(id order by id) ids from kv_residents where id = any(p_ids) and status = 'morador' and dote is not null and kv_dote(dote) < p_to group by 1, 2 order by 1, 2 loop
    select * into c from kv_clans where id = g.cid; continue when c.poder is null;
    who := '[]'; nomes := '{}'; kk := coalesce(c.kekkei, c.name);
    for r in select * from kv_residents where id = any(g.ids) and status = 'morador' and kv_dote(dote) < p_to order by id for update loop
      update kv_residents set dote = r.dote || jsonb_build_object('s', p_to, 'x', 0, 'at', now(), 'w', p_why) || kv_dote_calc(c.poder, p_to), mood = mood + 5 where id = r.id returning * into n;
      p0 := round(kv_power(r)); p1 := round(kv_power(n)); nomes := nomes || r.name;
      who := who || jsonb_build_object('id', n.id, 'n', n.name, 'a0', jsonb_build_array(r.atk, r.def, r.chakra, r.speed, r.intel), 'a1', jsonb_build_array(n.atk, n.def, n.chakra, n.speed, n.intel), 'p0', p0, 'p1', p1, 't0', kv_teach(n), 't1', kv_teach(n), 'f0', round(n.form, 1), 'f1', round(n.form, 1), 'k0', n.rank, 'k1', n.rank,
        'h0', kv_hp(r), 'h1', kv_hp(n), 'mv', (select jsonb_agg(x->'n') from jsonb_array_elements(kv_dote_tec(n.dote)) x where not exists (select 1 from jsonb_array_elements(kv_dote_tec(r.dote)) y where y->>'n' = x->>'n')), 'o0', kv_dote(r.dote), 'o1', p_to, 'w', p_why, 'c', c.id);
      if r.loan_from is not null then perform kv_log_add(r.loan_from, 'dote', format('%s, que está emprestado, %s: %s.', r.name, case p_to when 1 then 'despertou o poder do clã' else 'alcançou a forma plena do poder do clã' end, kk)); end if;
    end loop;
    continue when nomes = '{}';
    total := total + cardinality(nomes);
    insert into kv_evo(village_id, kind, title, auto, who) values (g.vid, 'dote', kk, false, who);
    perform kv_log_add(g.vid, 'dote', case when cardinality(nomes) = 1 then format(case p_to when 1 then '%s despertou seu poder, %s, %s. Poder %s → %s.' else '%s dominou seu poder, %s, e chegou à forma plena %s. Poder %s → %s.' end, nomes[1], kk, p_why, p0, p1)
      else format(case p_to when 1 then '%s pessoas do clã %s despertaram seu poder, %s: %s.' else '%s pessoas do clã %s chegaram à forma plena do poder %s: %s.' end, cardinality(nomes), c.name, kk, array_to_string(nomes[1:12], ', ') || case when cardinality(nomes) > 12 then ' e mais ' || cardinality(nomes) - 12 else '' end) end);
    if p_to = 2 then select name into vn from kv_villages where id = g.vid; perform kv_feed_add('dote', format('%s, de %s, chegou à forma plena do poder do clã %s: %s.', nomes[1], vn, c.name, kk), g.vid); end if;
  end loop;
  return total;
end $$;

-- os acontecimentos da vida: despertam quem depende deles e enchem a barra da forma plena de quem já despertou
create or replace function kv_dote_event(p_ids bigint[], p_w numeric, p_why text, p_tag text default null) returns int language plpgsql security definer set search_path to 'public' as $$
declare r record; x numeric; n int := 0; f text;
begin
  for r in select z.id, z.dote, z.born_at, c.poder from kv_residents z join kv_clans c on c.id = (z.dote->>'c')::int and c.poder is not null where z.id = any(p_ids) and z.dote is not null and kv_dote(z.dote) < 2 and z.status = 'morador' order by z.id for update of z loop
    continue when kv_age(r.born_at) < 6;
    x := coalesce((r.dote->>'x')::numeric, 0); f := r.poder->>'f';
    if kv_dote(r.dote) = 1 then
      x := x + p_w * (0.8 + random() * 0.4) * (1 + coalesce((r.poder->'k'->>'dm')::numeric, 0) / 100);
      if x >= 120 then n := n + kv_dote_up(array[r.id], 2, p_why); continue; end if;
    elsif f = 'batalha' then
      x := x + p_w * (0.8 + random() * 0.4);
      if x >= 40 then n := n + kv_dote_up(array[r.id], 1, p_why); continue; end if;
    elsif f = 'feito' and p_tag = 'feito' then n := n + kv_dote_up(array[r.id], 1, p_why); continue;
    elsif f = 'morte' and p_tag = 'ferido' then
      x := x + 34; if x >= 100 or random() < 0.35 then n := n + kv_dote_up(array[r.id], 1, 'à beira da morte'); continue; end if;
    else continue; end if;
    update kv_residents set dote = dote || jsonb_build_object('x', round(x, 1)) where id = r.id;
  end loop;
  return n;
end $$;

-- perder alguém: família, marido ou esposa, ou alguém da equipe
create or replace function kv_dote_loss(d kv_residents, p_k numeric, p_como text) returns void language plpgsql security definer set search_path to 'public' as $$
declare y record; x numeric; why text;
begin
  for y in select * from (select r.id, r.dote, c.poder, case
        when r.id = d.spouse_id or r.spouse_id = d.id then case d.sex when 'M' then 'o marido' else 'a esposa' end when d.id in (r.father_id, r.mother_id) then case d.sex when 'M' then 'o pai' else 'a mãe' end
        when r.id in (d.father_id, d.mother_id) then case d.sex when 'M' then 'o filho' else 'a filha' end
        when r.father_id = d.father_id or r.mother_id = d.mother_id then case d.sex when 'M' then 'o irmão' else 'a irmã' end
        when d.id in (select unnest(array[a.father_id, a.mother_id]) from kv_residents a where a.id in (r.father_id, r.mother_id)) then case d.sex when 'M' then 'o avô' else 'a avó' end
        when exists (select 1 from kv_teams t where t.village_id = d.village_id and d.id in (select t.leader_id union select unnest(t.member_ids)) and r.id in (select t.leader_id union select unnest(t.member_ids))) then 'equipe' end rel
      from kv_residents r join kv_clans c on c.id = (r.dote->>'c')::int and c.poder is not null where r.village_id = d.village_id and r.status = 'morador' and r.dote is not null and kv_dote(r.dote) < 2 and r.id <> d.id and kv_age(r.born_at) >= 6) z order by id loop
    if kv_dote(y.dote) = 1 then perform kv_dote_event(array[y.id], case when y.rel is null then 1.5 else 25 end * p_k, case when y.rel is null then 'no luto por ' || d.name else format('ao %s %s', p_como, case y.rel when 'equipe' then d.name || ', da mesma equipe' else y.rel || ' ' || d.name end) end); continue; end if;
    continue when y.poder->>'f' <> 'perda' or y.rel is null;
    why := format('ao %s %s', p_como, case y.rel when 'equipe' then d.name || ', da mesma equipe' else y.rel || ' ' || d.name end); x := coalesce((y.dote->>'x')::numeric, 0) + 60 * p_k;
    if x >= 100 or random() < (case when y.rel = 'equipe' then 0.45 when y.rel ~ ' av' then 0.4 else 0.75 end) * p_k then perform kv_dote_up(array[y.id], 1, why);
    else update kv_residents set dote = dote || jsonb_build_object('x', round(x, 1)) where id = y.id; end if;
  end loop;
end $$;

-- idade, treino completo e pureza: conferidos a cada 10 minutos, só nos clãs que despertam assim
create or replace function kv_dote_tick() returns int language plpgsql security definer set search_path to 'public' as $$
declare c record; ids bigint[]; n int := 0;
begin
  for c in select id, poder->>'f' f from kv_clans where poder->>'f' in ('idade', 'treino', 'sangue') order by id loop
    ids := array(select r.id from kv_residents r where r.dote is not null and r.dote->>'c' = c.id::text and kv_dote(r.dote) = 0 and r.status = 'morador'
      and case c.f when 'idade' then kv_age(r.born_at) >= 12 when 'treino' then r.role = 'ninja' and r.rank >= 0 and coalesce(r.form, 0) >= 100 else coalesce(r.purity, 0) >= 80 and kv_age(r.born_at) >= 6 end);
    if cardinality(ids) > 0 then n := n + kv_dote_up(ids, 1, case c.f when 'idade' then 'ao completar 12 anos' when 'treino' then 'ao completar o treino da patente' else 'pela pureza do sangue' end); end if;
  end loop;
  return n;
end $$;

-- ritual do clã: a vila paga e a pessoa descansa por 12 horas
create or replace function kv_dote_ritual(p_id bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; custa int := 4000;
begin
  perform 1 from kv_villages where id = v.id for update; perform kv_process(v.id); select * into v from kv_villages where id = v.id;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador' for update;
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if r.dote is null or kv_dote(r.dote) > 0 or (select poder->>'f' from kv_clans where id = (r.dote->>'c')::int) is distinct from 'ritual' then raise exception 'O poder de % não depende de ritual.', r.name; end if;
  if kv_age(r.born_at) < 12 then raise exception 'O ritual do clã começa aos 12 anos.'; end if;
  if r.loan_from is not null or r.captive_from is not null then raise exception '% não é morador fixo da vila.', r.name; end if;
  if r.busy_until > now() then raise exception '% está em missão.', r.name; end if;
  if r.injured_until > now() then raise exception '% precisa se recuperar primeiro.', r.name; end if;
  if v.ryo < custa then raise exception 'O ritual custa % ryō.', custa; end if;
  update kv_villages set ryo = ryo - custa where id = v.id;
  perform kv_dote_up(array[r.id], 1, 'no ritual do clã');
  update kv_residents set rest_until = greatest(coalesce(rest_until, now()), now()) + interval '12 hours' where id = r.id;
  return jsonb_build_object('s', 1);
end $$;

---------------------------------------------------------------- montar o poder
create or replace function kv_poder_set(p_clan int, p jsonb, p_image text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); c kv_clans; o jsonb; n jsonb; dono boolean; muda boolean; pts int; tr text[]; ds text; g text; tp text; fo text; mt text; ids bigint[]; x record; kk text;
  hex text := '^#[0-9a-fA-F]{6}$'; estilos jsonb := '{"olho": ["mente", "fogo", "gravidade", "sombra", "raio", "gelo"], "corpo": ["punho", "impacto"], "arma": ["espada", "lanca", "foice", "martelo", "corrente", "arco"], "jutsu": ["fogo", "agua", "vento", "raio", "terra", "areia", "madeira", "sombra", "insetos", "gravidade", "mente", "gelo"]}';
begin
  select * into c from kv_clans where id = p_clan for update;
  if c.id is null or not c.custom then raise exception 'Clã não encontrado.'; end if;
  dono := c.founder_owner is not distinct from v.owner; o := c.poder; kk := coalesce(c.kekkei, c.name);
  if not dono and not (v.master and o is not null) then raise exception 'Só quem criou este clã pode montar o poder dele.'; end if;
  if not c.named then raise exception 'Dê um nome ao clã antes de montar o poder dele.'; end if;
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 3000 then raise exception 'Poder inválido.'; end if;
  if not kv_art_ok(p_image, 60000) then raise exception 'Imagem inválida ou grande demais.'; end if;

  -- aparência: muda quando quiser
  ds := btrim(regexp_replace(regexp_replace(coalesce(p->>'d', ''), E'[\\u0001-\\u001F\\u200B-\\u200F\\u202A-\\u202E\\u2066-\\u2069]', ' ', 'g'), '\s+', ' ', 'g'));
  if char_length(ds) > 240 then raise exception 'A descrição pode ter até 240 letras.'; end if;
  if coalesce(p->>'cor', '') !~ hex or coalesce(p->>'mc', p->>'cor') !~ hex then raise exception 'Cor inválida.'; end if;
  if jsonb_typeof(p->'e') is distinct from 'object' or length((p->'e')::text) > 260 or coalesce(p->'e'->>'s', '') !~ '^[a-z]{1,12}$' or coalesce(p->'e'->>'p', '') !~ '^[a-z]{1,12}$' or coalesce(p->'e'->>'n', '') !~ '^[1-8]$' or coalesce(p->'e'->>'s2', '') !~ '^[a-z]{0,12}$' or coalesce(p->'e'->>'n2', '1') !~ '^[1-8]$' or coalesce(p->'e'->>'r', '') !~ '^[0-4]$'
    or coalesce(p->'e'->>'i', '') !~ hex or coalesce(p->'e'->>'a', '') !~ hex or coalesce(p->'e'->>'b', '') !~ hex then raise exception 'Desenho inválido.'; end if;
  n := jsonb_build_object('d', nullif(ds, ''), 'cor', lower(p->>'cor'), 'mc', lower(coalesce(p->>'mc', p->>'cor')), 'e', case when coalesce(p->'e'->>'s2', '') <> '' then jsonb_build_object('s2', p->'e'->>'s2', 'n2', coalesce(p->'e'->>'n2', '1')::int) else '{}' end || jsonb_build_object('s', p->'e'->>'s', 'p', p->'e'->>'p', 'n', (p->'e'->>'n')::int, 'r', (p->'e'->>'r')::int, 'i', lower(p->'e'->>'i'), 'a', lower(p->'e'->>'a'), 'b', lower(p->'e'->>'b')),
    'ea', case when p_image is null then o->'ea' when p_image = '' then null else to_jsonb(now()) end);

  if not dono then n := o || n;   -- o Mestre só cuida do que aparece para todos
  else
    tp := p->>'t'; fo := p->>'f'; mt := p->>'m';
    if coalesce(tp, '') = '' or not kv_dote_tipos() ? tp then raise exception 'Escolha o tipo do poder.'; end if;
    if tp = 'olho' and not 'olhar' in (coalesce(c.e1, ''), coalesce(c.e2, '')) then raise exception 'Este clã não tem a essência do olhar.'; end if;
    if not coalesce(case when tp in ('manto', 'forma') then (estilos->'jutsu') || (estilos->'corpo') else estilos->tp end ? (p->>'v'), false) then raise exception 'Escolha o estilo da técnica.'; end if;
    if coalesce(fo, '') = '' or not kv_dote_formas() ? fo then raise exception 'Escolha como o poder desperta.'; end if;
    if jsonb_typeof(p->'tr') is distinct from 'array' then raise exception 'Traços inválidos.'; end if;
    tr := array(select distinct z from jsonb_array_elements_text(p->'tr') z order by z);
    if exists (select 1 from unnest(tr) z where z not in (select id from kv_dote_traits())) or (tp = 'manto' and 'manto' = any(tr)) then raise exception 'Traços inválidos.'; end if;
    if (select count(*) from kv_dote_traits() where id = any(tr) and pt < 0) > 6 then raise exception 'São até 6 benefícios.'; end if;
    if (select count(*) from kv_dote_traits() where id = any(tr) and pt > 0) > 4 then raise exception 'São até 4 malefícios.'; end if;
    if exists (select 1 from kv_dote_traits() where id = any(tr) and contra = any(tr)) or (select count(*) from kv_dote_traits() where id = any(tr) and grupo = 'fx') > 1 then raise exception 'Esses traços não combinam entre si.'; end if;
    pts := (kv_dote_tipos()->tp->>'pt')::int + (kv_dote_formas()->>fo)::int + coalesce((select sum(pt) from kv_dote_traits() where id = any(tr)), 0);
    if pts < 0 then raise exception 'Faltam % pontos: tire um benefício ou aceite um malefício.', -pts; end if;
    if tp in ('manto', 'forma') or 'manto' = any(tr) then if coalesce(mt, '') not in ('guardiao', 'fera', 'asas', 'chamas', 'armadura') then raise exception 'Escolha a forma do manto.'; end if; else mt := null; end if;
    for x in select key k, regexp_replace(btrim(coalesce(p->>key, '')), '\s+', ' ', 'g') g from unnest(array['g1', 'g2']) key loop
      if x.g !~ '^[[:alpha:]][[:alpha:][:digit:] ''-]{2,38}$' then raise exception 'O nome de cada técnica precisa ter de 3 a 39 letras.'; end if;
      if lower(x.g) ~ '^portão d|byakugou|modo sábio|kata dos sapos|palma mística|cem curas|mordida de cura|lesma' or exists (select 1 from kv_jutsu where lower(name) = lower(x.g)) or exists (select 1 from kv_characters, unnest(jutsus) z where lower(z) = lower(x.g))
        or exists (select 1 from kv_clans, unnest(moves) z where lower(z) = lower(x.g)) or exists (select 1 from kv_clans z where z.id <> c.id and lower(x.g) in (lower(z.poder->>'g1'), lower(z.poder->>'g2'))) then raise exception 'Já existe uma técnica chamada %.', x.g; end if;
      n := n || jsonb_build_object(x.k, x.g);
    end loop;
    if lower(n->>'g1') = lower(n->>'g2') then raise exception 'As duas técnicas precisam de nomes diferentes.'; end if;
    muda := o is null or o->>'t' <> tp or o->>'f' <> fo or o->'tr' <> to_jsonb(tr);
    if muda and now() > (o->>'a0')::timestamptz + interval '1 hour' and now() < (o->>'at')::timestamptz + interval '7 days' then
      raise exception 'O tipo, o despertar e os traços só mudam de 7 em 7 dias. A próxima troca abre em % dias.', ceil(extract(epoch from (o->>'at')::timestamptz + interval '7 days' - now()) / 86400); end if;
    n := n || jsonb_build_object('t', tp, 'v', p->>'v', 'f', fo, 'm', mt, 'tr', to_jsonb(tr), 'pt', pts, 'at', case when muda then to_jsonb(now()) else o->'at' end, 'a0', case when o is null or muda and now() > (o->>'a0')::timestamptz + interval '1 hour' then to_jsonb(now()) else o->'a0' end,
      'k', (select coalesce(jsonb_object_agg(key, val), '{}') from (select key, case when key = 'fx' then to_jsonb(max(value #>> '{}')) else to_jsonb(sum(case when key = 'fx' then 0 else (value #>> '{}')::numeric end)) end val
        from (select k from kv_dote_traits() where id = any(tr) union all select kv_dote_tipos()->tp->'k') z(k), jsonb_each(z.k) group by key) q));
  end if;
  update kv_clans set poder = jsonb_strip_nulls(n) where id = c.id;
  if p_image is not null then
    insert into kv_clan_art(clan_id, poder) values (c.id, nullif(p_image, '')) on conflict (clan_id) do update set poder = excluded.poder;
  end if;
  if not coalesce(muda, false) then return jsonb_build_object('id', c.id, 'n', 0); end if;

  -- regras novas: todos com o sangue começam do zero
  ids := array(select r.id from kv_residents r where r.status not in ('morto', 'desertor') and (r.clan_id = c.id and r.kekkei is not null or r.clan2_id = c.id and r.kekkei2 is not null and not exists (select 1 from kv_clans z where z.id = r.clan_id and z.poder is not null and r.kekkei is not null)) order by r.id for update);
  update kv_residents set dote = jsonb_build_object('c', c.id, 's', 0, 'x', 0) || case when fo = 'imediato' and status <> 'morador' then jsonb_build_object('s', 1, 'at', now(), 'w', 'ao nascer') || kv_dote_calc(n, 1) else '{}' end where id = any(ids);
  for x in select r.village_id vid, count(*) q from kv_residents r join kv_villages w on w.id = r.village_id and w.status = 'ativa' where r.id = any(ids) and r.status = 'morador' and r.village_id <> v.id group by 1 loop
    perform kv_log_add(x.vid, 'dote', format(case when o is null then 'O clã %s agora tem um poder próprio: %s. Na sua vila, %s com esse sangue.' else 'O clã %s mudou as regras do poder %s, e o despertar recomeça. Na sua vila, %s com esse sangue.' end, c.name, kk, x.q || case when x.q = 1 then ' pessoa' else ' pessoas' end));
  end loop;
  perform kv_log_add(v.id, 'dote', format(case when o is null then 'O poder do clã %s está pronto: %s.' else 'As regras do poder do clã %s mudaram: %s. O despertar recomeça.' end, c.name, kk));
  if o is null then perform kv_feed_add('dote', format('%s criou o poder do clã %s: %s.', v.name, c.name, kk), v.id); end if;
  if fo = 'imediato' then perform kv_dote_up(ids, 1, 'assim que o clã definiu o poder'); end if;
  return jsonb_build_object('id', c.id, 'n', cardinality(ids));
end $$;

create or replace function kv_clan_poderes(p_ids int[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(clan_id, poder), '{}') from kv_clan_art where clan_id = any(p_ids[1:60]) and poder is not null $$;

---------------------------------------------------------------- os acontecimentos que já alimentam o Sharingan passam a alimentar também o poder dos clãs
create or replace function kv_eye_life() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare um bigint[] := array[new.id];
begin
  begin
    if tg_argv[0] = 'perda' then
      if exists (select 1 from kv_residents where village_id = old.village_id and olho is not null and status = 'morador') then
        if new.status = 'morto' then perform kv_eye_loss(old, case when new.death_cause = 'velhice' then 0.5 else 1 end, 'perder');
        elsif new.status = 'desertor' then perform kv_eye_loss(old, 0.4, 'ver partir');
        else perform kv_eye_loss(old, 0.6, 'ver levarem'); end if;
      end if;
      if exists (select 1 from kv_residents where village_id = old.village_id and dote is not null and status = 'morador') then
        if new.status = 'morto' then perform kv_dote_loss(old, case when new.death_cause = 'velhice' then 0.5 else 1 end, 'perder');
        elsif new.status = 'desertor' then perform kv_dote_loss(old, 0.4, 'ver partir');
        else perform kv_dote_loss(old, 0.6, 'ver levarem'); end if;
      end if;
      return null;
    end if;
    if new.rank > old.rank then perform kv_eye_event(um, 5, 'ao virar ' || (array['genin', 'chunin', 'jounin', 'jounin de elite', 'nível Kage'])[new.rank + 1]); perform kv_dote_event(um, 5, 'ao virar ' || (array['genin', 'chunin', 'jounin', 'jounin de elite', 'nível Kage'])[new.rank + 1]); end if;
    if new.injured_until > greatest(coalesce(old.injured_until, now()), now()) and coalesce(current_setting('kv.cirurgia', true), '') = '' then perform kv_eye_event(um, 4, 'ao cair ferido em combate', true); perform kv_dote_event(um, 4, 'ao cair ferido em combate', 'ferido'); end if;
    if new.spouse_id is not null and old.spouse_id is null then   -- só o primeiro casamento conta
      if new.olho is not null and new.olho->>'n' is null then update kv_residents set olho = olho || '{"n": 1}' where id = new.id; perform kv_eye_event(um, 3, 'no dia do casamento'); end if;
      if new.dote is not null and new.dote->>'n' is null then update kv_residents set dote = dote || '{"n": 1}' where id = new.id; perform kv_dote_event(um, 3, 'no dia do casamento'); end if;
    end if;
    if new.children > old.children then perform kv_eye_event(um, 5, 'ao ver nascer um filho'); perform kv_dote_event(um, 5, 'ao ver nascer um filho'); end if;
    if new.form >= 100 and old.form < 100 then perform kv_eye_event(um, 3, 'ao completar o treino da patente'); perform kv_dote_event(um, 3, 'ao completar o treino da patente'); end if;
  exception when others then raise warning 'olho (vida): %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists kv_eye_vida on kv_residents;
create trigger kv_eye_vida after update of rank, injured_until, spouse_id, children, form on kv_residents for each row
  when ((new.olho is not null or new.dote is not null) and new.status = 'morador' and (new.rank > old.rank or new.injured_until > coalesce(old.injured_until, '-infinity') or new.spouse_id is not null and old.spouse_id is null or new.children > old.children or new.form >= 100 and old.form < 100)) execute function kv_eye_life('vida');

---------------------------------------------------------------- as funções que já existem passam a olhar para o poder do clã
do $mig$
declare t record; src text; n int; lb text := chr(10);
begin
  for t in select * from (values
    ('kv_power', '    * case when kv_selo_on(r.selo) then 1.08 else 1 end', '    * (1 + coalesce((r.dote->>''p'')::numeric, 0) / 100) * case when kv_selo_on(r.selo) then 1.08 else 1 end'),
    ('kv_hp', '    * case when kv_selo_on(r.selo) then 1.15 else 1 end', '    * (1 + coalesce((r.dote->>''h'')::numeric, 0) / 100) * case when kv_selo_on(r.selo) then 1.15 else 1 end'),
    ('kv_ev', 'kv_eye_ev(r.olho)', 'kv_eye_ev(r.olho) + kv_dote_ev(r.dote)'),
    ('kv_dom_train', 'kv_eye_ev(r.olho); ca := 0', 'kv_eye_ev(r.olho) + kv_dote_ev(r.dote); ca := 0'),
    ('kv_dom_train', 'kv_eye_ev(r.olho); n := r;', 'kv_eye_ev(r.olho) + kv_dote_ev(r.dote); n := r;'),
    ('kv_kage_gain', 'kv_eye_ev(r.olho)', 'kv_eye_ev(r.olho) + kv_dote_ev(r.dote)'),
    ('kv_form_add', 'kv_eye_ev(r.olho)', 'kv_eye_ev(r.olho) + kv_dote_ev(r.dote)'),
    ('kv_graduate_in', 'kv_eye_ev(r.olho)', 'kv_eye_ev(r.olho) + kv_dote_ev(r.dote)'),
    ('kv_sage_train', 'kv_eye_ev(r.olho)', 'kv_eye_ev(r.olho) + kv_dote_ev(r.dote)'),
    ('kv_process', '* (1 + 0.05 * kv_gates(portao)))::int)', '* (1 + 0.05 * kv_gates(portao)) * (1 + coalesce((dote->>''r'')::numeric, 0) / 100))::int)'),
    ('kv_kit', '  with g as (select distinct on (name) * from kv_jutsu', '  if kv_dote(r.dote) > 0 then js := js || kv_dote_tec(r.dote); end if;' || lb || '  with g as (select distinct on (name) * from kv_jutsu'),
    ('kv_state', 'case when c.founder_owner = v.owner then ''{"mine":true}'' else ''{}''::jsonb end)', 'case when c.founder_owner = v.owner then ''{"mine":true}'' else ''{}''::jsonb end || case when c.custom and ''olhar'' in (c.e1, c.e2) then ''{"olhar":true}''::jsonb else ''{}'' end)'),
    ('kv_card', '''selo'', r.selo,', '''selo'', r.selo, ''dote'', r.dote,'),
    ('kv_clan_people', '''purity'', r.purity,', '''purity'', r.purity, ''dote'', r.dote,'),
    ('kv_cash_cat', 'when fn = ''kv_found'' then ''fundacao''', 'when fn = ''kv_found'' then ''fundacao'' when fn = ''kv_dote_ritual'' then ''cla'''),
    ('kv_push_kind', '''olho'', ''selo'', ''portao'') then ''missao''', '''olho'', ''selo'', ''portao'', ''dote'') then ''missao'''),
    ('kv_world_tick', '  perform kv_close_season();', '  begin perform kv_dote_tick(); exception when others then raise warning ''poder dos clãs: %'', sqlerrm; end;' || lb || '  perform kv_close_season();'),
    ('kv_eye_watch', 'declare ids bigint[]; w numeric; why text;', 'declare ids bigint[]; ids2 bigint[]; w numeric; why text; tag text;'),
    ('kv_eye_watch', 'elsif tg_table_name = ''kv_log'' then ids := array(select id from kv_residents where village_id = (j->>''village_id'')::uuid and status = ''morador'' and olho is not null);', 'elsif tg_table_name = ''kv_log'' then ids := array(select id from kv_residents where village_id = (j->>''village_id'')::uuid and status = ''morador'' and (olho is not null or dote is not null));'),
    ('kv_eye_watch', '    ids := array(select id from kv_residents where id = any(ids) and olho is not null);', '    ids := array(select id from kv_residents where id = any(ids) and (olho is not null or dote is not null));'),
    ('kv_eye_watch', '      perform kv_eye_event(array(select id from kv_residents where village_id = (j->>''defender'')::uuid and status = ''morador'' and olho is not null and not id = any(ids)), case when (j->''report''->>''win'')::boolean then 3.5 else 2 end, ''na defesa da vila'');',
      '      ids2 := array(select id from kv_residents where village_id = (j->>''defender'')::uuid and status = ''morador'' and (olho is not null or dote is not null) and not id = any(ids)); w := case when (j->''report''->>''win'')::boolean then 3.5 else 2 end;' || lb
      || '      perform kv_eye_event(ids2, w, ''na defesa da vila''); perform kv_dote_event(ids2, w, ''na defesa da vila'');'),
    ('kv_eye_watch', '      perform kv_eye_event(array(select r.id from kv_missions m join kv_residents r on r.id = any(m.ninja_ids) and r.olho is not null where m.id = (j->>''mission_id'')::bigint), 2.5, ''numa emboscada'');',
      '      ids2 := array(select r.id from kv_missions m join kv_residents r on r.id = any(m.ninja_ids) and (r.olho is not null or r.dote is not null) where m.id = (j->>''mission_id'')::bigint);' || lb || '      perform kv_eye_event(ids2, 2.5, ''numa emboscada''); perform kv_dote_event(ids2, 2.5, ''numa emboscada'');'),
    ('kv_eye_watch', 'why := format(''na missão "%s"'', md->>''name'');', 'why := format(''na missão "%s"'', md->>''name''); if md->>''rank'' in (''A'', ''S'') and (j->''result''->>''ok'')::boolean then tag := ''feito''; end if;'),
    ('kv_eye_watch', '    perform kv_eye_event(ids, w, why);', '    perform kv_eye_event(ids, w, why); perform kv_dote_event(ids, w, why, tag);'),
    -- as lutas ao vivo: os traços valem metade para quem só despertou e inteiros na forma plena
    ('kv_fight', 'gt int; bz numeric;', 'gt int; bz numeric;' || lb || '  dt jsonb; tk jsonb; lv numeric; t1 text[] := array[null, null]; t2 text[] := array[null, null]; mf numeric[] := array[1, 1]; mj numeric[] := array[1, 1]; gc numeric[] := array[1, 1]; gs numeric[] := array[1, 1]; rgn numeric[] := array[0, 0]; dur numeric[] := array[1, 1]; crt numeric[] := array[0, 0];'
      || ' erra numeric[] := array[0, 0]; esq numeric[] := array[0, 0]; ins numeric[] := array[0, 0]; frio numeric[] := array[0, 0]; vont numeric[] := array[0, 0]; mtn int[] := array[0, 0]; mant int[] := array[0, 0]; acoes int[] := array[0, 0];'),
    ('kv_fight', '    if i = 1 then nm1 := nm;', '    dt := null; select c.poder into dt from kv_clans c where c.poder->>''g1'' = any(nm) order by c.poder->>''g2'' = any(nm) desc limit 1;' || lb
      || '    if dt is not null then' || lb
      || '      tk := dt->''k''; lv := case when dt->>''g2'' = any(nm) then 1 else 0.5 end; t1[i] := dt->>''g1''; j := array_position(nm, t1[i]); rk[j] := 2 + (2 * lv)::int; tp[j] := kv_dote_tipos()->(dt->>''t'')->>''tp''; fx[j] := coalesce(tk->>''fx'', ''impacto'');' || lb
      || '      if lv = 1 then t2[i] := dt->>''g2''; mtn[i] := coalesce((tk->>''mt'')::int, 0); j := array_position(nm, t2[i]); rk[j] := 5; tp[j] := kv_dote_tipos()->(dt->>''t'')->>''tp''; fx[j] := case when mtn[i] > 0 then ''manto'' else coalesce(tk->>''fx'', ''impacto'') end; end if;' || lb
      || '      lv := lv / 100; mf[i] := 1 + coalesce((tk->>''fo'')::numeric, 0) * lv; mj[i] := 1 + coalesce((tk->>''ju'')::numeric, 0) * lv; gc[i] := 1 + coalesce((tk->>''cc'')::numeric, 0) * lv; gs[i] := 1 + coalesce((tk->>''cs'')::numeric, 0) * lv; rgn[i] := coalesce((tk->>''rg'')::numeric, 0) * lv; dur[i] := 1 + coalesce((tk->>''dr'')::numeric, 0) * lv;' || lb
      || '      crt[i] := coalesce((tk->>''cr'')::numeric, 0) * lv; erra[i] := coalesce((tk->>''er'')::numeric, 0) * lv; esq[i] := coalesce((tk->>''es'')::numeric, 0) * lv; ins[i] := coalesce((tk->>''in'')::numeric, 0) * lv; frio[i] := coalesce((tk->>''fr'')::numeric, 0) * lv; vont[i] := coalesce((tk->>''rs'')::numeric, 0) * lv; sp[i] := sp[i] * (1 + coalesce((tk->>''sp'')::numeric, 0) * lv);' || lb
      || '    end if;' || lb || '    if i = 1 then nm1 := nm;'),
    ('kv_fight', 'custo[rk[j] + 1] <= (case t', 'custo[rk[j] + 1] * (case t when ''f'' then gs[s] else gc[s] end) <= (case t'),
    ('kv_fight', 'when fx[j] in (''sapos'', ''cobras'', ''lesmas'', ''portoes'') then 4', 'when fx[j] in (''sapos'', ''cobras'', ''lesmas'', ''portoes'') or fx[j] = ''manto'' and mant[s] = 0 then 4 when nm[j] in (t1[s], t2[s]) then 2'),
    ('kv_fight', 'st[s] := st[s] - custo[rk[g] + 1];', 'st[s] := st[s] - custo[rk[g] + 1] * gs[s];'),
    ('kv_fight', 'ck[s] := ck[s] - custo[rk[g] + 1];', 'ck[s] := ck[s] - custo[rk[g] + 1] * gc[s];'),
    ('kv_fight', 'd := d * case f when ''portoes''', 'd := d * case case when m in (t1[s], t2[s]) then ''impacto'' else f end when ''portoes'''),   -- a técnica do clã bate forte e ainda tem o efeito dela
    ('kv_fight', '    d := d * k * ref * forma[s]', '    acoes[s] := acoes[s] + 1; d := d * case t when ''f'' then mf[s] else mj[s] end * dur[o] * case when acoes[s] <= 2 then 1 - frio[s] else 1 end;' || lb || '    d := d * k * ref * forma[s]'),
    ('kv_fight', 'random() < 0.03 + it[s] / 2000.0', 'random() < 0.03 + it[s] / 2000.0 + crt[s]'),
    ('kv_fight', '0.08 + 0.05 * ln(sp[o] / sp[s])))', '0.08 + 0.05 * ln(sp[o] / sp[s]))) + esq[o] + erra[s]'),
    ('kv_fight', 'then d := d * escudo[o]; end if; escudo[o] := 1;', 'then d := d * escudo[o]; end if; escudo[o] := 1; if mant[o] > 0 then d := d * 0.5; mant[o] := mant[o] - 1; end if;'),
    ('kv_fight', 'hp[o] := mx[o] * 0.1; e := ''renasce''; end if;', 'hp[o] := mx[o] * 0.1; e := ''renasce''; end if;' || lb || '      if hp[o] <= 0 and vont[o] > 0 then hp[o] := mx[o] * vont[o]; vont[o] := 0; e := ''vontade''; end if;'),
    ('kv_fight', '    if f = ''portoes'' then hp[s] :=', '    if f = ''manto'' then mant[s] := mtn[s]; end if; if rgn[s] > 0 then hp[s] := least(mx[s], hp[s] + mx[s] * rgn[s]); end if;' || lb
      || '    if ins[s] > 0 and m in (t1[s], t2[s]) then hp[s] := greatest(least(hp[s], 1), hp[s] - mx[s] * ins[s]); end if;' || lb || '    if f = ''portoes'' then hp[s] :=')
  ) z(f, a, b) loop
    select pg_get_functiondef(oid) into src from pg_proc where proname = t.f and pronamespace = 'public'::regnamespace;
    n := (length(src) - length(replace(src, t.a, ''))) / length(t.a);
    if n is distinct from 1 then raise exception 'kv_0103: trecho de % apareceu % vezes: %', t.f, n, t.a; end if;
    execute replace(src, t.a, t.b);
  end loop;
end $mig$;

---------------------------------------------------------------- quem já fundou clã fica sabendo no sino
insert into kv_log(village_id, kind, text)
select v.id, 'dote', format('Novidade: agora você monta o poder do seu clã! Escolha o tipo, a aparência, como ele desperta, os benefícios e os malefícios em Clãs e linhagens. Esperando por você: %s.', string_agg(c.name, ', ' order by c.id))
from kv_clans c join kv_villages v on v.owner = c.founder_owner and v.status = 'ativa' where c.custom and c.poder is null group by v.id;

do $mig$
declare f record;
begin
  for f in select oid::regprocedure p from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'kv\_dote%' or proname in ('kv_poder_set', 'kv_clan_poderes', 'kv_eye_life')) loop execute format('revoke all on function %s from public, anon, authenticated', f.p); end loop;
end $mig$;
grant execute on function kv_poder_set(int, jsonb, text), kv_dote_ritual(bigint), kv_clan_poderes(int[]) to authenticated;
