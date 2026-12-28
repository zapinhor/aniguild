-- Matrícula na academia em lote: uma chamada só para todas as crianças escolhidas (antes era uma por morador).
create or replace function kv_enroll(p_ids bigint[]) returns int language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); n int; nomes text;
begin
  if coalesce(cardinality(p_ids), 0) = 0 or cardinality(p_ids) > 2000 then raise exception 'Escolha quem vai para a academia.'; end if;
  perform kv_process(v.id);
  with quem as (
    select r.id from kv_residents r where r.village_id = v.id and r.id = any(p_ids) and r.status = 'morador' and r.role = 'civil' and not r.is_kage
      and r.captive_from is null and r.loan_from is null and (r.busy_until is null or r.busy_until <= now())
      and kv_age(r.born_at) >= 12 and kv_age(r.born_at) < 30 order by r.id for update),
  foi as (update kv_residents r set role = 'ninja', job = null from quem q where r.id = q.id returning r.name, r.atk + r.def + r.chakra + r.speed + r.intel f)
  select count(*), string_agg(name, ', ' order by f desc, name) filter (where k <= 5) into n, nomes from (select name, f, row_number() over (order by f desc, name) k from foi) z;
  if n = 0 then raise exception 'Ninguém da lista pode entrar na academia agora.'; end if;
  perform kv_log_add(v.id, 'academia', format('Matrícula na academia: %s%s.', nomes, case when n > 5 then format(' e mais %s', n - 5) else '' end));
  return n;
end $$;
revoke all on function kv_enroll(bigint[]) from public, anon; grant execute on function kv_enroll(bigint[]) to authenticated;

-- Leitura leve: o preparo dos estudantes vai em uma lista curta (id e %), em vez da ficha inteira de cada um a cada leitura.
-- Só vale para a página nova, que avisa com a chave "p"; página aberta antes da troca continua recebendo como antes.
do $m$
declare d text := pg_get_functiondef('public.kv_state(jsonb)'::regprocedure); n text;
begin
  n := replace(d, $a$or r.is_kage or r.role = 'ninja' and r.rank < 0))$a$, $b$or r.is_kage or r.role = 'ninja' and r.rank < 0 and not coalesce(p_have ? 'p', false)))$b$);
  if n = d then raise exception 'kv_state: filtro dos moradores não encontrado'; end if; d := n;
  n := replace(d, $a$'now', now(), 'mods',$a$, $b$'now', now(), 'preps', case when seen is not null and p_have ? 'p' then (select jsonb_object_agg(r.id, kv_prep_in(r, sch, v.master)) from kv_residents r where r.village_id = v.id and r.status = 'morador' and r.role = 'ninja' and r.rank < 0) end, 'mods',$b$);
  if n = d then raise exception 'kv_state: começo do pacote não encontrado'; end if;
  execute n;
end $m$;
