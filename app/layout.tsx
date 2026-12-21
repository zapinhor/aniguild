import type { Metadata } from "next";
import "./globals.css";
import { GameProvider } from "@/components/Game";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "KageVillage",
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icon.svg`, apple: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icon.svg` },
  description: "Idle ninja no navegador: funde uma vila, case seus ninjas, passe a linhagem adiante e mantenha o povo do seu lado.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <GameProvider>
          <Shell>{children}</Shell>
        </GameProvider>
      </body>
    </html>
  );
}
