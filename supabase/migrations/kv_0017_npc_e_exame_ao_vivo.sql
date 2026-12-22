-- KageVillage 0017: vilas NPC negociam entre si e compram ofertas dos jogadores; Exame Chunin transmitido ao vivo.

-- ═════════ 1. NPCs no mercado ═════════
alter table kv_npc_villages add column if not exists purse numeric not null default 600;      -- caixa para comprar dos jogadores
alter table kv_npc_villages add column if not exists purse_at timestamptz not null default now();
alter table kv_deals add column if not exists npc_buyer text;
alter table kv_market_events add column if not exists npc_buyer text;

create or replace function kv_npc_limit(p_item text) returns numeric language sql immutable set search_path to 'public' as $$
  select round((kv_item_defs()->p_item->>'price')::numeric * 1.1, 2) $$;

create or replace function kv_market_on_deal() returns trigger language plpgsql set search_path to 'public' as $$
begin
  insert into kv_market_events(kind, item, qty, price, seller, buyer, npc, auto, npc_buyer) values ('negocio', new.item, new.qty, new.price, new.seller, new.buyer, new.npc, new.auto, new.npc_buyer);
  return null;
end $$;

create or replace function kv_npc_trade() returns void language plpgsql set search_path to 'public' as $$
declare a kv_npc_villages; b kv_npc_villages; o kv_orders; it text; q numeric; p numeric; mx numeric; pay numeric; spent numeric;
begin
  -- caixa: 400 ryō por dia, até 1200
  update kv_npc_villages set purse = least(1200, purse + 400 * extract(epoch from now() - purse_at) / 86400.0), purse_at = now();
  -- compram as ofertas mais baratas dos jogadores, até 10% acima do valor de tabela
  for b in select * from kv_npc_villages order by random() loop
    continue when random() < 0.35;
    pay := b.purse * (0.25 + random() * 0.35); spent := 0;
    for o in select * from kv_orders k where k.open and k.side = 'venda' and k.item = any(b.buys) and k.price <= kv_npc_limit(k.item)
        order by k.price / (kv_item_defs()->k.item->>'price')::numeric, k.id limit 2 for update skip locked loop
      q := least(o.qty - o.filled, floor((pay - spent) / o.price));
      continue when q < 1;
      perform kv_give(o.village_id, 'ryo', q * o.price * (1 - kv_fee(o.village_id)));
      update kv_orders set filled = filled + q, open = (filled + q) < qty where id = o.id;
      insert into kv_deals(item, qty, price, seller, npc, auto) values (o.item, q, o.price, o.village_id, b.name, o.auto);
      if not o.auto then perform kv_log_add(o.village_id, 'mercado', format('Mercado: vendeu %s %s por %s ryō cada para %s.', q, kv_item_defs()->o.item->>'name', o.price, b.name)); end if;
      spent := spent + q * o.price;
    end loop;
    if spent > 0 then update kv_npc_villages set purse = greatest(0, purse - spent) where id = b.id; end if;
  end loop;
  -- negociam entre si; só vendem do que têm sobrando, para não faltar aos jogadores
  for i in 1..1 loop
    exit when random() < 0.4;
    select x.id, k into a.id, it from kv_npc_villages x, jsonb_object_keys(x.sells) k
      where kv_npc_stock(x, k) > (x.sells->>k)::numeric * 1.5 and exists (select 1 from kv_npc_villages y where y.id <> x.id and k = any(y.buys)) order by random() limit 1;
    exit when a.id is null or it is null;
    select * into a from kv_npc_villages where id = a.id;
    select * into b from kv_npc_villages y where y.id <> a.id and it = any(y.buys) order by random() limit 1;
    mx := (a.sells->>it)::numeric * 3;
    q := greatest(1, floor(mx * (0.03 + random() * 0.09))); p := round((kv_item_defs()->it->>'price')::numeric * (0.8 + random() * 0.4)::numeric, 1);
    perform kv_npc_take(a.id, it, q);
    insert into kv_deals(item, qty, price, npc, npc_buyer, auto) values (it, q, p, a.name, b.name, false);
  end loop;
end $$;

-- ═════════ 2. Exame ao vivo ═════════
-- Cada fase é sorteada quando começa e vira uma transmissão com hora marcada para cada acontecimento;
-- a tela só recebe o que já aconteceu, e os efeitos na vila (mortes, ferimentos, avisos) só valem quando a fase termina.
alter table kv_exams add column if not exists starts timestamptz[];
alter table kv_exams add column if not exists mins int[] not null default '{30,120,60,60}';
alter table kv_exams add column if not exists applied int not null default 0;
alter table kv_exams add column if not exists extra boolean not null default false;
alter table kv_exams add column if not exists show jsonb not null default '{}';
update kv_exams set starts = array[ends_at - interval '36 hours', ends_at - interval '27 hours', ends_at - interval '9 hours', ends_at], ends_at = case when resolved then ends_at else ends_at + interval '60 minutes' end, applied = phase where starts is null;
alter table kv_exams alter column starts set not null;
alter table kv_exam_ninjas add column if not exists power int;
alter table kv_exam_ninjas add column if not exists prev jsonb not null default '{"out_phase":null,"fate":null,"note":null,"total":0,"p1":0,"p2":0,"p3":0,"p4":0}';
alter table kv_exam_ninjas add column if not exists out_at timestamptz;
alter table kv_exam_ninjas add column if not exists fate_at timestamptz;
alter table kv_exam_ninjas add column if not exists fate_phase int;
update kv_exam_ninjas set power = round(pow) where power is null;

