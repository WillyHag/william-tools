import type { Difficulty } from "../config/registry";
import type { GameCompletion, Player } from "../types";

export const xpRules: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 35, expert: 50 };
export const avatars = ["orbit", "prism", "wave", "spark"] as const;
export const freshPlayer = (): Player => ({ version: 1, name: "", avatar: "orbit", results: [], assisted: [] });
export function levelFor(xp: number) {
  let level = 1;
  const threshold = (n: number) => 25 * (n - 1) * n;
  while (level < 1000 && xp >= threshold(level + 1)) level++;
  return { level, from: threshold(level), to: threshold(level + 1) };
}
export const totalXp = (p: Player) => p.results.reduce((sum, r) => sum + r.xp, 0);
export function markAssisted(p: Player, id: string): Player {
  return p.assisted.includes(id) ? p : { ...p, assisted: [...p.assisted, id] };
}
export function complete(p: Player, result: GameCompletion): Player {
  if (p.results.some(r => r.id === result.id)) return p;
  const usedHint = result.usedHint || p.assisted.includes(result.id);
  const xp = usedHint ? 0 : xpRules[result.difficulty];
  return { ...p, results: [...p.results, { ...result, usedHint, xp }] };
}
export function bestTime(p: Player, difficulty: Difficulty): number | null {
  const times = p.results.filter(r => r.game === "numerix" && r.mode === "practice" &&
    r.difficulty === difficulty && !r.usedHint).map(r => r.durationMs);
  return times.length ? Math.min(...times) : null;
}

export function achievements(p: Player): string[] {
  const clean = p.results.filter(r => !r.usedHint);
  const names: string[] = [];
  if (p.results.length >= 1) names.push("Første steg");
  if (p.results.length >= 5) names.push("Fem fullførte oppgaver");
  if (clean.some(r => r.difficulty === "hard")) names.push("Første vanskelige oppgave");
  if (clean.some(r => r.difficulty === "expert")) names.push("Første ekspertoppgave");
  if (clean.length >= 10) names.push("Ti oppgaver uten hint");
  return names;
}
