"use client";
import Link from "next/link";
import { useGame } from "@/components/Game";
import { InternalExam } from "@/components/InternalExam";
import { PremioExterno } from "@/components/PremioExterno";

export default function ExameInterno() {
  const { state } = useGame(), livre = !!state!.village.master;
  return <div className="space-y-4"><div><h1 className="h1">Exame Chunin interno</h1><p className="sub !mb-0">Só entre os genins da sua vila, sem montar equipes. Você começa quando quiser, {livre ? "quantas vezes quiser" : <><b>uma vez por dia</b>, e até <b>{state!.config.chunin_int_slots ?? 5} genins</b> viram chunin</>}. Primeiro a prova tática, depois 3 rodadas de lutas, em cerca de 10 minutos. Para disputar contra as outras vilas, inscreva equipes no <Link href="/exame/" className="text-orange-300 underline">Exame Chunin geral</Link>.</p></div><PremioExterno kind="chunin" interno /><InternalExam kind="chunin" /></div>;
}
