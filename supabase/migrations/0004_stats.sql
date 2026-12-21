-- Status das cartas: força física, força mágica, inteligência e resistência.
-- Total de pontos pela raridade (C 40 · R 100 · E 240 · L 600), dividido pelo arquétipo do personagem,
-- com pequena variação fixa pelo id. Poder = soma dos 4 status (4x a escala antiga), então as fórmulas
-- de renda, arcos e raid foram reescaladas: um time neutro rende o mesmo de antes; um time com os status
-- certos para o arco/fraqueza da raid rende até ~20% a mais.

alter table public.characters
  add column if not exists archetype text check (archetype in ('lutador','mago','estrategista','tanque','equilibrado')),
  add column if not exists forca  integer not null default 0,
  add column if not exists magia  integer not null default 0,
  add column if not exists intel  integer not null default 0,
  add column if not exists resist integer not null default 0;

create or replace function public.stat_budget(r text) returns integer
language sql immutable as $$ select case r when 'L' then 600 when 'E' then 240 when 'R' then 100 else 40 end $$;

-- Mantida por compatibilidade (seed): o poder base agora é o total de pontos.
create or replace function public.base_power_for(r text) returns integer
language sql immutable as $$ select public.stat_budget(r) $$;

-- Arquétipo para quem não foi classificado à mão: fixo pelo id, com mais chance de Equilibrado.
create or replace function public.default_archetype(p_id integer) returns text
language sql immutable as $$
  select case abs(hashtext('arq:' || p_id)) % 20
    when 0 then 'lutador' when 1 then 'lutador' when 2 then 'lutador' when 3 then 'lutador'
    when 4 then 'mago' when 5 then 'mago' when 6 then 'mago' when 7 then 'mago'
    when 8 then 'estrategista' when 9 then 'estrategista' when 10 then 'estrategista' when 11 then 'estrategista'
    when 12 then 'tanque' when 13 then 'tanque' when 14 then 'tanque'
    else 'equilibrado' end
$$;

-- Divide o total entre os 4 status: peso do arquétipo × variação de ±15% fixa pelo id.
create or replace function public.compute_stats(p_id integer, p_rarity text, p_arch text) returns integer[]
language plpgsql immutable as $$
declare w numeric[]; j numeric; s numeric := 0; i integer; total integer := public.stat_budget(p_rarity); out integer[] := '{}';
begin
  w := case p_arch
    when 'lutador'      then array[0.45, 0.05, 0.15, 0.35]
    when 'mago'         then array[0.05, 0.50, 0.30, 0.15]
    when 'estrategista' then array[0.10, 0.15, 0.55, 0.20]
    when 'tanque'       then array[0.25, 0.05, 0.15, 0.55]
    else                     array[0.25, 0.25, 0.25, 0.25] end;
  for i in 1..4 loop
    j := 0.85 + 0.30 * ((abs(hashtext('st:' || p_id || ':' || i)) % 1000) / 1000.0);
    w[i] := w[i] * j; s := s + w[i];
  end loop;
  for i in 1..4 loop out := out || greatest(1, round(total * w[i] / s)::integer); end loop;
  return out;
end $$;

-- Toda vez que um personagem entra ou muda de raridade/arquétipo, os status são recalculados.
create or replace function public.characters_fill_stats() returns trigger
language plpgsql as $$
declare st integer[];
begin
  if new.archetype is null then new.archetype := public.default_archetype(new.id); end if;
  st := public.compute_stats(new.id, new.rarity, new.archetype);
  new.forca := st[1]; new.magia := st[2]; new.intel := st[3]; new.resist := st[4];
  new.base_power := st[1] + st[2] + st[3] + st[4];
  return new;
end $$;
drop trigger if exists characters_stats on public.characters;
create trigger characters_stats before insert or update of rarity, archetype on public.characters
  for each row execute function public.characters_fill_stats();

