-- Lutas mais equilibradas: o poder dá vantagem, mas não garante. Vale para o Exame Chunin, a Prova Jounin (e o exame interno), os eventos de lendários e as bestas com cauda.
-- Chance de A vencer B: 50% iguais · 58% com 1,2× · 67% com 1,5× · 76% com 2× · 87% com 3× · nunca mais de 90%.
create or replace function kv_win_chance(a numeric, b numeric) returns numeric language sql immutable set search_path = public as $$
  select least(0.9, greatest(0.1, 1 / (1 + power(greatest(1, b) / greatest(1, a), 1.7)))) $$;
-- quão apertada foi a luta (1 = no limite): zebra sempre termina com o vencedor quase sem forças
create or replace function kv_fight_ratio(p_win numeric, p_lose numeric) returns numeric language sql volatile set search_path = public as $$
  select case when p_win >= p_lose then least(0.97, greatest(0.1, p_lose / greatest(1, p_win) * (0.85 + random() * 0.3))) else 0.86 + random() * 0.11 end $$;
revoke all on function kv_win_chance(numeric, numeric), kv_fight_ratio(numeric, numeric) from public, anon, authenticated;

do $do$
declare p record; d text; begin
  for p in select * from (values
    -- floresta: equipe contra equipe
    ('kv_exam_step', 1, $q$(1 + avg(intel) / 400.0) * (0.75 + random() * 0.5), max($q$, $q$(1 + avg(intel) / 400.0), max($q$, 2),
    ('kv_exam_step', 2, $q$if sb > sa and b is not null then$q$, $q$if b is not null and random() < kv_win_chance(sb, sa) then$q$, 1),
    ('kv_exam_step', 3, $q$ok := b is not null or sa >= sb;$q$, $q$ok := b is not null or random() < kv_win_chance(sa, sb);$q$, 1),
    -- preliminares e torneio
    ('kv_exam_step', 4, $q$pa := x.pow * (0.75 + random() * 0.5) + x.intel * 0.5; pb := y.pow * (0.75 + random() * 0.5) + y.intel * 0.5;$q$, $q$pa := x.pow + x.intel * 0.5; pb := y.pow + y.intel * 0.5;$q$, 1),
    ('kv_exam_step', 5, $q$if pa >= pb then w := x; l := y; ratio := pb / greatest(1, pa); else w := y; l := x; ratio := pa / greatest(1, pb); end if;$q$, $q$if random() < kv_win_chance(pa, pb) then w := x; l := y; ratio := kv_fight_ratio(pa, pb); else w := y; l := x; ratio := kv_fight_ratio(pb, pa); end if;$q$, 1),
    -- Prova Jounin e Exame Chunin interno
    ('kv_jonin_start', 6, $q$pa := f[a].pow * (0.75 + random() * 0.5); pb := f[b].pow * (0.75 + random() * 0.5); w := case when pa >= pb then a else b end;$q$, $q$pa := f[a].pow; pb := f[b].pow; w := case when random() < kv_win_chance(pa, pb) then a else b end;$q$, 1),
    ('kv_jonin_start', 7, $q$ra := least(pa, pb) / greatest(1, greatest(pa, pb));$q$, $q$ra := case when w = a then kv_fight_ratio(pa, pb) else kv_fight_ratio(pb, pa) end;$q$, 1),
    -- bestas: cada dupla tem um dia melhor ou pior no ataque em grupo; no 2º ato vale a chance
    ('kv_beast_fight', 8, $q$pows numeric[] := '{}';$q$, $q$pows numeric[] := '{}'; frm numeric[] := '{}';$q$, 1),
    ('kv_beast_fight', 9, $q$pows := pows || x.pow;$q$, $q$pows := pows || x.pow; frm := frm || (power(x.pow, 0.7) * (0.65 + random() * 0.7))::numeric;$q$, 1),
    ('kv_beast_fight', 10, $q$d := pows[i] * (0.6 + random() * 0.8);$q$, $q$d := frm[i] * (0.6 + random() * 0.8);$q$, 1),
    ('kv_beast_fight', 11, $q$pa := pows[a] * (0.8 + random() * 0.4) + (ka.chakra + ka.intel) * 0.6; pb := pows[b] * (0.8 + random() * 0.4) + (kb.chakra + kb.intel) * 0.6;$q$, $q$pa := pows[a] + (ka.chakra + ka.intel) * 0.6; pb := pows[b] + (kb.chakra + kb.intel) * 0.6;$q$, 1),
    ('kv_beast_fight', 12, $q$w := case when pa >= pb then a else b end;$q$, $q$w := case when random() < kv_win_chance(pa, pb) then a else b end;$q$, 1),
    ('kv_beast_fight', 13, $q$least(pa, pb) / greatest(1, greatest(pa, pb)), len$q$, $q$case when w = a then kv_fight_ratio(pa, pb) else kv_fight_ratio(pb, pa) end, len$q$, 1),
    -- lendários (duelo, cura e comboio): sorteio com peso pela força; com duas vilas dá a mesma chance de kv_win_chance
    ('kv_resolve_events', 14, $q$order by en.score * (0.85 + random() * 0.3) desc limit 1;$q$, $q$order by -ln(1 - random()) / power(greatest(en.score, (select max(z.score) from kv_event_entries z where z.event_id = e.id) / 3.64), 1.7) limit 1;$q$, 1)
  ) t(fn, o, de, para, n) order by o loop
    select pg_get_functiondef(oid) into d from pg_proc where proname = p.fn and pronamespace = 'public'::regnamespace;
    if position(p.para in d) > 0 then continue; end if;
    if (length(d) - length(replace(d, p.de, ''))) / length(p.de) <> p.n then raise exception '% (%): trecho não encontrado', p.fn, p.o; end if;
    execute replace(d, p.de, p.para);
  end loop;
end $do$;
