import type { GameResult, Player } from "../types";
import { eligible, completionInsight } from "./performance";
import { bestTime, levelFor, totalXp } from "./progression";

import {type Outcome} from "./balance";
export type Reward = { tier: 0 | 1 | 2 | 3; xp: number; before: number; after: number;
  insight?: string | null; levelBefore: number; levelAfter: number; from: number; to: number; streak: number; bonus?:number; gameAfter?:number; recordDelta: number | null; milestone: number | null };

export function rewardFor(player: Player, session: GameResult[], result: Omit<GameResult, "xp">, requestedXp: number, outcome?:Outcome): Reward {
  const xp=outcome ? outcome.xp+outcome.bonus : result.usedHint || result.solutionRevealed || player.assisted.includes(result.id) ||
    player.revealed?.includes(result.id) || player.results.some(r=>r.id===result.id) ? 0 : requestedXp;
  const before=outcome?.before??totalXp(player), after=outcome?.after??before+xp, previous=levelFor(before), next=levelFor(after);
  const best=bestTime(player,result.difficulty);
  const recordDelta=xp > 0 && eligible({...result,xp}) && result.mode === "practice" && best !== null && result.durationMs < best ? best-result.durationMs : null;
  const insight=xp > 0 && recordDelta === null ? completionInsight(player,{...result,xp}) : null;
  let streak=0;
  for (let i=session.length-1;i>=0 && eligible(session[i]);i--) streak++;
  streak=xp > 0 && eligible({...result,xp}) ? streak+1 : 0;
  const milestone=[3,5,10].includes(streak) ? streak : null;
  return { tier:xp === 0 ? 0 : next.level > previous.level ? 3 : recordDelta !== null || insight !== null || milestone !== null ? 2 : 1,
    xp,before,after,insight,bonus:outcome?.bonus,gameAfter:outcome?.gameAfter,levelBefore:previous.level,levelAfter:next.level,from:next.from,to:next.to,streak,recordDelta,milestone };
}
