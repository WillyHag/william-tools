"use client";

import { useEffect, useId, useState } from "react";

type Motion = "land" | "ear" | "celebrate";
type Phase = "waiting" | "flying" | "rest";
const elephant = "/game-platform/nordic/elephant-home.webp";
// Behold landingsstatus ved navigasjon i spillflaten, uten å lagre den på enheten.
let landingStarted = false;

/** Elefanten er hentet fra forsiden på williamhagen.no. Fuglens landing kan bare startes én gang. */
export function Mascot({ motion = "land", automatic = false, decorative = false }: {
  motion?: Motion; automatic?: boolean; decorative?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  const [phase, setPhase] = useState<Phase>(
    motion !== "land" || landingStarted ? "rest" : automatic ? "flying" : "waiting"
  );
  const [pulse, setPulse] = useState(motion === "celebrate" ? 1 : 0);

  useEffect(() => {
    if (!automatic || phase !== "waiting") return;
    const timer = window.setTimeout(() => {
      if (landingStarted) { setPhase("rest"); return; }
      landingStarted = true;
      setPhase(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "rest" : "flying");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [automatic, phase]);

  useEffect(() => {
    if (phase !== "flying") return;
    landingStarted = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setPhase("rest"), reduced ? 0 : 1450);
    return () => window.clearTimeout(timer);
  }, [phase]);

  function activate() {
    if (phase === "flying") return;
    if (phase === "waiting") {
      if (landingStarted) {
        setPhase("rest");
        setPulse(n => n + 1);
        return;
      }
      landingStarted = true;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setPhase(reduced ? "rest" : "flying");
      return;
    }
    setPulse(n => n + 1);
  }

  const label = phase === "waiting" ? "La papirfuglen lande" :
    phase === "flying" ? "Papirfuglen flyr inn" : "Beveg elefantens øre";
  const art = <svg className="gp-mascot-art" viewBox="0 0 960 640" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id={id + "-ear-fade"}>
        <stop offset="0.65" stopColor="white" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <mask id={id + "-ear-mask"} maskUnits="userSpaceOnUse" x="380" y="0" width="260" height="310">
        <ellipse cx="511" cy="153" rx="126" ry="150" fill={"url(#" + id + "-ear-fade)"} />
      </mask>
    </defs>
    <image href={elephant} width="960" height="640" />
    {pulse > 0 && <g key={pulse} mask={"url(#" + id + "-ear-mask)"}>
      <g className="gp-mascot-ear">
        <image href={elephant} width="960" height="640" />
      </g>
    </g>}
    {phase !== "waiting" && <svg x="852" y="210" width="100" height="96"
      viewBox="1337 292 220 212" className={phase === "flying" ? "gp-mascot-flight" : undefined}>
      <g transform="translate(-34 14)" stroke="#873e23" strokeWidth="4" strokeLinejoin="round">
        <path fill="#c85530" d="M1380 364l43-24 65 79 94-33-85 91-48-38-31-79Z"/>
        <path fill="#a94126" d="M1471 430l-31-143 62 126 73 4-79 60Z"/>
        <path fill="#ffbf70" d="M1449 439l-26-99 66 80Z"/>
        <path fill="#e57b41" d="M1449 439l107-129-60 167Z"/>
        <path fill="#f8ab65" d="M1449 439l47 38 41-117Z"/>
        <path fill="#af4226" d="M1496 477l80-59-53 5Z"/>
        <path fill="#f3ad68" d="M1380 364l43-24-5 20Z"/>
      </g>
    </svg>}
  </svg>;

  if (decorative) return <span className="gp-mascot gp-mascot-decor" aria-hidden="true">{art}</span>;
  return <button type="button" className="gp-mascot" aria-label={label} title={label}
    aria-disabled={phase === "flying"} onClick={activate}>{art}</button>;
}
