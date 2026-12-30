"use client";
import { useEffect, useState } from "react";
import { SuccessBurst } from "./success-burst";
import { Mascot } from "../components/mascot";

// The overlay never owns focus or blocks the next puzzle.
export function LevelCelebration({ from, to, scope = "player" }: { from:number; to:number; scope?:"game"|"player" }) {
  const [visible,setVisible]=useState(true);
  useEffect(()=>{
    const timer=window.setTimeout(()=>setVisible(false),1700);
    return ()=>window.clearTimeout(timer);
  },[]);
  if (!visible) return null;
  return <div className="gp-level-celebration">
    <div className="gp-level-stage">
      <Mascot motion="celebrate" automatic decorative />
      <span className="gp-level-badge" aria-hidden="true"><SuccessBurst tier={3}/><b className="gp-badge-before">{from}</b><b className="gp-badge-after">{to}</b></span>
      <strong>{scope === "game" ? "Nytt spillnivå!" : "Nytt spillernivå!"}</strong>
      <span>Nivå {from} → {to}</span>
    </div>
    <button type="button" onClick={()=>setVisible(false)}>Hopp over feiring</button>
  </div>;
}
