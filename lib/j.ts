import { createElement, Fragment, type ReactNode } from "react";

/** Junta os pedaços de uma frase num texto só (ver scripts/i18n/fundir.cjs), para a tradução enxergar a frase inteira. */
export function __j(...p: unknown[]): ReactNode {
  if (p.every((x) => x === null || x === undefined || typeof x === "boolean" || typeof x === "string" || typeof x === "number")) return p.map((x) => (x === null || x === undefined || typeof x === "boolean" ? "" : String(x))).join("");
  return createElement(Fragment, null, ...(p as ReactNode[]));
}
