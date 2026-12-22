-- En Oyashiro é do clã Chinoike no anime: muda o personagem e quem já mora em alguma vila
update kv_characters set clan_id = (select id from kv_clans where name = 'Chinoike') where name = 'En Oyashiro';
update kv_residents r set clan_id = c.clan_id, kekkei = coalesce(c.kekkei, k.kekkei)
from kv_characters c join kv_clans k on k.id = c.clan_id where r.char_id = c.id and c.name = 'En Oyashiro' and r.clan_id is distinct from c.clan_id;
