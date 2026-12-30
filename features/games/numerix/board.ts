import { combine, tiles, type Operator, type Puzzle, type Tile } from "./engine";
import type { Reward } from "../progression/rewards";

export type Calculation = { left: number; operator: Operator; right: number; result: number };
export type Snapshot = { slots: (Tile | null)[]; calculation: Calculation };
export type Board = {
  slots: (Tile | null)[]; selected: number | null; operator: Operator | null;
  undo: Snapshot[]; status: "playing" | "won" | "stuck"; message: string;
  recordEligible: boolean; strategyUsed?: boolean; rewardXp?: number; reward?: Reward; elapsed: number; startedAt: number | null; usedHint: boolean; solutionShown: boolean; hintLevel: number;
};
export function newBoard(p: Puzzle, usedHint = false): Board {
  return { slots: tiles(p.numbers), selected: null, operator: null, undo: [], status: "playing",
    message: "", recordEligible:true, elapsed: 0, startedAt: null, usedHint, solutionShown: false, hintLevel: 0 };
}
export function elapsed(b: Board, now: number): number { return b.elapsed + (b.startedAt === null ? 0 : Math.max(0, now - b.startedAt)); }
export function selectTile(b: Board, index: number, p: Puzzle, now: number): Board {
  const tile = b.slots[index];
  if (!tile || b.status !== "playing") return b;
  if (b.selected === index) return { ...b, selected: null, operator: null, message: "" };
  if (b.selected === null || !b.operator) return { ...b, selected: index, message: "", startedAt: b.startedAt ?? now };
  const first = b.slots[b.selected];
  if (!first) return b;
  const result = combine(first, tile, b.operator, "r" + b.undo.length);
  if (!result) return { ...b, message: b.operator === "÷" ? "Delingen må gi et helt tall og kan ikke ha null som divisor." : "Ugyldig regneoperasjon." };
  const slots = b.slots.slice();
  slots[b.selected] = result; slots[index] = null;
  const finished = slots.filter(Boolean).length === 1;
  const status = finished ? result.value === p.target ? "won" : "stuck" : "playing";
  return { ...b, slots, selected: null, operator: null, undo: [...b.undo, { slots: b.slots,
    calculation: { left: first.value, operator: b.operator, right: tile.value, result: result.value } }],
    status, message: status === "stuck" ? "Målet ble ikke truffet. Angre eller start på nytt." : "",
    elapsed: status === "won" ? elapsed(b, now) : b.elapsed,
    startedAt: status === "won" ? null : b.startedAt ?? now };
}
export function undoMove(b: Board, now: number): Board {
  const last = b.undo.at(-1);
  return last ? { ...b, slots: last.slots, undo: b.undo.slice(0,-1), selected: null, operator: null,
    status: "playing", elapsed: elapsed(b, now), startedAt: now, message: "Siste trekk er angret." } : { ...b, selected: null, operator: null };
}

export function resetBoard(b: Board, p: Puzzle): Board {
  return { ...b, slots:tiles(p.numbers), selected:null, operator:null, undo:[], status:"playing",
    message:"Brettet er nullstilt.", reward:undefined, rewardXp:undefined };
}
