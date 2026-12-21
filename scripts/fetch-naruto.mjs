// Baixa os personagens de Naruto (20) e Naruto Shippuden (1735) da AniList e grava data/naruto-characters.json.
// Uso: node scripts/fetch-naruto.mjs
import { writeFileSync, mkdirSync } from "node:fs";
const MEDIA = [20, 1735];
const Q = `query($id:Int,$p:Int){ Media(id:$id){ characters(page:$p, perPage:50, sort:FAVOURITES_DESC){ pageInfo{ hasNextPage }
  edges{ role node{ id name{ full native } gender age image{ large } favourites } } } } }`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chars = new Map();
for (const id of MEDIA) {
  for (let p = 1; ; p++) {
    let j;
    for (let t = 0; t < 5; t++) {
      const r = await fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: Q, variables: { id, p } }) });
      if (r.status === 429) { await sleep(65000); continue; }
      j = await r.json(); break;
    }
    const c = j.data.Media.characters;
    for (const e of c.edges) {
      const n = e.node; const prev = chars.get(n.id);
      const rank = { MAIN: 3, SUPPORTING: 2, BACKGROUND: 1 }[e.role];
      if (!prev || rank > prev.rank) chars.set(n.id, { id: n.id, name: n.name.full, native: n.name.native, gender: n.gender, image: n.image?.large, favourites: n.favourites ?? 0, role: e.role, rank });
    }
    process.stderr.write(`media ${id} página ${p}: ${chars.size}\n`);
    if (!c.pageInfo.hasNextPage) break;
    await sleep(800);
  }
}
mkdirSync("data", { recursive: true });
const list = [...chars.values()].filter((c) => c.name && !/default\.jpg$/.test(c.image ?? "")).sort((a, b) => b.favourites - a.favourites);
writeFileSync("data/naruto-characters.json", JSON.stringify(list, null, 0));
console.log(list.length, "personagens");
