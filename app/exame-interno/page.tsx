"use client";
import Link from "next/link";
import { useGame } from "@/components/Game";
import { InternalExam } from "@/components/InternalExam";

export default function ExameInterno() {
  const { state } = useGame();
  if (!state!.village.master) return <div className="panel text-sm text-stone-400">O exame interno não está liberado para a sua vila. Inscreva suas equipes no <Link href="/exame/" className="text-orange-300 underline">Exame Chunin</Link>.</div>;
  return <div className="space-y-4"><div><h1 className="h1">Exame Chunin interno</h1><p className="sub !mb-0">Só na sua vila: quantos genins você quiser, sem montar equipes. Primeiro a prova tática, depois 3 rodadas de lutas, em cerca de 13 minutos.</p></div><InternalExam kind="chunin" /></div>;
}
