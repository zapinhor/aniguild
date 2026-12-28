-- "Apoie aqui": benefícios de quem apoia o jogo, selo ao lado do nome, cartão de visitas e imagem de lendário com aprovação.
-- Nenhum pagamento passa por aqui: o apoio é aberto por código de resgate ({"apoio": dias}) ou pela função interna kv_apoio_dar.
set check_function_bodies = off;

-- ---------- tabelas ----------
create table if not exists kv_supporters (owner uuid primary key, since timestamptz not null default now(), until timestamptz, via text not null default 'codigo', at timestamptz not null default clock_timestamp());   -- until nulo = sem prazo
create table if not exists kv_staff (owner uuid primary key);   -- quem aprova imagens, além da conta mestre
create table if not exists kv_play (owner uuid primary key, secs int not null default 0, at timestamptz not null default now());
create table if not exists kv_cards (owner uuid primary key, data jsonb not null default '{}', photo text, at timestamptz not null default now());
create table if not exists kv_img_asks (id bigint generated always as identity primary key, owner uuid not null, village_id uuid not null, resident_id bigint not null, photo text not null, big text, status text not null default 'espera' check (status in ('espera', 'ok', 'nao')), why text, at timestamptz not null default now(), decided_at timestamptz);
create index if not exists kv_img_asks_fila on kv_img_asks(status, id); create index if not exists kv_img_asks_dono on kv_img_asks(owner, id desc);
do $$ declare t text; begin foreach t in array '{kv_supporters,kv_staff,kv_play,kv_cards,kv_img_asks}'::text[] loop execute format('alter table %I enable row level security', t); execute format('revoke all on %I from public, anon, authenticated', t); end loop; end $$;
alter table kv_villages add column if not exists conv int not null default 0;   -- convocações desde a última garantia
insert into kv_config(key, value) values ('fotos_genericos', 5), ('fotos_apoio', 10), ('apoio_tempo', 0.8), ('apoio_descanso', 0.5), ('apoio_garantia', 100), ('apoio_convite', 2) on conflict (key) do nothing;

-- ---------- quem apoia ----------
create or replace function kv_apoio(p_owner uuid) returns boolean language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from kv_supporters where owner = p_owner and (until is null or until > now())) $$;
create or replace function kv_apoio_v(p_v uuid) returns boolean language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from kv_villages v join kv_supporters s on s.owner = v.owner where v.id = p_v and (s.until is null or s.until > now())) $$;
/* Multiplicador do tempo das atividades da vila: 0,8 para quem apoia, 1 para os outros. */
create or replace function kv_ritmo(p_v uuid) returns numeric language sql stable security definer set search_path to 'public' as $$ select case when kv_apoio_v(p_v) then kv_cfg('apoio_tempo') else 1 end::numeric $$;
create or replace function kv_is_staff() returns boolean language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from kv_villages where owner = auth.uid() and master and status = 'ativa') or exists (select 1 from kv_staff where owner = auth.uid()) $$;
/* Abre ou estende o apoio. p_days nulo ou zero = sem prazo. */
create or replace function kv_apoio_dar(p_owner uuid, p_days int, p_via text default 'codigo') returns void language plpgsql security definer set search_path to 'public' as $$
declare vid uuid; ate timestamptz;
begin
  insert into kv_supporters(owner, until, via) values (p_owner, case when coalesce(p_days, 0) > 0 then now() + make_interval(days => p_days) end, p_via)
    on conflict (owner) do update set until = case when coalesce(p_days, 0) <= 0 or kv_supporters.until is null then null else greatest(kv_supporters.until, now()) + make_interval(days => p_days) end, via = excluded.via, at = clock_timestamp() returning until into ate;
  select id into vid from kv_villages where owner = p_owner and status = 'ativa';
  if vid is not null then perform kv_log_add(vid, 'apoio', case when ate is null then 'Obrigado por apoiar o KageVillage! Seus benefícios já estão valendo.' else format('Obrigado por apoiar o KageVillage! Seus benefícios valem até %s.', to_char(ate at time zone 'America/Sao_Paulo', 'DD/MM/YYYY')) end); end if;
end $$;

-- ---------- o que aparece para os outros ----------
/* Cosméticos como os outros veem: os de apoiador só valem enquanto o apoio está aberto. "ap" liga o selo e o destaque no mapa. */
create or replace function kv_cos_pub(p_owner uuid, d jsonb) returns jsonb language sql stable set search_path to 'public' as $$
  select case when kv_apoio(p_owner) then coalesce(d, '{}') || '{"ap":1}' when d is null then null else d - '{nm,bv,fv}'::text[] end $$;