-- Arquétipos dos Lendários e Épicos (lista com nomes em supabase/data/archetypes.txt)
-- F = lutador · M = mago · I = estrategista · T = tanque · B = equilibrado
update public.characters c set archetype = case split_part(x, ':', 2)
    when 'F' then 'lutador' when 'M' then 'mago' when 'I' then 'estrategista' when 'T' then 'tanque' else 'equilibrado' end
from string_to_table(
  '141061:I,174873:B,141060:F,80243:B,80491:B,124026:B,89335:B,63351:F,65239:M,65229:F,22369:T,22370:I,41402:I,71' ||
  '933:I,65643:I,65645:F,90107:M,18769:I,45627:F,40882:T,40881:F,46494:I,71121:I,46496:I,45887:F,46484:T,46498:B,' ||
  '46490:T,62481:B,71479:T,125659:F,125603:T,125661:I,22037:I,23602:M,22036:T,22055:I,22050:M,22052:B,22054:F,225' ||
  '52:M,13580:I,21928:B,125168:F,81751:M,10863:M,12531:I,124440:F,123285:F,123283:M,123284:M,124522:F,124435:M,12' ||
  '4449:M,5:F,210:I,6:M,908:F,1086:I,909:F,1081:T,1080:F,7:M,245:M,907:M,1088:B,1084:B,24482:M,162213:F,162969:B,' ||
  '140856:I,167444:F,257562:B,261674:B,264529:B,266041:B,291639:B,89198:I,89201:I,89853:F,89199:M,89197:T,132222:' ||
  'M,168774:M,137080:I,130102:T,137079:F,137081:F,148740:M,170266:T,144594:B,152231:M,144596:M,144593:F,88951:I,8' ||
  '8950:M,4606:B,4604:B,123212:I,123213:I,141122:B,417:I,1111:T,1120:B,558:F,1:F,2:B,16:I,284157:I,284158:T,28416' ||
  '3:F,222594:M,245466:M,222593:F,124382:B,124381:F,71:I,80:I,75:M,835:B,464:I,463:I,81853:I,141694:F,126071:T,12' ||
  '7518:T,129130:F,129131:F,130050:B,129133:F,136070:I,136071:F,136072:F,139038:B,136069:I,137777:B,137774:F,2456' ||
  ':T,4092:I,124696:B,14864:F,124142:I,127445:I,124143:F,124145:I,246:F,913:F,2707:F,2093:B,914:I,24596:I,24595:F' ||
  ',28331:T,89275:I,5189:T,5187:M,5186:M,4839:M,9719:M,496:B,2087:B,500:M,498:M,497:F,2514:M,10010:I,506:F,16021:' ||
  'T,503:M,130848:M,130716:M,120462:F,130715:F,130713:T,130751:F,135385:I,75216:B,75284:I,88956:I,176754:M,183965' ||
  ':M,184313:T,184311:F,209:F,207:B,208:B,369:F,11:M,68:M,12:T,63:I,70:F,3293:F,351:T,69:I,66:F,266438:F,672:F,67' ||
  '4:T,1533:I,2650:F,2282:F,2948:I,126458:T,2075:F,2257:B,2063:F,64769:F,64771:B,67327:T,71267:I,71611:I,67329:I,' ||
  '71269:T,67321:I,67325:F,71609:B,67689:B,88937:F,88938:I,126073:I,139486:B,137260:F,137263:F,50389:M,51347:M,60' ||
  '44:F,66173:B,66171:B,66963:B,507:M,6752:M,27:F,28:I,30:F,31:B,58:I,23277:T,29:B,3195:F,14489:F,5833:B,12300:F,' ||
  '57:I,55131:I,55133:I,127118:B,87655:F,88860:F,87654:M,88890:F,6356:I,4003:T,4004:B,8087:T,21959:F,21938:B,1308' ||
  '5:T,12055:I,12659:I,28991:F,10529:M,13045:B,13084:F,11895:F,8945:I,4368:F,127691:M,127212:F,126635:M,133704:T,' ||
  '133700:M,134167:F,133701:M,129571:M,157115:M,133699:M,137975:F,157116:T,133702:M,156848:F,137974:T,162722:F,19' ||
  '565:B,19566:B,21173:B,19568:B,19567:B,120649:I,121103:B,125886:I,121102:B,121104:I,121101:I,205579:F,121889:I,' ||
  '122687:I,122691:B,83797:F,87511:T,83799:F,121956:B,78093:I,89361:M,89364:I,89362:M,89363:T,36820:F,42038:I,213' ||
  '32:F,65865:M,122445:I,122463:I,122444:T,14523:I,14941:F,158734:F,120974:M,120970:M,120969:I,89334:I,89616:M,89' ||
  '617:M,719:I,718:I,3096:T,88350:M,88348:M,88349:F,88346:M,206604:F,133676:B,133678:B,89220:M,88892:F,89028:F,89' ||
  '225:I,89224:F,89243:T,89221:M,89226:M,89249:M,89223:B,89897:B,89898:M,89241:I,89247:B,125619:F,126378:M,89242:' ||
  'I,123527:T,125934:T,128299:F,148985:F,67065:I,67067:I,67069:B,88727:B,14:M,85:I,17:T,13:M,2007:I,1662:T,2423:M' ||
  ',2535:F,1555:B,3180:M,306:F,145:F,307:F,1694:F,2767:T,53901:M,3149:I,94:F,86:T,89:B,1259:I,1261:M,52723:B,4839' ||
  '1:B,82525:I,82523:I,87887:M,84677:F,84679:B,84681:T,88239:F,40:T,62:F,305:F,61:I,13767:M,723:I,2072:M,309:I,72' ||
  '4:I,727:F,5627:B,16342:M,2754:I,2751:T,64:T,18938:T,120536:B,124077:F,73935:F,81929:M,73979:T,89277:F,81931:M,' ||
  '188783:B,203384:I,172759:B,183885:I,183884:B,19:B,18:I,89122:T,89103:M,89121:F,12323:F,13773:I,88753:B,2727:F,' ||
  '68315:F,69725:I,68583:I,38005:I,37832:M,38395:T,40006:F,127222:B,127221:I,127633:I,127613:B,127840:B,88572:M,8' ||
  '8575:F,88573:T,90181:M,88576:M,129330:I,154224:B,128106:B,144665:B,147005:B,121052:M,390:F,391:B,83017:I,87287' ||
  ':F,88993:I,83015:F,2219:I,129928:F,138789:F,8455:B,8439:B,8456:F,11919:T,8464:F,385:M,138102:F,138100:I,138101' ||
  ':I,34470:I,35252:I,35253:B,35255:F,36828:F,36765:F,55147:F,75450:T,123962:M,128036:F,128033:F,126824:I,127278:' ||
  'I,90112:B,136837:F,162248:F,4963:F,124136:F,138595:M,61371:B,121724:I,121700:I,121725:B,126375:B,126373:B,1263' ||
  '72:B,126374:B,126371:B,88889:F,88817:T,77605:T,72921:F,90202:F,136548:T,87275:T,87277:F,88412:F,88421:I,145341' ||
  ':F,145344:B,145345:T,145343:F,167841:B,145342:T,12064:F,12295:B,84781:I,84769:M,10138:F,13020:I,17440:T,17438:' ||
  'I,90169:F,199892:B,199890:B,122189:B,122191:B,122190:B,69411:B,69407:B,121514:B,121516:B', ',') as x
