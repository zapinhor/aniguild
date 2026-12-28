// Grava as cenas em PNG, camada por camada, e passa para WebP. Uso, na raiz: node scripts/fundos/pinta.mjs <pasta dos PNG> <cena...>  e depois  python3 scripts/fundos/webp.py <pasta dos PNG> <cena...>
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { CENAS, svg } from "./cenas.mjs";
const { chromium } = createRequire("/")("playwright"), [pasta, ...so] = process.argv.slice(2), b = await chromium.launch();
await Promise.all(so.map(async (k) => { mkdirSync(`${pasta}/${k}`, { recursive: true }); const p = await b.newPage({ viewport: { width: 1600, height: 700 } });
  for (const [n, c] of CENAS[k]()) { await p.setContent(`<style>body{margin:0;background:transparent}svg{display:block}</style>${svg(c)}`); await p.screenshot({ path: `${pasta}/${k}/${n}.png`, omitBackground: true }); } }));
await b.close();