create or replace function kv_exam_current() returns kv_exams language plpgsql set search_path to 'public' as $$
declare e kv_exams; l kv_exams; w timestamptz := date_trunc('week', now()) + interval '7 days';
begin
  select * into e from kv_exams where not resolved order by ends_at limit 1;
  if e.id is null then
    -- final no domingo às 21h de Brasília; se a prova escrita desta semana já passou, fica para a próxima
    if w - interval '36 hours' <= now() then w := w + interval '7 days'; end if;
    select * into l from kv_exams order by id desc limit 1;
    insert into kv_exams(ends_at, starts) values (w + interval '60 minutes', array[w - interval '36 hours', w - interval '27 hours', w - interval '9 hours', w]) returning * into e;
    -- exame extraordinário: quem estava inscrito mas não pôde comparecer continua inscrito no próximo
    if l.extra then
      insert into kv_exam_teams(exam_id, team_id, village_id) select e.id, t.team_id, t.village_id from kv_exam_teams t join kv_teams g on g.id = t.team_id
        where t.exam_id = l.id and not exists (select 1 from kv_exam_ninjas n where n.exam_id = l.id and n.resident_id = any(g.member_ids)) on conflict do nothing;
    end if;
  end if;
  return e;
end $$;

create or replace function kv_exam_enter(p_teams bigint[]) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); e kv_exams := kv_exam_current(); t kv_teams; n int := coalesce(array_length(p_teams, 1), 0);
begin
  perform kv_need_torre(v.id, 2, 'O Exame Chunin');
  if e.phase > 0 or now() >= e.starts[1] then raise exception 'As inscrições deste exame já fecharam. O próximo abre logo depois da final.'; end if;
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

-- sorteia se o ninja sai ferido ou morto; o efeito no morador só é aplicado no fim da fase
drop function if exists kv_exam_hurt(bigint, int, numeric, numeric, text);
create or replace function kv_exam_hurt(p_id bigint, p_phase int, p_death numeric, p_injury numeric, p_at timestamptz) returns text language plpgsql set search_path to 'public' as $$
declare x kv_exam_ninjas; f text;
begin
  select * into x from kv_exam_ninjas where id = p_id;
  if random() < p_death * (1 - least(0.6, (x.def + x.speed) / 300.0)) then f := 'morto';
  elsif random() < p_injury then f := 'ferido'; end if;
  if f is null then return null; end if;
  update kv_exam_ninjas set fate = f, fate_at = p_at, fate_phase = p_phase, pow = pow * 0.85,
    out_phase = case when f = 'morto' then coalesce(out_phase, p_phase) else out_phase end, out_at = case when f = 'morto' then p_at else out_at end where id = p_id;
  return f;
end $$;

-- golpes de uma luta: [segundo, quem bateu (1 ou 2), dano, vida de 1, vida de 2, golpe]
create or replace function kv_exam_rounds(x kv_exam_ninjas, y kv_exam_ninjas, p_xwins boolean, p_ratio numeric, p_secs numeric) returns jsonb language plpgsql volatile set search_path to 'public' as $$
declare n int := 6 + floor(random() * 4)::int; ww int; lw int; hx numeric := 100; hy numeric := 100; keep numeric := greatest(6, round(90 - 78 * p_ratio)); out jsonb := '[]'; i int; side int; d numeric; w kv_exam_ninjas; a text; mv text; wl int; ll int; tot int;
begin
  ww := ceil(n * 0.55); lw := n - ww; wl := ww; ll := lw;   -- golpes do vencedor e do perdedor
  for i in 1..n loop
    if i = n or ll = 0 then side := 1; elsif wl <= 1 then side := 2; else side := case when random() < wl::numeric / (wl + ll) then 1 else 2 end; end if;
    if side = 1 then
      d := case when wl = 1 then case when p_xwins then hy else hx end else round((case when p_xwins then hy else hx end) / wl * (0.7 + random() * 0.5)) end; wl := wl - 1;
      if p_xwins then hy := greatest(0, hy - d); else hx := greatest(0, hx - d); end if;
    else
      d := case when ll = 1 then (case when p_xwins then hx else hy end) - keep else round(((case when p_xwins then hx else hy end) - keep) / ll * (0.7 + random() * 0.5)) end; ll := ll - 1; d := greatest(1, d);
      if p_xwins then hx := hx - d; else hy := hy - d; end if;
    end if;
    w := case when (side = 1) = p_xwins then x else y end;
    -- o golpe sai do que o ninja tem de melhor
    tot := w.atk + w.chakra + w.speed + w.intel; d := round(d);
    a := case when random() * tot < w.atk then 'atk' when random() * (w.chakra + w.speed + w.intel) < w.chakra then 'chakra' when random() * (w.speed + w.intel) < w.speed then 'speed' else 'intel' end;
    mv := case a when 'atk' then (array['Rajada de socos','Chute giratório','Gancho de baixo para cima','Chuva de shurikens'])[1 + floor(random() * 4)::int]
      when 'chakra' then (array['Bola de Fogo','Clones das Sombras','Lâmina de Vento','Choque de Raio','Dragão de Água','Punho de Pedra'])[1 + floor(random() * 6)::int]
      when 'speed' then (array['Ataque pelas costas','Kunai com papel-bomba','Investida relâmpago'])[1 + floor(random() * 3)::int]
      else (array['Genjutsu','Armadilha de fios','Substituição e contra-ataque'])[1 + floor(random() * 3)::int] end;
    out := out || jsonb_build_array(jsonb_build_array(round((0.1 + 0.86 * i / n) * p_secs), case when (side = 1) = p_xwins then 1 else 2 end, d, round(hx), round(hy), mv));
  end loop;
  return out;
