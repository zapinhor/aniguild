// Gera supabase/migrations/kv_0003_personagens.sql a partir de data/naruto-characters.json (AniList).
// Lendários = os mais populares (únicos no servidor). O resto vira figurante: aparece como viajante ou refugiado.
import { readFileSync, writeFileSync } from "node:fs";
const list = JSON.parse(readFileSync("data/naruto-characters.json", "utf8"));
const SKIP = /Daimyo|^Kurama$|Akamaru|Gamabunta|Gamakichi|Gamatatsu|Manda|Katsuyu|Pakkun|Shukaku|Matatabi|Isobu|Son Gokuu|Kokuou|Saiken|Choumei|Gyuuki|Enma|Aoda|Hachibi|Kyuubi|Ichibi|Haha$|Chichi$|Tonton|Ninken|Toad|Snake|Slug/i;
const chars = list.filter((c) => !SKIP.test(c.name));
const CLAN = { Uchiha: "Uchiha", Hyuuga: "Hyuuga", Nara: "Nara", Akimichi: "Akimichi", Yamanaka: "Yamanaka", Aburame: "Aburame", Inuzuka: "Inuzuka", Senju: "Senju", Uzumaki: "Uzumaki", Sarutobi: "Sarutobi", Kaguya: "Kaguya", Hatake: "Hatake" };
// [atributo principal, secundário, método de conquista, bônus]
const L = {
  "Naruto Uzumaki": ["charisma", "chakra", "felicidade", "aprovacao"], "Sasuke Uchiha": ["atk", "speed", "duelo", "ataque"],
  "Sakura Haruno": ["def", "intel", "cura", "cura"], "Kakashi Hatake": ["intel", "atk", "duelo", "missao"],
  "Itachi Uchiha": ["intel", "chakra", "estrategia", "missao"], "Shikamaru Nara": ["intel", "chakra", "estrategia", "expedicao"],
  "Hinata Hyuuga": ["def", "intel", "comboio", "defesa"], "Gaara": ["def", "chakra", "comboio", "defesa"],
  "Jiraiya": ["chakra", "charisma", "estrategia", "expedicao"], "Minato Namikaze": ["speed", "intel", "duelo", "missao"],
  "Pain": ["chakra", "atk", "duelo", "ataque"], "Rock Lee": ["atk", "speed", "duelo", "ataque"],
  "Madara Uchiha": ["atk", "chakra", "duelo", "ataque"], "Tobi": ["chakra", "intel", "estrategia", "expedicao"],
  "Guy Might": ["atk", "def", "duelo", "missao"], "Neji Hyuuga": ["def", "atk", "duelo", "defesa"],
  "Tsunade Senju": ["def", "intel", "cura", "cura"], "Orochimaru": ["intel", "chakra", "estrategia", "expedicao"],
  "Zabuza Momochi": ["atk", "speed", "duelo", "ataque"], "Temari": ["speed", "intel", "comboio", "defesa"],
  "Deidara": ["atk", "chakra", "duelo", "ataque"], "Sasori": ["intel", "def", "estrategia", "producao"],
  "Konan": ["chakra", "def", "comboio", "defesa"], "Kushina Uzumaki": ["chakra", "charisma", "felicidade", "aprovacao"],
  "Sai": ["speed", "intel", "estrategia", "expedicao"], "Hashirama Senju": ["chakra", "charisma", "felicidade", "producao"],
  "Ino Yamanaka": ["intel", "charisma", "cura", "cura"], "Shisui Uchiha": ["speed", "intel", "estrategia", "missao"],
  "Haku": ["speed", "def", "comboio", "defesa"], "Tobirama Senju": ["intel", "speed", "estrategia", "missao"],
  "Tenten": ["atk", "speed", "comboio", "ataque"], "Kiba Inuzuka": ["speed", "atk", "duelo", "missao"],
  "Killer Bee": ["atk", "charisma", "duelo", "ataque"], "Iruka Umino": ["charisma", "intel", "felicidade", "producao"],
  "Hidan": ["def", "atk", "duelo", "ataque"], "Kimimaro Kaguya": ["atk", "def", "duelo", "ataque"],
  "Kisame Hoshigaki": ["chakra", "atk", "duelo", "ataque"], "Yamato": ["def", "chakra", "comboio", "producao"],
  "Shino Aburame": ["intel", "def", "estrategia", "expedicao"], "Chouji Akimichi": ["def", "atk", "comboio", "defesa"],
  "Hiruzen Sarutobi": ["intel", "charisma", "felicidade", "aprovacao"], "Asuma Sarutobi": ["atk", "charisma", "comboio", "missao"],
  "Kurenai Yuuhi": ["intel", "charisma", "estrategia", "cura"], "Kakuzu": ["def", "chakra", "comboio", "producao"],
  "Nagato Uzumaki": ["chakra", "intel", "estrategia", "ataque"], "Obito Uchiha": ["chakra", "speed", "duelo", "ataque"],
  "Kabuto Yakushi": ["intel", "def", "cura", "cura"], "Shizune": ["intel", "def", "cura", "cura"],
  "Kankurou": ["intel", "def", "comboio", "defesa"], "Kaguya Ootsutsuki": ["chakra", "def", "duelo", "ataque"],
};
const ATTRS = ["atk", "def", "chakra", "intel", "speed", "charisma"];
const BONUS = ["ataque", "defesa", "expedicao", "cura", "missao", "producao", "aprovacao"];
const METHOD = ["duelo", "estrategia", "cura", "felicidade", "comboio"];
const legends = chars.filter((c) => L[c.name]);
const legendIds = new Set(legends.map((c) => c.id));
const q = (s) => (s == null ? "null" : "'" + String(s).replace(/'/g, "''") + "'");
const clanOf = (name) => { const p = name.split(" "); const s = p[p.length - 1]; return CLAN[s] ? `(select id from kv_clans where name = ${q(CLAN[s])})` : "null"; };
let sql = `-- Gerado por scripts/naruto-sql.mjs a partir da AniList (Naruto e Naruto Shippuden).\n`;
sql += `insert into kv_characters(id, name, native, gender, image, favourites, role, clan_id, is_legend) values\n`;
sql += chars.map((c) => `(${c.id}, ${q(c.name)}, ${q(c.native)}, ${q(c.gender)}, ${q(c.image)}, ${c.favourites}, ${q(c.role)}, ${clanOf(c.name)}, ${legendIds.has(c.id)})`).join(",\n");
sql += `\non conflict (id) do update set name = excluded.name, image = excluded.image, favourites = excluded.favourites, role = excluded.role, clan_id = excluded.clan_id, is_legend = excluded.is_legend;\n\n`;
sql += `insert into kv_legends(char_id, attrs, strength, method, bonus) values\n`;
sql += legends.map((c) => {
  const [a1, a2, m, b] = L[c.name];
  const seed = c.id % 97;
  const at = Object.fromEntries(ATTRS.map((a, i) => [a, a === a1 ? 100 + (seed % 16) : a === a2 ? 82 + ((seed * 3) % 12) : 50 + ((seed * (i + 2)) % 26)]));
  return `(${c.id}, '${JSON.stringify(at)}', ${q(a1)}, ${q(m)}, ${q(b)})`;
}).join(",\n");
sql += `\non conflict (char_id) do update set attrs = excluded.attrs, strength = excluded.strength, method = excluded.method, bonus = excluded.bonus;\n`;
writeFileSync("supabase/migrations/kv_0003_personagens.sql", sql);
console.log(chars.length, "personagens,", legends.length, "lendários; faltando:", Object.keys(L).filter((n) => !chars.some((c) => c.name === n)).join(", "));
