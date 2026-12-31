"use client";
import { useState } from "react";
import Link from "next/link";
import { RewardPanel } from "./reward-panel";
import { freshPlayer, levelFor } from "../progression/progression";
import { rewardFor } from "../progression/rewards";
import {LevelCelebration} from "./level-celebration";
import type { GameResult } from "../types";

const cases = ["Vanlig fullføring","Med hint","Personlig rekord","Tre på rad","Fem på rad","Ti på rad","Nivåøkning"];
export default function RewardDemo() {
  const [choice,setChoice]=useState(0);
  const [run,setRun]=useState(0);
  const p=freshPlayer();
  const base:GameResult={ id:"demo",game:"numerix",mode:"practice",difficulty:"medium",durationMs:18400,
    usedHint:choice===1,completedAt:"2026-01-01T00:00:00Z",xp:20 };
  if(choice===2) p.results=[{...base,id:"tidligere",durationMs:20700}];
  if(choice===6) p.results=[{...base,id:"nivå",xp:90}];
  const count=choice===3 ? 2 : choice===4 ? 4 : choice===5 ? 9 : 0;
  const session=Array.from({length:count},(_,i)=>({...base,id:"demo"+i}));
  const reward=rewardFor(p,session,base,choice===1?0:20);
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">Forhåndsvisning · fiktive data</p><h1>Feiringer</h1></div>
      <Link href="/spill/numerix" prefetch={false}>Til Numerix</Link></div>
    <p>Eksemplene bruker nivågrensene fra spillet. Ingen fremdrift lagres.</p>
    <div className="gp-actions">{cases.map((c,i)=><button className="gp-secondary" key={c} aria-pressed={choice===i}
      onClick={()=>{setChoice(i);setRun(n=>n+1)}}>{c}</button>)}</div>
    <div className="gp-win" key={choice+"-"+run}>
      {choice===6&&<LevelCelebration from={1} to={2}/>}
      <RewardPanel reward={reward} seed={"demo"+choice} durationMs={base.durationMs} assisted={choice===1}/>
    </div>
    <button className="gp-button" onClick={()=>setRun(n=>n+1)}>Spill av igjen</button>
    <p>Nivå før visning: {levelFor(p.results.reduce((n,r)=>n+r.xp,0)).level}</p>
  </section>;
}
