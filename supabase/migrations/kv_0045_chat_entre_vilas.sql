-- Chat entre vilas: conversa direta de Kage para Kage, com não lidas, bloqueio e aviso na hora (Realtime).
create table if not exists kv_chat (id bigserial primary key, from_id uuid not null references kv_villages(id) on delete cascade, to_id uuid not null references kv_villages(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500), at timestamptz not null default now(), read_at timestamptz);
create index if not exists kv_chat_par on kv_chat (least(from_id, to_id), greatest(from_id, to_id), id desc);
create index if not exists kv_chat_nao_lidas on kv_chat (to_id, id) where read_at is null;
create index if not exists kv_chat_de on kv_chat (from_id, id);
create table if not exists kv_chat_blocks (village_id uuid not null references kv_villages(id) on delete cascade, blocked uuid not null references kv_villages(id) on delete cascade, at timestamptz not null default now(), primary key (village_id, blocked));
alter table kv_chat enable row level security; alter table kv_chat_blocks enable row level security;
-- só quem participa lê (é também o filtro do aviso ao vivo); escrever, só pelas funções abaixo
revoke all on kv_chat, kv_chat_blocks from public, anon, authenticated; grant select on kv_chat to authenticated;
drop policy if exists kv_chat_meu on kv_chat;
create policy kv_chat_meu on kv_chat for select to authenticated using (exists (select 1 from kv_villages v where v.id in (kv_chat.from_id, kv_chat.to_id) and v.owner = (select auth.uid())));
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'kv_chat') then
    alter publication supabase_realtime add table kv_chat; end if;
end $$;

create or replace function kv_chat_send(p_to uuid, p_body text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_villages; b text := btrim(regexp_replace(coalesce(p_body, ''), E'[\\u0001-\\u0009\\u000B-\\u001F\\u200B-\\u200F\\u202A-\\u202E\\u2066-\\u2069]', '', 'g')); m kv_chat;
begin
  select * into t from kv_villages where id = p_to;
  if t.id is null or t.id = v.id then raise exception 'Vila não encontrada.'; end if;
  if t.status <> 'ativa' then raise exception 'Essa vila não existe mais.'; end if;
  if btrim(b, E' \n') = '' then raise exception 'Escreva uma mensagem.'; end if;
  if char_length(b) > 500 then raise exception 'A mensagem pode ter até 500 letras.'; end if;
  if exists (select 1 from kv_chat_blocks where village_id = v.id and blocked = t.id) then raise exception 'Você bloqueou essa vila. Desbloqueie para escrever.'; end if;
  if exists (select 1 from kv_chat_blocks where village_id = t.id and blocked = v.id) then raise exception 'Essa vila não está recebendo suas mensagens.'; end if;
  perform pg_advisory_xact_lock(hashtext('kv_chat' || v.id::text));
  if (select count(*) from kv_chat where from_id = v.id and at > now() - interval '20 seconds') >= 8 then raise exception 'Calma, Kage! Espere alguns segundos para mandar mais.'; end if;
  insert into kv_chat(from_id, to_id, body) values (v.id, t.id, b) returning * into m;
  update kv_chat set read_at = now() where from_id = t.id and to_id = v.id and read_at is null;   -- respondeu, então leu
  return jsonb_build_object('id', m.id, 'mine', true, 'body', m.body, 'at', m.at, 'read', false);
end $$;

-- abre uma conversa: últimas 40 mensagens (ou as 40 antes de p_before) e marca como lidas as que chegaram
create or replace function kv_chat_open(p_with uuid, p_before bigint default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); t kv_villages; r jsonb;
begin
  select * into t from kv_villages where id = p_with;
  if t.id is null or t.id = v.id then raise exception 'Vila não encontrada.'; end if;
  if p_before is null then update kv_chat set read_at = now() where from_id = t.id and to_id = v.id and read_at is null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'mine', m.from_id = v.id, 'body', m.body, 'at', m.at, 'read', m.read_at is not null) order by m.id), '[]') into r
    from (select * from kv_chat where least(from_id, to_id) = least(v.id, t.id) and greatest(from_id, to_id) = greatest(v.id, t.id) and (p_before is null or id < p_before) order by id desc limit 40) m;
  return jsonb_build_object('id', t.id, 'name', t.name, 'country', t.country, 'kage', kv_username(t.id), 'active', t.status = 'ativa',
    'avatar', (select c.image from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = t.owner),
    'blocked', exists (select 1 from kv_chat_blocks where village_id = v.id and blocked = t.id), 'messages', r);
end $$;

create or replace function kv_chat_list() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'country', t.country, 'kage', kv_username(t.id), 'active', t.status = 'ativa',
      'avatar', (select c.image from kv_profiles p join kv_characters c on c.id = p.char_id where p.owner = t.owner),
      'last', left(l.body, 90), 'at', l.at, 'mine', l.from_id = v.id,
      'unread', (select count(*) from kv_chat where from_id = t.id and to_id = v.id and read_at is null and not exists (select 1 from kv_chat_blocks where village_id = v.id and blocked = t.id))) order by l.id desc), '[]')
    from (select distinct on (o) * from (select case when from_id = v.id then to_id else from_id end o, c.* from kv_chat c where from_id = v.id or to_id = v.id) z order by o, id desc) l join kv_villages t on t.id = l.o);
end $$;

-- leitura leve e repetida: quantas não lidas e o que chegou depois de p_after
create or replace function kv_chat_news(p_after bigint default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  return (with n as (select c.* from kv_chat c where to_id = v.id and read_at is null and not exists (select 1 from kv_chat_blocks where village_id = v.id and blocked = c.from_id))
    select jsonb_build_object('unread', (select count(*) from n), 'last', coalesce((select max(id) from kv_chat where to_id = v.id), 0),
      'fresh', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'from', f.from_id, 'name', x.name, 'body', left(f.body, 90)) order by f.id), '[]')
        from (select * from n where p_after is not null and id > p_after order by id desc limit 5) f join kv_villages x on x.id = f.from_id)));
end $$;

create or replace function kv_chat_block(p_with uuid, p_on boolean) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village();
begin
  if p_with = v.id or not exists (select 1 from kv_villages where id = p_with) then raise exception 'Vila não encontrada.'; end if;
  if p_on then insert into kv_chat_blocks(village_id, blocked) values (v.id, p_with) on conflict do nothing;
  else delete from kv_chat_blocks where village_id = v.id and blocked = p_with; end if;
  return p_on;
end $$;
revoke all on function kv_chat_send(uuid, text), kv_chat_open(uuid, bigint), kv_chat_list(), kv_chat_news(bigint), kv_chat_block(uuid, boolean) from public, anon;
grant execute on function kv_chat_send(uuid, text), kv_chat_open(uuid, bigint), kv_chat_list(), kv_chat_news(bigint), kv_chat_block(uuid, boolean) to authenticated;
