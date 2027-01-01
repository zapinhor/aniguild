-- Personalização grátis do Perfil: itens que qualquer conta usa, sem passe nem apoio. A lista é a mesma de lib/gratis.ts.
create or replace function kv_gratis() returns text[] language sql immutable set search_path to 'public' as $$ select '{cor:brasa,cor:raposa,cor:relampago,cor:folha,cor:chakra,cor:veneno,cor:cerejeira,cor:aco,borda:madeira,borda:corda,borda:bandana,borda:shuriken,borda:explosiva,borda:ramos,aura:azul,aura:verde,aura:vermelho,aura:dourado,foto:pb,foto:antiga,foto:nanquim,fundo:mata,fundo:dunas,fundo:ondas,fundo:picos,fundo:rochas,fundo:papel,titulo:aprendiz,titulo:vontade,titulo:ramen,titulo:estrategia,titulo:familia,titulo:paz,titulo:treino,titulo:comercio,moldura:ferro,moldura:corda,moldura:madeira,moldura:ondas}'::text[] $$;
revoke all on function kv_gratis() from public, anon, authenticated;

-- o que é grátis conta como da pessoa em todo lugar que confere o guarda-roupa (usar no Perfil, título no cartão de visitas)
create or replace function kv_own(p_code text) returns boolean language sql stable security definer set search_path to 'public' as $$ select p_code = any (kv_gratis()) or exists (select 1 from kv_wardrobe where owner = auth.uid() and code = p_code) $$;

-- lugar novo: nc, a cor do nome da vila
create or replace function kv_wear(p_slot text, p_code text default null, p_clan integer default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare pre text := '{"nc":"cor","ti":"titulo","ml":"moldura","fx":"fx","bo":"borda","au":"aura","fo":"foto","fu":"fundo","ce":"cena","mo":"monte","c":"fx","k":"fx"}'::jsonb->>p_slot; d jsonb; x text := split_part(p_code, ':', 2);
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if pre is null then raise exception 'Cosmético inválido.'; end if;
  if p_code is not null and (split_part(p_code, ':', 1) <> pre or not kv_own(p_code)) then raise exception 'Você ainda não tem esse cosmético.'; end if;
  if p_slot in ('c', 'k') then
    update kv_clans set fx = nullif((coalesce(fx, '{}') - p_slot) || case when p_code is null then '{}'::jsonb else jsonb_build_object(p_slot, x) end, '{}') where id = p_clan and custom and founder_owner = auth.uid() returning coalesce(fx, '{}') into d;
    if not found then raise exception 'Só quem criou o clã muda a logo dele.'; end if;
    return d;
  end if;
  -- título, moldura e fundo de ranking e do passe ocupam o mesmo lugar: um troca o outro
  insert into kv_cos(owner, data) values (auth.uid(), case when p_code is null then '{}'::jsonb else jsonb_build_object(p_slot, x) end)
    on conflict (owner) do update set data = (kv_cos.data - p_slot - case when p_code is null then '' else coalesce('{"ti":"t","ml":"m","fu":"f"}'::jsonb->>p_slot, '') end) || excluded.data returning data into d;
  return d;
end $$;
