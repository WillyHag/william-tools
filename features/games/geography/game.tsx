"use client";
import Link from "next/link";
import {useState} from "react";
import WorldQuiz from "../../../app/verdensquiz/world-quiz";
import { usePlatform } from "../components/platform";
import { GeographySettingsLink } from "./settings";
import { useGeographyHistory } from "./history-context";
import { useGeographyMastery } from "./mastery-context";
import {gameLevel,geoFromRound,type Outcome} from "../progression/balance";

export default function GeographyGame({daily}:{daily:boolean}) {
  const {theme,progression,award}=usePlatform();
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
      <Link href="/spill/land-for-land/mestring?demo=ny" prefetch={false}>Eksempelprofiler</Link>
      <GeographySettingsLink/>
    </nav>
    <div className="gp-game-level"><span>Land for land · nivå {level.level}</span>
      <progress value={progression.xp["land-for-land"]-level.from} max={level.to-level.from} aria-label="Spillnivå"/></div>
    <WorldQuiz integrated platformTheme={theme} onRound={r=>{
      record(r);mastery.recordRound(r);
      const o=award({type:"geo",round:geoFromRound(r)});
      if(r.state!=="abandoned")setResult(o);
    }} previousRounds={rounds} initialDaily={daily}/>
    {result&&<section className="gp-panel" aria-label="Progresjon fra runden">
      <h2>Fremdrift fra runden</h2><p>+{result.xp+result.bonus} XP
      {result.bonus>0&&<> · bonus +{result.bonus} XP</>}</p>
      <p>Nivå {level.level} · {level.to-progression.xp["land-for-land"]} XP til neste nivå</p>
    </section>}
  </section>;
}