end $$;

create or replace function kv_exam_step(p_id int) returns void language plpgsql set search_path to 'public' as $$
declare
  e kv_exams; ph int; lg jsonb := '[]'; t record; x kv_exam_ninjas; y kv_exam_ninjas; w kv_exam_ninjas; l kv_exam_ninjas; t0 timestamptz; d numeric; at timestamptz; t1 timestamptz; t2 timestamptz;
  k int := 0; i int; j int; n int; raw numeric; nt text; keys int[]; a int; b int; sa numeric; sb numeric; ok boolean; f text; ids bigint[]; nxt bigint[]; pa numeric; pb numeric; ratio numeric;
  rn int; s text; rname text; nm1 text; nm2 text; q int; mx numeric; my numeric; duels jsonb := '[]'; forest jsonb := '[]'; nd int; nf int := 0; slot numeric; rings int; known timestamptz; nfights int; cur numeric; ang numeric; len numeric;
  vn text[] := array['Vila da Areia','Vila do Som','Vila da Grama','Vila da Chuva','Vila da Cachoeira','Vila da Névoa','Vila da Nuvem','Vila da Pedra'];
begin
  select * into e from kv_exams where id = p_id and not resolved for update skip locked;
  if e.id is null or e.phase >= 4 or e.phase > e.applied then return; end if;
  ph := e.phase + 1; t0 := e.starts[ph]; d := e.mins[ph] * 60; nd := coalesce(jsonb_array_length(e.show->'duels'), 0);
  update kv_exam_ninjas set prev = jsonb_build_object('out_phase', out_phase, 'fate', fate, 'note', note, 'total', total, 'p1', p1, 'p2', p2, 'p3', p3, 'p4', p4), out_at = null, fate_at = null where exam_id = e.id;

  if ph = 1 then
    for t in select g.* from kv_exam_teams et join kv_teams g on g.id = et.team_id where et.exam_id = e.id loop
      if (select count(*) from kv_residents where id = any(t.member_ids) and village_id = t.village_id and status = 'morador' and role = 'ninja' and rank = 0
          and (busy_until is null or busy_until <= now())) <> 3 then
        lg := lg || jsonb_build_object('at', t0, 'p', 1, 'v', t.village_id, 't', format('%s (%s) não apareceu completo e perdeu a vaga.', t.name, (select name from kv_villages where id = t.village_id)));
        perform kv_log_add(t.village_id, 'exame', format('%s não entrou no Exame Chunin: os 3 genins precisam estar na vila na hora da prova.%s', t.name, case when e.extra then ' A inscrição passa para o próximo.' else '' end));
        continue;
      end if;
      k := k + 1;
      insert into kv_exam_ninjas(exam_id, resident_id, village_id, team_key, team, name, vname, sex, image, clan_id, tier, atk, def, chakra, intel, speed, charisma, pow, power)
      select e.id, z.id, t.village_id, k, t.name, z.name, (select name from kv_villages where id = t.village_id), z.sex, z.image, z.clan_id, z.tier, z.atk, z.def, z.chakra, z.intel, z.speed, z.charisma,
        kv_power(z) * case when z.injured_until > now() then 0.7 else 1 end, round(kv_power(z)) from kv_residents z where z.id = any(t.member_ids);
      update kv_residents set busy_until = e.ends_at, defender = false where id = any(t.member_ids);
    end loop;
    -- completa com genins de outras vilas ninja: pelo menos 2 equipes e 8 no total
    for i in 1 .. greatest(2, 8 - k) loop
      nt := vn[1 + ((i + e.id) % array_length(vn, 1))];
      for j in 1..3 loop
        s := case when random() < 0.6 then 'M' else 'F' end;
        insert into kv_exam_ninjas(exam_id, team_key, team, name, vname, sex, atk, def, chakra, intel, speed, charisma, pow, power)
        select e.id, k + i, 'Equipe ' || split_part(nt, ' ', 3) || case when i > array_length(vn, 1) then ' II' else '' end, (kv_first_names(s))[1 + floor(random() * array_length(kv_first_names(s), 1))::int], nt, s, z.qa, z.qd, z.qc, z.qi, z.qs, z.qh, z.qa * 2 + z.qd + z.qc + z.qs, z.qa * 2 + z.qd + z.qc + z.qs
        from (select 28 + floor(random() * 38)::int qa, 28 + floor(random() * 38)::int qd, 28 + floor(random() * 38)::int qc, 28 + floor(random() * 38)::int qi, 28 + floor(random() * 38)::int qs, 28 + floor(random() * 38)::int qh) z;
      end loop;
    end loop;
    lg := lg || jsonb_build_object('at', t0, 'p', 1, 't', format('A prova começou: %s genins, 10 perguntas quase impossíveis.', (select count(*) from kv_exam_ninjas where exam_id = e.id)))
      || jsonb_build_object('at', t0 + make_interval(secs => (d * 0.9)::int), 'p', 1, 't', '10ª pergunta: quem aceitar e errar fica marcado para sempre. Quem quiser desistir, é agora.');
    -- prova escrita: inteligência; quem não sabe tenta colar; a 10ª pergunta testa a coragem
    for x in select * from kv_exam_ninjas where exam_id = e.id loop
      raw := 8 + x.intel * 0.6 + random() * 30; nt := null; a := null; q := 3 + floor(random() * 6)::int; at := t0 + make_interval(secs => (d * (0.05 + 0.085 * (q + random() * 0.8)))::int);
      if raw < 48 then
        if random() < (x.speed + x.chakra) / 200.0 then raw := raw + 16; nt := 'colou sem ser visto'; else raw := raw - 10; nt := 'foi pego colando'; end if;
      end if;
      if raw < 24 then a := 1; nt := 'reprovado por colar mal';
      elsif random() < greatest(0.01, 0.13 - x.charisma / 1000.0 - x.def / 1000.0) then a := 1; raw := raw * 0.6; nt := 'desistiu na 10ª pergunta'; at := t0 + make_interval(secs => (d * (0.91 + random() * 0.03))::int); end if;
      update kv_exam_ninjas set p1 = round(kv_clamp(raw, 0, 100)), out_phase = a, note = nt, out_at = case when a = 1 then at else t0 + make_interval(secs => (d * 0.95)::int) end where id = x.id;
      if nt is not null then lg := lg || jsonb_build_object('at', at, 'p', 1, 'v', x.village_id, 'n', x.id, 't', format('%s (%s) %s.', x.name, x.vname, nt)); end if;
    end loop;
    lg := lg || jsonb_build_object('at', t0 + make_interval(secs => (d * 0.95)::int), 'p', 1, 't', format('Fim da prova: %s genins passaram.', (select count(*) from kv_exam_ninjas where exam_id = e.id and out_phase is null)));
    insert into kv_log(village_id, kind, text) select id, 'exame', 'O Exame Chunin começou! Assista ao vivo na aba Exame Chunin.' from kv_villages where status = 'ativa';

  elsif ph = 2 then
    select array_agg(team_key order by random()) into keys from (select distinct team_key from kv_exam_ninjas where exam_id = e.id and out_phase is null) z;
    n := coalesce(array_length(keys, 1), 0); i := 1;
    lg := lg || jsonb_build_object('at', t0, 'p', 2, 't', format('Os portões da Área 44 se abriram para %s equipes. Cada uma leva um pergaminho: do Céu ou da Terra.', n));
    while i <= n loop
      a := keys[i]; b := case when i < n then keys[i + 1] end;
      select sum(pow) * (1 + avg(intel) / 400.0) * (0.75 + random() * 0.5), max(team || ' (' || vname || ')') into sa, nm1 from kv_exam_ninjas where exam_id = e.id and team_key = a and out_phase is null;
      if b is not null then
        select sum(pow) * (1 + avg(intel) / 400.0) * (0.75 + random() * 0.5), max(team || ' (' || vname || ')') into sb, nm2 from kv_exam_ninjas where exam_id = e.id and team_key = b and out_phase is null;
      else sb := 500 + random() * 400; nm2 := 'as feras gigantes da floresta'; end if;
      if sb > sa and b is not null then j := a; a := b; b := j; s := nm1; nm1 := nm2; nm2 := s; sa := sb; sb := 0; end if;
      ok := b is not null or sa >= sb;
      -- encontro na floresta: hora, lugar e fim da luta
      at := t0 + make_interval(secs => (d * (0.18 + random() * 0.42))::int); t1 := at + make_interval(secs => (d * 0.09)::int);
      ang := 6.283 * i / (n + 1) + random() * 0.4; mx := round((0.5 + cos(ang) * (0.24 + random() * 0.08))::numeric, 3); my := round((0.5 + sin(ang) * (0.24 + random() * 0.08))::numeric, 3);
      lg := lg || jsonb_build_object('at', at, 'p', 2, 't', case when b is null then format('%s deu de cara com %s!', nm1, nm2) else format('%s e %s se encontraram na mata!', nm1, nm2) end)
        || jsonb_build_object('at', t1, 'p', 2, 't', case when b is null then format('%s %s %s.', nm1, case when ok then 'escapou de' else 'foi encurralado por' end, nm2) else format('%s venceu %s e ficou com os pergaminhos do Céu e da Terra.', nm1, nm2) end);
      for j in 1..2 loop
        k := case j when 1 then a else b end; continue when k is null;
        t2 := t1 + make_interval(secs => (d * (0.08 + random() * 0.12))::int);
        if j = 2 then
          select random() < 0.25 + avg(intel) / 300.0 into ok from kv_exam_ninjas where exam_id = e.id and team_key = k and out_phase is null;
          if ok then
            t2 := t0 + make_interval(secs => (d * (0.84 + random() * 0.08))::int);
            lg := lg || jsonb_build_object('at', t2 - make_interval(secs => (d * 0.05)::int), 'p', 2, 't', format('%s se recuperou e tomou os pergaminhos de outra equipe no último dia.', nm2));
          end if;
        end if;
        nt := case j when 1 then nm1 else nm2 end;
        if not ok then t2 := t0 + make_interval(secs => (d * 0.95)::int); end if;
        lg := lg || jsonb_build_object('at', t2, 'p', 2, 't', case when ok then format('%s chegou à torre!', nt) else format('Tempo esgotado: %s não chegou à torre.', nt) end);
        forest := forest || jsonb_build_object('k', k, 'x', mx, 'y', my, 's', at, 'e', t1, 'vs', case j when 1 then b else a end, 'won', j = 1 and ok, 'tower', case when ok then t2 end, 'rec', case when j = 2 and ok then t2 - make_interval(secs => (d * 0.05)::int) end);
        for x in select * from kv_exam_ninjas where exam_id = e.id and team_key = k and out_phase is null loop
          update kv_exam_ninjas set p2 = round(kv_clamp((def + speed + intel) / 3.0 * 0.5 + least(20, pow / 20.0) + (random() * 20)::numeric + case when ok then 25 else 0 end, 0, 100)),
            out_phase = case when ok then null else 2 end, out_at = t2 where id = x.id;
          f := kv_exam_hurt(x.id, 2, case when ok then 0.03 else 0.09 end, 0.25, t1);
          if f = 'morto' then lg := lg || jsonb_build_object('at', t1, 'p', 2, 'v', x.village_id, 'k', 'morte', 'n', x.id, 't', format('%s (%s) morreu na Floresta da Morte.', x.name, x.vname)); end if;
        end loop;
      end loop;
      i := i + 2;
    end loop;

  else  -- 3 preliminares (uma luta cada) · 4 torneio final (mata-mata)
    select array_agg(id order by random()) into ids from kv_exam_ninjas where exam_id = e.id and out_phase is null;
    n := coalesce(array_length(ids, 1), 0); rn := 0;
    if ph = 4 then
      for x in select * from kv_exam_ninjas where id = any(coalesce(ids, '{}')) loop update kv_exam_ninjas set p4 = round(25 + x.intel * 0.25 + random() * 10) where id = x.id; end loop;
    end if;
    -- o tempo da fase é dividido entre as lutas; a final dura mais, e muitas preliminares usam mais de um ringue
    nfights := case when ph = 3 then n / 2 else greatest(0, n - 1) end; rings := case when ph = 3 then greatest(1, ceil(nfights / 10.0)::int) else 1 end;
    slot := d * 0.97 / greatest(1, case when ph = 3 then ceil(nfights::numeric / rings) else nfights + 0.8 end); cur := d * 0.01; known := t0;
    while coalesce(array_length(ids, 1), 0) > case when ph = 3 then 0 else 1 end loop
      rn := rn + 1; n := array_length(ids, 1); nxt := '{}'; i := 1; known := t0 + make_interval(secs => case when rn = 1 then 0 else cur::int end);
      rname := case when ph = 3 then 'Preliminar' when n <= 2 then 'Final' when n <= 4 then 'Semifinal' when n <= 8 then 'Quartas' when n <= 16 then 'Oitavas' else 'Rodada ' || rn end;
      while i <= n loop
        select * into x from kv_exam_ninjas where id = ids[i];
        if i = n then
          nxt := nxt || x.id;
          if ph = 3 then update kv_exam_ninjas set p3 = 60, out_at = t0 where id = x.id; end if;
          lg := lg || jsonb_build_object('at', known, 'p', ph, 'r', rname, 'n', x.id, 't', format('%s (%s) avançou sem lutar.', x.name, x.vname));
        else
          select * into y from kv_exam_ninjas where id = ids[i + 1];
          pa := x.pow * (0.75 + random() * 0.5) + x.intel * 0.5; pb := y.pow * (0.75 + random() * 0.5) + y.intel * 0.5;
          if pa >= pb then w := x; l := y; ratio := pb / greatest(1, pa); else w := y; l := x; ratio := pa / greatest(1, pb); end if;
          nxt := nxt || w.id;
          len := slot * 0.86 * case when rname = 'Final' then 1.8 else 1 end;
          at := t0 + make_interval(secs => cur::int); t1 := at + make_interval(secs => len::int);
          if ph = 3 then
            update kv_exam_ninjas set p3 = round(kv_clamp(62 + 60 * (1 - ratio) + w.intel * 0.1, 0, 100)), out_at = t1 where id = w.id;
            update kv_exam_ninjas set p3 = round(kv_clamp(50 * ratio, 0, 55)) where id = l.id;
          else
            update kv_exam_ninjas set p4 = least(100, p4 + 15 + case when n <= 2 then 10 else 0 end) where id = w.id;
          end if;
          update kv_exam_ninjas set out_phase = ph, out_at = t1 where id = l.id;
          f := kv_exam_hurt(l.id, ph, case when ph = 3 then 0.06 else 0.07 end, 0.45, t1);
          duels := duels || jsonb_build_object('i', nd, 'p', ph, 'r', rname, 'a', x.id, 'b', y.id, 's', at, 'e', t1, 'known', known, 'w', w.id, 'f', f, 'h', kv_exam_rounds(x, y, w.id = x.id, ratio, len));
          lg := lg || jsonb_build_object('at', t1, 'p', ph, 'r', rname, 'w', w.name, 'wv', w.vname, 'l', l.name, 'lv', l.vname, 'k', f, 'd', nd,
            't', format('%s (%s) venceu %s (%s)%s', w.name, w.vname, l.name, l.vname, case f when 'morto' then ', que não resistiu ao golpe.' when 'ferido' then ', que saiu ferido.' else '.' end));
          nd := nd + 1; nf := nf + 1;
          if ph = 4 or nf % rings = 0 then cur := cur + slot * case when rname = 'Final' then 1.8 else 1 end; end if;
        end if;
        i := i + 2;
      end loop;
      ids := nxt;
      exit when ph = 3;
    end loop;
    if ph = 4 then
      update kv_exam_ninjas set out_at = t0 + make_interval(secs => (d * 0.98)::int) where id = ids[1];
      e.show := e.show || jsonb_build_object('champ', ids[1]);
    end if;
  end if;

  update kv_exam_ninjas set total = round((p1 + p2 + p3 + p4) / 4.0, 1) where exam_id = e.id;
  update kv_exams set phase = ph, log = log || (select coalesce(jsonb_agg(z order by (z->>'at')::timestamptz), '[]') from jsonb_array_elements(lg) z),
    show = e.show || case when ph = 2 then jsonb_build_object('forest', forest) when ph >= 3 then jsonb_build_object('duels', coalesce(e.show->'duels', '[]') || duels) else '{}' end where id = e.id;
