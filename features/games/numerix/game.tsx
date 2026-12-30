"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { usePlatform } from "../components/platform";
import { difficulties, difficultyLabel, type Difficulty } from "../config/registry";
import { bestTime, xpRules } from "../progression/progression";
import { dailyPuzzle, practicePuzzle, hintMove, operators, type Operator } from "./engine";
import { elapsed, newBoard, selectTile, undoMove, type Board } from "./board";

const currentTime = () => Date.now();
const symbols: Record<Operator, string> = { "+": "+", "−": "−", "×": "×", "÷": "÷" };
const shortcuts: Record<string, Operator> = { "+": "+", "-": "−", "−": "−", "*": "×", x: "×", X: "×", "/": "÷" };
const descriptions: Record<Difficulty, string> = {
  easy: "Flere mulige løsninger og enkle mellomregninger.",
  medium: "Flere valg i regnerekkefølgen. Deling kan være nyttig.",
  hard: "Færre gode åpninger og mer krevende mellomregninger.",
  expert: "Få løsningsveier. Deling kan være nødvendig.",
};
function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s/60)).padStart(2,"0") + ":" + String(s%60).padStart(2,"0");
}
function spatialFocus(root: HTMLElement, key: string) {
  const current = document.activeElement as HTMLElement | null;
  const controls = Array.from(root.querySelectorAll<HTMLElement>("[data-roam]:not(:disabled)"));
  if (!current || !controls.includes(current)) { controls[0]?.focus(); return; }
  const a = current.getBoundingClientRect(), ax = a.x+a.width/2, ay = a.y+a.height/2;
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  const sign = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  let best: HTMLElement | null = null, score = Infinity;
  for (const el of controls) {
    if (el === current) continue;
    const b = el.getBoundingClientRect(), dx = b.x+b.width/2-ax, dy = b.y+b.height/2-ay;
    const primary = (horizontal ? dx : dy)*sign, cross = Math.abs(horizontal ? dy : dx);
    if (primary <= 2) continue;
    const cost = primary + cross*2;
    if (cost < score) { score = cost; best = el; }
  }
  best?.focus({ preventScroll: true });
}
export default function Numerix({ daily }: { daily: boolean }) {
  const platform = usePlatform();
  const { day, difficulty, setDifficulty, indices, advance, boards, putBoard, player, assist, finish } = platform;
  const puzzle = daily ? dailyPuzzle(day) : practicePuzzle(difficulty, indices[difficulty]);
  const board = boards[puzzle.id] || newBoard(puzzle, player.assisted.includes(puzzle.id));
  const boardRefs = useRef<Record<string, Board>>({});
  const area = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const id = puzzle.id;

  useEffect(() => { boardRefs.current[id] = board; }, [id, board]);
  useEffect(() => {
    const resume = window.setTimeout(() => {
      const previous = boardRefs.current[id];
      if (previous && previous.startedAt === null && previous.status === "playing" &&
        (previous.elapsed > 0 || previous.undo.length > 0 || previous.selected !== null)) {
        putBoard(id, { ...previous, startedAt: currentTime() });
      }
    }, 0);
    const pause = () => {
      const b = boardRefs.current[id];
      if (b.startedAt !== null) putBoard(id, { ...b, elapsed: elapsed(b, currentTime()), startedAt: null });
    };
    const visibility = () => {
      if (document.hidden) pause();
      else {
        const b = boardRefs.current[id];
        if (b.startedAt === null && b.status === "playing" && (b.elapsed > 0 || b.undo.length || b.selected !== null))
          putBoard(id, { ...b, startedAt: currentTime() });
      }
    };
    document.addEventListener("visibilitychange", visibility);
    const timer = window.setInterval(() => setNow(currentTime()), 250);
    return () => { window.clearTimeout(resume); pause(); document.removeEventListener("visibilitychange", visibility); window.clearInterval(timer); };
  }, [id, putBoard]);

  function cue(win = false) {
    if (!sound) return;
    try {
      const ctx = audio.current || new AudioContext(); audio.current = ctx;
      if (ctx.state === "suspended") void ctx.resume();
      (win ? [523, 659, 784] : [392]).forEach((hz, i) => {
        const start = ctx.currentTime+i*.065, osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.frequency.value = hz; gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(.025, start+.01); gain.gain.exponentialRampToValueAtTime(.001,start+.1);
        osc.connect(gain); gain.connect(ctx.destination); osc.start(start); osc.stop(start+.11);
      });
    } catch { /* Sound is optional. */ }
  }
  function focusTile(index: number | null) {
    if (index !== null) requestAnimationFrame(() => area.current?.querySelector<HTMLElement>('[data-tile="' + index + '"]')?.focus({ preventScroll: true }));
  }
  function tile(index: number, time: number) {
    const next = selectTile(board, index, puzzle, time);
    if (next === board) return;
    if (next.status === "won" && board.status !== "won") {
      const duplicate = player.results.some(r => r.id === id);
      const usedHint = next.usedHint || player.assisted.includes(id);
      next.rewardXp = duplicate || usedHint ? 0 : xpRules[puzzle.difficulty];
      finish({ id, game: "numerix", mode: daily ? "daily" : "practice", difficulty: puzzle.difficulty,
        durationMs: next.elapsed, usedHint, completedAt: new Date().toISOString() });
    }
    putBoard(id, next); cue(next.status === "won");
    if (next.status === "won") requestAnimationFrame(() => area.current?.querySelector<HTMLElement>(".gp-win")?.focus({ preventScroll: true }));
    else if (next.undo.length > board.undo.length) focusTile(board.selected);
  }
  function operator(op: Operator) {
    if (board.status !== "playing") return;
    putBoard(id, { ...board, operator: board.operator === op ? null : op, message: "" }); cue();
  }
  function undo(time: number) {
    if (board.status === "won") return;
    const restored = undoMove(board, time);
    const index = restored.slots.findIndex((v, i) => v && v.id !== board.slots[i]?.id);
    putBoard(id, restored); focusTile(index >= 0 ? index : board.selected);
  }
  function restart() {
    putBoard(id, newBoard(puzzle, board.usedHint || player.assisted.includes(id))); focusTile(0);
  }
  function hint() {
    assist(id);
    const move = hintMove(board.slots.filter((v): v is NonNullable<typeof v> => v !== null), puzzle.target);
    const a = move && board.slots.find(t => t?.id === move.a), b = move && board.slots.find(t => t?.id === move.b);
    putBoard(id, { ...board, usedHint: true, message: a && b && move ?
      "Prøv " + a.value + " " + move.op + " " + b.value + "." : "Ingen vei til målet herfra. Angre et trekk eller start på nytt." });
  }
  function showSolution() {
    if (board.status !== "won") assist(id);
    putBoard(id, { ...board, usedHint: board.usedHint || board.status !== "won",
      solutionShown: true, message: "En løsning er " + puzzle.solution + " = " + puzzle.target + "." });
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).matches("input,textarea,select,[contenteditable]")) return;
    if (e.key.startsWith("Arrow")) { e.preventDefault(); spatialFocus(e.currentTarget, e.key); return; }
    if (shortcuts[e.key]) { e.preventDefault(); operator(shortcuts[e.key]); }
    else if (e.key === "Backspace") { e.preventDefault(); undo(currentTime()); }
    else if (e.key === "Escape") { e.preventDefault(); putBoard(id, { ...board, selected: null, operator: null, message: "" }); }
    else if (e.key.toLowerCase() === "r") { e.preventDefault(); restart(); }
    else if (e.key === "Enter" && board.status === "won" && !daily && e.target === e.currentTarget) {
      e.preventDefault(); advance(difficulty);
    }
  }
  const best = bestTime(player, puzzle.difficulty);
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">{daily ? "Dagens utfordring" : "Fri øving"}</p>
      <h1>Numerix</h1><p>Bruk alle fire tallene én gang for å treffe måltallet.</p></div>
      <Link href="/spill/arkade" className="gp-text-link" prefetch={false}>← Til Arkade</Link></div>
    {!daily && <fieldset className="gp-difficulties"><legend>Vanskelighetsgrad</legend>
      <div>{difficulties.map(d => <button key={d} type="button" className={"gp-diff " + d}
        aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>{difficultyLabel(d)}</button>)}</div>
      <p className="gp-note">{descriptions[difficulty]}</p></fieldset>}
    <div className="gp-game-grid">
      <div ref={area} className="gp-board" onKeyDown={keys} tabIndex={-1} aria-label="Numerix spillflate">
        <div className={"gp-target " + (board.status === "won" ? "won" : "")}>
          <span>Måltall</span><strong>{puzzle.target}</strong><span>{board.status === "won" ? "✓ Truffet" : "Numerix"}</span>
        </div>
        {board.status === "won" ? <div className="gp-win" role="status" tabIndex={-1}>
          <span className="gp-win-mark" aria-hidden="true">✓</span><h2>Der satt den!</h2>
          <p>{clock(board.elapsed)} · {difficultyLabel(puzzle.difficulty)} · +{board.rewardXp ?? 0} XP</p>
          <p className="gp-note">{board.usedHint ? "Hint eller løsning ble brukt. Oppgaven gir 0 XP og ingen tidsrekord." :
            board.rewardXp === 0 ? "Denne oppgaven er allerede registrert." : "Oppgaven er fullført."}</p>
          <div className="gp-actions">
            {daily ? <Link href="/spill/numerix" className="gp-button" prefetch={false}>Øv videre →</Link> :
              <button className="gp-button" onClick={() => { advance(difficulty); focusTile(0); }}>Neste oppgave →</button>}
            <button className="gp-secondary" onClick={showSolution}>Se løsning</button>
            <Link href="/spill/arkade" className="gp-text-link" prefetch={false}>Til Arkade</Link>
          </div>
        </div> : <>
          <p className="gp-board-instruction">{board.selected === null ? "Velg en tallbrikke." :
            board.operator === null ? "Velg et regnetegn." : "Velg neste tall."}</p>
          <div className="gp-tiles">{board.slots.map((v, i) => v ?
            <button key={i} data-roam data-tile={i} type="button" className="gp-tile"
              aria-label={"Brikke " + (i+1) + ", " + v.value} aria-pressed={board.selected === i}
              onClick={() => tile(i, currentTime())}>{v.value}</button> : <span key={i} className="gp-empty" aria-hidden="true" />)}</div>
          <div className="gp-operators" aria-label="Regnetegn">{operators.map(op =>
            <button key={op} data-roam type="button" aria-label={op === "+" ? "Pluss" : op === "−" ? "Minus" : op === "×" ? "Gange" : "Dele"}
              aria-pressed={board.operator === op} onClick={() => operator(op)}>{symbols[op]}</button>)}</div>
          <div className="gp-actions">
            <button data-roam className="gp-secondary" onClick={() => undo(currentTime())} disabled={!board.undo.length}>Angre</button>
            <button data-roam className="gp-secondary" onClick={restart}>Start på nytt</button>
            <button data-roam className="gp-secondary" onClick={hint}>Hint</button>
            <button data-roam className="gp-text-button" onClick={showSolution}>Se løsning</button>
          </div>
        </>}
        <p className="gp-feedback" role="status">{board.message}</p>
      </div>
      <aside className="gp-panel gp-game-side">
        <h2>Oppgaven</h2><p>Tid {clock(board.startedAt === null ? board.elapsed : elapsed(board, Math.max(now, board.startedAt)))}</p>
        <p>{difficultyLabel(puzzle.difficulty)} · {xpRules[puzzle.difficulty]} XP uten hint</p>
        {best !== null && <p>Beste øvingstid {clock(best)}</p>}
        <label className="gp-sound"><input type="checkbox" checked={sound} onChange={e => setSound(e.target.checked)} /> Spill lyd</label>
        <details><summary>Tastatur og regler</summary>
          <p>Piltaster flytter fokus. Enter eller mellomrom velger. +, −, *, / velger regnetegn. Backspace angrer, R starter på nytt og Escape avbryter valget.</p>
          <p>Deling må gi et helt tall. Negative mellomresultater er tillatt. Hint eller løsning gir 0 XP og ingen tidsrekord.</p>
        </details>
      </aside>
    </div>
  </section>;
}
