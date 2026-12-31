"use client";
import {useEffect} from "react";
import {gameLevel,levelAt,medals,type Outcome} from "../progression/balance";

export function ProgressionCelebration({outcome,onDismiss}:{outcome:Outcome;onDismiss:()=>void}) {
  const globalFrom=levelAt(outcome.before).level,globalTo=levelAt(outcome.after).level;
  const gameFrom=gameLevel(outcome.gameBefore).level,gameTo=gameLevel(outcome.gameAfter).level;
  useEffect(()=>{
    function key(e:KeyboardEvent){if(e.key==="Escape"){e.preventDefault();onDismiss();}}
    window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key);
  },[onDismiss]);
  return <aside className="gp-progression-celebration" aria-label="Ny belønning">
    <div className="gp-celebration-card" role="status" aria-live="polite">
      <p className="gp-eyebrow">Din fremdrift</p>
      <h2>{outcome.unlocked.length?"Ny prestasjon":globalTo>globalFrom?"Nytt spillernivå":"Nytt spillnivå"}</h2>
      {outcome.unlocked.length>0&&<div className="gp-celebration-medals">{outcome.unlocked.map(id=>{
        const m=medals.find(x=>x.id===id)!;
        return <div key={id}>{/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={"/game-platform/medals/enamel/"+m.asset+".svg"} alt={m.description} width="168" height="168"/>
          <strong>{m.name}</strong></div>;
      })}</div>}
      {globalTo>globalFrom&&<p>Spillernivå {globalFrom} → {globalTo}</p>}
      {gameTo>gameFrom&&<p>{outcome.game==="numerix"?"Numerix":"Land for land"} · nivå {gameFrom} → {gameTo}</p>}
      <button type="button" className="gp-button" onClick={onDismiss}>Fortsett</button>
    </div>
  </aside>;
}