end $$;

-- fim da transmissão de uma fase: mortes, ferimentos, volta para casa, avisos e, na final, as promoções
create or replace function kv_exam_apply(p_id int) returns void language plpgsql set search_path to 'public' as $$
declare e kv_exams; ph int; x kv_exam_ninjas; r kv_residents; vil record; champ kv_exam_ninjas; best jsonb := '[]'; np int; i int; wh text;
begin
  select * into e from kv_exams where id = p_id and not resolved for update skip locked;
  if e.id is null or e.phase <= e.applied then return; end if;
  ph := e.phase; wh := (array['prova escrita','Floresta da Morte','lutas preliminares','torneio final'])[ph];
  for x in select * from kv_exam_ninjas where exam_id = e.id and fate_phase = ph and resident_id is not null loop
    select * into r from kv_residents where id = x.resident_id and status = 'morador';
    continue when r.id is null;
    if x.fate = 'morto' then
      perform kv_lose_resident(r, 'morto', 'Exame Chunin: ' || wh);
      update kv_residents set mood = mood - 3 where village_id = r.village_id and status = 'morador';
      perform kv_log_add(r.village_id, 'morte', format('%s morreu no Exame Chunin (%s). A vila inteira está de luto.', r.name, wh));
    else update kv_residents set injured_until = greatest(coalesce(injured_until, now()), now() + interval '18 hours') where id = r.id; end if;
  end loop;
  -- quem saiu volta para casa (moradores vivos)
  update kv_residents kr set busy_until = null, xp = xp + 40 * ph from kv_exam_ninjas q
    where q.exam_id = e.id and q.resident_id = kr.id and kr.status = 'morador' and (q.out_phase = ph or ph = 4 and q.out_phase is null);
  for vil in select village_id, count(*) filter (where out_phase is null) inn, count(*) filter (where out_phase = ph) outn, count(*) filter (where out_phase = ph and fate = 'morto') dead
      from kv_exam_ninjas where exam_id = e.id and village_id is not null group by village_id loop
    if ph < 4 and vil.inn + vil.outn > 0 then perform kv_log_add(vil.village_id, 'exame', format('Exame Chunin — %s: %s seguem na disputa, %s eliminados%s.', wh, vil.inn, vil.outn, case when vil.dead > 0 then format(' (%s mortos)', vil.dead) else '' end)); end if;
  end loop;
  update kv_exams set applied = ph where id = e.id;
  if ph < 4 then return; end if;

  -- encerramento: média das 4 fases; os 10 melhores vivos viram Chunin
  select * into champ from kv_exam_ninjas where id = (e.show->>'champ')::bigint;
  update kv_exam_ninjas q set place = o.rn from (select id, row_number() over (order by total desc, p4 desc, p3 desc, id) rn from kv_exam_ninjas where exam_id = e.id) o where o.id = q.id;
  update kv_exam_ninjas set promoted = true where id in (select id from kv_exam_ninjas where exam_id = e.id and fate is distinct from 'morto' order by place limit 10);
  update kv_residents kr set rank = greatest(rank, 1), xp = xp + 400, mood = mood + 25 from kv_exam_ninjas q
    where q.exam_id = e.id and q.promoted and q.resident_id = kr.id and kr.status = 'morador';
  update kv_residents led set rep_xp = least(60, led.rep_xp + 6 * agg.cnt), teach_xp = least(40, led.teach_xp + 2 * agg.cnt)
    from (select gt.leader_id, count(*) cnt from kv_exam_teams ent join kv_teams gt on gt.id = ent.team_id join kv_exam_ninjas exn on exn.exam_id = ent.exam_id and exn.promoted and exn.resident_id = any(gt.member_ids)
      where ent.exam_id = e.id group by 1) agg where led.id = agg.leader_id and led.status = 'morador';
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
  update kv_exams set resolved = true, results = jsonb_strip_nulls(jsonb_build_object('champion', case when champ.id is not null then jsonb_build_object('name', champ.name, 'vname', champ.vname) end, 'best', best, 'promoted', np,
    'dead', (select count(*) from kv_exam_ninjas where exam_id = e.id and fate = 'morto'))) where id = e.id;
  perform kv_feed_add('exame', case when champ.id is null then 'Exame Chunin encerrado: ninguém chegou à final.' else format('Exame Chunin encerrado: %s (%s) venceu o torneio. %s genin(s) das vilas viraram Chunin.', champ.name, champ.vname, np) end, champ.village_id);