create or replace function kv_flag(x kv_villages) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', x.id, 'crest', x.crest, 'color', x.color, 'art_at', x.art_at) || coalesce((select jsonb_build_object('cos', c) from (select kv_cos_pub(x.owner, (select data from kv_cos where owner = x.owner)) c) z where c is not null), '{}') $$;
/* Lista pequena das vilas com selo, lida só quando muda: serve para os lugares em que só o nome chega. */
create or replace function kv_selos() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('i', v.id, 'n', v.name, 'e', c.data->>'nm')) order by v.id), '[]') from kv_supporters s join kv_villages v on v.owner = s.owner and v.status = 'ativa' left join kv_cos c on c.owner = s.owner where s.until is null or s.until > now() $$;
create or replace function kv_apoio_brief(v kv_villages) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_strip_nulls(jsonb_build_object('on', kv_apoio(v.owner), 'ate', (select until from kv_supporters where owner = v.owner and until > now()), 'v', left(md5(kv_selos()::text), 8), 'staff', nullif(kv_is_staff(), false),
    'fila', case when kv_is_staff() then nullif((select count(*) from kv_img_asks where status = 'espera'), 0) end)) $$;
/* Tempo de jogo: soma só o tempo com o jogo aberto na tela. No máximo uma gravação a cada 4 minutos por pessoa. */
create or replace function kv_play_ping(p_owner uuid) returns void language plpgsql set search_path to 'public' as $$
begin
  if exists (select 1 from kv_play where owner = p_owner and at > now() - interval '4 minutes') then return; end if;
  insert into kv_play(owner) values (p_owner) on conflict (owner) do update set secs = kv_play.secs + case when kv_play.at > now() - interval '10 minutes' then extract(epoch from now() - kv_play.at)::int else 0 end, at = now();
end $$;

-- ---------- descanso, ferimento e gravidez ----------
create or replace function kv_apoio_tempo() returns trigger language plpgsql set search_path to 'public' as $$
declare f numeric;
begin
  if not kv_apoio_v(new.village_id) then return new; end if;
  f := kv_cfg('apoio_tempo');
  if new.rest_until > greatest(now(), coalesce(old.rest_until, now())) then new.rest_until := greatest(coalesce(old.rest_until, now()), now() + (new.rest_until - now()) * kv_cfg('apoio_descanso')); end if;
  if new.injured_until > greatest(now(), coalesce(old.injured_until, now())) then new.injured_until := greatest(coalesce(old.injured_until, now()), now() + (new.injured_until - now()) * f); end if;
  if new.pregnant_until > greatest(now(), coalesce(old.pregnant_until, now())) then new.pregnant_until := now() + (new.pregnant_until - now()) * f; end if;
  return new;
end $$;
drop trigger if exists kv_apoio_tempo on kv_residents;
create trigger kv_apoio_tempo before update of rest_until, injured_until, pregnant_until on kv_residents for each row
  when (new.village_id is not null and new.village_id = old.village_id and (new.rest_until is distinct from old.rest_until or new.injured_until is distinct from old.injured_until or new.pregnant_until is distinct from old.pregnant_until)) execute function kv_apoio_tempo();

-- ---------- o resto do tempo do jogo, a convocação, os convites e as fotos ----------
create or replace function pg_temp.troca(p_sig text, p_old text, p_new text, p_n int default 1) returns void language plpgsql as $t$
declare f text := pg_get_functiondef(p_sig::regprocedure);
begin
  if position(p_new in f) > 0 then return; end if;
  if (length(f) - length(replace(f, p_old, ''))) / length(p_old) <> p_n then raise exception '% mudou: %', p_sig, p_old; end if;
  execute replace(f, p_old, p_new);
