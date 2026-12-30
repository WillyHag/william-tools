"use client";
import type { Reward } from "../progression/rewards";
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
