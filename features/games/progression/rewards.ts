import type { GameResult, Player } from "../types";
import { bestTime, levelFor, totalXp } from "./progression";

export type Reward = { tier: 0 | 1 | 2 | 3; xp: number; before: number; after: number;
  levelBefore: number; levelAfter: number; from: number; to: number; streak: number; recordDelta: number | null; milestone: number | null };

export function rewardFor(player: Player, session: GameResult[], result: Omit<GameResult, "xp">, xp: number): Reward {
  const before=totalXp(player), after=before+xp, previous=levelFor(before), next=levelFor(after);
  const best=bestTime(player,result.difficulty);
  const recordDelta=xp > 0 && result.recordEligible !== false && result.mode === "practice" && best !== null && result.durationMs < best ? best-result.durationMs : null;
  let streak=0;
  for (let i=session.length-1;i>=0 && !session[i].usedHint;i--) streak++;
  streak=xp > 0 ? streak+1 : 0;
  const milestone=[3,5,10].includes(streak) ? streak : null;
  return { tier:xp === 0 ? 0 : next.level > previous.level ? 3 : recordDelta !== null || milestone !== null ? 2 : 1,
    xp,before,after,levelBefore:previous.level,levelAfter:next.level,from:next.from,to:next.to,streak,recordDelta,milestone };
}
