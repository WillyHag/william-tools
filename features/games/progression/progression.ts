import type { Difficulty } from "../config/registry";
import { eligible } from "./performance";
import type { GameCompletion, Player } from "../types";

export const xpRules: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 35, expert: 50 };
export const avatars = ["orbit", "prism", "wave", "spark"] as const;
export const freshPlayer = (): Player => ({ version: 1, name: "", avatar: "orbit", results: [], assisted: [], seen: [], revealed: [], active: [] });
export function levelFor(xp: number) {
  let level = 1;
  const threshold = (n: number) => 25 * (n - 1) * n;
  while (level < 1000 && xp >= threshold(level + 1)) level++;
  return { level, from: threshold(level), to: threshold(level + 1) };
}
export const totalXp = (p: Player) => p.results.reduce((sum, r) => sum + r.xp, 0);
export function markAssisted(p: Player, id: string, revealed = false): Player {
  const assisted=p.assisted.includes(id) ? p.assisted : [...p.assisted,id];
  const reveals=revealed && !p.revealed?.includes(id) ? [...(p.revealed ?? []),id] : p.revealed;
  return assisted === p.assisted && reveals === p.revealed ? p : { ...p, assisted, revealed:reveals };
}
export function markSeen(p: Player, id: string): Player {
  const seen=p.seen ?? [];
  return { ...p, seen:[...seen.filter(x => x !== id),id].slice(-512) };
}
export function complete(p: Player, result: GameCompletion): Player {
  if (p.results.some(r => r.id === result.id)) return p;
  const usedHint = result.usedHint || !!result.solutionRevealed || p.assisted.includes(result.id) || !!p.revealed?.includes(result.id);
  const xp = usedHint ? 0 : xpRules[result.difficulty];
  return { ...p, active:(p.active ?? []).filter(id => id !== result.id), results: [...p.results, { ...result, usedHint, solutionRevealed:p.revealed?.includes(result.id) || result.solutionRevealed || undefined, xp }] };
}
export function numerixStats(p: Player) {
  const results=p.results.filter(r => r.game === "numerix"), clean=results.filter(r => !r.usedHint);
  let streak=0;
  for (let i=results.length-1;i>=0 && !results[i].usedHint;i--) streak++;
  return { total:results.length, independent:clean.length, assisted:results.length-clean.length,
    revealed:results.filter(r => r.solutionRevealed).length, streak, xp:results.reduce((n,r) => n+r.xp,0),
    daily:results.filter(r => r.mode === "daily").length, practice:results.filter(r => r.mode === "practice").length,
    averageMs:clean.length ? Math.round(clean.reduce((n,r) => n+r.durationMs,0)/clean.length) : null };
}
export function bestTime(p: Player, difficulty: Difficulty): number | null {
  const times = p.results.filter(r => r.game === "numerix" && r.mode === "practice" &&
    r.difficulty === difficulty && eligible(r)).map(r => r.durationMs);
  return times.length ? Math.min(...times) : null;
}

export function achievements(p: Player): string[] {
  const clean = p.results.filter(r => !r.usedHint);
  const names: string[] = [];
  if (p.results.length >= 1) names.push("Første steg");
  if (p.results.length >= 5) names.push("Fem fullførte oppgaver");
  if (clean.some(r => r.difficulty === "hard")) names.push("Første vanskelige oppgave");
  if (clean.some(r => r.difficulty === "expert")) names.push("Første ekspertoppgave");
  if (clean.length >= 10) names.push("Ti oppgaver uten konkrete hint");
  return names;
}
