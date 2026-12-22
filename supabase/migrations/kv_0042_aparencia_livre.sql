-- Aparência do Kage com mais peças e qualquer cor RGB. O formato antigo (com "corte") continua valendo para quem já salvou. Listas iguais às de lib/kage.ts.
create or replace function kv_kage_look(p_look jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); k text; n jsonb := '{}'; opts jsonb;
  antigo jsonb := '{"pele":["clara","dourada","morena","castanha","escura"],"corte":["curto","espetado","longo","rabo","chanel","cacheado"],"cabelo":["nanquim","castanho","cobre","prata","azul","musgo"],"roupa":["manto-1","manto-2","manto-3","manto-4","armadura-1","armadura-2","armadura-3","armadura-4","quimono-1","quimono-2","quimono-3","quimono-4"],"olhar":["firme","calmo","vivo"],"iris":["castanho","ambar","azul","verde","violeta"],"boca":["serio","meio-sorriso","sorriso","grito"],"chapeu":["vermelho","azul","verde","ocre","turquesa","sem"]}';
  novo jsonb := '{"frente":["curto","espetado","longo","rabo","chanel","cacheado","lado","caido","espinhos","topete","ondas","hime","moicano","raspado","careca"],"tras":["nenhum","longo","medio","chanel","espigado","rabo","marias","coques","coque-alto","tranca","cacheado"],"sobr":["firme","calmo","vivo","grossa","fina","triste","raio","nenhuma"],"olhos":["firme","calmo","vivo","cansado","raposa","fechado"],"padrao":["normal","sharingan","mangekyou","rinnegan","byakugan","gato","sapo"],"boca":["serio","meio-sorriso","sorriso","grito","dentes","presa","triste","bico","palito"],"roupa":["manto","armadura","quimono","colete","capa","haori","general","pelo","cachecol","gola","monge"],"chapeu":["kage","palha","bandana","capuz","coroa","diadema","sem"],"rosto":["nenhum","bigodes","listras","presas","guerra","losango","selo","cicatriz","cicatriz-x","cicatriz-nariz","olheiras","sardas"],"barba":["nenhuma","curta","cavanhaque","bigode","cheia","longa"],"acess":["nenhum","mascara","oculos","escuros","tapa-olho","bandagem","curativo","raposa"],"brinco":["nenhum","argola","gota","longo"]}';
begin
  if p_look is null or jsonb_typeof(p_look) = 'null' then n := null;
  elsif jsonb_typeof(p_look) <> 'object' then raise exception 'Aparência inválida.';
  else
    opts := case when p_look ? 'corte' then antigo else novo end;
    for k in select jsonb_object_keys(opts) loop
      if p_look ->> k is null or not (opts -> k) ? (p_look ->> k) then raise exception 'Aparência inválida: %.', k; end if;
      n := n || jsonb_build_object(k, p_look ->> k);
    end loop;
    if not p_look ? 'corte' then
      foreach k in array '{fundo,pele,cabelo,cabelo2,sobr1,iris,iris2,roupa1,roupa2,chapeu1,chapeu2,rosto1,barba1,acess1,acess2,brinco1}'::text[] loop
        if coalesce(p_look ->> k, '') !~ '^#[0-9a-f]{6}$' then raise exception 'Cor inválida: %.', k; end if;
        n := n || jsonb_build_object(k, p_look ->> k);
      end loop;
    end if;
  end if;
  update kv_residents set look = n where village_id = v.id and is_kage and status = 'morador';
  if not found then raise exception 'A vila está sem Kage.'; end if;
  return n;
end $$;
revoke all on function kv_kage_look(jsonb) from public, anon;
grant execute on function kv_kage_look(jsonb) to authenticated;
