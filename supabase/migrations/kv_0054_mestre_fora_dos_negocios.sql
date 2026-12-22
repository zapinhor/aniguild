-- KageVillage: a vila mestre fica fora dos Negócios (não aparece, não propõe, não anuncia, não compra); o resgate de prisioneiros continua, porque vem da guerra
do $do$ declare d text; f text; a text := 'perform kv_need_torre(v.id, 2, ''Negociar moradores'');'; begin
  foreach f in array array['public.kv_pact_propose(text, uuid, bigint[], bigint, numeric, integer)', 'public.kv_pact_buy(bigint)'] loop
    d := pg_get_functiondef(f::regprocedure);
    if position('vila mestre' in d) = 0 then
      if position(a in d) = 0 then raise exception '% mudou', f; end if;
      d := replace(d, a, a || ' if v.master then raise exception ''A vila mestre tem ryō infinito e não participa dos negócios.''; end if;');
      if f like '%propose%' then
        if position('where id = p_target and status = ''ativa'';' in d) = 0 then raise exception '% mudou', f; end if;
        d := replace(d, 'where id = p_target and status = ''ativa'';', 'where id = p_target and status = ''ativa'' and not master;');
      end if;
      execute d;
    end if;
  end loop;
  d := pg_get_functiondef('public.kv_negocios()'::regprocedure); a := 'where x.status = ''ativa'' and x.id <> v.id';
  if position('not x.master' in d) = 0 then
    if position(a in d) = 0 then raise exception 'kv_negocios mudou'; end if;
    execute replace(d, a, a || ' and not x.master');
  end if;
end $do$;
