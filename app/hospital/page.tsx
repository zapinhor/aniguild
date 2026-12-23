"use client";
import { useEffect, useState } from "react";
import { useGame } from "@/components/Game";
import { HospitalPanel } from "@/components/Hospital";
import { LeitosPainel } from "@/components/Leitos";
import { Tabs } from "@/components/ui";

type Aba = "cura" | "leitos";
export default function Hospital() {
  const n = useGame().state?.leitos ?? 0, [aba, setAba] = useState<Aba>(n > 0 ? "leitos" : "cura");
  useEffect(() => { if (new URLSearchParams(window.location.search).get("aba") === "leitos") setAba("leitos"); }, []);
  return (
    <div><h1 className="h1">Hospital</h1><p className="sub">Quem volta ferido se recupera aqui. Escale ninjas médicos para acelerar a cura ou use pergaminhos para curar na hora. Você também pode ceder leitos a outras vilas, pelo preço que quiser.</p>
      <Tabs value={aba} onChange={setAba} items={[["cura", "Recuperação"], ["leitos", n > 0 ? `Leitos entre vilas (${n})` : "Leitos entre vilas"]]} />
      {aba === "cura" ? <div className="panel max-w-3xl"><HospitalPanel /></div> : <LeitosPainel />}</div>);
}