end $t$;
do $m$ begin
  -- missões, expedições e obras
  perform pg_temp.troca('kv_mission_go(uuid,text,bigint[],bigint,bigint,text,int)', '0.4, mins) / kv_early(v.created_at);', '0.4, mins) / kv_early(v.created_at) * kv_ritmo(v.id);');
  perform pg_temp.troca('kv_expedition_in(uuid,int,bigint[],int)', 'now() + make_interval(hours => p_hours)', 'now() + make_interval(secs => (p_hours * 3600 * kv_ritmo(v.id))::int)', 2);
  perform pg_temp.troca('kv_build(text)', 'hours := hours / kv_early(v.created_at);', 'hours := hours / kv_early(v.created_at) * kv_ritmo(v.id);');
  perform pg_temp.troca('kv_build_houses(int)', '/ kv_early(v.created_at);', '/ kv_early(v.created_at) * kv_ritmo(v.id);');
  perform pg_temp.troca('kv_station_build(bigint)', 'make_interval(hours => 2 * (l.level + 1))', 'make_interval(secs => (7200 * (l.level + 1) * kv_ritmo(v.id))::int)');
  perform pg_temp.troca('kv_land_up(text)', 'make_interval(hours => 6 * l.level)', 'make_interval(secs => (21600 * l.level * kv_ritmo(v.id))::int)');
  perform pg_temp.troca('kv_forge_start(text,bigint)', '* kv_forge_speed(v.id))::int)', '* kv_forge_speed(v.id) * kv_ritmo(v.id))::int)');
  -- viagens da reserva e das terras raras
  perform pg_temp.troca('kv_station_staff(bigint,bigint[])', 'm := kv_road_mins(l.owner, v.id);', 'm := round(kv_road_mins(l.owner, v.id) * kv_ritmo(v.id));');
  perform pg_temp.troca('kv_station_home(bigint[],int)', 'make_interval(mins => p_mins)', 'make_interval(secs => (p_mins * 60 * kv_ritmo(village_id))::int)');
  perform pg_temp.troca('kv_cargo_go(bigint)', 'm := kv_road_mins(c.owner, c.tenant);', 'm := round(kv_road_mins(c.owner, c.tenant) * kv_ritmo(c.tenant));');
  perform pg_temp.troca('kv_land_staff(text,text,bigint[])', $a$m := (kv_land_defs()->p_code->>'mins')::int;$a$, $a$m := round((kv_land_defs()->p_code->>'mins')::numeric * kv_ritmo(v.id));$a$);
  perform pg_temp.troca('kv_land_home(bigint[],int)', 'make_interval(mins => p_mins)', 'make_interval(secs => (p_mins * 60 * kv_ritmo(village_id))::int)');
  perform pg_temp.troca('kv_land_cargo_go(kv_lands,int)', $a$make_interval(mins => (kv_land_defs()->l.code->>'mins')::int)$a$, $a$make_interval(secs => ((kv_land_defs()->l.code->>'mins')::numeric * 60 * kv_ritmo(l.village_id))::int)$a$);
  -- treinos: Kage, patente, sannin, selo, portões, locais sagrados, academia e jinchuuriki
  perform pg_temp.troca('kv_kage_go(kv_residents,text,text,int,numeric)', 'make_interval(secs => (p_min * 60)::int)', 'make_interval(secs => (p_min * 60 * kv_ritmo(r.village_id))::int)');
  perform pg_temp.troca('kv_sage_send(bigint,text)', $a$now() + interval '3 days'$a$, $a$now() + interval '3 days' * kv_ritmo(v.id)$a$, 2);
  perform pg_temp.troca('kv_teams_train(uuid,numeric)', 'extract(epoch from now() - vl.form_at) / 86400.0) end;', 'extract(epoch from now() - vl.form_at) / 86400.0) / kv_ritmo(v) end;');
  perform pg_temp.troca('kv_prep_in(kv_residents,jsonb,boolean)', '/ 86400.0 * (1 + 0.25', '/ 86400.0 / kv_ritmo(r.village_id) * (1 + 0.25');
  perform pg_temp.troca('kv_jin_step(int)', 'extract(epoch from now() - j.tick_at) / 86400.0)', 'extract(epoch from now() - j.tick_at) / 86400.0 / kv_ritmo(j.village_id))');

  -- convocação: a cada 100, uma é personagem do anime de nível raro para cima
  perform pg_temp.troca('kv_summon()', $a$roll int := kv_summon_level((random() * 100)::numeric); tier text;$a$, $a$roll int := kv_summon_level((random() * 100)::numeric); tier text; garante boolean := false;$a$);
  perform pg_temp.troca('kv_summon()', $a$perform kv_pay_scrolls(v.id, 1);
  if roll >= 2 then$a$, $a$perform kv_pay_scrolls(v.id, 1);
  if kv_apoio(v.owner) then update kv_villages set conv = conv + 1 where id = v.id returning conv >= kv_cfg('apoio_garantia') into garante; end if;
  if garante then
    rid := coalesce(case when roll > 2 then kv_known_resident(v.id, 1000, roll, roll) end, kv_known_resident(v.id, 1000, 2, 2), kv_known_resident(v.id, 1000, 2, 5)); tier := 'conhecido';
    if rid is not null then update kv_villages set conv = 0 where id = v.id; end if;   -- sem ninguém livre no mundo, a garantia espera
  elsif roll >= 2 then$a$);
  perform pg_temp.troca('kv_summon()', $a$'tier', tier, 'level', r.tier,$a$, $a$'tier', tier, 'garantido', garante and r.char_id is not null, 'level', r.tier,$a$);

  -- convite: quem apoia ganha o dobro
  perform pg_temp.troca('kv_invite_reward(uuid,text)', 'nm text; n int;', 'nm text; n int; mu int := 1;');
  perform pg_temp.troca('kv_invite_reward(uuid,text)', 'set ryo = ryo + 1500, food = food + 300, wood = wood + 300, stone = stone + 300, scrolls = scrolls + 2 where', 'set ryo = ryo + 1500 * mu, food = food + 300 * mu, wood = wood + 300 * mu, stone = stone + 300 * mu, scrolls = scrolls + 2 * mu where');
  perform pg_temp.troca('kv_invite_reward(uuid,text)', 'if n > 30 then return; end if;', $a$if n > 30 then return; end if; if kv_apoio(p_inviter) then mu := kv_cfg('apoio_convite')::int; end if;$a$);
  perform pg_temp.troca('kv_invite_reward(uuid,text)', $a$+1500 ryō, +300 comida, madeira e pedra, +2 pergaminhos%s.',
    p_village_name, $a$, $a$+%s ryō, +%s comida, madeira e pedra, +%s pergaminhos%s.',
    p_village_name, 1500 * mu, 300 * mu, 2 * mu, $a$);

  -- código que abre o apoio: {"apoio": 30} dá 30 dias; {"apoio": 0} não tem prazo
  perform pg_temp.troca('kv_redeem(text)', $a$perform kv_pass_unlock(auth.uid(), 'codigo');$a$, $a$perform kv_pass_unlock(auth.uid(), 'codigo');
    elsif it = 'apoio' then perform kv_apoio_dar(auth.uid(), q::int, 'codigo');$a$);

  -- fotos: 5 moradores comuns (10 para quem apoia); personagem do anime só com pedido aprovado
  perform pg_temp.troca('kv_resident_photo_set(bigint,int,text)', $a$    if not kv_art_ok(p_photo, 40000) then$a$, $a$    if r.char_id is not null then raise exception 'Para trocar a imagem de um personagem do anime, peça em Apoie aqui. Ela passa por aprovação.'; end if;
    if not r.is_kage and not v.master and not exists (select 1 from kv_resident_art where resident_id = r.id) and kv_foto_n(v.id) >= kv_foto_max(v.owner) then raise exception 'Você já escolheu foto para % moradores, que é o limite. Tire a foto de alguém para colocar esta.', kv_foto_max(v.owner); end if;
    if not kv_art_ok(p_photo, 40000) then$a$);

  -- heterocromia do Kage: só para quem apoia (quem já usa continua usando)
  perform pg_temp.troca('kv_kage_look(jsonb)', $a$p_look ->> 'padrao2' <> p_look ->> 'padrao' then$a$, $a$p_look ->> 'padrao2' <> p_look ->> 'padrao' and (kv_apoio(v.owner) or exists (select 1 from kv_residents where village_id = v.id and is_kage and look ->> 'padrao2' = p_look ->> 'padrao2')) then$a$);

  -- estado, visita e virada de temporada
  perform pg_temp.troca('kv_state(jsonb)', $a$'cos', (select data from kv_cos where owner = v.owner)$a$, $a$'cos', kv_cos_pub(v.owner, (select data from kv_cos where owner = v.owner))$a$);
  perform pg_temp.troca('kv_state(jsonb)', $a$'passe', kv_pass_brief(v),$a$, $a$'passe', kv_pass_brief(v), 'apoio', kv_apoio_brief(v),$a$);
  perform pg_temp.troca('kv_state(jsonb)', $a$  if kv_due(v) then perform kv_process(v.id); end if;$a$, $a$  perform kv_play_ping(v.owner);
  if kv_due(v) then perform kv_process(v.id); end if;$a$);
  perform pg_temp.troca('kv_visit(uuid)', $a$'avatar', kv_avatar(x.owner), 'monte',$a$, $a$'avatar', kv_avatar(x.owner), 'cartao', nullif(kv_apoio(x.owner) and exists (select 1 from kv_cards where owner = x.owner), false), 'monte',$a$);
  perform pg_temp.troca('kv_season_reset()', $a$'kv_pass_beast']$a$, $a$'kv_pass_beast','kv_supporters','kv_staff','kv_play','kv_cards']$a$);
