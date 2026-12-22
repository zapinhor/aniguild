-- KageVillage: tirar guardas da prontidão; a pessoa volta para a profissão que tinha antes de virar guarda
alter table kv_residents add column if not exists guard_from text;   -- profissão de antes da guarda
create or replace function kv_guard_memory() returns trigger language plpgsql set search_path to 'public' as $$
begin
  -- a ida e a volta da estação da reserva ('extracao') não contam como troca de profissão
  if new.job = 'escolta' then if old.job is distinct from 'extracao' then new.guard_from := old.job; end if;
  elsif new.job is distinct from 'extracao' then new.guard_from := null; end if;
  return new;
end $$;
drop trigger if exists kv_guard_memory on kv_residents;
create trigger kv_guard_memory before update of job on kv_residents for each row when (old.job is distinct from new.job) execute function kv_guard_memory();
-- quem já é guarda: vale a profissão em que mais trabalhou
update kv_residents r set guard_from = (select k from jsonb_each_text(r.work) w(k, h) where k <> 'escolta' and kv_jobs() ? k order by h::numeric desc limit 1) where job = 'escolta' and guard_from is null;

create or replace function kv_guard_off(p_id bigint) returns text language plpgsql security definer set search_path to 'public' as $$
declare v kv_villages := kv_require_village(); r kv_residents; j text;
begin
  perform kv_process(v.id);
  select * into r from kv_residents where id = p_id and village_id = v.id and status = 'morador' and role = 'civil' and job = 'escolta' for update;
  if r.id is null then raise exception 'Essa pessoa não está de guarda.'; end if;
  if r.busy_until > now() then raise exception '% está na estrada. Tente quando voltar.', r.name; end if;
  j := r.guard_from;
  if j is not null and (not kv_jobs() ? j or kv_jobs()->j ? 'need' and kv_bld(v.id, kv_jobs()->j->>'need') = 0) then j := null; end if;
  update kv_residents set job = j where id = r.id; return j;
end $$;
revoke all on function kv_guard_memory() from public, anon, authenticated;
revoke all on function kv_guard_off(bigint) from public, anon, authenticated;
grant execute on function kv_guard_off(bigint) to authenticated;
