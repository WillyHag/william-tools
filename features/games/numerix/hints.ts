import { solveOne, type Tile } from "./solver";
import type { Snapshot } from "./board";

export function hintFor(slots: readonly (Tile | null)[], target: number, level: number,
  history: readonly Snapshot[], selected: number | null): string {
  const available=slots.filter((t): t is Tile => t !== null);
  // Prefer a valid opening involving the selected tile, when one exists.
  const ordered=selected === null || !slots[selected] ? available :
    [slots[selected]!, ...available.filter(t => t.id !== slots[selected]!.id)];
  const solution=solveOne(ordered,target);
  const step=solution?.steps[0];
  if (!step) {
    for (let count=1;count<=history.length;count++) {
      const previous=history[history.length-count].slots.filter((t): t is Tile => t !== null);
      if (solveOne(previous,target))
        return "Oppgaven kan ikke løses herfra. Angre " + (count === 1 ? "det siste trekket." : "de siste " + count + " trekkene.");
    }
    return "Oppgaven kan ikke løses med brikkene som er igjen. Start på nytt.";
  }
  const a=ordered.find(t => t.id === step.a), b=ordered.find(t => t.id === step.b);
  if (!a || !b) return "Start på nytt for å prøve en ny vei.";
  if (level <= 1) {
    const final=solution!.steps.at(-1)?.op;
    if (final === "÷") return "Se etter en heltallsdeling som gir måltallet.";
    if (final === "×") return "Se etter to faktorer som gir måltallet.";
    if (final === "−") return "Se etter en differanse som gir måltallet.";
    return "Se etter to delresultater som kan legges sammen til måltallet.";
  }
  if (level === 2) return "Se nærmere på " + a.value + " og " + b.value + ".";
  return "Prøv " + a.value + " " + step.op + " " + b.value + ".";
}