end $m$;

-- ---------- fotos ----------
create or replace function kv_foto_n(p_v uuid) returns int language sql stable set search_path to 'public' as $$ select count(distinct a.resident_id)::int from kv_resident_art a join kv_residents r on r.id = a.resident_id where r.village_id = p_v and r.status = 'morador' and r.char_id is null and not r.is_kage $$;
create or replace function kv_foto_max(p_owner uuid) returns int language sql stable set search_path to 'public' as $$ select kv_cfg(case when kv_apoio(p_owner) then 'fotos_apoio' else 'fotos_genericos' end)::int $$;

/* Pedido de imagem para um personagem do anime da vila: só vale depois de aprovado. */
create or replace function kv_img_ask(p_resident bigint, p_photo text, p_big text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents;
begin
  if not kv_apoio(v.owner) then raise exception 'Isso é para quem apoia o jogo.'; end if;
  select * into r from kv_residents where id = p_resident and village_id = v.id and status = 'morador';
  if r.id is null then raise exception 'Esta pessoa não mora na sua vila.'; end if;
  if r.char_id is null then raise exception 'Esse pedido é para personagens do anime. A foto dos outros moradores você troca direto na ficha.'; end if;
  if r.loan_from is not null then raise exception '% está na sua vila por empréstimo. Só a vila de origem troca a foto.', r.name; end if;
  if coalesce(p_photo, '') = '' or not kv_art_ok(p_photo, 40000) or not kv_art_ok(p_big, 90000) then raise exception 'Imagem inválida ou grande demais.'; end if;
  perform pg_advisory_xact_lock(hashtext('kv_img' || v.owner::text));
  delete from kv_img_asks where owner = v.owner and resident_id = r.id and status = 'espera';
  if (select count(*) from kv_img_asks where owner = v.owner and status = 'espera') >= 5 then raise exception 'Você já tem 5 imagens esperando aprovação.'; end if;
  if (select count(*) from kv_img_asks where owner = v.owner and at > now() - interval '1 day') >= 15 then raise exception 'Você já mandou muitas imagens hoje. Tente de novo amanhã.'; end if;
  insert into kv_img_asks(owner, village_id, resident_id, photo, big) values (v.owner, v.id, r.id, p_photo, nullif(p_big, ''));
  return kv_apoio_tela();
end $$;
create or replace function kv_img_cancel(p_ask bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin delete from kv_img_asks where id = p_ask and owner = auth.uid() and status = 'espera'; return kv_apoio_tela(); end $$;
create or replace function kv_img_queue() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not kv_is_staff() then raise exception 'Só a administração do jogo vê esta fila.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'at', a.at, 'photo', a.photo, 'big', a.big, 'nome', r.name, 'antes', r.image, 'tier', r.tier, 'vila', v.name, 'vid', v.id, 'kage', kv_username(v.id)) order by a.id), '[]')
    from (select * from kv_img_asks where status = 'espera' order by id limit 20) a join kv_residents r on r.id = a.resident_id join kv_villages v on v.id = a.village_id);
end $$;
create or replace function kv_img_decide(p_ask bigint, p_ok boolean, p_why text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare a kv_img_asks; r kv_residents; f int; w text := nullif(left(btrim(coalesce(p_why, '')), 120), '');
begin
  if not kv_is_staff() then raise exception 'Só a administração do jogo decide isso.'; end if;
  select * into a from kv_img_asks where id = p_ask and status = 'espera' for update;
  if a.id is null then raise exception 'Esse pedido já foi respondido.'; end if;
  select * into r from kv_residents where id = a.resident_id and village_id = a.village_id and status = 'morador';
  if r.id is null then p_ok := false; w := 'essa pessoa não mora mais na sua vila'; end if;
  if p_ok then
    f := kv_photo_fase(r.born_at, null);
    delete from kv_resident_art where resident_id = r.id and fase > f;
    insert into kv_resident_art(resident_id, fase, photo, big, at) values (r.id, f, a.photo, a.big, clock_timestamp()) on conflict (resident_id, fase) do update set photo = excluded.photo, big = excluded.big, at = excluded.at;
  end if;
  update kv_img_asks set status = case when p_ok then 'ok' else 'nao' end, why = w, decided_at = now(), photo = '', big = null where id = a.id;   -- a imagem já foi usada ou recusada: não ocupa mais espaço
  perform kv_log_add(a.village_id, 'apoio', case when p_ok then format('A imagem que você pediu para %s foi aprovada.', r.name) else format('A imagem que você pediu para %s não foi aprovada%s.', coalesce(r.name, 'um personagem'), coalesce(': ' || w, '')) end);
  return kv_img_queue();
end $$;

-- ---------- cosméticos de apoiador ----------
create or replace function kv_apoio_lista() returns jsonb language sql immutable as $$ select '{"nm":["katon","suiton","raiton","futon","hyoton","sakura","kurama","rinnegan","kamui","ouro","veneno","seis","sharingan","itachi","amaterasu","raionegro","sangue","chuva","areia","nevoa","folhas","corvos","akatsuki"],"bv":["cerejeira","prisma","neon","raikiri","manda","gelo","jade","mokuton","akatsuki"],"fv":["cerejas","neve","lanternas","floresta","chuva","deserto","lua","mar","ilusao","akatsuki"],"cp":["cena","manga","mural","bingo","rolo","akatsuki"],"pc":["roupa-akatsuki","chapeu-akatsuki"]}'::jsonb $$;
create or replace function kv_apoio_usa(p_slot text, p_code text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare d jsonb;
begin
  if not coalesce(kv_apoio(auth.uid()), false) then raise exception 'Isso é para quem apoia o jogo.'; end if;
  if p_slot is null or p_slot not in ('nm', 'bv', 'fv') or p_code is not null and not (kv_apoio_lista() -> p_slot) ? p_code then raise exception 'Cosmético inválido.'; end if;
  insert into kv_cos(owner, data) values (auth.uid(), case when p_code is null then '{}'::jsonb else jsonb_build_object(p_slot, p_code) end) on conflict (owner) do update set data = (kv_cos.data - p_slot) || excluded.data returning data into d;
  return kv_cos_pub(auth.uid(), d);
end $$;
/* Olhos e peças que o Kage pode usar: os do guarda-roupa, os 28 olhos e as roupas de quem apoia e o que ele já está usando. */
create or replace function kv_look_own(k text, x text) returns boolean language sql stable set search_path to 'public' as $$
  select kv_own(case when k = 'padrao' and x like 'p-%' then 'olho:' || substr(x, 3) else 'peca:' || k || '-' || x end)
    or k = 'padrao' and x like 'p-%' and kv_apoio(auth.uid()) and substr(x, 3) = any ('{tomoe1,tomoe2,tomoe3,itachi,sasuke,madara,izuna,kamui,shisui,coroa,espiral,petala,trevo,trindade,turbina,lamina,eterno_sasuke,eterno_madara,rinnegan,rinnetomoe,dezcaudas,byakugan,estrela,brasa,fenda,cruz,serpente,sapo}'::text[])
    or kv_apoio(auth.uid()) and (kv_apoio_lista() -> 'pc') ? (k || '-' || x)
    or exists (select 1 from kv_residents r join kv_villages v on v.id = r.village_id where v.owner = auth.uid() and v.status = 'ativa' and r.is_kage and r.status = 'morador' and (r.look ->> k = x or k = 'padrao' and r.look ->> 'padrao2' = x)) $$;

-- ---------- cartão de visitas ----------
/* Posição e valor da vila em cada ranking, pela mesma conta da aba Ranking (guardada por 5 minutos). */
create or replace function kv_card_ranks(p_v uuid) returns jsonb language sql volatile security definer set search_path to 'public' as $$
  with v as (select x, (x->>'id')::uuid id from jsonb_array_elements(kv_rankings()->'villages') x),
  n as (select v.id, c.cat, c.n from v, lateral (values ('prestigio', (x->>'prestige')::numeric), ('aprovacao', (x->>'approval')::numeric), ('moradores', (x->>'pop')::numeric), ('ryo', (x->>'ryo')::numeric), ('nascimentos', (x->>'births')::numeric),
      ('fortes', (x->>'strong')::numeric), ('kage', (x->>'kage_pw')::numeric), ('chunins', (x->>'chunin')::numeric), ('jounins', (x->>'jonin')::numeric), ('missoes', (select sum((m.value->>0)::numeric) from jsonb_each(x->'missions') m)), ('expedicoes', (x->'exped'->>0)::numeric),
      ('negocios', (select sum(e.value::numeric) from jsonb_each_text(x->'deals') e)), ('clas', (x->>'clans')::numeric), ('anime', (x->>'anime')::numeric), ('lendarios', (x->>'legends')::numeric)) c(cat, n)),
  t as (select id, cat, n, rank() over (partition by cat order by n desc) pos, count(*) over (partition by cat) de from n where n > 0)
  select coalesce(jsonb_object_agg(cat, jsonb_build_array(pos, de, n)), '{}') from t where id = p_v $$;
create or replace function kv_card_pessoa(r kv_residents) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', r.id, 'name', r.name, 'sex', r.sex, 'image', r.image, 'look', r.look, 'clan_id', r.clan_id, 'kekkei', r.kekkei, 'olho', r.olho, 'tier', r.tier, 'char_id', r.char_id, 'is_legend', r.is_legend, 'is_kage', r.is_kage, 'role', r.role, 'rank', r.rank, 'age', floor(kv_age(r.born_at)), 'power', round(kv_power(r)))) $$;
/* O cartão como os outros veem. O dono recebe também tudo o que pode escolher. */
create or replace function kv_cartao(p_village uuid) returns jsonb language plpgsql volatile security definer set search_path to 'public' as $$
declare x kv_villages; c kv_cards; meu boolean; nums jsonb; rk jsonb; d jsonb;
begin
  perform kv_require_village();
  select * into x from kv_villages where id = p_village and status = 'ativa';
  if x.id is null then raise exception 'Vila não encontrada.'; end if;
  meu := x.owner = auth.uid(); select * into c from kv_cards where owner = x.owner; d := coalesce(c.data, '{}');
  if not meu and (c.owner is null or not kv_apoio(x.owner)) then return null; end if;
  nums := (select jsonb_build_object('moradores', count(*), 'ninjas', count(*) filter (where role = 'ninja' and rank >= 0), 'lendarios', count(*) filter (where is_legend), 'anime', count(*) filter (where char_id is not null), 'geracoes', coalesce(max(generation), 1), 'felicidade', round(avg(happiness)))
      from kv_residents where village_id = x.id and status = 'morador')
    || jsonb_build_object('forca', (select coalesce(sum(p), 0) from (select round(kv_power(r)) p from kv_residents r where village_id = x.id and status = 'morador' and role = 'ninja' order by 1 desc limit 10) z), 'prestigio', x.prestige, 'aprovacao', round(x.approval),
      'missoes', (select count(*) from kv_missions where village_id = x.id and done and (result->>'ok')::boolean), 'expedicoes', (select count(*) from kv_expeditions where village_id = x.id and done and (result->>'ok')::boolean),
      'clas', (select count(*) from kv_clans where custom and founder_village = x.id), 'nascimentos', coalesce((x.record->>'births')::int, 0), 'tempo', coalesce((select secs from kv_play where owner = x.owner), 0), 'idade', floor(extract(epoch from now() - x.created_at) / 86400));
  if meu or d ? 'r' then rk := kv_card_ranks(x.id); end if;
  if not meu then nums := (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(nums) where coalesce(d->'i', '[]') ? key); rk := case when rk ? (d->>'r') then jsonb_build_object(d->>'r', rk->(d->>'r')) end; end if;
  return jsonb_strip_nulls(jsonb_build_object('id', x.id, 'name', x.name, 'country', x.country, 'kage', kv_username(x.id), 'flag', kv_flag(x), 'avatar', kv_avatar(x.owner), 'torre', kv_bld(x.id, 'torre'), 'alianca', (select jsonb_build_object('name', name, 'tag', tag) from kv_alliances where id = x.alliance_id),
    'data', d, 'photo', c.photo, 'nums', nums, 'ranks', rk, 'meu', nullif(meu, false),
    'ninja', (select kv_card_pessoa(r) from kv_residents r where r.id = (d->>'n')::bigint and r.village_id = x.id and r.status = 'morador'),
    'capa', (select jsonb_agg(kv_card_pessoa(r) order by o) from jsonb_array_elements_text(d->'ci') with ordinality z(i, o) join kv_residents r on r.id = i::bigint and r.village_id = x.id and r.status = 'morador'),
    'titulos', case when meu then (select coalesce(jsonb_agg(t), '[]') from (select jsonb_build_array(season, cat, place) t from kv_awards where owner = x.owner union all select to_jsonb(substr(code, 8)) from kv_wardrobe where owner = x.owner and code like 'titulo:%') z) end));
end $$;
/* p_photo: nulo mantém a de antes, vazio tira. */
create or replace function kv_cartao_save(p_data jsonb, p_photo text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); d jsonb := '{}'; t jsonb; k text; ids bigint[];
begin
  if not kv_apoio(v.owner) then raise exception 'O cartão de visitas é para quem apoia o jogo.'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Cartão inválido.'; end if;
  -- informações
  if jsonb_typeof(p_data->'i') = 'array' then
    if jsonb_array_length(p_data->'i') > 8 then raise exception 'Escolha até 8 informações.'; end if;
    for k in select jsonb_array_elements_text(p_data->'i') loop if k <> all ('{moradores,ninjas,lendarios,anime,geracoes,felicidade,forca,prestigio,aprovacao,missoes,expedicoes,clas,nascimentos,tempo,idade}'::text[]) then raise exception 'Informação inválida.'; end if; end loop;
    d := d || jsonb_build_object('i', p_data->'i');
  end if;
  -- até 3 títulos que a pessoa ganhou
  if jsonb_typeof(p_data->'t') = 'array' then
    if jsonb_array_length(p_data->'t') > 3 then raise exception 'Escolha até 3 títulos.'; end if;
    for t in select jsonb_array_elements(p_data->'t') loop
      if not (case jsonb_typeof(t) when 'string' then kv_own('titulo:' || (t #>> '{}')) when 'array' then exists (select 1 from kv_awards where owner = v.owner and jsonb_build_array(season, cat, place) = t) else false end) then raise exception 'Você ainda não tem esse título.'; end if;
    end loop;
    d := d || jsonb_build_object('t', p_data->'t');
  end if;
  -- ninja em destaque e quem aparece na capa
  if p_data->>'n' is not null then
    if not exists (select 1 from kv_residents where id = (p_data->>'n')::bigint and village_id = v.id and status = 'morador') then raise exception 'Esta pessoa não mora na sua vila.'; end if;
    d := d || jsonb_build_object('n', (p_data->>'n')::bigint);
  end if;
  if jsonb_typeof(p_data->'ci') = 'array' and jsonb_array_length(p_data->'ci') > 0 then
    select array_agg(distinct x::bigint) into ids from jsonb_array_elements_text(p_data->'ci') x;
    if cardinality(ids) > 6 or cardinality(ids) <> jsonb_array_length(p_data->'ci') then raise exception 'Escolha até 6 pessoas para a capa.'; end if;
    if (select count(*) from kv_residents where id = any(ids) and village_id = v.id and status = 'morador') <> cardinality(ids) then raise exception 'Esta pessoa não mora na sua vila.'; end if;
    d := d || jsonb_build_object('ci', p_data->'ci');
  end if;
  if p_data->>'cp' is not null then if not (kv_apoio_lista()->'cp') ? (p_data->>'cp') then raise exception 'Capa inválida.'; end if; d := d || jsonb_build_object('cp', p_data->>'cp'); end if;
  if p_data->>'r' is not null then if p_data->>'r' <> all ('{prestigio,aprovacao,moradores,ryo,nascimentos,fortes,kage,chunins,jounins,missoes,expedicoes,negocios,clas,anime,lendarios}'::text[]) then raise exception 'Ranking inválido.'; end if; d := d || jsonb_build_object('r', p_data->>'r'); end if;
  if p_photo <> '' and not kv_art_ok(p_photo, 90000) then raise exception 'Imagem inválida ou grande demais.'; end if;
  insert into kv_cards(owner, data, photo) values (v.owner, d, nullif(p_photo, '')) on conflict (owner) do update set data = excluded.data, photo = case when p_photo is null then kv_cards.photo else nullif(p_photo, '') end, at = now();
  return kv_cartao(v.id);
end $$;

-- ---------- a tela ----------
create or replace function kv_apoio_tela() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); s kv_supporters;
begin
  select * into s from kv_supporters where owner = v.owner;
  return jsonb_strip_nulls(jsonb_build_object('on', kv_apoio(v.owner), 'desde', s.since, 'ate', s.until, 'staff', nullif(kv_is_staff(), false), 'fila', case when kv_is_staff() then (select count(*) from kv_img_asks where status = 'espera') end,
    'fotos', kv_foto_n(v.id), 'fotos_max', kv_foto_max(v.owner), 'conv', v.conv, 'convites', (select count(*) from kv_referrals where inviter = v.owner), 'cartao', nullif(exists (select 1 from kv_cards where owner = v.owner), false),
    'pedidos', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', a.id, 'r', a.resident_id, 'nome', r.name, 'photo', nullif(a.photo, ''), 'status', a.status, 'why', a.why, 'at', coalesce(a.decided_at, a.at))) order by a.id desc), '[]') from (select * from kv_img_asks where owner = v.owner order by id desc limit 12) a left join kv_residents r on r.id = a.resident_id)));
end $$;

revoke all on function kv_apoio(uuid), kv_apoio_v(uuid), kv_ritmo(uuid), kv_is_staff(), kv_apoio_dar(uuid, int, text), kv_cos_pub(uuid, jsonb), kv_flag(kv_villages), kv_selos(), kv_apoio_brief(kv_villages), kv_play_ping(uuid), kv_apoio_tempo(), kv_foto_n(uuid), kv_foto_max(uuid), kv_img_ask(bigint, text, text), kv_img_cancel(bigint), kv_img_queue(), kv_img_decide(bigint, boolean, text),
  kv_apoio_lista(), kv_apoio_usa(text, text), kv_look_own(text, text), kv_card_ranks(uuid), kv_card_pessoa(kv_residents), kv_cartao(uuid), kv_cartao_save(jsonb, text), kv_apoio_tela() from public, anon, authenticated;
grant execute on function kv_selos(), kv_img_ask(bigint, text, text), kv_img_cancel(bigint), kv_img_queue(), kv_img_decide(bigint, boolean, text), kv_apoio_usa(text, text), kv_cartao(uuid), kv_cartao_save(jsonb, text), kv_apoio_tela() to authenticated;
