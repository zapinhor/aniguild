-- Exame Chunin geral e Prova Jounin externa só com vilas de jogadores: acabam as equipes e ninjas de NPC que completavam a disputa.
-- Com menos de 2 equipes (ou 2 chunins) prontos, a prova passa para a próxima data e as inscrições continuam valendo.
-- Sem NPC para completar, no máximo metade dos participantes é promovida, como já é nas provas internas.
do $do$
declare r record; src text; n int;
begin
  for r in select * from (values
    ('kv_exam_step', $a$  if ph = 1 then
    for t in select g.* from kv_exam_teams et$a$, $b$  if ph = 1 then
    select count(*) into n from kv_exam_teams et join kv_teams g on g.id = et.team_id where et.exam_id = e.id
      and (select count(*) from kv_residents z where z.id = any(g.member_ids) and z.village_id = g.village_id and z.status = 'morador' and z.role = 'ninja' and z.rank = 0 and (z.busy_until is null or z.busy_until <= now())) = 3;
    if n < 2 then
      at := kv_exam_next_at(now());
      update kv_exams set starts = array[at, at + interval '13 minutes', at + interval '41 minutes', at + interval '64 minutes'], mins = '{10,25,20,20}', ends_at = at + interval '84 minutes' where id = e.id;
      insert into kv_log(village_id, kind, text) select distinct village_id, 'exame', format('O Exame Chunin passou para %s: faltaram equipes prontas para a disputa. Sua inscrição continua valendo.', to_char(at at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24"h"')) from kv_exam_teams where exam_id = e.id;
      return;
    end if;
    for t in select g.* from kv_exam_teams et$b$),
    ('kv_exam_step', $a$    for i in 1 .. greatest(2, 8 - k) loop
      nt := vn[1 + ((i + e.id) % array_length(vn, 1))];
      for j in 1..3 loop
        s := case when random() < 0.6 then 'M' else 'F' end;
        insert into kv_exam_ninjas(exam_id, team_key, team, name, vname, sex, atk, def, chakra, intel, speed, charisma, pow, power)
        select e.id, k + i, 'Equipe ' || split_part(nt, ' ', 3) || case when i > array_length(vn, 1) then ' II' else '' end, (kv_first_names(s))[1 + floor(random() * array_length(kv_first_names(s), 1))::int], nt, s, z.qa, z.qd, z.qc, z.qi, z.qs, z.qh, z.qa * 2 + z.qd + z.qc + z.qs, z.qa * 2 + z.qd + z.qc + z.qs
        from (select 28 + floor(random() * 38)::int qa, 28 + floor(random() * 38)::int qd, 28 + floor(random() * 38)::int qc, 28 + floor(random() * 38)::int qi, 28 + floor(random() * 38)::int qs, 28 + floor(random() * 38)::int qh) z;
      end loop;
    end loop;
$a$, ''),
    ('kv_exam_step', $a$  vn text[] := array['Vila da Areia','Vila do Som','Vila da Grama','Vila da Chuva','Vila da Cachoeira','Vila da Névoa','Vila da Nuvem','Vila da Pedra'];
$a$, ''),
    ('kv_exam_apply', $a$order by place limit kv_cfg('exam_slots')::int)$a$, $b$order by place limit least(kv_cfg('exam_slots')::int, (select count(*) / 2 from kv_exam_ninjas where exam_id = e.id)))$b$),
    ('kv_jonin_ext_tick', $a$if cardinality(ids) = 0 then update kv_jonin_ext set starts_at = kv_jonin_ext_next(now()), warned = false where id = e.id; delete from kv_jonin_ext_in where exam_id = e.id; continue; end if;$a$,
      $b$if cardinality(ids) < 2 then
      update kv_jonin_ext set starts_at = kv_jonin_ext_next(now()), warned = false where id = e.id; delete from kv_jonin_ext_in where exam_id = e.id and not resident_id = any(ids);
      insert into kv_log(village_id, kind, text) select village_id, 'exame', format('A Prova Jounin externa passou para %s: faltaram chunins para a disputa. A inscrição de %s continua valendo.', to_char(kv_jonin_ext_next(now()) at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24"h"'), name) from kv_residents where id = any(ids);
      continue;
    end if;$b$),
    ('kv_jonin_ext_tick', $a$kv_duel_show(ids, kv_cfg('jonin_ext_min')::int, true, true)$a$, $b$kv_duel_show(ids, 0, true, true)$b$),
    ('kv_jonin_ext_tick', $a$set status = 1, starts_at = e.starts_at, ends_at = t, show = sh where$a$, $b$set status = 1, slots = least(slots, cardinality(ids) / 2), starts_at = e.starts_at, ends_at = t, show = sh where$b$)
  ) x(f, a, b) loop
    select pg_get_functiondef(p.oid) into strict src from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.f;
    n := (length(src) - length(replace(src, r.a, ''))) / length(r.a);
    if n <> 1 then raise exception '%: trecho aparece % vezes: %', r.f, n, left(r.a, 80); end if;
    execute replace(src, r.a, r.b);
  end loop;
end $do$;
delete from kv_config where key = 'jonin_ext_min';