where c.id = split_part(x, ':', 1)::integer;
-- O resto recebe o arquétipo padrão (o update dispara o gatilho e calcula os status de todos).
update public.characters set archetype = public.default_archetype(id) where archetype is null;

-- Status de um personagem no nível atual (+25% por nível, como o poder)
create or replace function public.char_stat(p_stat integer, p_level integer) returns integer
language sql immutable as $$ select floor(p_stat * (1 + 0.25 * (p_level - 1)))::integer $$;

create or replace function public.stat_of(c public.characters, p_stat text) returns integer
language sql immutable as $$
  select case p_stat when 'forca' then c.forca when 'magia' then c.magia when 'intel' then c.intel else c.resist end
$$;

-- Soma de um status no time (sem sinergia)
create or replace function public.team_stat(p_user uuid, p_stat text) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(public.char_stat(public.stat_of(c, p_stat), uc.level)), 0)::integer
  from team_slots ts
  join user_characters uc on uc.user_id = ts.user_id and uc.character_id = ts.character_id
  join characters c on c.id = ts.character_id
  where ts.user_id = p_user
$$;

-- Renda: mesma de antes (antes poder×2+20, agora o poder vale 4x)
create or replace function public.idle_rate_per_hour(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select (floor(public.team_power(p_user) / 2.0) + 20)::integer
$$;

-- Arcos: cada um favorece status; a soma deles entra como bônus de poder
alter table public.arcs add column if not exists focus text[] not null default '{}';
alter table public.expeditions add column if not exists bonus integer not null default 0;
update public.arcs set coins_per_power = v.cpp, min_power = v.minp, focus = v.f
from (values
  ('treino',   0.6,     0, array['resist']),
  ('torneio',  2.8,   240, array['forca']),
  ('masmorra', 6.4,   600, array['magia']),
  ('guerra',   11,    1200, array['intel','resist'])
) as v(id, cpp, minp, f) where arcs.id = v.id;

-- Bônus de um personagem num arco: média dos status que o arco favorece
create or replace function public.arc_bonus(c public.characters, p_level integer, p_focus text[]) returns integer
language sql immutable as $$
  select coalesce(floor(avg(public.char_stat(public.stat_of(c, f), p_level))), 0)::integer from unnest(p_focus) f
$$;

create or replace function public.start_expedition(p_arc text, p_characters integer[], p_loan_owner uuid default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); a arcs; pw integer := 0; bn integer := 0; loan_char integer; loan_pw integer := 0; loan_bn integer := 0;
  n integer; e expeditions;
begin
  select * into a from arcs where id = p_arc;
  if a.id is null then raise exception 'Arco inválido.'; end if;
  n := coalesce(array_length(p_characters, 1), 0);
  if n < 1 or n > 3 then raise exception 'Escolha de 1 a 3 personagens.'; end if;
  if (select count(*) from expeditions where user_id = v and claimed_at is null) >= 3 then
    raise exception 'Você já tem 3 arcos em andamento.'; end if;
  if exists (select 1 from unnest(p_characters) x where not exists
      (select 1 from user_characters where user_id = v and character_id = x)) then
    raise exception 'Você não tem um desses personagens.'; end if;
  if exists (select 1 from unnest(p_characters) x where exists (select 1 from team_slots where user_id = v and character_id = x)) then
    raise exception 'Personagens do time ficam gerando renda; escolha outros.'; end if;
  if exists (select 1 from unnest(p_characters) x where exists
      (select 1 from expeditions where user_id = v and claimed_at is null and x = any(character_ids))) then
    raise exception 'Um desses personagens já está em outro arco.'; end if;

  select coalesce(sum(public.char_power(c.base_power, uc.level)), 0), coalesce(sum(public.arc_bonus(c, uc.level, a.focus)), 0)
    into pw, bn
    from user_characters uc join characters c on c.id = uc.character_id
    where uc.user_id = v and uc.character_id = any(p_characters);

  if p_loan_owner is not null then
    if not exists (select 1 from friendships where status = 'accepted' and
       ((requester_id = v and addressee_id = p_loan_owner) or (requester_id = p_loan_owner and addressee_id = v))) then
      raise exception 'Só dá para pegar emprestado de amigos.'; end if;
    if exists (select 1 from expeditions where user_id = v and loan_owner_id = p_loan_owner and started_at > now() - interval '24 hours') then
      raise exception 'Você já pegou emprestado desse amigo nas últimas 24h.'; end if;
    select showcase_character_id into loan_char from profiles where id = p_loan_owner;
    if loan_char is null then raise exception 'Esse amigo não tem personagem de vitrine.'; end if;
    select public.char_power(c.base_power, uc.level), public.arc_bonus(c, uc.level, a.focus) into loan_pw, loan_bn
      from user_characters uc join characters c on c.id = uc.character_id
      where uc.user_id = p_loan_owner and uc.character_id = loan_char;
    pw := pw + coalesce(loan_pw, 0); bn := bn + coalesce(loan_bn, 0);
  end if;

  if pw < a.min_power then raise exception 'Poder insuficiente: % de % necessários.', pw, a.min_power; end if;

  insert into expeditions (user_id, arc_id, character_ids, loan_owner_id, loan_character_id, power, bonus, reward_coins, ends_at)
  values (v, a.id, p_characters, p_loan_owner, loan_char, pw, bn, floor((pw + bn) * a.coins_per_power),
          now() + make_interval(mins => a.duration_minutes))
  returning * into e;
  return row_to_json(e);
end $$;

-- Vitrine dos amigos: manda os status para o bônus aparecer na escolha do arco
create or replace function public.list_friends() returns json
language plpgsql stable security definer set search_path = public as $$
declare v uuid := public.require_user(); r json;
begin
  select coalesce(json_agg(x order by x->>'status', x->>'username'), '[]'::json) into r from (
    select json_build_object(
      'id', p.id, 'username', p.username, 'status', f.status,
      'incoming', f.addressee_id = v,
      'team_power', public.team_power(p.id),
      'showcase', (select json_build_object('id', c.id, 'name', c.name, 'image_url', c.image_url, 'rarity', c.rarity,
                     'power', public.char_power(c.base_power, uc.level), 'level', uc.level,
                     'forca', c.forca, 'magia', c.magia, 'intel', c.intel, 'resist', c.resist)
                   from characters c join user_characters uc on uc.character_id = c.id and uc.user_id = p.id
                   where c.id = p.showcase_character_id),
      'loan_available', not exists (select 1 from expeditions e where e.user_id = v and e.loan_owner_id = p.id
                                     and e.started_at > now() - interval '24 hours')
    ) as x
    from friendships f
    join profiles p on p.id = case when f.requester_id = v then f.addressee_id else f.requester_id end
    where f.requester_id = v or f.addressee_id = v
  ) s;
  return r;
end $$;

-- Raid: o chefe da semana tem uma fraqueza; o status do time nessa fraqueza soma ao dano
create or replace function public.raid_weakness(p_week date) returns text
language sql immutable as $$
  select (array['forca','magia','intel','resist'])[(extract(week from p_week)::integer % 4) + 1]
$$;

create or replace function public.current_raid() returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); g uuid; wk date := date_trunc('week', now())::date; rd raids; members integer; boss integer;
  last_attack timestamptz; weak text := public.raid_weakness(wk);
