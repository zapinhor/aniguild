-- Treino sannin: quem aprende o Modo Sábio (perfeito ou imperfeito) ganha uma segunda barra, de 0 a 100%, separada da patente.
-- Completa, a pessoa luta com a força da patente máxima (imperfeito: de jounin) mesmo que ainda seja genin, como Naruto.
-- Tempo do genin: 7 dias no perfeito e 10 dias e meio no imperfeito. Cada patente acima treina 15% mais rápido.
set local lock_timeout = '4s';

alter table kv_residents add column if not exists sage_form numeric;   -- nulo para quem não tem o Modo Sábio

-- % por dia
create or replace function kv_sage_rate(p_sage int, p_rank int) returns numeric language sql immutable set search_path to 'public' as $$
  select 100 / case p_sage when 2 then 7 else 10.5 end * (1 + 0.15 * least(4, greatest(0, coalesce(p_rank, 0)))) $$;
-- quanto cada atributo sobe do 0 ao 100%, antes do bônus do sangue
create or replace function kv_sage_gain(p_sage int) returns int language sql immutable set search_path to 'public' as $$ select case p_sage when 2 then 20 when 1 then 10 else 0 end $$;
-- a patente que vale na luta: a da pessoa ou a que o treino sannin já alcançou
create or replace function kv_rank_ef(r kv_residents) returns numeric language sql immutable set search_path to 'public' as $$
  select greatest(coalesce(r.rank, 0), case r.sage when 2 then 0.04 * coalesce(r.sage_form, 0) when 1 then 0.02 * coalesce(r.sage_form, 0) else coalesce(r.rank, 0) end) $$;

create or replace function kv_sage_train(p_v uuid, p_days numeric) returns void language plpgsql security definer set search_path to 'public' as $$
declare r kv_residents; n kv_residents; z kv_residents; m numeric; f numeric; t numeric; g int; tudo int; mv jsonb;
begin
  for r in select * from kv_residents where village_id = p_v and sage > 0 and coalesce(sage_form, 0) < 100 and status = 'morador' and role = 'ninja' and rank >= 0 order by id for update loop
    m := kv_ev_mult(r.clan_id, r.purity) + kv_eye_ev(r.olho);
    f := round(least(100, coalesce(r.sage_form, 0) + greatest(0, p_days) * kv_sage_rate(r.sage, r.rank)), 4);
    t := round(coalesce(r.trained, 0) + kv_sage_gain(r.sage) * m * (f - coalesce(r.sage_form, 0)) / 100, 6); g := floor(t + 0.001) - floor(coalesce(r.trained, 0) + 0.001);
    update kv_residents set sage_form = f, trained = t, atk = atk + g, def = def + g, chakra = chakra + g, speed = speed + g, intel = intel + g where id = r.id returning * into n;
    continue when f < 100;
    -- completou: a janela mostra só o que o treino sannin deu, do começo ao fim
    tudo := round(kv_sage_gain(r.sage) * m); z := n; z.sage_form := 0; z.atk := n.atk - tudo; z.def := n.def - tudo; z.chakra := n.chakra - tudo; z.speed := n.speed - tudo; z.intel := n.intel - tudo; z.trained := n.trained - tudo;
    mv := (select jsonb_agg(j->'n') from jsonb_array_elements(kv_kit(n)->'jutsus') j where not exists (select 1 from jsonb_array_elements(kv_kit(z)->'jutsus') k where k->>'n' = j->>'n'));
    insert into kv_evo(village_id, kind, title, auto, who) values (p_v, 'sannin', 'Treino sannin completo', false, jsonb_build_array(jsonb_build_object('id', n.id, 'n', n.name, 'a0', jsonb_build_array(z.atk, z.def, z.chakra, z.speed, z.intel), 'a1', jsonb_build_array(n.atk, n.def, n.chakra, n.speed, n.intel),
      'p0', round(kv_power(z)), 'p1', round(kv_power(n)), 't0', kv_teach(n), 't1', kv_teach(n), 'f0', round(n.form, 1), 'f1', round(n.form, 1), 'k0', n.rank, 'k1', n.rank, 'g0', kv_gene_pct(n.iv), 'g1', kv_gene_pct(n.iv), 'mv', mv, 'sg', n.sage)));
    perform kv_log_add(p_v, 'sabio', format('%s completou o treino sannin: %s Poder %s → %s.', n.name, case n.sage when 2 then 'o Modo Sábio perfeito chegou ao potencial máximo.' else 'o Modo Sábio imperfeito chegou ao limite dele.' end, round(kv_power(z)), round(kv_power(n))));
  end loop;
