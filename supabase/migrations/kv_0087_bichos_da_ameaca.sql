-- Ameaça do país: só bichos do anime, 3 por país em rodízio (saem piratas e bandos); a lista dos outros países passa a dizer qual bicho é, para mostrar a foto.
set local lock_timeout = '4s';
create or replace function kv_threat_def(p_country text, n int) returns jsonb language sql immutable set search_path to 'public' as $$
  select (case p_country
    when 'fogo' then '[{"code":"aranha","name":"Aranha Gigante da Floresta","story":"Kyodaigumo teceu teias do tamanho de casas e prende quem passa pelas estradas do País do Fogo."},{"code":"cobras","name":"Três Cobras da Floresta da Morte","story":"Três cobras gigantes saíram da floresta juntas e derrubam muros e plantações por onde passam."},{"code":"camaleao","name":"Camaleão Invisível","story":"Um camaleão com rabo de cobra some na mata e engole carroças inteiras sem ninguém ver."}]'
    when 'agua' then '[{"code":"serpente","name":"Serpente do Mar de Névoa","story":"Uma serpente marinha afunda os barcos de pesca e ninguém mais atravessa os canais."},{"code":"lula","name":"Lula Gigante das Profundezas","story":"Uma lula do tamanho de uma ilha abraça os navios e arrasta tudo para o fundo."},{"code":"marlim","name":"Marlim Lança do Mar","story":"Um marlim colossal fura o casco dos barcos com o bico e fechou as rotas de sal."}]'
    when 'terra' then '[{"code":"golem","name":"Golem do Desfiladeiro","story":"Um golem de pedra antigo acordou e esmaga as caravanas nas montanhas."},{"code":"rinoceronte","name":"Rinoceronte Quebra-muralha","story":"Um rinoceronte gigante atravessa muralhas e pedreiras como se fossem papel."},{"code":"panda","name":"Panda de Pedra","story":"Um panda enorme de pele dura como rocha tomou a entrada das minas e não deixa ninguém passar."}]'
    when 'raio' then '[{"code":"ave","name":"Águia do Trovão","story":"Uma águia enorme fez ninho nos picos e traz uma tempestade a cada voo."},{"code":"garuda","name":"Garuda, o Falcão dos Picos","story":"Um falcão gigante caça nas passagens da serra e carrega bois e carroças pelo ar."},{"code":"planador","name":"Asa Branca do Penhasco","story":"Uma ave de asas imensas mergulha dos penhascos e derruba as pontes de corda."}]'
    else '[{"code":"lacraia","name":"Lacraia das Dunas","story":"Uma lacraia gigante cava sob as rotas e engole caravanas inteiras."},{"code":"tartaruga","name":"Tartaruga-leão do Cânion","story":"Uma tartaruga com juba de leão e casco de espinhos fechou o único caminho entre os oásis."},{"code":"baku","name":"Baku, o Engolidor de Vento","story":"Baku suga o vento do deserto e puxa para a boca tudo o que estiver no caminho."}]' end)::jsonb -> (n % 3) $$;

do $do$
declare p record; d text;
begin
  for p in select * from (values ('kv_threat', $a$jsonb_build_object('country', o.country, 'name', o.name,$a$, $b$jsonb_build_object('country', o.country, 'code', o.code, 'name', o.name,$b$)) z(f, a, b) loop
    select pg_get_functiondef(q.oid) into strict d from pg_proc q where q.proname = p.f and q.pronamespace = 'public'::regnamespace;
    if (length(d) - length(replace(d, p.a, ''))) / length(p.a) <> 1 then raise exception '% mudou: %', p.f, left(p.a, 60); end if;
    execute replace(d, p.a, p.b);
  end loop;
end $do$;

-- quem está em luta agora e não tem foto vira o bicho do país, com a mesma vida, o mesmo prazo e os mesmos pontos
update kv_threats t set code = z.d->>'code', name = z.d->>'name', story = z.d->>'story' from (select id, kv_threat_def(country, 0) d from kv_threats where status = 0 and code in ('javali', 'bando', 'piratas', 'escorpiao')) z where z.id = t.id;
