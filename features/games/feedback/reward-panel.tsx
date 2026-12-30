"use client";
import type { Reward } from "../progression/rewards";
import { levelFor } from "../progression/progression";

const messages = ["Perfekt!", "Der satt den!", "Blinkskudd!", "Utmerket!", "Løst!", "Elegant løst!"];
export function successMessage(seed: string, reward: Reward) {
  if (reward.tier === 0) return "Oppgaven er løst.";
  if (reward.tier === 3) return "Nytt nivå!";
  if (reward.recordDelta !== null) return "Ny personlig rekord!";
  if (reward.milestone) return reward.milestone + " på rad!";
  let hash=0;
  for (const c of seed) hash=(hash*31+c.charCodeAt(0)) >>> 0;
  return messages[hash % messages.length];
}
export function SuccessBurst({ tier }: { tier: Reward["tier"] }) {
  if (!tier) return null;
  const count=tier === 3 ? 18 : tier === 2 ? 12 : 7;
  return <span className={"gp-burst tier-" + tier} aria-hidden="true">
    {Array.from({length:count},(_,i)=><i key={i} style={{
      "--angle": (i*360/count) + "deg", "--distance": (35+(i%3)*13)*(tier === 3 ? 1.4 : 1) + "px",
      "--turn": (i*37) + "deg", "--particle": ["#a888ee","#f2bd55","#ef8871","#63bfa5"][i%4]
    } as React.CSSProperties}/>)}
  </span>;
}
export function RewardPanel({ reward:r, seed, durationMs, assisted = false }: { reward:Reward; seed:string; durationMs:number; assisted?:boolean }) {
  const seconds=new Intl.NumberFormat("nb-NO",{minimumFractionDigits:1,maximumFractionDigits:1});
  const fraction=(n:number,from:number,to:number)=>Math.max(0,Math.min(100,(n-from)/(to-from)*100));
  const old=levelFor(r.before);
  const progress=fraction(r.before,old.from,old.to);
  return <div className={"gp-reward tier-" + r.tier}>
    <div className="gp-reward-title"><span className="gp-reward-icon" aria-hidden="true">✓<SuccessBurst tier={r.tier}/></span>
      <h2>{successMessage(seed,r)}</h2>{r.xp > 0 && <b className="gp-xp">+{r.xp} XP</b>}</div>
    <p>{seconds.format(durationMs/1000)} sekunder
      {r.recordDelta !== null && <> · {seconds.format(r.recordDelta/1000)} sekunder raskere enn før</>}</p>
    {r.tier === 0 ? <p>{assisted ? "Du brukte hjelp denne runden. Oppgaven gir 0 XP og ingen tidsrekord." : "Oppgaven er allerede registrert og gir 0 XP."}</p> :
      <>
        {r.levelAfter > r.levelBefore && <p><strong>Du gikk opp til nivå {r.levelAfter}.</strong></p>}
        {r.streak > 1 && <p>{r.streak} oppgaver på rad uten hint i økten.</p>}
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
