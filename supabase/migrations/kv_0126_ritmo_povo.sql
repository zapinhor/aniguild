-- Menos bebês e chegadas mais espaçadas. A chance de gravidez vale por dia real (kv_process): com 85% cada casal tinha um filho a cada 19 horas, em média; com 40%, um a cada 2 dias e 5 horas.
-- As levas de viajantes vêm a cada 2 horas em toda vila: antes eram 30 minutos no primeiro dia, dobrando até 3 horas.
update kv_config set value = 0.4, note = 'chance de gravidez por dia real' where key = 'birth_chance_year';
update kv_config set value = 120 where key = 'traveler_minutes';
update kv_config set value = 2 where key = 'traveler_hours';
