// Baixa personagens dos animes mais populares do MyAnimeList (via Jikan) e grava na tabela "characters".
// Uso: crie o .env.local com NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY e rode `npm run seed`.
// Opcional: ANIMES=150 MIN_FAVORITES=50 npm run seed
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const ANIMES = Number(process.env.ANIMES ?? 120);      // quantos animes populares
const MIN_FAV = Number(process.env.MIN_FAVORITES ?? 50); // ignora figurantes
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// mesmos limites do banco (rarity_for / base_power_for)
const rarity = (f) => (f >= 40000 ? "L" : f >= 8000 ? "E" : f >= 1500 ? "R" : "C");
const power = { L: 150, E: 60, R: 25, C: 10 };

async function jikan(path, tries = 5) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(`https://api.jikan.moe/v4${path}`);
    if (res.ok) { await sleep(1100); return res.json(); }   // ~1 req/s: respeita o limite da Jikan
    await sleep(res.status === 429 ? 3000 * (i + 1) : 1500);
  }
  throw new Error(`Falhou: ${path}`);
}

const animes = [];
for (let page = 1; animes.length < ANIMES; page++) {
  const { data, pagination } = await jikan(`/top/anime?filter=bypopularity&page=${page}`);
  animes.push(...data);
  if (!pagination?.has_next_page) break;
}
console.log(`${animes.length} animes. Buscando personagens…`);

const seen = new Map();
let i = 0;
for (const a of animes.slice(0, ANIMES)) {
  i++;
  const title = a.title_english || a.title;
  try {
    const { data } = await jikan(`/anime/${a.mal_id}/characters`);
    for (const row of data) {
      const c = row.character;
      if (seen.has(c.mal_id) || (row.favorites ?? 0) < MIN_FAV) continue; // primeiro anime (o mais popular) ganha o personagem
      const r = rarity(row.favorites);
      seen.set(c.mal_id, {
        id: c.mal_id, name: c.name, image_url: c.images?.jpg?.image_url ?? null,
        anime_id: a.mal_id, anime_title: title, favorites: row.favorites, rarity: r, base_power: power[r],
        updated_at: new Date().toISOString(),
      });
    }
    process.stdout.write(`\r[${i}/${ANIMES}] ${title.slice(0, 40).padEnd(40)} · ${seen.size} personagens`);
  } catch (e) {
    console.warn(`\nPulando ${title}: ${e.message}`);
  }
}

const rows = [...seen.values()];
for (let k = 0; k < rows.length; k += 500) {
  const { error } = await db.from("characters").upsert(rows.slice(k, k + 500));
  if (error) { console.error("\nErro ao gravar:", error.message); process.exit(1); }
}
const count = (r) => rows.filter((x) => x.rarity === r).length;
console.log(`\nPronto! ${rows.length} personagens · Lendários ${count("L")} · Épicos ${count("E")} · Raros ${count("R")} · Comuns ${count("C")}`);
