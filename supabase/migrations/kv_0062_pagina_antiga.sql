-- Páginas abertas antes da leitura leve pedem a vila inteira a cada tentativa. Com o servidor cheio o pedido estoura o tempo, é desfeito e volta: nunca termina e segura todo mundo.
-- Com pagina_antiga = 0 elas recebem na hora o aviso para recarregar. Voltar a aceitar: pagina_antiga = 1.
insert into kv_config(key, value, note) values ('pagina_antiga', 0, '1 = ainda responde às páginas abertas antes da leitura leve; 0 = pede para recarregar')
on conflict (key) do update set value = excluded.value, note = excluded.note;
do $mig$ declare d text := pg_get_functiondef('public.kv_state(jsonb)'::regprocedure); a text := E'\nbegin\n'; begin
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then raise exception 'começo de kv_state não encontrado'; end if;
  execute replace(d, a, a || E'  if p_have is null and kv_cfg(''pagina_antiga'') = 0 then raise exception ''O jogo foi atualizado. Recarregue a página.''; end if;\n');
end $mig$;
