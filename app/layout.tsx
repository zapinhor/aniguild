import type { Metadata } from "next";
import "./globals.css";
import { GameProvider } from "@/components/GameProvider";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: "AniGuild",
  description: "Idle de anime no navegador: monte seu time, mande em arcos e enfrente raids com sua guilda.",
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