begin
  select guild_id into g from profiles where id = v;
  if g is null then return null; end if;
  select * into rd from raids where guild_id = g and week_start = wk;
  if rd.id is null then
    select count(*) into members from profiles where guild_id = g;
    select id into boss from characters where rarity in ('L','E') order by random() limit 1;
    if boss is null then select id into boss from characters order by random() limit 1; end if;
    insert into raids (guild_id, week_start, boss_id, max_hp, hp)
    values (g, wk, boss, greatest(members, 1) * 30000, greatest(members, 1) * 30000)
    on conflict (guild_id, week_start) do nothing;
    select * into rd from raids where guild_id = g and week_start = wk;
  end if;
  select max(created_at) into last_attack from raid_attacks where raid_id = rd.id and user_id = v;
  return json_build_object(
    'id', rd.id, 'hp', rd.hp, 'max_hp', rd.max_hp, 'defeated_at', rd.defeated_at,
    'ends_at', (wk + 7)::timestamptz,
    'weakness', weak,
    'expected_damage', floor((public.team_power(v) + public.team_stat(v, weak)) * 2.0) + 50,
    'boss', (select json_build_object('id', c.id, 'name', c.name, 'image_url', c.image_url, 'anime_title', c.anime_title)
             from characters c where c.id = rd.boss_id),
    'next_attack_at', case when last_attack is null then null else last_attack + interval '4 hours' end,
    'ranking', (select coalesce(json_agg(json_build_object('username', p.username, 'damage', s.dmg) order by s.dmg desc), '[]'::json)
                from (select user_id, sum(damage) dmg from raid_attacks where raid_id = rd.id group by user_id) s
                join profiles p on p.id = s.user_id)
  );
