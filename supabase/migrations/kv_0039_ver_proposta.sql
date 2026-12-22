-- Ficha da proposta de casamento entre vilas: quem são os dois noivos, de que vila e o parentesco. Só as duas vilas envolvidas podem ver.
create or replace function kv_proposal_view(p_id bigint) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid; p kv_proposals; r jsonb;
begin
  select id into me from kv_villages where owner = auth.uid() and status = 'ativa';
  select * into p from kv_proposals where id = p_id and me in (from_village, to_village) and status = 'aberta';
  if p.id is null then raise exception 'Proposta não encontrada.'; end if;
  select jsonb_object_agg(case when x.id = p.my_resident then 'a' else 'b' end, jsonb_build_object(
      'id', x.id, 'name', x.name, 'sex', x.sex, 'age', floor(kv_age(x.born_at)), 'role', x.role, 'job', x.job, 'rank', x.rank, 'medic', x.medic, 'anbu', x.anbu, 'is_kage', x.is_kage,
      'is_legend', x.is_legend, 'tier', x.tier, 'image', x.image, 'look', x.look, 'char_id', x.char_id, 'clan_id', x.clan_id, 'kekkei', x.kekkei, 'kekkei2', x.kekkei2, 'purity', x.purity,
      'inbreeding', x.inbreeding, 'generation', x.generation, 'traits', x.traits, 'happiness', x.happiness, 'power', round(kv_power(x)), 'children', x.children,
      'atk', x.atk, 'def', x.def, 'chakra', x.chakra, 'intel', x.intel, 'speed', x.speed, 'charisma', x.charisma,
      'father', (select name from kv_residents where id = x.father_id), 'mother', (select name from kv_residents where id = x.mother_id),
      'free', x.status = 'morador' and x.spouse_id is null,
      'village', (select jsonb_build_object('id', v.id, 'name', v.name, 'country', v.country) from kv_villages v where v.id = x.village_id))) into r
    from kv_residents x where x.id in (p.my_resident, p.their_resident);
  return r || jsonb_build_object('id', p.id, 'incoming', p.to_village = me, 'dowry', p.dowry, 'kin', kv_kin(p.my_resident, p.their_resident),
    'to', (select name from kv_villages where id = p.from_village),
    'bonus', kv_bld(p.from_village, 'academia') * 2 + least(3, (select count(*) from kv_residents where village_id = p.from_village and status = 'morador' and job = 'professor')));
end $$;
revoke all on function kv_proposal_view(bigint) from public, anon;
grant execute on function kv_proposal_view(bigint) to authenticated;
