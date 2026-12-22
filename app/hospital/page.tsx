"use client";
import { HospitalPanel } from "@/components/Hospital";

export default function Hospital() {
  return <div><h1 className="h1">Hospital</h1><p className="sub">Quem volta ferido se recupera aqui. Escale ninjas médicos para acelerar a cura ou use pergaminhos para curar na hora.</p><div className="panel max-w-3xl"><HospitalPanel /></div></div>;
}