end $$;

create or replace function public.raid_attack() returns json
language plpgsql security definer set search_path = public as $$
declare
  v uuid := public.require_user(); g uuid; rd raids; dmg bigint; last_attack timestamptz; reward integer := 2500; uname text; boss_name text;
  weak text := public.raid_weakness(date_trunc('week', now())::date);
begin
  perform public.current_raid();
  select guild_id into g from profiles where id = v;
  if g is null then raise exception 'Entre em uma guilda para participar da raid.'; end if;
  select * into rd from raids where guild_id = g and week_start = date_trunc('week', now())::date for update;
  if rd.defeated_at is not null then raise exception 'O chefe desta semana já foi derrotado.'; end if;
  select max(created_at) into last_attack from raid_attacks where raid_id = rd.id and user_id = v;
  if last_attack is not null and last_attack > now() - interval '4 hours' then
    raise exception 'Seu time está descansando. Próximo ataque às %.', to_char((last_attack + interval '4 hours') at time zone 'America/Sao_Paulo', 'HH24:MI'); end if;
  dmg := floor((public.team_power(v) + public.team_stat(v, weak)) * 2.0 * (0.8 + random() * 0.4)) + 50;
  insert into raid_attacks (raid_id, user_id, damage) values (rd.id, v, dmg);
  update raids set hp = greatest(hp - dmg, 0) where id = rd.id returning * into rd;
  if rd.hp = 0 then
    update raids set defeated_at = now() where id = rd.id;
    update profiles set coins = coins + reward where guild_id = g;
    select username into uname from profiles where id = v;
    select name into boss_name from characters where id = rd.boss_id;
    insert into feed (user_id, kind, message) values (v, 'raid', uname || ' deu o golpe final em ' || boss_name || '! Toda a guilda ganhou ' || reward || ' moedas.');
  end if;
  return json_build_object('damage', dmg, 'hp', rd.hp, 'defeated', rd.hp = 0);
