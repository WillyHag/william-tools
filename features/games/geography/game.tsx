"use client";
import {PublicBeta} from "../config/public-beta";
import Link from "next/link";
import {useContext,useState} from "react";
import WorldQuiz from "../../../app/verdensquiz/world-quiz";
import { usePlatform } from "../components/platform";
import { GeographySettingsLink } from "./settings";
import { useGeographyHistory } from "./history-context";
import { useGeographyMastery } from "./mastery-context";
import {streakAt} from "../progression/daily-history";
import {ShareResult} from "../sharing/share-dialog";
import {gameLevel,geoFromRound,type Outcome} from "../progression/balance";
import type {InputVariant} from "./input-variants";

export default function GeographyGame({daily,inputVariant="a"}:{daily:boolean;inputVariant?:InputVariant}) {
  const publicBeta=useContext(PublicBeta);
  const {theme,progression,award,setDailyAttempt,day}=usePlatform();
  const {record,rounds}=useGeographyHistory();
  const mastery=useGeographyMastery();
  const [result,setResult]=useState<Outcome|null>(null);
  const level=gameLevel(progression.xp["land-for-land"]);
  return <section className="gp-section geo-integrated">
    <nav className="gp-actions geo-nav" aria-label="Geografinavigasjon">
      <Link href="/spill/arkade" prefetch={false}>← Arkade</Link>
      <Link href="/spill" prefetch={false}>I dag</Link>
      <Link href="/spill/min-profil#land-for-land-statistikk" prefetch={false}>Min statistikk</Link>
      <Link href="/spill/land-for-land/mestring" prefetch={false}>Mestringskart</Link>
      <Link href="/spill/land-for-land/oving" prefetch={false}>Øv på det du ikke kan</Link>
      {!publicBeta&&<Link href="/spill/land-for-land/mestring?demo=ny" prefetch={false}>Eksempelprofiler</Link>}
      <GeographySettingsLink/>
    </nav>
    <div className="gp-game-level"><span>Land for land · nivå {level.level}</span>
      <progress value={progression.xp["land-for-land"]-level.from} max={level.to-level.from} aria-label="Spillnivå"/></div>
    <WorldQuiz integrated inputVariant={inputVariant} platformTheme={theme} platformStreak={streakAt(progression.dailyHistory,day).current} onDailyStart={day=>setDailyAttempt("land-for-land",day,"progress")} onRound={r=>{
      if(r.scope==="Daily"&&r.state==="abandoned")setDailyAttempt("land-for-land",r.startedAt.slice(0,10),"interrupted");
      record(r);mastery.recordRound(r);
      const o=award({type:"geo",round:geoFromRound(r)});
      if(r.state!=="abandoned")setResult(o);
    }} previousRounds={rounds} initialDaily={daily}/>
    {result&&<section className="gp-panel" aria-label="Progresjon fra runden">
      <h2>Fremdrift fra runden</h2><p>+{result.xp+result.bonus} XP
      {result.bonus>0&&<> · bonus +{result.bonus} XP</>}</p>
      <p>Nivå {level.level} · {level.to-progression.xp["land-for-land"]} XP til neste nivå</p>
      {result.daily&&<div className="gp-actions"><ShareResult data={{kind:"land-for-land",day:result.daily.day,...result.daily.result}}/>
        <Link className="gp-text-link" href="/spill" prefetch={false}>Til I dag →</Link></div>}
    </section>}
  </section>;
}
