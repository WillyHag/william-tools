import type { Difficulty } from "../config/registry";
import { solutions, tiles, type Solution } from "./solver";

export const difficultyModel = {
  easy: { min: 0, max: 3, maxNumber: 9, maxTarget: 60 },
  medium: { min: 4, max: 6, maxNumber: 12, maxTarget: 100 },
  hard: { min: 7, max: 9, maxNumber: 15, maxTarget: 150 },
  expert: { min: 10, max: 99, maxNumber: 18, maxTarget: 200 },
} as const;
export const levels: readonly Difficulty[] = ["easy","medium","hard","expert"];
export type Assessment = { score: number; level: Difficulty; structures: number; openings: number; divisionRequired: boolean; best: Solution };

// The easiest clean route sets the arithmetic burden. Fewer clean structures
// and opening choices raise the score. These thresholds need human calibration.
export function assess(numbers: readonly number[], target: number): Assessment | null {
  if (numbers.length !== 4 || numbers.some(n => !Number.isInteger(n) || n < 1 || n > 18) ||
    !Number.isInteger(target) || target < 2 || target > 200 || numbers.includes(target)) return null;
  const all = solutions(tiles(numbers),target).filter(s => s.clean);
  if (!all.length) return null;
  const openings = new Set(all.flatMap(s => s.openings)).size;
  const cost = Math.min(...all.map(s => s.cost));
  const divisionRequired = all.every(s => s.divisions > 0);
  const rawScore = Math.max(0,5 - all.length) + Math.max(0,4 - openings) + cost + (divisionRequired ? 1 : 0);
  const score = divisionRequired ? Math.max(difficultyModel.medium.min,rawScore) : rawScore;
  const level: Difficulty = score <= difficultyModel.easy.max && !divisionRequired ? "easy" :
    score <= difficultyModel.medium.max ? "medium" : score <= difficultyModel.hard.max ? "hard" : "expert";
  return { score, level, structures:all.length, openings, divisionRequired, best:all[0] };
}
export function canonical(numbers: readonly number[], target: number): string {
  return [...numbers].sort((a,b) => a-b).join("-") + ":" + target;
}
