import { freshPlayer } from "../progression/progression";
import { difficulties } from "../config/registry";
import { NumerixStatistics, NumerixDevelopment } from "./numerix-statistics";
import type { Player } from "../types";

// Never passed to the platform provider or written to storage.
export function demoPlayer(): Player {
  const p=freshPlayer();
  for(let i=0;i<168;i++) {
    const difficulty=difficulties[i%4], n=Math.floor(i/4);
    const usedHint=i%17===0, revealed=usedHint && i%2===0;
    p.results.push({ id:"demo:"+i,game:"numerix",mode:i>=160 ? "daily" : "practice",difficulty,
      durationMs:Math.round((32000-n*370+(i%7)*760)*(1+i%4*.4)),
      usedHint,solutionRevealed:revealed || undefined,strategyUsed:!usedHint && i%5===0,
      recordEligible:i%29!==0,completedAt:new Date(Date.UTC(2026,0,1+i)).toISOString(),
      xp:usedHint ? 0 : [10,20,35,50][i%4] });
  }
  return p;
}
export default function PerformanceDemo() {
  return <><div className="gp-heading"><div><p className="gp-eyebrow">Isolert demonstrasjon</p><h1>Eksempel på spillerhistorikk</h1>
    <p>168 fiktive forsøk. Ingenting lagres eller overføres til din profil.</p></div></div>
    <NumerixStatistics player={demoPlayer()}/><NumerixDevelopment player={demoPlayer()}/></>;
}
