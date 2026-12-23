import { useMemo, useRef } from "react";

// Hora do servidor a partir da resposta. Uma resposta lenta chega com a hora já velha, então vale a mais adiantada das últimas:
// assim a transmissão ao vivo não volta no tempo quando a conexão engasga.
export function useServerClock(iso: string | undefined, now: number) {
  const amostras = useRef<number[]>([]);
  const skew = useMemo(() => {
    if (iso) amostras.current = [...amostras.current.slice(-11), new Date(iso).getTime() - Date.now()];
    return amostras.current.length ? Math.max(...amostras.current) : 0;
  }, [iso]);
  return now + skew;
}
