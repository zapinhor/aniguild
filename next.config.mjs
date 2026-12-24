import { fileURLToPath } from "node:url";
/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
export default {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  // junta os pedaços de cada frase da tela num texto só, para a tradução (ver scripts/i18n)
  webpack(config) {
    config.module.rules.push({ test: /\.tsx$/, enforce: "pre", exclude: /node_modules/, use: [fileURLToPath(new URL("./scripts/i18n/fundir.cjs", import.meta.url))] });
    return config;
  },
};
