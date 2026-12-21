-- Multiplicadores de produção da vila (os mesmos de kv_process), para a aba Recursos calcular a taxa de cada morador.
create or replace function kv_production() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v kv_villages := kv_require_village(); region_mult numeric := 1;
begin
  if v.alliance_id is not null then
    region_mult := 1 + least(0.2, 0.02 * (select count(*) from kv_regions where owner_alliance = v.alliance_id));
  end if;
  if kv_legend_bonus(v.id, 'producao') then region_mult := region_mult * 1.15; end if;
  return jsonb_build_object(
    'region_mult', region_mult,
    'approval_mult', case when v.approval < 40 then 0.9 else 1 end,
    'country_food', case v.country when 'fogo' then 1.1 when 'vento' then 0.8 when 'terra' then 0.9 else 1 end,
    'country_fish', case v.country when 'agua' then 1.1 else 1 end,
    'country_wood', case when v.country = 'agua' then 0.8 else 1 end,
    'country_mine', case v.country when 'terra' then 1.1 else 1 end,
    'farm', kv_bld(v.id, 'fazenda'), 'ferraria', kv_bld(v.id, 'ferraria'),
    'regional', kv_regional(v.country),
    'adult_age', kv_cfg('adult_age'), 'food_per_resident', kv_cfg('food_per_resident'), 'income_per_adult', kv_cfg('income_per_adult'),
    'alliance_bonus', region_mult);
end $$;
grant execute on function kv_production() to authenticated;
