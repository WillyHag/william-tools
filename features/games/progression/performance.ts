import type { Difficulty } from "../config/registry";
import type { GameResult, Player } from "../types";

export type Mode = GameResult["mode"];
export const eligible = (r: GameResult) => !r.usedHint && !r.solutionRevealed && r.recordEligible !== false;
export const average = (rows: readonly GameResult[]): number | null =>
  rows.length ? rows.reduce((n,r)=>n+r.durationMs,0)/rows.length : null;
export function streaks(rows: readonly GameResult[]) {
  let current=0, longest=0;
  for (const r of rows) { current=eligible(r) ? current+1 : 0; longest=Math.max(longest,current); }
  return { current, longest };
}
export function comparable(p: Player, difficulty: Difficulty, mode: Mode = "practice") {
  return p.results.filter(r=>r.game === "numerix" && r.difficulty === difficulty && r.mode === mode && eligible(r));
}
export function performanceSummary(rows: readonly GameResult[]) {
  const clean=rows.filter(eligible);
  return { count:rows.length, eligible:clean.length, best:clean.length ? Math.min(...clean.map(r=>r.durationMs)) : null,
    average:average(clean), ...streaks(rows) };
}
// Equal, non-overlapping windows. Null means the comparison is not yet available.
export function improvement(rows: readonly GameResult[], window=10) {
  if (window < 1 || rows.length < window*2) return null;
  const previous=average(rows.slice(-window*2,-window)), recent=average(rows.slice(-window));
  if (previous === null || recent === null || previous <= 0) return null;
  return { previous, recent, percent:(previous-recent)/previous*100 };
}
export function rolling(rows: readonly GameResult[], index: number, window=5) {
  return average(rows.slice(Math.max(0,index-window+1),index+1));
}
export function recordAt(rows: readonly GameResult[], index: number) {
  return rows.slice(0,index).every(r=>r.durationMs > rows[index].durationMs);
}
export function formatTime(ms: number | null) {
  if (ms === null) return "Ingen tid ennå";
  const tenths=Math.max(0,Math.floor(ms/100)), minutes=Math.floor(tenths/600);
  return String(minutes).padStart(2,"0")+":"+String(Math.floor(tenths/10)%60).padStart(2,"0")+","+(tenths%10);
}
export const decimal = (n: number) => n.toLocaleString("nb-NO",{maximumFractionDigits:1});
export function numerixPerformance(p: Player) {
  const rows=p.results.filter(r=>r.game === "numerix");
  return { rows, total:rows.length, independent:rows.filter(r=>!r.usedHint && !r.solutionRevealed).length,
    assisted:rows.filter(r=>r.usedHint || r.solutionRevealed).length, revealed:rows.filter(r=>r.solutionRevealed).length,
    strategy:rows.filter(r=>r.strategyUsed).length, xp:rows.reduce((n,r)=>n+r.xp,0), ...streaks(rows),
    measuredMs:rows.filter(r=>r.recordEligible !== false).reduce((n,r)=>n+r.durationMs,0) };
}
export function completionInsight(p: Player, result: GameResult): string | null {
  if (!eligible(result) || result.mode !== "practice") return null;
  const rows=comparable(p,result.difficulty,result.mode);
  if (rows.length < 5) return null;
  const mean=average(rows.slice(-10));
  if (mean === null || mean <= 0) return null;
  const delta=mean-result.durationMs;
  return delta >= 1000 && delta/mean >= .1 ? decimal(delta/1000)+" sekunder raskere enn snittet av de siste "+Math.min(10,rows.length)+" sammenlignbare oppgavene." : null;
}

export function recordFlags(rows: readonly GameResult[], priorBest=Infinity) {
  let best=priorBest;
  return rows.map(r=>{const isRecord=r.durationMs < best; best=Math.min(best,r.durationMs); return isRecord;});
}
