-- 12 clãs do anime que têm símbolo oficial e ainda não existiam. Raros de propósito: somados, são cerca de 15% dos sorteios de clã.
insert into kv_clans(name, specialty, kekkei, kekkei_desc, kekkei_attr, color, rarity, e1, e2, gift, awakens, moves) values
  ('Chinoike', 'intel', 'Ketsuryugan', 'Olhos vermelhos que controlam o sangue e prendem em ilusões: +Chakra.', 'chakra', '#dc2626', 0.5, 'olhar', 'ilusao', 'Ketsuryugan', array['Ketsuryugan Nobre','Ketsuryugan Puro','Dragão de Sangue Primordial'], array['Dragão de Sangue: água','Genjutsu do Olho de Sangue','Sangue explosivo']),
  ('Rinha', 'chakra', 'Espelho da Alma', 'Absorvem chakra e criam cópias perfeitas de pessoas: +Inteligência.', 'intel', '#e5e7eb', 0.5, 'selo', 'mente', 'Espelho da Alma', array['Espelho da Alma Nobre','Espelho da Alma Puro','Espelho Primordial'], array['Barreira de Cristal','Reflexo do Espírito','Selo do Próprio Corpo']),
  ('Ryu', 'atk', 'Vínculo do Dragão', 'Guardiões ligados a um dragão ancestral: +Ataque.', 'atk', '#34d399', 0.5, 'fera', 'selo', 'Vínculo do Dragão', array['Vínculo Nobre do Dragão','Vínculo Puro do Dragão','Sangue do Dragão Ancestral'], array['Selo da Aura Negra','Selo dos Cinco Elementos','Lâmina do Dragão: espada']),
  ('Tenro', 'speed', 'Transformação Homem-Fera', 'Viram lobos de guerra: +Ataque e +Velocidade.', 'atk', '#ef4444', 1, 'fera', 'lamina', 'Transformação Homem-Fera', array['Homem-Fera Nobre','Homem-Fera Puro','Lobo Celestial'], array['Chutes Furiosos do Homem-Fera','Chuva de agulhas do Homem-Fera','Forma do Lobo Celestial']),
  ('Kedoin', 'intel', 'Cópia de Rosto', 'Copiam o rosto de outra pessoa tão bem que nem cães ninja percebem: +Velocidade.', 'speed', '#fb7185', 1, 'ilusao', 'corpo', 'Cópia de Rosto', array['Cópia de Rosto Nobre','Cópia de Rosto Pura','Mil Rostos'], array['Troca de Rosto: genjutsu','Ataque Disfarçado','Mil Rostos: genjutsu']),
  ('Shirogane', 'intel', null, null, null, '#fbbf24', 1.2, 'lamina', 'sombra', 'Marionetes Shirogane', null, array['Marionete de Combate','Marionetes em Dupla','Marionete Humana Shirogane']),
  ('Hagoromo', 'def', null, null, null, '#a3a3a3', 1.2, 'terra', 'lamina', 'Escudo Hereditário Hagoromo', null, array['Muralha de Terra','Formação de Guerra: espada','Fortaleza dos Hagoromo: terra']),
  ('Kohaku', 'chakra', null, null, null, '#f59e0b', 1.2, 'terra', 'sombra', 'Âmbar Hereditário Kohaku', null, array['Punho de Âmbar: terra','Prisão de Âmbar: terra','Montanha de Âmbar: terra']),
  ('Shiin', 'intel', null, null, null, '#818cf8', 1.2, 'ilusao', 'vento', 'Som Hereditário Shiin', null, array['Flauta Paralisante: genjutsu','Som Anulador: onda de som','Bloqueio de Memória: genjutsu']),
  ('Amagiri', 'chakra', null, null, null, '#f87171', 1.2, 'raio', 'sombra', 'Levitação de Chakra Amagiri', null, array['Levitação de Chakra','Investida de Raio','Névoa Venenosa']),
  ('Kagetsu', 'charisma', null, null, null, '#f5f5f4', 1.2, 'mente', 'agua', 'Prestígio Hereditário Kagetsu', null, array['Guarda da Família','Maré dos Kagetsu: água','Ordem do Patriarca: mente']),
  ('Wagarashi', 'charisma', null, null, null, '#f97316', 1.2, 'lamina', 'fogo', 'Honra Hereditária Wagarashi', null, array['Corte do Porto: espada','Chama do Chá de fogo','Juramento dos Wagarashi: espada'])
on conflict (name) do nothing;

-- os Uchiha expulsaram os Chinoike no passado
update kv_clans set rival_id = (select id from kv_clans where name = 'Uchiha') where name = 'Chinoike';

-- personagens que pertencem a esses clãs e estavam sem clã, inclusive os que já moram em alguma vila
update kv_characters set clan_id = (select id from kv_clans where name = 'Chinoike') where name = 'Chino' and clan_id is null;
update kv_characters set clan_id = (select id from kv_clans where name = 'Wagarashi') where name = 'Fukusuke Hikyakuya' and clan_id is null;
update kv_residents r set clan_id = c.clan_id, kekkei = coalesce(r.kekkei, k.kekkei)
from kv_characters c join kv_clans k on k.id = c.clan_id where r.char_id = c.id and r.clan_id is null and k.name in ('Chinoike', 'Wagarashi');
