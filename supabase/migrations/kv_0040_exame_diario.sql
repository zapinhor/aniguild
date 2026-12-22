-- Exame Chunin todos os dias às 22h de São Paulo. As quatro fases acontecem seguidas (22h00, 22h13, 22h41 e 23h04) e terminam às 23h24.
create or replace function kv_exam_next_at(p timestamptz) returns timestamptz language sql immutable set search_path = public as $$
  select case when t > p then t else ((p at time zone 'America/Sao_Paulo')::date + 1 + time '22:00') at time zone 'America/Sao_Paulo' end
  from (select ((p at time zone 'America/Sao_Paulo')::date + time '22:00') at time zone 'America/Sao_Paulo' t) z
$$;
revoke all on function kv_exam_next_at(timestamptz) from public, anon, authenticated;

create or replace function kv_exam_current() returns kv_exams language plpgsql set search_path = public as $$
declare e kv_exams; l kv_exams; w timestamptz;
begin
  select * into e from kv_exams where not resolved order by ends_at limit 1;
  if e.id is null then
    w := kv_exam_next_at(now());
    select * into l from kv_exams order by id desc limit 1;
    insert into kv_exams(starts, mins, ends_at) values (array[w, w + interval '13 minutes', w + interval '41 minutes', w + interval '64 minutes'], '{10,25,20,20}', w + interval '84 minutes') returning * into e;
    -- exame extraordinário: quem estava inscrito mas não pôde comparecer continua inscrito no próximo
    if l.extra then
      insert into kv_exam_teams(exam_id, team_id, village_id) select e.id, t.team_id, t.village_id from kv_exam_teams t join kv_teams g on g.id = t.team_id
        where t.exam_id = l.id and not exists (select 1 from kv_exam_ninjas n where n.exam_id = l.id and n.resident_id = any(g.member_ids)) on conflict do nothing;
    end if;
  end if;
  return e;
end $$;
revoke all on function kv_exam_current() from public, anon, authenticated;

-- o exame que já estava aberto passa para a próxima 22h, com os inscritos mantidos
do $$ declare w timestamptz := kv_exam_next_at(now()); n int; begin
  update kv_exams set starts = array[w, w + interval '13 minutes', w + interval '41 minutes', w + interval '64 minutes'], mins = '{10,25,20,20}', ends_at = w + interval '84 minutes'
    where not resolved and phase = 0 and starts[1] > now() and starts[1] > w;
  get diagnostics n = row_count;
  if n > 0 then insert into kv_log(village_id, kind, text) select id, 'exame', 'O Exame Chunin agora acontece todos os dias às 22h (horário de Brasília). Quem já estava inscrito continua inscrito no próximo.' from kv_villages where status = 'ativa'; end if;
end $$;
