"use client";
import Link from "next/link";
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { usePlatform } from "../components/platform";
import { PublicBeta } from "../config/public-beta";
import { difficulties, difficultyLabel, type Difficulty } from "../config/registry";
import { eligible, formatTime, streaks } from "../progression/performance";
import { bestTime, xpRules } from "../progression/progression";
import { activePracticeIndex, catalogueSize, choosePracticeIndex, dailyPuzzle, practicePuzzle, otherSolutions, readableSteps, solvePuzzle, operators, type Operator } from "./engine";
import { hintFor } from "./hints";
import { elapsed, newBoard, resetBoard, selectTile, undoMove } from "./board";
import { directionalFocus, type Direction } from "./focus-navigation";
import { rewardFor } from "../progression/rewards";
import {gameLevel} from "../progression/balance";
import { ShareResult } from "../sharing/share-dialog";
import { RewardPanel } from "../feedback/reward-panel";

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
function numberLabel(value: number) {
  return value < 0 ? "(−" + Math.abs(value) + ")" : String(value);
}
function spatialFocus(root: HTMLElement, key: Direction) {
  const current = document.activeElement as HTMLElement | null;
  const controls = Array.from(root.querySelectorAll<HTMLElement>("[data-roam]:not(:disabled)"));
  if (!current || !controls.includes(current)) { controls[0]?.focus(); return; }
  const next = directionalFocus(controls.map(el => el.getBoundingClientRect()), controls.indexOf(current), key);
  if (next !== null) controls[next].focus({ preventScroll: true });
}
export default function Numerix({ daily }: { daily: boolean }) {
  const platform = usePlatform();
  const publicBeta=useContext(PublicBeta);
  const { day, progression, difficulty, setDifficulty, indices, advance, openPractice, ready, boards, putBoard, player, assist, finish, session, begin, practiceReady, claimNavigation } = platform;
  const [pinnedDay,setPinnedDay]=useState<string|null>(()=>
    daily?Object.entries(boards).filter(([id,b])=>id.startsWith("numerix:daily:")&&b.startedAt!==null)
      .sort((a,b)=>(b[1].startedAt??0)-(a[1].startedAt??0))[0]?.[0].split(":").at(-1)??null:null);
  const puzzle = useMemo(() => daily ? dailyPuzzle(pinnedDay??day) : practicePuzzle(difficulty, indices[difficulty]), [daily, pinnedDay, day, difficulty, indices]);
  const board = boards[puzzle.id] || newBoard(puzzle, player.assisted.includes(puzzle.id));
  const [celebrationId,setCelebrationId] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<number | "win" | null>(null);
  const [now, setNow] = useState(0);
  const [copyNotice, setCopyNotice] = useState("");
  const id = puzzle.id;
  const alternatives = useMemo(() => board.status === "won" ? otherSolutions(puzzle,board.slots.find(Boolean)?.shape?.key) : [],
    [board.status, board.slots, puzzle]);

  useLayoutEffect(() => {
    if (daily || !ready) return;
    openPractice(difficulty, () => {
      const index=activePracticeIndex(difficulty,player.active ?? []) ??
        choosePracticeIndex(difficulty,Math.floor(Math.random()*catalogueSize(difficulty)),player.seen ?? player.results.map(r => r.id));
      return { index, id:practicePuzzle(difficulty,index).id };
    });
  }, [daily, ready, difficulty, openPractice, player.seen, player.results, player.active]);

  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (target === null) return;
    pendingFocus.current = null;
    area.current?.querySelector<HTMLElement>(target === "win" ? ".gp-win" : '[data-tile="' + target + '"]')?.focus({ preventScroll: true });
  }, [board, id]);
  const started=board.startedAt !== null || board.status === "won";
  useEffect(() => {
    if (board.startedAt === null) return;
    const timer=window.setInterval(()=>setNow(currentTime()),250);
    return ()=>window.clearInterval(timer);
  }, [board.startedAt]);

  function startPuzzle() {
    if (started || !ready || (!daily && !practiceReady[difficulty])) return;
    if(daily)setPinnedDay(day);
    const interrupted=claimNavigation(id) || (player.active ?? []).includes(id);
    pendingFocus.current=0;
    putBoard(id,{ ...newBoard(puzzle,player.assisted.includes(id)), startedAt:currentTime(), recordEligible:!interrupted });
    begin(id);
  }

  function focusTile(index: number | null) {
    if (index !== null) pendingFocus.current = index;
  }
  function tile(index: number, time: number) {
    const next = selectTile(board, index, puzzle, time);
    if (next === board) return;
    if (next.status === "won" && board.status !== "won") {
      setCelebrationId(id);
      const duplicate = player.results.some(r => r.id === id);
      const usedHint = next.usedHint || player.assisted.includes(id) || player.results.some(r=>r.id===id&&r.usedHint);
      next.rewardXp = duplicate || usedHint ? 0 : xpRules[puzzle.difficulty];
      const result = { id, game: "numerix" as const, mode: daily ? "daily" as const : "practice" as const, difficulty: puzzle.difficulty,
        durationMs: next.elapsed, usedHint, strategyUsed:next.strategyUsed === true, recordEligible:next.recordEligible, completedAt: new Date().toISOString() };
      const outcome=platform.award({type:"numerix",result});
      next.rewardXp=outcome.xp+outcome.bonus;
      next.reward=rewardFor(player,session,result,next.rewardXp,outcome);
      finish(result);
    }
    if (next.status === "won") pendingFocus.current = "win";
    else if (next.undo.length > board.undo.length) focusTile(board.selected);
    putBoard(id, next);
  }
  function operator(op: Operator) {
    if (board.status !== "playing") return;
    putBoard(id, { ...board, operator: board.operator === op ? null : op, message: "" });
  }
  function undo(time: number) {
    if (board.status === "won") return;
    const restored = undoMove(board, time);
    const index = restored.slots.findIndex((v, i) => v && v.id !== board.slots[i]?.id);
    focusTile(index >= 0 ? index : board.selected); putBoard(id, restored);
  }
  function restart() {
    if (board.status === "won") return;
    focusTile(0); putBoard(id, resetBoard(board,puzzle));
  }
  function hint() {
    const hintLevel=Math.min(3,board.hintLevel+1);
    if (hintLevel > 1) assist(id);
    putBoard(id, { ...board, strategyUsed:board.strategyUsed || hintLevel === 1, usedHint:board.usedHint || hintLevel > 1, hintLevel,
      message:hintFor(board.slots,puzzle.target,hintLevel,board.undo,board.selected) });
  }
  function showSolution() {
    if (board.status !== "won") assist(id,true);
    const solution=solvePuzzle(puzzle);
    putBoard(id, { ...board, usedHint: board.usedHint || board.status !== "won",
      solutionShown: true, message: solution ? "En løsning er " + solution.expression + " = " + puzzle.target + "." : "Ingen løsning funnet." });
  }
  function nextPuzzle() {
    const index=choosePracticeIndex(difficulty,indices[difficulty]+1,player.seen ?? player.results.map(r => r.id));
    const next=practicePuzzle(difficulty,index);
    platform.dismissCelebration(); setCelebrationId(null); setCopyNotice(""); focusTile(0);
    advance(difficulty,index,id);
    if (!boards[next.id]) {
      const interrupted=(player.active ?? []).includes(next.id) || claimNavigation(next.id);
      putBoard(next.id,{ ...newBoard(next,player.assisted.includes(next.id)), startedAt:currentTime(), recordEligible:!interrupted });
      begin(next.id);
    }
  }
  async function copyResult() {
    const text="Numerix · " + (daily ? "Dagens utfordring" : "Klassisk · " + difficultyLabel(puzzle.difficulty)) +
      "\nLøst på " + clock(board.elapsed) + "\n" + (board.usedHint ? "Med konkrete hint" : "Uten konkrete hint") + "\n" + board.undo.length + " av 3 trekk";
    try { await navigator.clipboard.writeText(text); setCopyNotice("Resultatet er kopiert."); }
    catch { setCopyNotice("Kunne ikke kopiere resultatet i denne nettleseren."); }
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (!started) return;
    if (e.repeat && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); return; }
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).matches("input,textarea,select,[contenteditable]")) return;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault(); spatialFocus(e.currentTarget, e.key as Direction); return;
    }
    if (shortcuts[e.key]) { e.preventDefault(); operator(shortcuts[e.key]); }
    else if (e.key === "Backspace") { e.preventDefault(); undo(currentTime()); }
    else if (e.key === "Escape") { e.preventDefault(); putBoard(id, { ...board, selected: null, operator: null, message: "" }); }
    else if (e.key.toLowerCase() === "r") { e.preventDefault(); restart(); }
    else if (e.key === "Enter" && board.status === "won" && !daily &&
      (e.target === e.currentTarget || e.target === area.current?.querySelector(".gp-win"))) {
      e.preventDefault(); nextPuzzle();
    }
  }
  const best = bestTime(player, puzzle.difficulty);
  const sessionRows=session.filter(r=>r.game === "numerix");
  const currentStreak=streaks(sessionRows).current;
  const sessionXp=sessionRows.reduce((n,r)=>n+r.xp,0);
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">{daily ? "Dagens utfordring" : "Klassisk modus"}</p>
      <h1>Numerix</h1><p>Bruk alle fire tallene én gang for å treffe måltallet.</p></div>
      <Link href="/spill/arkade" className="gp-text-link" prefetch={false}>← Til Arkade</Link></div>
    {daily&&pinnedDay&&pinnedDay!==day&&<p className="gp-note" role="status">Du spiller oppgaven fra {pinnedDay}. Den gir ingen dagsbonus etter UTC-midnatt.</p>}
    {!daily && <fieldset className="gp-difficulties"><legend>Vanskelighetsgrad</legend>
      <div>{difficulties.map(d => <button key={d} type="button" className={"gp-diff " + d}
        aria-pressed={difficulty === d} onClick={() => setDifficulty(d)}>{difficultyLabel(d)}</button>)}</div>
      <p className="gp-note">{descriptions[difficulty]}</p></fieldset>}
    <div className="gp-game-grid">
      <div ref={area} className="gp-board" onKeyDown={keys} tabIndex={-1} aria-label="Numerix spillflate">
        <div className="gp-play-stats" aria-label="Spillstatistikk">
          {!started && <div><span>Tid</span><strong>Ikke startet</strong></div>}
          <div><span>Rekord</span><strong>{daily ? "Klassisk" : best === null ? "–" : formatTime(best)}</strong></div>
          <div><span>På rad</span><strong>{currentStreak}</strong></div>
          <div><span>Økt-XP</span><strong>+{sessionXp}</strong></div>
          <div><span>Spillnivå</span><strong>{gameLevel(platform.progression.xp.numerix).level}</strong></div>
          {!started && <button type="button" className="gp-text-button" aria-pressed={!!player.hideTimer}
            onClick={()=>platform.setPlayer(p=>({...p,hideTimer:!p.hideTimer}))}>{player.hideTimer ? "Vis tid" : "Skjul tid"}</button>}
        </div>
        {!started ? <div className="gp-start-panel">
          <span className="gp-start-art" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M20 12 52 32 20 52Z" fill="currentColor"/></svg></span>
          <h2>Klar for Numerix?</h2>
          <p>Tallene og målet vises når du starter. Klokken begynner samtidig.</p>
          {(player.active ?? []).includes(id) && <p className="gp-note">Dette forsøket har vært åpnet før og kan ikke gi tidsrekord etter gjenåpning.</p>}
          <button type="button" className="gp-button" onClick={startPuzzle} disabled={!ready || (!daily && !practiceReady[difficulty])}>Start oppgaven →</button>
        </div> : <>
        <div className={"gp-target " + (board.status === "won" ? "won" : "")}>
          <div><span>Måltall</span><strong>{puzzle.target}</strong></div>
          <div className="gp-target-time"><span>Tid</span><b>{player.hideTimer ? "Skjult" : formatTime(board.startedAt === null ? board.elapsed : elapsed(board,Math.max(now,board.startedAt)))}</b>
            <button type="button" className="gp-text-button" aria-pressed={!!player.hideTimer}
              onClick={()=>platform.setPlayer(p=>({...p,hideTimer:!p.hideTimer}))}>{player.hideTimer ? "Vis tid" : "Skjul tid"}</button></div>
          {board.status === "won" && <span>✓ Truffet</span>}
        </div>
        {board.status === "won" ? <div className="gp-win" role="status" tabIndex={-1}>
          {board.reward && <RewardPanel reward={board.reward} seed={id} durationMs={board.elapsed} assisted={board.usedHint} celebrate={celebrationId === id}/>}
          <div className="gp-actions">
            {daily ? <><Link href="/spill" className="gp-button" prefetch={false}>Til I dag →</Link>
              <ShareResult data={{kind:"numerix",day:id.split(":").at(-1)??day,durationMs:board.elapsed,assisted:board.usedHint,
                record:Boolean(board.rewardXp&&progression.dailyHistory?.days[id.split(":").at(-1)??day]?.numerix?.record)}}/>
              <button className="gp-secondary" onClick={()=>{setCelebrationId(null);putBoard(id,newBoard(puzzle,player.assisted.includes(id)));}}>Spill dagens igjen</button>
              <Link href="/spill/numerix" className="gp-text-link" prefetch={false}>Spill klassisk →</Link></> :
              <button className="gp-button" onClick={nextPuzzle}>Neste oppgave →</button>}
            <button className="gp-secondary" onClick={showSolution}>Se løsning</button>
            <Link href="/spill/min-profil#numerix-statistikk" className="gp-text-link" prefetch={false}>Se statistikk</Link>
            {!daily&&<button className="gp-text-button" onClick={() => void copyResult()}>Kopier resultat</button>}
            <Link href="/spill/arkade" className="gp-text-link" prefetch={false}>Til Arkade</Link>
          </div>
          {copyNotice && <p role="status">{copyNotice}</p>}
          <details className="gp-alternatives"><summary>Din løsning</summary><ol>{board.undo.map(({ calculation:c },i) =>
              <li key={i}>{numberLabel(c.left)} {c.operator} {numberLabel(c.right)} = {c.result}</li>)}</ol></details>
          {alternatives.length > 0 && <details className="gp-alternatives"><summary>Andre løsninger</summary>
            {alternatives.map((s,i) => <div key={s.key}><h3>Alternativ {i+1}</h3><ol>
              {readableSteps(puzzle.numbers,s).map((line,j) => <li key={j}>{line}</li>)}
            </ol></div>)}
          </details>}
        </div> : <>
          <p className="gp-board-instruction">{board.selected === null ? "Velg en tallbrikke." :
            board.operator === null ? "Velg et regnetegn." : "Velg neste tall."}</p>
          <div className="gp-tiles">{board.slots.map((v, i) => v ?
            <button key={i} data-roam data-tile={i} type="button" className={"gp-tile" + (v.id === "r" + (board.undo.length-1) ? " gp-merged" : "")}
              aria-label={"Brikke " + (i+1) + ", " + v.value} aria-pressed={board.selected === i}
              onClick={() => tile(i, currentTime())}>{v.value}</button> : <span key={i} className="gp-empty" aria-hidden="true" />)}</div>
          <div className="gp-operators" aria-label="Regnetegn">{operators.map(op =>
            <button key={op} data-roam type="button" aria-label={op === "+" ? "Pluss" : op === "−" ? "Minus" : op === "×" ? "Gange" : "Dele"}
              aria-pressed={board.operator === op} onClick={() => operator(op)}>{symbols[op]}</button>)}</div>
          <div className="gp-actions">
            <button data-roam className="gp-secondary" onClick={() => undo(currentTime())} disabled={!board.undo.length}>Angre</button>
            <button data-roam className="gp-secondary" onClick={restart}>Nullstill brett</button>
            <button data-roam className="gp-secondary" onClick={hint} aria-describedby="gp-hint-policy">{board.hintLevel === 0 ? "Strategitips" : board.hintLevel === 1 ? "Neste hint · 0 XP" : board.hintLevel === 2 ? "Konkret trekk · 0 XP" : "Konkret trekk · 0 XP"}</button>
            <button data-roam className="gp-text-button" onClick={showSolution} aria-describedby="gp-hint-policy">Se løsning</button>
          </div>
          {!board.recordEligible && <p className="gp-note">Dette avbrutte forsøket kan ikke gi tidsrekord.</p>}
          <p id="gp-hint-policy" className="gp-note">Strategitips gir full XP. Konkrete hint og vist løsning gir 0 XP og ingen tidsrekord.</p>
        </>}
        <p className="gp-feedback" role="status" key={board.message}>{board.message}</p>
        </>}
      </div>
      <aside className="gp-game-side">
        <section className="gp-panel gp-calculations" aria-label="Utregning" aria-live="polite">
          <h2>Utregning</h2>
          {!started ? <p>Utregningen vises når du har startet og kombinert brikker.</p> : board.undo.length ? <ol>{board.undo.map(({ calculation: c }, index) =>
            <li key={index}>{numberLabel(c.left)} {c.operator} {numberLabel(c.right)} = <strong>{c.result}</strong></li>)}</ol> :
            <p>Regnestykkene vises her når du kombinerer brikker.</p>}
        </section>
        <section className="gp-panel">
          <h2>Oppgaven</h2>
          <p>{difficultyLabel(puzzle.difficulty)} · {xpRules[puzzle.difficulty]} XP uten konkrete hint</p>
          {session.length > 0 && <p className="gp-note">Denne økten · {sessionRows.filter(eligible).length} løst uten konkrete hint · {sessionXp} XP</p>}
          {best !== null && <p>Beste tid i klassisk {formatTime(best)}</p>}
          <details><summary>Tastatur og regler</summary>
            <p>Piltaster flytter fokus. Enter eller mellomrom velger. +, −, *, / velger regnetegn. Backspace angrer, R starter på nytt og Escape avbryter valget.</p>
            <p>Deling må gi et helt tall. Negative mellomresultater er tillatt. Strategitips gir full XP. Konkrete hint og løsning gir 0 XP og ingen tidsrekord.</p>
            {!publicBeta&&<p><Link href="/numerix-feiring" prefetch={false}>Se eksempler på feiringer</Link></p>}
          </details>
        </section>
      </aside>
    </div>
  </section>;
}
