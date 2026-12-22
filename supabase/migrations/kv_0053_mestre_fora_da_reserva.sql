-- KageVillage: a vila mestre tem ryō infinito e fica fora da Reserva natural (não aparece, não aluga e não anuncia)
do $do$ declare d text; f text; a text; begin
  foreach f in array array['public.kv_lease_offer(uuid, numeric, integer)', 'public.kv_lease_take(bigint)'] loop
    d := pg_get_functiondef(f::regprocedure); a := 'perform kv_need_torre(v.id, 2, ''A reserva natural'');';
    if position('vila mestre' in d) = 0 then
      if position(a in d) = 0 then raise exception '% mudou', f; end if;
      d := replace(d, a, a || ' if v.master then raise exception ''A vila mestre tem ryō infinito e não participa da reserva natural.''; end if;');
      execute replace(d, 'where id = p_target and status = ''ativa'' and id <> v.id;', 'where id = p_target and status = ''ativa'' and id <> v.id and not master;');
    end if;
  end loop;
  d := pg_get_functiondef('public.kv_reserva()'::regprocedure); a := 'where x.status = ''ativa'' and x.id <> v.id';
  if position('not x.master' in d) = 0 then
    if position(a in d) = 0 then raise exception 'kv_reserva mudou'; end if;
    execute replace(d, a, a || ' and not x.master');
  end if;
  -- o cartão da vila no mapa só mostra o atalho da reserva quando ela participa
  d := pg_get_functiondef('public.kv_visit(uuid)'::regprocedure); a := '''prestige'', x.prestige,';
  if position('''reserva''' in d) = 0 then
    if position(a in d) = 0 then raise exception 'kv_visit mudou'; end if;
    execute replace(d, a, '''reserva'', not x.master, ' || a);
  end if;
end $do$;
