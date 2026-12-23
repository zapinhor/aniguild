import type { Metadata, Viewport } from "next";
import "./globals.css";
import { GameProvider } from "@/components/Game";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "KageVillage",
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icon.svg`, apple: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icone-180.png` },
  manifest: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/manifest.webmanifest`,
  appleWebApp: { capable: true, title: "KageVillage", statusBarStyle: "black" },
  description: "Idle ninja no navegador: funde uma vila, case seus ninjas, passe a linhagem adiante e mantenha o povo do seu lado.",
};

export const viewport: Viewport = { themeColor: "#0c0a09" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Shojumaru&display=swap" rel="stylesheet" />
      </head>
      <body>
        <GameProvider>
          <Shell>{children}</Shell>
        </GameProvider>
      </body>
    </html>
  );
}
