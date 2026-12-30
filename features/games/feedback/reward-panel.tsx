"use client";
import type { Reward } from "../progression/rewards";
import { SuccessBurst } from "./success-burst";
import { Mascot } from "../components/mascot";
import { LevelCelebration } from "./level-celebration";
import { formatTime } from "../progression/performance";
import { levelFor } from "../progression/progression";

const messages = ["Perfekt!", "Der satt den!", "Blinkskudd!", "Utmerket!", "Løst!", "Elegant løst!"];
export function successMessage(seed: string, reward: Reward) {
  if (reward.tier === 0) return "Oppgaven er løst.";
  if (reward.tier === 3) return "Nytt nivå!";
  if (reward.recordDelta !== null) return "Ny personlig rekord!";
  if (reward.insight) return "God fremgang!";
  if (reward.milestone) return reward.milestone + " på rad!";
  let hash=0;
  for (const c of seed) hash=(hash*31+c.charCodeAt(0)) >>> 0;
  return messages[hash % messages.length];
}
export function RewardPanel({ reward:r, seed, durationMs, assisted = false, celebrate = true }: { reward:Reward; seed:string; durationMs:number; assisted?:boolean; celebrate?:boolean }) {
  const seconds=new Intl.NumberFormat("nb-NO",{minimumFractionDigits:1,maximumFractionDigits:1});
  const fraction=(n:number,from:number,to:number)=>Math.max(0,Math.min(100,(n-from)/(to-from)*100));
  const old=levelFor(r.before);
  const progress=fraction(r.before,old.from,old.to);
  return <div className={"gp-reward tier-" + r.tier}>
    {celebrate && r.tier === 3 && <LevelCelebration from={r.levelBefore} to={r.levelAfter}/>}
    {celebrate && r.tier === 2 && <div className="gp-reward-mascot"><Mascot motion="celebrate" automatic decorative /></div>}
    <div className="gp-reward-title"><span className="gp-reward-icon" aria-hidden="true">✓{celebrate && <SuccessBurst tier={r.tier}/>}</span>
      <h2>{successMessage(seed,r)}</h2>{r.xp > 0 && <b className="gp-xp">+{r.xp} XP</b>}</div>
    <p>{formatTime(durationMs)}
      {r.recordDelta !== null && <> · {seconds.format(r.recordDelta/1000)} sekunder raskere enn før</>}</p>
    {r.tier === 0 ? <p>{assisted ? "Du brukte hjelp denne runden. Oppgaven gir 0 XP og ingen tidsrekord." : "Oppgaven er allerede registrert og gir 0 XP."}</p> :
      <>
        {r.levelAfter > r.levelBefore && <p><strong>Du gikk opp til nivå {r.levelAfter}.</strong></p>}
        {r.insight && r.recordDelta === null && <p>{r.insight}</p>}
        {r.streak > 1 && !r.insight && <p>{r.streak} oppgaver på rad uten konkrete hint i økten.</p>}
        <div className="gp-reward-progress">
          <span>Nivå {r.levelAfter}</span><span>{r.after-r.from} / {r.to-r.from} XP</span>
          <div className="gp-progress-track" role="progressbar" aria-label="Fremdrift mot neste nivå"
            aria-valuemin={0} aria-valuemax={r.to-r.from} aria-valuenow={r.after-r.from}>
            <b className={r.levelAfter > r.levelBefore ? "gp-level-change" : ""} style={{"--previous":progress+"%","--current":fraction(r.after,r.from,r.to)+"%"} as React.CSSProperties}/>
          </div>
        </div>
      </>}
  </div>;
}
