-- O aviso do chat agora vai direto de um jogador para o outro (canal de transmissão), sem passar pelo banco.
-- Com a tabela publicada, o Realtime relia todas as gravações do jogo sem parar só para achar mensagens novas.
do $$ begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'kv_chat') then
    alter publication supabase_realtime drop table kv_chat; end if;
end $$;