end $$;

create or replace function kv_exam_advance() returns void language plpgsql set search_path to 'public' as $$
declare e kv_exams; p int; a int;
begin
  for e in select * from kv_exams where not resolved order by id loop
    for i in 1..8 loop
      p := e.phase; a := e.applied;
      if p > a then exit when e.starts[p] + make_interval(mins => e.mins[p]) > now(); perform kv_exam_apply(e.id);
      else exit when p >= 4 or e.starts[p + 1] > now(); perform kv_exam_step(e.id); end if;
      select * into e from kv_exams where id = e.id;
      exit when e.resolved or e.phase = p and e.applied = a;   -- outro processo está cuidando disso
    end loop;
  end loop;
  perform kv_exam_current();
end $$;

create or replace function kv_exam_json(e kv_exams) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', e.id, 'phase', e.applied, 'live', case when e.phase > e.applied and not e.resolved then e.phase end, 'resolved', e.resolved, 'extra', e.extra, 'ends_at', e.ends_at, 'results', e.results,
    'times', to_jsonb(e.starts), 'mins', to_jsonb(e.mins),
    'log', (select coalesce(jsonb_agg(z order by o), '[]') from jsonb_array_elements(e.log) with ordinality q(z, o) where z->>'at' is null or (z->>'at')::timestamptz <= now()),
    'teams', (select count(*) from kv_exam_teams where exam_id = e.id), 'villages', (select count(distinct village_id) from kv_exam_teams where exam_id = e.id),
    -- cada ninja como o público o vê agora: o que ainda vai acontecer fica escondido
    'ninjas', (select coalesce(jsonb_agg(to_jsonb(n) - 'exam_id' - 'pow' - 'prev' - 'out_at' - 'fate_at' - 'fate_phase' || case when n.out_at > now() then n.prev - 'fate' else '{}' end
        || case when n.fate_at > now() then jsonb_build_object('fate', n.prev->'fate') else '{}' end
        || jsonb_build_object('kekkei', r.kekkei, 'traits', r.traits, 'age', case when r.id is not null then floor(kv_age(r.born_at)) end) order by n.place nulls last, n.team_key, n.id), '[]')
      from kv_exam_ninjas n left join kv_residents r on r.id = n.resident_id where n.exam_id = e.id),
    'forest', (select coalesce(jsonb_agg(jsonb_build_object('k', z->'k', 'x', z->'x', 'y', z->'y', 's', z->'s', 'e', z->'e', 'vs', z->'vs')
        || case when (z->>'e')::timestamptz <= now() then jsonb_build_object('won', z->'won') || case when z->>'rec' is null or (z->>'rec')::timestamptz <= now() then jsonb_build_object('tower', z->'tower') else '{}' end else '{}' end), '[]') from jsonb_array_elements(coalesce(e.show->'forest', '[]')) z),
    -- os golpes vão com 5 s de folga, o tempo entre duas atualizações da tela
    'duels', (select coalesce(jsonb_agg(z - 'w' - 'f' - 'h' - 'known' || case when (z->>'e')::timestamptz <= now() then jsonb_build_object('w', z->'w', 'f', z->'f') else '{}' end
        || jsonb_build_object('h', (select coalesce(jsonb_agg(h order by o), '[]') from jsonb_array_elements(z->'h') with ordinality q(h, o) where (z->>'s')::timestamptz + make_interval(secs => (h->>0)::int) <= now() + interval '5 seconds')) order by (z->>'i')::int), '[]')
      from jsonb_array_elements(coalesce(e.show->'duels', '[]')) z where (z->>'known')::timestamptz <= now()),
    'entrants', case when e.phase = 0 then (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'resident_id', r.id, 'village_id', t.village_id, 'team_key', g.id, 'team', g.name, 'name', r.name, 'vname', x.name, 'sex', r.sex, 'image', r.image, 'clan_id', r.clan_id, 'tier', r.tier,
        'atk', r.atk, 'def', r.def, 'chakra', r.chakra, 'intel', r.intel, 'speed', r.speed, 'charisma', r.charisma, 'power', round(kv_power(r)), 'kekkei', r.kekkei, 'traits', r.traits, 'age', floor(kv_age(r.born_at)), 'late', coalesce(r.busy_until > e.starts[1], false)) order by x.name, g.num, array_position(g.member_ids, r.id)), '[]')
      from kv_exam_teams t join kv_teams g on g.id = t.team_id join kv_villages x on x.id = t.village_id join kv_residents r on r.id = any(g.member_ids) and r.status = 'morador' where t.exam_id = e.id) else '[]' end,
    'players', (select coalesce(jsonb_object_agg(x.id, jsonb_build_object('village', x.name, 'country', x.country, 'player', kv_username(x.id), 'torre', kv_torre(x.id),
        'kage', (select name from kv_residents where village_id = x.id and is_kage and status = 'morador' limit 1), 'avatar', (select c.image from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = x.owner))), '{}')
      from kv_villages x where x.id in (select village_id from kv_exam_ninjas where exam_id = e.id union select village_id from kv_exam_teams where exam_id = e.id))) $$;

