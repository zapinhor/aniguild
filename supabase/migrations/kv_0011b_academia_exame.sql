-- KageVillage 0011b: níveis de poder, academia, equipes com jounin, Exame Chunin em fases, visita detalhada, levas a cada 30 min
-- (depende de kv_0011a). Remendos por trecho: falham se a função não tiver exatamente o trecho esperado.
create or replace function kv_patch(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regproc); n int := (length(d) - length(replace(d, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception 'kv_patch %: trecho aparece % vezes: %', p_fn, n, left(p_old, 60); end if;
  execute replace(d, p_old, p_new);
end $$;

-- ───────── colunas ─────────
alter table kv_residents add column if not exists tier int not null default 0;
alter table kv_residents add column if not exists student_since timestamptz;
alter table kv_residents alter column rank set default -1;          -- -1 estudante · 0 genin · 1 chunin · 2 jounin · 3 ANBU · 4 sannin
alter table kv_villages add column if not exists jonin_picks int not null default 4;
update kv_config set value = 30 where key = 'traveler_minutes';

create or replace function kv_rank_name(r int) returns text language sql immutable as $$
  select (array['Estudante','Genin','Chunin','Jounin','ANBU','Sannin'])[least(r, 4) + 2] $$;
create or replace function kv_random_clan(p_kekkei boolean default false, p_flat numeric default 1) returns int language sql as $$
  select id from kv_clans where rarity > 0 and (not p_kekkei or kekkei is not null)
  order by -ln(1 - random()) / power(rarity, p_flat) limit 1 $$;
-- peso no sorteio: comum 10, ninja 6, elite 4, nível Kage 1,5, deus 0,8
create or replace function kv_tier_weight(t int) returns numeric language sql immutable as $$
  select (array[10, 6, 4, 1.5, 0.8])[greatest(1, least(5, t))]::numeric $$;

-- personagem do anime: clã, kekkei, nível e atributos vêm sempre do cadastro
create or replace function kv_resident_char() returns trigger language plpgsql as $$
declare c kv_characters;
begin
  if tg_op = 'INSERT' or new.char_id is distinct from old.char_id then
    if new.char_id is null then new.tier := 0;
    else
      select * into c from kv_characters where id = new.char_id;
      new.tier := c.tier; new.clan_id := c.clan_id;
      new.kekkei := coalesce(c.kekkei, (select kekkei from kv_clans where id = c.clan_id));
      if c.attrs is not null then
        new.atk := (c.attrs->>'atk')::int; new.def := (c.attrs->>'def')::int; new.chakra := (c.attrs->>'chakra')::int;
        new.intel := (c.attrs->>'intel')::int; new.speed := (c.attrs->>'speed')::int; new.charisma := (c.attrs->>'charisma')::int;
      end if;
      -- quem é nível Kage ou deus não passa pela academia
      if c.tier >= 4 then new.role := 'ninja'; new.rank := greatest(new.rank, case when c.tier = 5 then 4 else 3 end); new.xp := greatest(new.xp, 6000); end if;
      if c.tier = 5 and not 'sangue_lendario' = any(new.traits) then new.traits := (array['sangue_lendario'] || new.traits)[1:2]; end if;
    end if;
  end if;
  if new.role = 'ninja' and new.rank < 0 and new.student_since is null then new.student_since := now(); end if;
  return new;
end $$;
drop trigger if exists kv_resident_char on kv_residents;
create trigger kv_resident_char before insert or update of char_id, role, rank on kv_residents for each row execute function kv_resident_char();

-- quem já mora (ou espera) nas vilas: corrige clã/nível e nunca perde atributo
update kv_residents r set tier = c.tier, clan_id = c.clan_id, kekkei = coalesce(c.kekkei, k.kekkei),
  atk = greatest(r.atk, (c.attrs->>'atk')::int), def = greatest(r.def, (c.attrs->>'def')::int), chakra = greatest(r.chakra, (c.attrs->>'chakra')::int),
  intel = greatest(r.intel, (c.attrs->>'intel')::int), speed = greatest(r.speed, (c.attrs->>'speed')::int), charisma = greatest(r.charisma, (c.attrs->>'charisma')::int),
  role = case when c.tier >= 4 then 'ninja' else r.role end, job = case when c.tier >= 4 then null else r.job end,
  rank = case when c.tier = 5 then greatest(r.rank, 4) when c.tier = 4 then greatest(r.rank, 3) else r.rank end,
  traits = case when c.tier = 5 and not 'sangue_lendario' = any(r.traits) then (array['sangue_lendario'] || r.traits)[1:2] else r.traits end
from kv_characters c left join kv_clans k on k.id = c.clan_id
where c.id = r.char_id and r.status in ('morador','viajante','capturado');
-- civis e viajantes que nunca foram ninjas começam como estudantes quando entrarem para a academia
update kv_residents set rank = -1 where rank = 0 and (role = 'civil' or status = 'viajante');

select kv_patch('kv_new_stranger', 'order by random() limit 1', 'order by -ln(1 - random()) / kv_tier_weight(k.tier) limit 1');
select kv_patch('kv_known_resident', 'order by random() limit 1', 'order by -ln(1 - random()) / kv_tier_weight(tier) limit 1');
select kv_patch('kv_known_resident', 'rank = greatest(rank, 1), ', '');
select kv_patch('kv_summon', '''tier'', tier,', '''tier'', tier, ''level'', r.tier, ''student'', r.rank < 0,');
-- a variável tier da função não pode brigar com a coluna nova
select kv_patch('kv_summon', 'declare v kv_villages := kv_require_village(); rid bigint;', '#variable_conflict use_variable
declare v kv_villages := kv_require_village(); rid bigint;');
select kv_patch('kv_use_item', 'least(case when is_legend then 120 else 100 end, %I + $1)', 'least(greatest(%I, case when is_legend or tier >= 4 then 160 else 100 end), %I + $1)');
select kv_patch('kv_use_item', 'where id = $3'', a, a)', 'where id = $3'', a, a, a)');
select kv_patch('kv_characters_list', '''legend'', k.is_legend,', '''legend'', k.is_legend, ''tier'', k.tier,');

-- ───────── academia ─────────
-- preparo do estudante: 100% em 1 dia (1 ano no jogo); Academia +25% por nível e cada professor +10%
create or replace function kv_prep(r kv_residents) returns numeric language sql stable as $$
  select case when r.role <> 'ninja' or r.rank >= 0 or r.student_since is null then null else
    round(least(100, 100 * extract(epoch from now() - r.student_since) / 86400.0
      * (1 + 0.25 * kv_bld(r.village_id, 'academia') + 0.1 * least(3, (select count(*) from kv_residents p where p.village_id = r.village_id and p.status = 'morador' and p.job = 'professor'))))) end $$;

create or replace function kv_graduate(p_ids bigint[]) returns int language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents; b int; n int := 0; names text;
begin
  for r in select * from kv_residents where id = any(p_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank < 0 for update loop
    if kv_age(r.born_at) < 12 then raise exception '% ainda é jovem demais: só dá para se formar com 12 anos.', r.name; end if;
    b := 5 + floor(coalesce(kv_prep(r), 0) / 10)::int;
    update kv_residents set rank = 0, xp = 0, student_since = null, mood = mood + 10,
      atk = least(greatest(100, atk), atk + b), def = least(greatest(100, def), def + b), chakra = least(greatest(100, chakra), chakra + b),
      speed = least(greatest(100, speed), speed + b), intel = least(greatest(100, intel), intel + ceil(b / 2.0)::int)
    where id = r.id;
    n := n + 1; names := coalesce(names || ', ', '') || r.name;
  end loop;
  if n = 0 then raise exception 'Nenhum estudante da academia escolhido.'; end if;
  perform kv_log_add(v.id, 'academia', format('Formatura na academia: %s %s genin.', names, case when n = 1 then 'agora é' else 'agora são' end));
  return n;
end $$;

create or replace function kv_pick_jonin(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  select * into v from kv_villages where id = v.id for update;
  if v.jonin_picks < 1 then raise exception 'Você já escolheu os 4 primeiros jounins. Os próximos sobem de patente com missões.'; end if;
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Morador não encontrado.'; end if;
  if r.is_kage then raise exception 'O Kage já comanda a vila; escolha outra pessoa.'; end if;
  if kv_age(r.born_at) < kv_cfg('adult_age') then raise exception '% ainda é jovem demais para ser jounin.', r.name; end if;
  if r.rank >= 2 then raise exception '% já é jounin ou mais.', r.name; end if;
  update kv_residents set role = 'ninja', job = null, rank = 2, xp = greatest(xp, 1500), student_since = null, mood = mood + 15,
    atk = least(greatest(100, atk), atk + 10), def = least(greatest(100, def), def + 10), chakra = least(greatest(100, chakra), chakra + 10),
    speed = least(greatest(100, speed), speed + 10), intel = least(greatest(100, intel), intel + 10) where id = r.id;
  update kv_villages set jonin_picks = jonin_picks - 1 where id = v.id;
  perform kv_log_add(v.id, 'academia', format('%s foi nomead%s jounin e já pode liderar uma equipe de genins.', r.name, case when r.sex = 'F' then 'a' else 'o' end));
end $$;

select kv_patch('kv_assign', 'if kv_age(r.born_at) < kv_cfg(''adult_age'') then', 'if kv_age(r.born_at) < (case when p_role = ''ninja'' then 12 else kv_cfg(''adult_age'') end) then');
select kv_patch('kv_assign', 'and kv_age(r.born_at) >= 30 and not r.is_legend then', 'and kv_age(r.born_at) >= 30 and not r.is_legend and not (r.role = ''ninja'' and r.rank < 0) then');
select kv_patch('kv_traveler', ', role = ''civil'' where', ' where');
select kv_patch('kv_traveler', 'if v.tutorial < 2 then', 'if p_accept and r.tier = 5 then
    perform kv_feed_add(''lendario'', format(''%s, um dos seres mais poderosos que já existiram, agora vive em %s!'', r.name, v.name), v.id);
  end if;
  if v.tutorial < 2 then');
select kv_patch('kv_traveler_all', ', role = ''civil'' where', ' where');
select kv_patch('kv_set_kage', 'role = ''ninja'', job = null', 'role = ''ninja'', job = null, rank = greatest(rank, 1)');
select kv_patch('kv_set_defender', 'and role = ''ninja'' and', 'and role = ''ninja'' and rank >= 0 and');
select kv_patch('kv_set_defender', 'Só ninjas com 12 anos ou mais defendem a vila.', 'Só ninjas formados (genin ou mais) defendem a vila.');
select kv_patch('kv_take_ninjas', 'if (select count(distinct id)', 'if exists (select 1 from kv_residents where id = any(p_ids) and rank < 0) then
    raise exception ''Estudantes da academia não saem da vila. Forme-os genin primeiro (aba Academia).'';
  end if;
  if (select count(distinct id)');

-- ───────── equipes ─────────
create table if not exists kv_teams (
  id bigserial primary key, village_id uuid not null references kv_villages(id) on delete cascade,
  name text not null, leader_id bigint not null, member_ids bigint[] not null, created_at timestamptz not null default now());
create index if not exists kv_teams_village on kv_teams(village_id);
alter table kv_teams enable row level security;

-- equipe completa junta (3 genins + jounin): +15% de poder
create or replace function kv_team_bonus(v uuid, p_ids bigint[]) returns numeric language sql stable as $$
  select case when exists (select 1 from kv_teams t where t.village_id = v and t.leader_id = any(p_ids) and t.member_ids <@ p_ids) then 1.15 else 1 end::numeric $$;

create or replace function kv_team_save(p_id bigint, p_name text, p_leader bigint, p_members bigint[]) returns bigint language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); nm text := left(trim(coalesce(p_name, '')), 24); old kv_teams; rid bigint;
begin
  if p_id is not null then
    select * into old from kv_teams where id = p_id and village_id = v.id;
    if old.id is null then raise exception 'Equipe não encontrada.'; end if;
  end if;
  if nm = '' then nm := 'Time ' || (1 + (select count(*) from kv_teams where village_id = v.id)); end if;
  if not exists (select 1 from kv_residents where id = p_leader and village_id = v.id and status = 'morador' and role = 'ninja' and rank >= 2 and not is_kage) then
    raise exception 'O líder precisa ser um jounin (ou patente maior) da vila.'; end if;
  if coalesce(array_length(p_members, 1), 0) <> 3 or (select count(distinct id) from kv_residents where id = any(p_members) and village_id = v.id and status = 'morador'
      and role = 'ninja' and kv_age(born_at) >= 12 and (rank = 0 or (rank = 1 and id = any(coalesce(old.member_ids, '{}'))))) <> 3 then
    raise exception 'A equipe precisa de exatamente 3 genins.'; end if;
  if exists (select 1 from kv_teams t where t.village_id = v.id and t.id is distinct from p_id and (t.leader_id = p_leader or t.member_ids && p_members)) then
    raise exception 'Alguém escolhido já está em outra equipe.'; end if;
  if p_id is null then
    insert into kv_teams(village_id, name, leader_id, member_ids) values (v.id, nm, p_leader, p_members) returning id into rid;
    perform kv_log_add(v.id, 'academia', format('%s formado: %s sob o comando de %s.', nm,
      (select string_agg(name, ', ') from kv_residents where id = any(p_members)), (select name from kv_residents where id = p_leader)));
  else
    update kv_teams set name = nm, leader_id = p_leader, member_ids = p_members where id = p_id; rid := p_id;
  end if;
  return rid;
end $$;
create or replace function kv_team_delete(p_id bigint) returns void language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village();
begin
  delete from kv_teams where id = p_id and village_id = v.id;
  if not found then raise exception 'Equipe não encontrada.'; end if;
end $$;

select kv_patch('kv_process', 'pw := pw * kv_gear(v.id) *', 'pw := pw * kv_gear(v.id) * kv_team_bonus(v.id, m.ninja_ids) *');
select kv_patch('kv_process', 'set xp = xp + ((md->>''xp'')::int * xpm)::int', 'set xp = xp + ((md->>''xp'')::int * xpm * case when rank = 0 and kv_team_bonus(v.id, m.ninja_ids) > 1 then 1.5 else 1 end)::int');
select kv_patch('kv_resolve_expedition', '* (1 + 0.08 * kv_bld(v.id, ''torre_vigia''))', '* (1 + 0.08 * kv_bld(v.id, ''torre_vigia'')) * kv_team_bonus(v.id, e.ninja_ids)');

-- ───────── Exame Chunin em fases ─────────
-- fase: 0 inscrições · 1 prova escrita feita · 2 Floresta da Morte feita · 3 preliminares feitas · 4 final feita
alter table kv_exams add column if not exists phase int not null default 0;
alter table kv_exams add column if not exists log jsonb not null default '[]';
create table if not exists kv_exam_teams (
  exam_id int not null references kv_exams(id) on delete cascade, team_id bigint not null references kv_teams(id) on delete cascade,
  village_id uuid not null references kv_villages(id) on delete cascade, primary key (exam_id, team_id));
create table if not exists kv_exam_ninjas (
  id bigserial primary key, exam_id int not null references kv_exams(id) on delete cascade, resident_id bigint, village_id uuid references kv_villages(id) on delete set null,
  team_key int not null, team text not null, name text not null, vname text not null, sex text not null, image text, clan_id int, tier int not null default 0,
  atk int not null, def int not null, chakra int not null, intel int not null, speed int not null, charisma int not null, pow numeric not null,
  p1 numeric not null default 0, p2 numeric not null default 0, p3 numeric not null default 0, p4 numeric not null default 0,
  total numeric not null default 0, place int, out_phase int, fate text, note text, promoted boolean not null default false);
create index if not exists kv_exam_ninjas_exam on kv_exam_ninjas(exam_id);
alter table kv_exam_teams enable row level security;
alter table kv_exam_ninjas enable row level security;

-- sábado 9h, sábado 18h, domingo 12h e domingo 21h (Brasília)
create or replace function kv_exam_at(p_ends timestamptz, p_phase int) returns timestamptz language sql immutable as $$
  select p_ends - make_interval(hours => (array[36, 27, 9, 0])[p_phase]) $$;

drop function if exists kv_exam_enter(bigint[]);
create or replace function kv_exam_enter(p_teams bigint[]) returns int language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_exams := kv_exam_current(); t kv_teams; n int := coalesce(array_length(p_teams, 1), 0);
begin
  perform kv_need_torre(v.id, 2, 'O Exame Chunin');
  if e.phase > 0 or now() >= kv_exam_at(e.ends_at, 1) then raise exception 'As inscrições desta semana já fecharam. O próximo exame abre logo depois da final.'; end if;
  if n > 4 then raise exception 'Cada Kage pode mandar até 4 equipes.'; end if;
  if (select count(*) from kv_teams where id = any(p_teams) and village_id = v.id) <> n then raise exception 'Equipe não encontrada.'; end if;
  for t in select * from kv_teams where id = any(p_teams) loop
    if (select count(*) from kv_residents where id = any(t.member_ids) and village_id = v.id and status = 'morador' and role = 'ninja' and rank = 0) <> 3 then
      raise exception '% precisa ter 3 genins vivos na vila.', t.name; end if;
  end loop;
  delete from kv_exam_teams where exam_id = e.id and village_id = v.id;
  insert into kv_exam_teams(exam_id, team_id, village_id) select e.id, id, v.id from kv_teams where id = any(p_teams);
  return n;
end $$;

-- consequências de um golpe no exame: morte de verdade para moradores
create or replace function kv_exam_hurt(p_id bigint, p_phase int, p_death numeric, p_injury numeric, p_where text) returns text language plpgsql as $$
declare x kv_exam_ninjas; r kv_residents; f text;
begin
  select * into x from kv_exam_ninjas where id = p_id;
  if random() < p_death * (1 - least(0.6, (x.def + x.speed) / 300.0)) then f := 'morto';
  elsif random() < p_injury then f := 'ferido'; end if;
  if f is null then return null; end if;
  update kv_exam_ninjas set fate = f, pow = pow * 0.85, out_phase = case when f = 'morto' then coalesce(out_phase, p_phase) else out_phase end where id = p_id;
  if x.resident_id is not null then
    select * into r from kv_residents where id = x.resident_id and status = 'morador';
    if r.id is null then return f; end if;
    if f = 'morto' then
      perform kv_lose_resident(r, 'morto', 'Exame Chunin: ' || p_where);
      update kv_residents set mood = mood - 3 where village_id = r.village_id and status = 'morador';
      perform kv_log_add(r.village_id, 'morte', format('%s morreu no Exame Chunin (%s). A vila inteira está de luto.', r.name, p_where));
    else update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '18 hours') where id = r.id; end if;
  end if;
  return f;
end $$;

create or replace function kv_exam_step(p_id int) returns void language plpgsql as $$
declare
  e kv_exams; ph int; lg jsonb := '[]'; t record; r kv_residents; x kv_exam_ninjas; y kv_exam_ninjas; w kv_exam_ninjas; l kv_exam_ninjas;
  k int := 0; i int; j int; n int; raw numeric; nt text; keys int[]; a int; b int; sa numeric; sb numeric; ok boolean; f text; ids bigint[]; nxt bigint[]; pa numeric; pb numeric; ratio numeric;
  rn int; wins jsonb := '{}'; champ kv_exam_ninjas; s text; vil record; best jsonb := '[]'; np int; rname text; nm1 text; nm2 text;
  vn text[] := array['Vila da Areia','Vila do Som','Vila da Grama','Vila da Chuva','Vila da Cachoeira','Vila da Névoa','Vila da Nuvem','Vila da Pedra'];
begin
  select * into e from kv_exams where id = p_id and not resolved for update skip locked;
  if e.id is null then return; end if;
  ph := e.phase + 1;

  if ph = 1 then
    for t in select g.* from kv_exam_teams et join kv_teams g on g.id = et.team_id where et.exam_id = e.id loop
      if (select count(*) from kv_residents where id = any(t.member_ids) and village_id = t.village_id and status = 'morador' and role = 'ninja' and rank = 0
          and (busy_until is null or busy_until <= now())) <> 3 then
        lg := lg || jsonb_build_object('p', 1, 'v', t.village_id, 't', format('%s (%s) não apareceu completo e perdeu a vaga.', t.name, (select name from kv_villages where id = t.village_id)));
        perform kv_log_add(t.village_id, 'exame', format('%s perdeu a vaga no Exame Chunin: os 3 genins precisam estar na vila na hora da prova.', t.name));
        continue;
      end if;
      k := k + 1;
      insert into kv_exam_ninjas(exam_id, resident_id, village_id, team_key, team, name, vname, sex, image, clan_id, tier, atk, def, chakra, intel, speed, charisma, pow)
      select e.id, z.id, t.village_id, k, t.name, z.name, (select name from kv_villages where id = t.village_id), z.sex, z.image, z.clan_id, z.tier, z.atk, z.def, z.chakra, z.intel, z.speed, z.charisma,
        kv_power(z) * case when z.injured_until > now() then 0.7 else 1 end from kv_residents z where z.id = any(t.member_ids);
      update kv_residents set busy_until = e.ends_at, defender = false where id = any(t.member_ids);
    end loop;
    if k = 0 then
      update kv_exams set resolved = true, phase = 4, results = jsonb_build_object('empty', true) where id = e.id; return;
    end if;
    -- completa com genins de outras vilas ninja: pelo menos 2 equipes e 8 no total
    for i in 1 .. greatest(2, 8 - k) loop
      nt := vn[1 + ((i + e.id) % array_length(vn, 1))];
      for j in 1..3 loop
        s := case when random() < 0.6 then 'M' else 'F' end;
        insert into kv_exam_ninjas(exam_id, team_key, team, name, vname, sex, atk, def, chakra, intel, speed, charisma, pow)
        select e.id, k + i, 'Equipe ' || split_part(nt, ' ', 3) || case when i > array_length(vn, 1) then ' II' else '' end, (kv_first_names(s))[1 + floor(random() * array_length(kv_first_names(s), 1))::int], nt, s, q.qa, q.qd, q.qc, q.qi, q.qs, q.qh, q.qa * 2 + q.qd + q.qc + q.qs
        from (select 28 + floor(random() * 38)::int qa, 28 + floor(random() * 38)::int qd, 28 + floor(random() * 38)::int qc, 28 + floor(random() * 38)::int qi, 28 + floor(random() * 38)::int qs, 28 + floor(random() * 38)::int qh) q;
      end loop;
    end loop;
    -- prova escrita: inteligência; quem não sabe tenta colar; a 10ª pergunta testa a coragem
    for x in select * from kv_exam_ninjas where exam_id = e.id loop
      raw := 8 + x.intel * 0.6 + random() * 30; nt := null; a := null;
      if raw < 48 then
        if random() < (x.speed + x.chakra) / 200.0 then raw := raw + 16; nt := 'colou sem ser visto'; else raw := raw - 10; nt := 'foi pego colando'; end if;
      end if;
      if raw < 24 then a := 1; nt := 'reprovado por colar mal';
      elsif random() < greatest(0.01, 0.13 - x.charisma / 1000.0 - x.def / 1000.0) then a := 1; raw := raw * 0.6; nt := 'desistiu na 10ª pergunta'; end if;
      update kv_exam_ninjas set p1 = round(kv_clamp(raw, 0, 100)), out_phase = a, note = nt where id = x.id;
      if nt is not null then lg := lg || jsonb_build_object('p', 1, 'v', x.village_id, 't', format('%s (%s) %s.', x.name, x.vname, nt)); end if;
    end loop;

  elsif ph = 2 then
    select array_agg(team_key order by random()) into keys from (select distinct team_key from kv_exam_ninjas where exam_id = e.id and out_phase is null) q;
    n := coalesce(array_length(keys, 1), 0); i := 1;
    while i <= n loop
      a := keys[i]; b := case when i < n then keys[i + 1] end;
      select sum(pow) * (1 + avg(intel) / 400.0) * (0.75 + random() * 0.5), max(team || ' (' || vname || ')') into sa, nm1 from kv_exam_ninjas where exam_id = e.id and team_key = a and out_phase is null;
      if b is not null then
        select sum(pow) * (1 + avg(intel) / 400.0) * (0.75 + random() * 0.5), max(team || ' (' || vname || ')') into sb, nm2 from kv_exam_ninjas where exam_id = e.id and team_key = b and out_phase is null;
      else sb := 500 + random() * 400; nm2 := 'as feras gigantes da floresta'; end if;
      if sb > sa and b is not null then j := a; a := b; b := j; s := nm1; nm1 := nm2; nm2 := s; sa := sb; sb := 0; end if;
      ok := b is not null or sa >= sb;
      lg := lg || jsonb_build_object('p', 2, 't', case when b is null then format('%s %s %s.', nm1, case when ok then 'escapou de' else 'foi encurralado por' end, nm2)
        else format('%s venceu %s e ficou com os pergaminhos do Céu e da Terra.', nm1, nm2) end);
      for j in 1..2 loop
        k := case j when 1 then a else b end; continue when k is null;
        if j = 2 then
          select random() < 0.25 + avg(intel) / 300.0 into ok from kv_exam_ninjas where exam_id = e.id and team_key = k and out_phase is null;
          if ok then lg := lg || jsonb_build_object('p', 2, 't', format('%s se recuperou e tomou os pergaminhos de outra equipe no último dia.', nm2)); end if;
        end if;
        for x in select * from kv_exam_ninjas where exam_id = e.id and team_key = k and out_phase is null loop
          update kv_exam_ninjas set p2 = round(kv_clamp((def + speed + intel) / 3.0 * 0.5 + least(20, pow / 20.0) + (random() * 20)::numeric + case when ok then 25 else 0 end, 0, 100)),
            out_phase = case when ok then null else 2 end where id = x.id;
          f := kv_exam_hurt(x.id, 2, case when ok then 0.03 else 0.09 end, 0.25, 'Floresta da Morte');
          if f = 'morto' then lg := lg || jsonb_build_object('p', 2, 'v', x.village_id, 'k', 'morte', 't', format('%s (%s) morreu na Floresta da Morte.', x.name, x.vname)); end if;
        end loop;
      end loop;
      i := i + 2;
    end loop;

  else  -- 3 preliminares (uma luta cada) · 4 torneio final (mata-mata)
    select array_agg(id order by random()) into ids from kv_exam_ninjas where exam_id = e.id and out_phase is null;
    rn := 0;
    if ph = 4 then
      for x in select * from kv_exam_ninjas where id = any(coalesce(ids, '{}')) loop
        update kv_exam_ninjas set p4 = round(25 + x.intel * 0.25 + random() * 10) where id = x.id;
      end loop;
    end if;
    while coalesce(array_length(ids, 1), 0) > case when ph = 3 then 0 else 1 end loop
      rn := rn + 1; n := array_length(ids, 1); nxt := '{}'; i := 1;
      rname := case when ph = 3 then 'Preliminar' when n <= 2 then 'Final' when n <= 4 then 'Semifinal' when n <= 8 then 'Quartas' else 'Rodada ' || rn end;
      while i <= n loop
        select * into x from kv_exam_ninjas where id = ids[i];
        if i = n then
          nxt := nxt || x.id;
          if ph = 3 then update kv_exam_ninjas set p3 = 60 where id = x.id; end if;
          lg := lg || jsonb_build_object('p', ph, 'r', rname, 't', format('%s (%s) avançou sem lutar.', x.name, x.vname));
        else
          select * into y from kv_exam_ninjas where id = ids[i + 1];
          pa := x.pow * (0.75 + random() * 0.5) + x.intel * 0.5; pb := y.pow * (0.75 + random() * 0.5) + y.intel * 0.5;
          if pa >= pb then w := x; l := y; ratio := pb / greatest(1, pa); else w := y; l := x; ratio := pa / greatest(1, pb); end if;
          nxt := nxt || w.id;
          if ph = 3 then
            update kv_exam_ninjas set p3 = round(kv_clamp(62 + 60 * (1 - ratio) + w.intel * 0.1, 0, 100)) where id = w.id;
            update kv_exam_ninjas set p3 = round(kv_clamp(50 * ratio, 0, 55)) where id = l.id;
          else
            update kv_exam_ninjas set p4 = least(100, p4 + 15 + case when n <= 2 then 10 else 0 end) where id = w.id;
          end if;
          update kv_exam_ninjas set out_phase = ph where id = l.id;
          f := kv_exam_hurt(l.id, ph, case when ph = 3 then 0.06 else 0.07 end, 0.45, case when ph = 3 then 'lutas preliminares' else 'torneio final' end);
          lg := lg || jsonb_build_object('p', ph, 'r', rname, 'w', w.name, 'wv', w.vname, 'l', l.name, 'lv', l.vname, 'k', f,
            't', format('%s (%s) venceu %s (%s)%s', w.name, w.vname, l.name, l.vname, case f when 'morto' then ', que não resistiu ao golpe.' when 'ferido' then ', que saiu ferido.' else '.' end));
        end if;
        i := i + 2;
      end loop;
      ids := nxt;
      exit when ph = 3;
    end loop;
  end if;

  update kv_exam_ninjas set total = round((p1 + p2 + p3 + p4) / 4.0, 1) where exam_id = e.id;
  -- quem saiu volta para casa (moradores vivos)
  update kv_residents kr set busy_until = null, xp = xp + 40 * ph from kv_exam_ninjas q
    where q.exam_id = e.id and q.resident_id = kr.id and kr.status = 'morador' and (q.out_phase = ph or ph = 4 and q.out_phase is null);
  for vil in select village_id, count(*) filter (where out_phase is null) inn, count(*) filter (where out_phase = ph) outn, count(*) filter (where out_phase = ph and fate = 'morto') dead
      from kv_exam_ninjas where exam_id = e.id and village_id is not null group by village_id loop
    if ph < 4 and vil.inn + vil.outn > 0 then perform kv_log_add(vil.village_id, 'exame', format('Exame Chunin — %s: %s seguem na disputa, %s eliminados%s.',
      (array['prova escrita','Floresta da Morte','lutas preliminares'])[ph], vil.inn, vil.outn, case when vil.dead > 0 then format(' (%s mortos)', vil.dead) else '' end)); end if;
  end loop;
  update kv_exams set phase = ph, log = log || lg where id = e.id;
  if ph < 4 then return; end if;

  -- encerramento: média das 4 fases; os 10 melhores vivos viram Chunin
  select * into champ from kv_exam_ninjas where id = ids[1];
  update kv_exam_ninjas q set place = o.rn from (select id, row_number() over (order by total desc, p4 desc, p3 desc, id) rn from kv_exam_ninjas where exam_id = e.id) o where o.id = q.id;
  update kv_exam_ninjas set promoted = true where id in (select id from kv_exam_ninjas where exam_id = e.id and fate is distinct from 'morto' order by place limit 10);
  update kv_residents kr set rank = greatest(rank, 1), xp = xp + 400, mood = mood + 25 from kv_exam_ninjas q
    where q.exam_id = e.id and q.promoted and q.resident_id = kr.id and kr.status = 'morador';
  for vil in select village_id, count(*) n, string_agg(name, ', ' order by place) names from kv_exam_ninjas where exam_id = e.id and promoted and village_id is not null group by village_id loop
    update kv_villages set prestige = prestige + 20 * vil.n where id = vil.village_id;
    perform kv_log_add(vil.village_id, 'exame', format('Exame Chunin: %s %s Chunin! (+%s prestígio)', vil.names, case when vil.n = 1 then 'virou' else 'viraram' end, 20 * vil.n));
  end loop;
  if champ.village_id is not null then
    update kv_villages set prestige = prestige + 60 where id = champ.village_id;
    perform kv_log_add(champ.village_id, 'exame', format('%s venceu o torneio final do Exame Chunin! (+60 prestígio)', champ.name));
  end if;
  for i in 1..4 loop
    execute format('select * from kv_exam_ninjas where exam_id = $1 order by p%s desc, total desc limit 1', i) into x using e.id;
    best := best || jsonb_build_object('phase', i, 'name', x.name, 'vname', x.vname, 'pts', (array[x.p1, x.p2, x.p3, x.p4])[i]);
  end loop;
  select count(*) into np from kv_exam_ninjas where exam_id = e.id and promoted and village_id is not null;
  update kv_exams set resolved = true, results = jsonb_build_object('champion', jsonb_build_object('name', champ.name, 'vname', champ.vname), 'best', best, 'promoted', np,
    'dead', (select count(*) from kv_exam_ninjas where exam_id = e.id and fate = 'morto')) where id = e.id;
  perform kv_feed_add('exame', format('Exame Chunin encerrado: %s (%s) venceu o torneio. %s genin(s) das vilas viraram Chunin.', champ.name, champ.vname, np), champ.village_id);
end $$;

create or replace function kv_exam_advance() returns void language plpgsql as $$
declare e kv_exams; i int;
begin
  for e in select * from kv_exams where not resolved order by id loop
    for i in e.phase + 1 .. 4 loop
      exit when kv_exam_at(e.ends_at, i) > now();
      perform kv_exam_step(e.id);
      exit when (select resolved from kv_exams where id = e.id);
    end loop;
  end loop;
  perform kv_exam_current();
end $$;
create or replace function kv_exam_current() returns kv_exams language plpgsql as $$
declare e kv_exams; w timestamptz := date_trunc('week', now()) + interval '7 days';
begin
  select * into e from kv_exams where not resolved order by ends_at limit 1;
  if e.id is null then
    -- final no domingo às 21h de Brasília; se a prova escrita desta semana já passou, fica para a próxima
    if kv_exam_at(w, 1) <= now() then w := w + interval '7 days'; end if;
    insert into kv_exams(ends_at) values (w) returning * into e;
  end if;
  return e;
end $$;
select kv_patch('kv_world_tick', 'for e in select * from kv_exams where not resolved and ends_at <= now() loop perform kv_resolve_exam(e.id); end loop;', 'perform kv_exam_advance();');
drop function if exists kv_resolve_exam(int);

create or replace function kv_exam_json(e kv_exams) returns jsonb language sql stable as $$
  select jsonb_build_object('id', e.id, 'phase', e.phase, 'resolved', e.resolved, 'ends_at', e.ends_at, 'results', e.results, 'log', e.log,
    'times', (select jsonb_agg(kv_exam_at(e.ends_at, g) order by g) from generate_series(1, 4) g),
    'teams', (select count(*) from kv_exam_teams where exam_id = e.id), 'villages', (select count(distinct village_id) from kv_exam_teams where exam_id = e.id),
    'ninjas', (select coalesce(jsonb_agg(to_jsonb(n) - 'exam_id' - 'pow' order by n.place nulls last, n.total desc, n.id), '[]') from kv_exam_ninjas n where n.exam_id = e.id)) $$;
create or replace function kv_exam() returns jsonb language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); e kv_exams; l kv_exams;
begin
  perform kv_exam_advance();
  select * into e from kv_exams where not resolved order by ends_at limit 1;
  select * into l from kv_exams where resolved and exists (select 1 from kv_exam_ninjas where exam_id = kv_exams.id) order by id desc limit 1;
  return jsonb_build_object('torre', kv_torre(v.id), 'me', v.id, 'current', kv_exam_json(e), 'last', case when l.id is null then null else kv_exam_json(l) end,
    'mine', (select coalesce(jsonb_agg(team_id), '[]') from kv_exam_teams where exam_id = e.id and village_id = v.id));
end $$;
select kv_patch('kv_diplomacy', '''entrants'', (select count(*) from kv_exam_entries where exam_id = e.id),
        ''mine'', (select to_jsonb(resident_ids) from kv_exam_entries where exam_id = e.id and village_id = v.id),', '''entrants'', (select count(distinct village_id) from kv_exam_teams where exam_id = e.id),');
drop table if exists kv_exam_entries;

-- ───────── estado e visita ─────────
select kv_patch('kv_state', '''power'', round(kv_power(r)))
        order by', '''power'', round(kv_power(r)), ''prep'', kv_prep(r))
        order by');
select kv_patch('kv_state', '''dead'', (select count(*)', '''teams'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', t.id, ''name'', t.name, ''leader_id'', t.leader_id, ''member_ids'', t.member_ids) order by t.id), ''[]'') from kv_teams t where t.village_id = v.id),
    ''exam'', (select jsonb_build_object(''phase'', e.phase, ''ends_at'', e.ends_at, ''starts_at'', kv_exam_at(e.ends_at, 1), ''team_ids'', (select coalesce(jsonb_agg(team_id), ''[]'') from kv_exam_teams where exam_id = e.id and village_id = v.id)) from kv_exams e where not e.resolved order by e.ends_at limit 1),
    ''dead'', (select count(*)');

-- ataques com quem vai, de onde e desde quando (fichas do mapa ao vivo)
select kv_patch('kv_state', '''arrives_at'', a.arrives_at, ''n'', array_length(a.ninja_ids, 1))), ''[]'')', '''arrives_at'', a.arrives_at, ''started_at'', a.started_at, ''from_id'', a.attacker, ''n'', array_length(a.ninja_ids, 1))), ''[]'')');
select kv_patch('kv_state', '''council'', (select', '''outgoing'', (select coalesce(jsonb_agg(jsonb_build_object(''id'', a.id, ''to'', x.name, ''to_id'', a.defender, ''region_id'', a.region_id, ''objective'', a.objective, ''started_at'', a.started_at, ''arrives_at'', a.arrives_at, ''ninja_ids'', a.ninja_ids)), ''[]'')
        from kv_attacks a left join kv_villages x on x.id = a.defender where a.attacker = v.id and not a.resolved),
    ''council'', (select');

create or replace function kv_visit(p_village uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare x kv_villages;
begin
  select * into x from kv_villages where id = p_village;
  if x.id is null then raise exception 'Vila não encontrada.'; end if;
  return jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'kage', kv_username(x.id), 'status', x.status,
    'avatar', (select c.image from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = x.owner),
    'prestige', x.prestige, 'approval', round(x.approval), 'titles', x.titles, 'torre', kv_bld(x.id, 'torre'),
    'alliance', (select jsonb_build_object('id', a.id, 'name', a.name, 'tag', a.tag) from kv_alliances a where a.id = x.alliance_id),
    'traitor', x.traitor_until > now(), 'created_at', x.created_at,
    'buildings', (select coalesce(jsonb_object_agg(kind, level), '{}') from kv_buildings where village_id = x.id),
    'population', (select count(*) from kv_residents where village_id = x.id and status = 'morador'),
    'happiness', (select round(avg(happiness)) from kv_residents where village_id = x.id and status = 'morador'),
    'missions_ok', (select count(*) from kv_missions where village_id = x.id and done and (result->>'ok')::boolean),
    'teams', (select count(*) from kv_teams where village_id = x.id),
    'residents', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'age', floor(kv_age(r.born_at)),
        'clan_id', r.clan_id, 'kekkei', r.kekkei, 'power', round(kv_power(r)), 'image', r.image, 'is_legend', r.is_legend, 'is_kage', r.is_kage,
        'single', r.spouse_id is null, 'role', r.role, 'job', r.job, 'rank', r.rank, 'tier', r.tier, 'char_id', r.char_id, 'generation', r.generation)
        order by r.is_kage desc, r.tier desc, r.is_legend desc, kv_power(r) desc), '[]')
      from kv_residents r where r.village_id = x.id and r.status = 'morador'));
end $$;

-- ───────── permissões ─────────
revoke all on function kv_patch(text, text, text), kv_resident_char(), kv_tier_weight(int), kv_prep(kv_residents), kv_team_bonus(uuid, bigint[]), kv_exam_at(timestamptz, int),
  kv_exam_hurt(bigint, int, numeric, numeric, text), kv_exam_step(int), kv_exam_advance(), kv_exam_json(kv_exams), kv_exam_current() from public, anon, authenticated;
revoke all on function kv_graduate(bigint[]), kv_pick_jonin(bigint), kv_team_save(bigint, text, bigint, bigint[]), kv_team_delete(bigint), kv_exam_enter(bigint[]), kv_exam() from public, anon;
grant execute on function kv_graduate(bigint[]), kv_pick_jonin(bigint), kv_team_save(bigint, text, bigint, bigint[]), kv_team_delete(bigint), kv_exam_enter(bigint[]), kv_exam() to authenticated;
drop function kv_patch(text, text, text);