end $$;

do $mig$
declare t record; src text; n int;
begin
  for t in select * from (values
    ('kv_power', '(1 + 0.1 * r.rank)', '(1 + 0.1 * case when r.sage > 0 then kv_rank_ef(r) else r.rank end)'),
    ('kv_power', 'case r.sage when 2 then 1.35 when 1 then 1.15 else 1 end', 'case r.sage when 2 then 1.35 + 0.0025 * coalesce(r.sage_form, 0) when 1 then 1.15 + 0.0015 * coalesce(r.sage_form, 0) else 1 end'),
    ('kv_hp', '25 * greatest(0, coalesce(r.rank, 0))', '25 * greatest(0, coalesce(case when r.sage > 0 then kv_rank_ef(r) else r.rank end, 0))'),
    ('kv_kit', 'k int := greatest(0, least(2, r.rank));', 'k int := greatest(0, least(2, floor(kv_rank_ef(r))));'),
    ('kv_learn', 'select greatest(coalesce(r.rank, 0) + least(100, greatest(0, coalesce(r.form, 0))) / 100.0,', 'select greatest(coalesce(r.rank, 0) + least(100, greatest(0, coalesce(r.form, 0))) / 100.0, case r.sage when 2 then 0.05 * coalesce(r.sage_form, 0) when 1 then 0.03 * coalesce(r.sage_form, 0) end,'),
    ('kv_teams_train', '  update kv_villages set form_at = now() where id = v;', '  update kv_villages set form_at = now() where id = v;' || chr(10) || '  perform kv_sage_train(v, dias);'),
    -- de imperfeito para perfeito: o que já treinou vale metade na barra nova, que é maior
    ('kv_sage_apply', ' sage = greatest(sage, case res', ' sage_form = case when res = ''falhou'' then sage_form when res = ''perfeito'' and sage = 1 then coalesce(sage_form, 0) / 2 else coalesce(sage_form, 0) end, sage = greatest(sage, case res'),
    ('kv_sage_apply', '    if res = ''perfeito'' then perform kv_feed_add(', '    if res <> ''falhou'' then perform kv_evo_add(v, ''sabio'', case res when ''perfeito'' then ''Modo Sábio perfeito'' else ''Modo Sábio imperfeito'' end, jsonb_build_object(r.id::text, kv_base_of(r) || jsonb_build_object(''f'', round(r.form, 1), ''k'', r.rank)), false); end if;' || chr(10) || '    if res = ''perfeito'' then perform kv_feed_add(')
  ) z(f, a, b) loop
    select pg_get_functiondef(oid) into src from pg_proc where proname = t.f and pronamespace = 'public'::regnamespace;
    n := (length(src) - length(replace(src, t.a, ''))) / length(t.a);
    if n <> 1 then raise exception 'kv_0099: trecho de % apareceu % vezes', t.f, n; end if;
    execute replace(src, t.a, t.b);
  end loop;
end $mig$;

-- quem já tem o Modo Sábio continua com a mesma força e começa a barra do zero, só para somar
update kv_residents set sage_form = 0 where sage > 0 and sage_form is null;
insert into kv_log(village_id, kind, text) select r.village_id, 'sabio', format('Quem tem o Modo Sábio agora tem um treino próprio, separado da patente, para chegar ao potencial máximo: %s. Veja na ficha.', string_agg(r.name, ', ' order by r.id))
  from kv_residents r join kv_villages v on v.id = r.village_id and v.status = 'ativa' where r.sage > 0 and r.status = 'morador' group by r.village_id;

revoke all on function kv_sage_rate(int, int), kv_sage_gain(int), kv_rank_ef(kv_residents), kv_sage_train(uuid, numeric) from public, anon, authenticated;
