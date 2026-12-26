-- Sorteio dos clãs entre os 5 países, a cada temporada, a partir da Temporada 1. Nada muda na Temporada 0: quem chama o sorteio é a virada, a do reset e a de 90 em 90 dias.
--   Cada país recebe o mesmo número de clãs de cada raridade. O que não divide por 5 vira clã nômade da temporada: aparece nos 5 países.
--   Os personagens do anime seguem o clã. Entre 60 sorteios vale o que melhor divide a força deles, para nenhum país concentrar os famosos.
--   Quem funda uma vila também tem o país sorteado, entre os que têm menos vilas.
set local lock_timeout = '4s';
create or replace function pg_temp.troca(p_fn regprocedure, p_de text, p_para text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); n int := (length(d) - length(replace(d, p_de, ''))) / length(p_de);
begin if n <> 1 then raise exception '%: esperava 1 trecho, achei %', p_fn, n; end if; execute replace(d, p_de, p_para); end $$;

create or replace function kv_clan_draw() returns void language plpgsql set search_path to 'public' as $$
declare pais text[] := array['fogo','vento','agua','terra','raio']; forca jsonb; livres int[]; m jsonb; melhor jsonb; nota numeric; menor numeric := 'infinity';
begin
  -- força de cada clã no anime: a soma dos níveis dos personagens dele
  select coalesce(jsonb_object_agg(clan_id, f), '{}') into forca from (select clan_id, sum(tier * tier) f from kv_characters where clan_id is not null and blocked is null group by 1) x;
  -- em cada raridade, a sobra da divisão por 5 é sorteada antes, sem olhar a força: são os nômades
  livres := array(select id from (select id, row_number() over w n, count(*) over (partition by grade, rarity > 0) t from kv_clans where not coalesce(custom, false) and grade < 5 window w as (partition by grade, rarity > 0 order by random())) x where n <= t % 5);
  for i in 1..60 loop
    -- o resto embaralha e vai um por país, em rodadas completas
    select jsonb_object_agg(id, pais[1 + n % 5]) into m from (select id, row_number() over w - 1 n from kv_clans where not coalesce(custom, false) and grade < 5 and id <> all(livres) window w as (partition by grade, rarity > 0 order by random())) x;
    select coalesce(variance(f), 0) into nota from (select p, coalesce(sum((forca->>e.key)::numeric), 0) f from unnest(pais) p left join jsonb_each_text(m) e on e.value = p group by p) y;
    if nota < menor then menor := nota; melhor := m; end if;
  end loop;
  update kv_clans set country = melhor->>(id::text) where not coalesce(custom, false) and country is distinct from melhor->>(id::text);
  perform kv_feed_add('temporada', 'Os clãs do anime foram sorteados entre os 5 países, com o mesmo número de cada raridade em cada um. Veja a divisão em Clãs, na aba Raridade.', null);
end $$;

-- o país de quem funda: sorteado entre os que têm menos vilas de jogadores. Um de cada vez, para a conta valer quando muita gente funda junto
create or replace function kv_land_draw() returns text language plpgsql set search_path to 'public' as $$
begin
  perform pg_advisory_xact_lock(hashtext('kv_land'));
  return (select p from unnest(array['fogo','vento','agua','terra','raio']) p where exists (select 1 from kv_regions where country = p and village_id is null and kind in ('campo', 'floresta', 'montanha'))
    order by (select count(*) from kv_villages where country = p and status = 'ativa' and not master), random() limit 1);
end $$;
revoke all on function kv_clan_draw(), kv_land_draw() from public, anon, authenticated;

select pg_temp.troca('kv_found(text,text,text,text,bigint,text)', $q$  select id into rid from kv_regions where country = p_country and kind = 'campo'$q$, $q$  if kv_cfg('temporada') >= 1 then p_country := kv_land_draw(); if p_country is null then raise exception 'O mundo está cheio. Tente de novo mais tarde.'; end if; end if;   -- desde a Temporada 1 o país é sorteado
  select id into rid from kv_regions where country = p_country and kind = 'campo'$q$);
select pg_temp.troca('kv_found(text,text,text,text,bigint,text)', $q$return jsonb_build_object('id', v);$q$, $q$if kv_cfg('temporada') >= 1 then update kv_clans set country = p_country where custom and founder_owner = auth.uid() and country is distinct from p_country; end if;   -- o clã criado por quem funda mora na vila nova
  return jsonb_build_object('id', v, 'country', p_country);$q$);
select pg_temp.troca('kv_season_reset()', $q$títulos e cosméticos para sempre.', null);$q$, $q$títulos e cosméticos para sempre.', null);
  perform kv_clan_draw();   -- os clãs do anime mudam de país a cada temporada$q$);
-- as próximas viradas também sorteiam. As vilas ficam onde estão. O número da temporada acompanha: sem isso a Árvore Divina e a Grande Guerra paravam na Temporada 1
select pg_temp.troca('kv_close_season()', $q$  insert into kv_seasons(ends_at) values (now() + interval '90 days');$q$, $q$  insert into kv_seasons(ends_at) values (now() + interval '90 days');
  update kv_config set value = (select max(id) from kv_seasons) where key = 'temporada';
  perform kv_clan_draw();$q$);
