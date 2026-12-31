"use client";
import {useState} from "react";
import Link from "next/link";
import {gameLevel,levelAt,medals,type Outcome} from "../progression/balance";
import {streakAt} from "../progression/daily-history";
import {Modal,SharePanel} from "../sharing/share-dialog";
import type {ShareData} from "../sharing/result";

export function ProgressionCelebration({outcome,onDismiss,previewOnly=false}:{outcome:Outcome;onDismiss:()=>void;previewOnly?:boolean}) {
  const [sharing,setSharing]=useState(false);
  const globalFrom=levelAt(outcome.before).level,globalTo=levelAt(outcome.after).level;
  const gameFrom=gameLevel(outcome.gameBefore).level,gameTo=gameLevel(outcome.gameAfter).level;
  const day=outcome.daily?.day,entry=day?outcome.ledger.dailyHistory?.days[day]:undefined;
  const both=Boolean(outcome.bonus===5&&outcome.ledger.daily.length===2);
  const data:ShareData=both?{kind:"both",day:day!,numerixMs:entry?.numerix?.durationMs||undefined,
      geoCorrect:entry?.["land-for-land"]?.correct,geoTotal:entry?.["land-for-land"]?.total}:outcome.unlocked.length?
    {kind:"achievement",day:day??new Date().toISOString().slice(0,10),medal:outcome.unlocked[0]}:
    globalTo>globalFrom?{kind:"level",day:day??new Date().toISOString().slice(0,10),value:globalTo}:
    {kind:outcome.game,day:day??new Date().toISOString().slice(0,10)};
  return <Modal label={both?"Dagens utfordringer fullført":"Ny belønning"} onClose={onDismiss}>
    {sharing?<SharePanel data={data} previewOnly={previewOnly} onClose={()=>setSharing(false)}/>:<div className="gp-award-dialog">
      <p className="gp-eyebrow">{both?"Dagens segl":"Din fremdrift"}</p>
      <h2>{both?"En god dag i spill":outcome.unlocked.length?"Ny prestasjon":globalTo>globalFrom?"Nytt spillernivå":"Nytt spillnivå"}</h2>
      {both&&<><p className="gp-award-seal" aria-hidden="true">2 / 2</p>
        <p>Begge dagens utfordringer er fullført.</p>
        <ul className="gp-list">{(["numerix","land-for-land"] as const).map(g=>{
          const r=entry?.[g];return <li key={g}><strong>{g==="numerix"?"Numerix":"Land for land"}</strong>
            <span>{g==="numerix"&&r?.durationMs?Math.floor(r.durationMs/1000)+" sek":r?.correct!==undefined?r.correct+"/"+r.total+" riktige":"Fullført"}{r?" · +"+r.xp+" XP":""}</span></li>;
        })}</ul>
        <p>Dagsrekke · {streakAt(outcome.ledger.dailyHistory,day!).current} dager</p></>}
      {outcome.unlocked.length>0&&<div className="gp-celebration-medals">{outcome.unlocked.map(id=>{
        const m=medals.find(x=>x.id===id)!;
        return <div key={id}>{/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={"/game-platform/medals/enamel/"+m.asset+".svg"} alt="" width="168" height="168"/><strong>{m.name}</strong></div>;
      })}</div>}
      {globalTo>globalFrom&&<p>Spillernivå {globalFrom} → {globalTo}</p>}
      {gameTo>gameFrom&&<p>{outcome.game==="numerix"?"Numerix":"Land for land"} · nivå {gameFrom} → {gameTo}</p>}
      <div className="gp-actions">
        <button className="gp-button" onClick={onDismiss}>Fortsett</button>
        <button className="gp-secondary" onClick={()=>setSharing(true)}>Del resultat</button>
        {both&&<Link className="gp-text-link" href="/spill/arkade" onClick={onDismiss}>Til Arkade →</Link>}
      </div>
    </div>}
  </Modal>;
}
