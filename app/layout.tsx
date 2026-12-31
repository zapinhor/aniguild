import type { Metadata, Viewport } from "next";
import "./globals.css";
import { GameProvider } from "@/components/Game";
import { Shell } from "@/components/Shell";
import { Idioma } from "@/components/Idioma";
import { Fechado } from "@/components/Fechado";
import { inicio } from "@/lib/idioma";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
// muda quando a tradução muda, para ninguém ficar com o dicionário antigo guardado
const V = createHash("sha1").update(["en.json", "motor.js", "pagina.js"].map((f) => readFileSync(`public/i18n/${f}`, "utf8")).join("")).digest("hex").slice(0, 10);

export const metadata: Metadata = {
  ...(process.env.NEXT_PUBLIC_PREVIA ? { robots: { index: false, follow: false } } : {}),
  title: "KageVillage",
  icons: { icon: `${BASE}/icon.svg`, apple: `${BASE}/icone-180.png` },
  manifest: `${BASE}/manifest.webmanifest`,
  appleWebApp: { capable: true, title: "KageVillage", statusBarStyle: "black" },
  description: "Idle ninja no navegador: funde uma vila, case seus ninjas, passe a linhagem adiante e mantenha o povo do seu lado.",
};

export const viewport: Viewport = { themeColor: "#0c0a09" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: inicio(BASE, V) }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Shojumaru&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Idioma />
        <Fechado>
          <GameProvider>
            <Shell>{children}</Shell>
          </GameProvider>
        </Fechado>
      </body>
    </html>
  );
}