end $$;

-- A carta invocada já volta com arquétipo, status e nível (para a tela de abertura)
create or replace function public.grant_card(p_user uuid, p_username text, p_rarity text) returns json
language plpgsql security definer set search_path = public as $$
declare ch characters; owned user_characters; shards_gain integer := 0; is_new boolean := true; lvl integer := 1;
begin
  select * into ch from characters where rarity = p_rarity order by random() limit 1;
  if ch.id is null then select * into ch from characters order by random() limit 1; end if;
  if ch.id is null then raise exception 'Nenhum personagem cadastrado ainda. Rode o seed.'; end if;

  select * into owned from user_characters where user_id = p_user and character_id = ch.id;
  if owned.user_id is null then
    insert into user_characters (user_id, character_id) values (p_user, ch.id);
  else
    shards_gain := case ch.rarity when 'L' then 8 when 'E' then 4 when 'R' then 2 else 1 end;
    update user_characters set shards = shards + shards_gain where user_id = p_user and character_id = ch.id;
    is_new := false; lvl := owned.level;
  end if;
  if ch.rarity in ('E','L') then
    insert into feed (user_id, kind, message)
    values (p_user, 'summon', p_username || ' invocou ' || ch.name || case when ch.rarity = 'L' then ' (Lendário)!' else ' (Épico)!' end);
  end if;
  return json_build_object('id', ch.id, 'name', ch.name, 'image_url', ch.image_url, 'anime_id', ch.anime_id,
    'anime_title', ch.anime_title, 'rarity', ch.rarity, 'base_power', ch.base_power, 'level', lvl,
    'archetype', ch.archetype, 'forca', ch.forca, 'magia', ch.magia, 'intel', ch.intel, 'resist', ch.resist,
    'new', is_new, 'shards', shards_gain);
end $$;
revoke execute on function public.grant_card(uuid, text, text) from public, anon, authenticated;
