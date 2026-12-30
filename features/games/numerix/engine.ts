import bank from "./puzzles.json";
import type { Difficulty } from "../config/registry";
import { dailyId, stableHash } from "../config/daily";

export type Operator = "+" | "−" | "×" | "÷";
export type Tile = { id: string; value: number; expression: string };
export type Puzzle = { id: string; numbers: number[]; target: number; solution: string; difficulty: Difficulty };
export const operators: readonly Operator[] = ["+", "−", "×", "÷"];

export function calculate(a: number, b: number, op: Operator): number | null {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return null;
  if (op === "÷" && (b === 0 || a % b !== 0)) return null;
  const n = op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b;
  return Number.isSafeInteger(n) ? n : null;
}
export function tiles(numbers: number[]): Tile[] {
  return numbers.map((value, i) => ({ id: "n" + i, value, expression: String(value) }));
}
export function combine(a: Tile, b: Tile, op: Operator, id: string): Tile | null {
  if (a.id === b.id) return null;
  const value = calculate(a.value, b.value, op);
  return value === null ? null : { id, value, expression: "(" + a.expression + " " + op + " " + b.expression + ")" };
}
export function practicePuzzle(difficulty: Difficulty, index: number): Puzzle {
  const list = bank[difficulty], i = ((index % list.length) + list.length) % list.length;
  return { ...list[i], id: "numerix:practice:v1:" + difficulty + ":" + i, difficulty };
}
export function dailyPuzzle(day: string): Puzzle {
  const i = stableHash(day) % bank.easy.length;
  return { ...bank.easy[i], id: dailyId("numerix", day), difficulty: "easy" };
}

// Search the actual remaining tiles so a hint is valid even after an earlier move.
export function hintMove(current: Tile[], target: number): { a: string; b: string; op: Operator } | null {
  const visited = new Set<string>();
  function search(ts: Tile[], first: { a: string; b: string; op: Operator } | null, depth: number):
    { a: string; b: string; op: Operator } | null {
    if (ts.length === 1) return ts[0].value === target ? first : null;
    const key = ts.map(t => t.value).sort((a,b) => a-b).join(",");
    if (visited.has(key)) return null;
    visited.add(key);
    for (let i=0;i<ts.length;i++) for (let j=0;j<ts.length;j++) {
      if (i === j) continue;
      for (const op of operators) {
        if ((op === "+" || op === "×") && j < i) continue;
        const next = combine(ts[i], ts[j], op, "h" + depth);
        if (!next) continue;
        const move = first || { a: ts[i].id, b: ts[j].id, op };
        const found = search([...ts.filter((_, k) => k !== i && k !== j), next], move, depth+1);
        if (found) return found;
      }
    }
    return null;
  }
  return search(current, null, 0);
}
