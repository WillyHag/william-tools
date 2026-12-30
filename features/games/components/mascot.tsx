"use client";
import { useState } from "react";

type Motion = "land" | "ear" | "celebrate";
const base = "/game-platform/nordic/";

/** Originaltegningene lastes bare der maskotene brukes. Animasjon lastes ved handling. */
export function Mascot({ motion = "land", automatic = false, decorative = false }: {
  motion?: Motion; automatic?: boolean; decorative?: boolean;
}) {
  const [plays, setPlays] = useState(automatic ? 1 : 0);
  const label = motion === "ear" ? "Se elefanten bevege øret" :
    motion === "celebrate" ? "Se maskotene feire" : "Se papirfuglen lande";
  const art = <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={base + "mascot-still.webp"} />
    <img key={plays} src={base + (plays ? motion + ".webp?play=" + plays : "mascot-still.webp")}
      width="600" height="365" alt="" decoding="async" />
  </picture>;
  if (decorative) return <span className="gp-mascot gp-mascot-decor" aria-hidden="true">{art}</span>;
  return <button type="button" className="gp-mascot" aria-label={label} title={label}
    onClick={() => setPlays(n => n + 1)}>{art}</button>;
}
