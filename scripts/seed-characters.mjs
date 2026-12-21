// Baixa personagens dos animes mais populares da AniList e grava na tabela "characters".
// Uso: crie o .env.local com NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY e rode `npm run seed`.
// Opcional: PAGES=8 MIN_FAVORITES=50 npm run seed   (cada página = 25 animes)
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

const PAGES = Number(process.env.PAGES ?? 8);
const MIN_FAV = Number(process.env.MIN_FAVORITES ?? 50);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// mesmos cortes do banco (rarity_for / base_power_for) — escala de favoritos da AniList
const rarity = (f) => (f >= 10000 ? "L" : f >= 2500 ? "E" : f >= 500 ? "R" : "C");
const power = { L: 150, E: 60, R: 25, C: 10 };

const QUERY = `query($p:Int){ Page(page:$p, perPage:25){ media(sort:POPULARITY_DESC, type:ANIME, isAdult:false){
  id title{english romaji} characters(sort:FAVOURITES_DESC, perPage:25){ nodes{ id name{full} image{large} favourites } } } } }`;

async function anilist(page, tries = 5) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { p: page } }),
    });
    if (res.ok) { await sleep(2500); return (await res.json()).data.Page.media; }
    await sleep(res.status === 429 ? 30000 : 3000);
  }
  throw new Error(`Falhou a página ${page}`);
}

const seen = new Map();
for (let page = 1; page <= PAGES; page++) {
  for (const a of await anilist(page)) {
    const title = a.title.english || a.title.romaji;
    for (const c of a.characters.nodes) {
      const fav = c.favourites ?? 0;
      if (seen.has(c.id) || fav < MIN_FAV) continue; // o anime mais popular fica com o personagem
      const r = rarity(fav);
      seen.set(c.id, {
        id: c.id, name: c.name.full, image_url: c.image?.large ?? null,
        anime_id: a.id, anime_title: title, favorites: fav, rarity: r, base_power: power[r],
        updated_at: new Date().toISOString(),
      });
    }
  }
  console.log(`Página ${page}/${PAGES} · ${seen.size} personagens`);
}

const rows = [...seen.values()];
for (let k = 0; k < rows.length; k += 500) {
  const { error } = await db.from("characters").upsert(rows.slice(k, k + 500));
  if (error) { console.error("Erro ao gravar:", error.message); process.exit(1); }
}
const count = (r) => rows.filter((x) => x.rarity === r).length;
console.log(`Pronto! ${rows.length} personagens · Lendários ${count("L")} · Épicos ${count("E")} · Raros ${count("R")} · Comuns ${count("C")}`);
