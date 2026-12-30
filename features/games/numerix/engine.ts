import catalogue from "./catalogue.json";
import legacyDaily from "./legacy-daily.json";
import type { Difficulty } from "../config/registry";
import { NUMERIX_DAILY_V2_START, numerixDailyId, stableHash } from "../config/daily";
import { calculate, type Operator } from "./arithmetic";
import { combineShape, solveOne, solutions, tiles, type Tile, type Solution } from "./solver";
import { canonical } from "./difficulty";
export { calculate, operators, type Operator } from "./arithmetic";
export { tiles, type Tile } from "./solver";

export type Puzzle = { id: string; numbers: number[]; target: number; difficulty: Difficulty };
type Row = number[];
// Frozen daily mapping. A later catalogue must use a new version and future UTC cutoff.
const DAILY_V2_SIZE = 1000;
export const DAILY_V2_START = NUMERIX_DAILY_V2_START;
export function catalogueSize(difficulty: Difficulty): number { return catalogue[difficulty].length; }
function practiceId(difficulty: Difficulty, row: number[]): string {
  return "numerix:practice:v2:" + difficulty + ":" + canonical(row.slice(0,4),row[4]);
}
// A saved active puzzle can be reopened without making it record-eligible.
export function activePracticeIndex(difficulty: Difficulty, active: readonly string[]): number | null {
  for (let j=active.length-1;j>=0;j--) {
    if (!active[j].startsWith("numerix:practice:v2:" + difficulty + ":")) continue;
    const index=catalogue[difficulty].findIndex(row=>practiceId(difficulty,row) === active[j]);
    if (index >= 0) return index;
  }
  return null;
}
// Scan at most one catalogue cycle. When all entries are recent, pick the oldest.
export function choosePracticeIndex(difficulty: Difficulty, start: number, recent: readonly string[]): number {
  const rows: Row[] = catalogue[difficulty], seen = new Map(recent.map((id,i) => [id,i]));
  let oldest = 0, oldestAge = Infinity;
  for (let offset=0;offset<rows.length;offset++) {
    const i=((start+offset)%rows.length+rows.length)%rows.length;
    const age=seen.get(practiceId(difficulty,rows[i]));
    if (age === undefined) return i;
    if (age < oldestAge) { oldestAge=age; oldest=i; }
  }
  return oldest;
}
export function practicePuzzle(difficulty: Difficulty, index: number): Puzzle {
  const rows: Row[] = catalogue[difficulty], i = ((index % rows.length) + rows.length) % rows.length;
  const row = rows[i], values = row.slice(0,4), target = row[4], key = canonical(values,target);
  // Stable ordering gives equal-valued tiles independent IDs without always sorting the board.
  let seed = stableHash(key);
  for (let j=values.length-1;j>0;j--) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    const k=seed % (j+1); [values[j],values[k]]=[values[k],values[j]];
  }
  return { id:practiceId(difficulty,row), numbers:values, target, difficulty };
}
export function dailyPuzzle(day: string): Puzzle {
  if (day < DAILY_V2_START) {
    const row = legacyDaily[stableHash(day) % legacyDaily.length];
    return { id:numerixDailyId(day), numbers:[...row.numbers], target:row.target, difficulty:"easy" };
  }
  const days = Math.floor((Date.parse(day + "T00:00:00Z") - Date.parse(DAILY_V2_START + "T00:00:00Z")) / 86400000);
  const p=practicePuzzle("easy", (days * 337) % DAILY_V2_SIZE);
  return { ...p, id:numerixDailyId(day) };
}
export function combine(a: Tile, b: Tile, op: Operator, id: string): Tile | null {
  if (a.id === b.id) return null;
  const value=calculate(a.value,b.value,op);
  return value === null ? null : { id, value, expression:"(" + a.expression + " " + op + " " + b.expression + ")",
    shape:combineShape(a.shape ?? { key:"n" + a.value }, b.shape ?? { key:"n" + b.value }, op) };
}
export function hintMove(current: Tile[], target: number): { a: string; b: string; op: Operator } | null {
  const step=solveOne(current,target)?.steps[0];
  return step ? { a:step.a, b:step.b, op:step.op } : null;
}
export function solvePuzzle(p: Puzzle): Solution | null {
  return solutions(tiles(p.numbers),p.target)[0] ?? null;
}
export function otherSolutions(p: Puzzle, ownKey?: string): Solution[] {
  const all=solutions(tiles(p.numbers),p.target).filter(s => s.clean && s.key !== ownKey);
  const selected: Solution[] = [], openings = new Set<string>();
  for (const s of all) {
    if (s.openings.every(o => openings.has(o))) continue;
    selected.push(s); s.openings.forEach(o => openings.add(o));
    if (selected.length === 3) return selected;
  }
  return [...selected,...all.filter(s => !selected.includes(s))].slice(0,3);
}
export function readableSteps(numbers: readonly number[], solution: Solution): string[] {
  const values = new Map(tiles(numbers).map(t => [t.id,t.value]));
  return solution.steps.map((s,i) => {
    const a=values.get(s.a)!, b=values.get(s.b)!;
    values.set("s" + i,s.value);
    return a + " " + s.op + " " + b + " = " + s.value;
  });
}