create or replace function kv_exam() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); e kv_exams; l kv_exams;
begin
  perform kv_exam_advance();
  select * into e from kv_exams where not resolved order by ends_at limit 1;
  select * into l from kv_exams where resolved and exists (select 1 from kv_exam_ninjas where exam_id = kv_exams.id) order by id desc limit 1;
  return jsonb_build_object('now', now(), 'torre', kv_torre(v.id), 'me', v.id, 'current', kv_exam_json(e), 'last', case when l.id is null then null else kv_exam_json(l) end,
    'mine', (select coalesce(jsonb_agg(team_id), '[]') from kv_exam_teams where exam_id = e.id and village_id = v.id));
end $$;

-- exame extraordinário: remarca o próximo exame para começar em p_at, com a transmissão inteira em cerca de 1h30
create or replace function kv_exam_reschedule(p_at timestamptz) returns timestamptz language plpgsql set search_path to 'public' as $$
declare e kv_exams := kv_exam_current(); m int[] := '{10,25,20,20}'; s timestamptz[];
begin
  if e.phase > 0 then raise exception 'Já há um exame em andamento.'; end if;
  s := array[p_at, p_at + interval '13 minutes', p_at + interval '41 minutes', p_at + interval '64 minutes'];
  update kv_exams set starts = s, mins = m, ends_at = s[4] + make_interval(mins => m[4]), extra = true where id = e.id;
  return p_at;
