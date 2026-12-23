-- Casados podem ser contratados e trocados (o casamento acaba) e o Kage pode separar um casal da vila.
alter table kv_residents add column if not exists pregnant_by bigint;

-- acaba um casamento: devolve o nome do ex, ou nulo se a pessoa não tinha cônjuge vivo
create or replace function kv_unwed(p_id bigint) returns text language plpgsql set search_path to 'public' as $$
declare r kv_residents; s kv_residents; q record;
begin
  select * into r from kv_residents where id = p_id;
  select * into s from kv_residents where id = r.spouse_id and status = 'morador';
  if s.id is null then return null; end if;
  -- a gravidez continua, com o mesmo pai
  update kv_residents set pregnant_by = coalesce(pregnant_by, spouse_id) where id in (r.id, s.id) and sex = 'F' and pregnant_until is not null;
  -- a tristeza desfaz a alegria do casamento: casar e separar não rende felicidade
  update kv_residents set spouse_id = null, mood = mood - 10 where id in (r.id, s.id);
  for q in update kv_pacts set status = 'cancelada', done_at = now() where status = 'aberta' and kind = 'casal' and res_ids && array[r.id, s.id] returning by_village, held loop perform kv_give(q.by_village, 'ryo', q.held); end loop;
  return s.name;
end $$;

create or replace function kv_separate(p_a bigint, p_b bigint) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); a kv_residents; b kv_residents;
begin
  perform kv_process(v.id);
  perform 1 from kv_residents where id in (p_a, p_b) order by id for update;
  select * into a from kv_residents where id = p_a and village_id = v.id and status = 'morador';
  select * into b from kv_residents where id = p_b and village_id = v.id and status = 'morador';
  if a.id is null or b.id is null then raise exception 'Morador não encontrado.'; end if;
  if a.spouse_id is distinct from b.id then raise exception '% e % não são casados.', a.name, b.name; end if;
  if coalesce(a.loan_from, b.loan_from) is not null then raise exception 'Quem está emprestado não pode se separar aqui: a decisão é da vila de origem.'; end if;
  if a.captive_until > now() or b.captive_until > now() then raise exception 'Prisioneiros não podem ser separados.'; end if;
  perform kv_unwed(a.id);
  if a.clan_id = b.clan_id then update kv_residents set mood = mood - 5 where village_id = v.id and status = 'morador' and clan_id = a.clan_id; end if;
  perform kv_log_add(v.id, 'casamento', format('%s e %s se separaram.', a.name, b.name));
  return 'ok';
end $$;

-- ajustes pontuais em funções grandes, com conferência de que o trecho existe uma única vez
do $$
declare x record; d text;
begin
  for x in select * from (values
    ('kv_pact_check', $a$
    elsif exists (select 1 from kv_residents s where s.id = r.spouse_id and s.status = 'morador') then raise exception '% tem casamento e não sai sem a família.', r.name; end if;$a$, $b$
    end if;$b$),
    ('kv_pact_run', $a$names text; c text;$a$, $b$names text; ex text; ex2 text; c text;$b$),
    ('kv_pact_run', $a$    perform kv_pact_move(r.id, bv.id); perform kv_pact_move(o.id, sv.id);$a$, $b$    ex := kv_unwed(r.id); ex2 := kv_unwed(o.id);
    if ex is not null then perform kv_log_add(sv.id, 'casamento', format('%s foi morar em %s e o casamento com %s acabou.', r.name, bv.name, ex)); end if;
    if ex2 is not null then perform kv_log_add(bv.id, 'casamento', format('%s foi morar em %s e o casamento com %s acabou.', o.name, sv.name, ex2)); end if;
    perform kv_pact_move(r.id, bv.id); perform kv_pact_move(o.id, sv.id);$b$),
    ('kv_pact_run', $a$    perform kv_pact_move(r.id, bv.id); update kv_residents set arrived_at = now(), mood = mood + 10 where id = r.id;$a$, $b$    ex := kv_unwed(r.id);
    if ex is not null then perform kv_log_add(sv.id, 'casamento', format('%s foi morar em %s e o casamento com %s acabou.', r.name, bv.name, ex)); end if;
    perform kv_pact_move(r.id, bv.id); update kv_residents set arrived_at = now(), mood = mood + 10 where id = r.id;$b$),
    ('kv_will', $a$f.id in (r.father_id, r.mother_id)$a$, $b$f.id in (r.father_id, r.mother_id, r.spouse_id)$b$),
    ('kv_card', $a$'spouse_id', r.spouse_id,$a$, $b$'spouse_id', r.spouse_id, 'mate', (select m.name from kv_residents m where m.id = r.spouse_id and m.status = 'morador'),$b$),
    ('kv_birth', $a$where id = mom.spouse_id;$a$, $b$where id = coalesce(mom.pregnant_by, mom.spouse_id);$b$),
    ('kv_birth', $a$pregnant_until = null where id = mom.id$a$, $b$pregnant_until = null, pregnant_by = null where id = mom.id$b$),
    ('kv_resolve_attack', $a$spouse_id = null, defender = false, busy_until = null, pregnant_until = null,$a$, $b$spouse_id = null, defender = false, busy_until = null, pregnant_until = null, pregnant_by = null,$b$)
  ) t(f, a, b) loop
    select pg_get_functiondef(oid) into strict d from pg_proc where proname = x.f and pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, x.a, ''))) / length(x.a) <> 1 then raise exception 'Trecho não encontrado uma única vez em %', x.f; end if;
    execute replace(d, x.a, x.b);
  end loop;
end $$;

revoke all on function kv_unwed(bigint) from public, anon, authenticated;
revoke all on function kv_separate(bigint, bigint) from public, anon, authenticated;
grant execute on function kv_separate(bigint, bigint) to authenticated;
