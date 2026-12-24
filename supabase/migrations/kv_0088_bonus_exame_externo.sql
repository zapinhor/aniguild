-- Exames externos (Chunin entre vilas e Prova Jounin externa): quem se gradua melhora na hora os genes (IV) e o treino (EV). Nos internos, não.
set local lock_timeout = '4s';
insert into kv_config(key, value) values ('ext_boost_chunin', 3), ('ext_boost_jonin', 4) on conflict (key) do nothing;

-- p_ids na ordem do quadro: o 1º ganha +2, o 2º e o 3º ganham +1 além da base. Cada ponto vale +1 em cada um dos 7 genes (até 31) e +1 de treino em cada atributo.
-- só vale para quem subiu de patente nesta prova (p_before é o retrato de antes).
create or replace function kv_exam_boost(p_ids bigint[], p_base int, p_before jsonb) returns void language sql security definer set search_path to 'public' as $$
  update kv_residents r set iv = z.v, trained = r.trained + z.b, charisma = r.charisma + z.v[7] / 3 - r.iv[7] / 3,
    atk = greatest(r.atk + z.v[2] / 3 - r.iv[2] / 3, least(z.cap + z.v[2] / 3, r.atk + z.v[2] / 3 - r.iv[2] / 3 + z.b)), def = greatest(r.def + z.v[3] / 3 - r.iv[3] / 3, least(z.cap + z.v[3] / 3, r.def + z.v[3] / 3 - r.iv[3] / 3 + z.b)),
    chakra = greatest(r.chakra + z.v[4] / 3 - r.iv[4] / 3, least(z.cap + z.v[4] / 3, r.chakra + z.v[4] / 3 - r.iv[4] / 3 + z.b)), intel = greatest(r.intel + z.v[5] / 3 - r.iv[5] / 3, least(z.cap + z.v[5] / 3, r.intel + z.v[5] / 3 - r.iv[5] / 3 + z.b)),
    speed = greatest(r.speed + z.v[6] / 3 - r.iv[6] / 3, least(z.cap + z.v[6] / 3, r.speed + z.v[6] / 3 - r.iv[6] / 3 + z.b))
  from (select q.id, n.b, kv_rank_cap(q.purity, q.rank) cap, (select array_agg(least(31, g + n.b) order by o) from unnest(q.iv) with ordinality u(g, o)) v
    from unnest(p_ids) with ordinality i(id, pos) join kv_residents q on q.id = i.id and q.status = 'morador' and q.rank > (p_before->(q.id::text)->>'k')::int, lateral (select p_base + case when i.pos = 1 then 2 when i.pos <= 3 then 1 else 0 end b) n) z
  where r.id = z.id $$;

create or replace function kv_exam_boost_log(p_v uuid, p_ids bigint[], p_before jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare t text;
begin
  select string_agg(format('%s (genes de %s%% para %s%%, treino +%s)', r.name, p_before->(r.id::text)->>'g', kv_gene_pct(r.iv), round(r.trained - (p_before->(r.id::text)->>'e')::numeric)), ', ' order by array_position(p_ids, r.id)) into t
    from kv_residents r where r.id = any(p_ids) and r.village_id = p_v and r.status = 'morador' and r.trained > (p_before->(r.id::text)->>'e')::numeric;
  if t is not null then perform kv_log_add(p_v, 'exame', 'Bônus do exame externo: ' || t || '.'); end if;
end $$;
revoke all on function kv_exam_boost(bigint[], int, jsonb), kv_exam_boost_log(uuid, bigint[], jsonb) from public, anon, authenticated;

do $do$
declare p record; d text;
begin
  for p in select * from (values
    ('kv_snap', $a$'k', r.rank)$a$, $b$'k', r.rank, 'g', kv_gene_pct(r.iv), 'e', r.trained)$b$),
    ('kv_evo_add', $a$'k1', r.rank,$a$, $b$'k1', r.rank, 'g0', b.v->'g', 'g1', kv_gene_pct(r.iv), 'e0', b.v->'e', 'e1', r.trained,$b$),
    ('kv_exam_apply', $a$wh text; antes jsonb;$a$, $b$wh text; antes jsonb; w bigint[];$b$),
    ('kv_exam_apply', $a$promoted and resident_id is not null), 5);$a$, $b$promoted and resident_id is not null), 5);
  w := array(select resident_id from kv_exam_ninjas where exam_id = e.id and promoted and resident_id is not null order by place); perform kv_exam_boost(w, kv_cfg('ext_boost_chunin')::int, antes);$b$),
    ('kv_exam_apply', $a$case when vil.n = 1 then 'virou' else 'viraram' end, 20 * vil.n));$a$, $b$case when vil.n = 1 then 'virou' else 'viraram' end, 20 * vil.n));
    perform kv_exam_boost_log(vil.village_id, w, antes);$b$),
    ('kv_jonin_ext_tick', $a$perform kv_score_gain(e.show->'n', w, 6);$a$, $b$perform kv_score_gain(e.show->'n', w, 6); perform kv_exam_boost(w, kv_cfg('ext_boost_jonin')::int, antes);$b$),
    ('kv_jonin_ext_tick', $a$where id = r.village_id; end if;$a$, $b$where id = r.village_id; perform kv_exam_boost_log(r.village_id, w, antes); end if;$b$),
    ('kv_jonin_ext_tick', $a$'Você ainda não inscreveu nenhum chunin!'$a$, $b$'Você ainda não inscreveu nenhum chunin! Quem passa melhora os genes e o treino.'$b$),
    ('kv_push_tick', $a$'Você ainda não inscreveu nenhuma equipe!'$a$, $b$'Você ainda não inscreveu nenhuma equipe! Quem passa melhora os genes e o treino.'$b$)) z(f, a, b) loop
    select pg_get_functiondef(q.oid) into strict d from pg_proc q where q.proname = p.f and q.pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, p.a, ''))) / length(p.a) <> 1 then raise exception '% mudou: %', p.f, left(p.a, 60); end if;
    execute replace(d, p.a, p.b);
  end loop;
end $do$;
select kv_feed_add('exame', 'Novidade nos exames externos: quem vira chunin ou jounin contra as outras vilas agora melhora na hora os genes e o treino. Nos exames internos esse bônus não existe.');