end $$;

-- ═════════ encaixes ═════════
do $do$
declare r record; d text;
begin
  for r in select * from (values
    ('kv_state', '''starts_at'', kv_exam_at(e.ends_at, 1)', '''starts_at'', e.starts[1], ''live'', e.phase > e.applied'),
    ('kv_world_tick', '  begin perform kv_market_npc_tick();', '  begin perform kv_npc_trade(); exception when others then raise warning ''comércio das vilas NPC: %'', sqlerrm; end;
  begin perform kv_market_npc_tick();'),
    ('kv_market', '''npc_sell'', pr->''sell'',', '''npc_sell'', pr->''sell'', ''npc_limit'', kv_npc_limit(p_item),'),
    ('kv_market', '''sells'', n.sells ? p_item, ''buys'', p_item = any(n.buys))', '''sells'', n.sells ? p_item, ''buys'', p_item = any(n.buys), ''purse'', floor(least(1200, n.purse + 400 * extract(epoch from now() - n.purse_at) / 86400.0)))'),
    ('kv_market_live', '''buyer'', coalesce(b.name, case when e.kind = ''negocio'' then e.npc end)', '''buyer'', coalesce(b.name, e.npc_buyer, case when e.kind = ''negocio'' then e.npc end)')
  ) x(f, a, b) loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = r.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, r.a, ''))) / length(r.a) <> 1 then raise exception '%: trecho não encontrado uma única vez: %', r.f, r.a; end if;
    execute replace(d, r.a, r.b);
  end loop;
end $do$;

revoke all on function kv_npc_limit(text), kv_npc_trade(), kv_exam_current(), kv_exam_hurt(bigint, int, numeric, numeric, timestamptz), kv_exam_rounds(kv_exam_ninjas, kv_exam_ninjas, boolean, numeric, numeric),
  kv_exam_step(int), kv_exam_apply(int), kv_exam_advance(), kv_exam_json(kv_exams), kv_exam_reschedule(timestamptz), kv_market_on_deal() from public, anon, authenticated;
revoke all on function kv_exam_enter(bigint[]), kv_exam() from public, anon;
grant execute on function kv_exam_enter(bigint[]), kv_exam() to authenticated;
