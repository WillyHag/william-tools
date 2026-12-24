"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { continents, countries } from "../lib/countries";
import WorldMap from "./world-map";

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
const labels: Record<string, string> = { "Africa": "AFRIKA", "Asia": "ASIA", "Europe": "EUROPA", "North America": "NORD-AMERIKA", "South America": "SØR-AMERIKA", "Oceania": "OSEANIA" };
type LeaderboardEntry = { name: string; mode: string; found: number; total: number; percent: number; seconds: number; createdAt: string };

export default function WorldQuiz() {
  const [selection, setSelection] = useState<string>("World");
  const [phase, setPhase] = useState<"ready" | "running" | "finished">("ready");
  const [answers, setAnswers] = useState<string[]>([]);
  const [guess, setGuess] = useState("");
  const [message, setMessage] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [playerName, setPlayerName] = useState("");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardNotice, setLeaderboardNotice] = useState("");
  const [savingScore, setSavingScore] = useState(false);
  const [scoreSaved, setScoreSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeCountries = useMemo(() => selection === "World" ? countries : countries.filter((country) => country.continent === selection), [selection]);
  const found = new Set(answers);
  const limit = selection === "World" ? 15 * 60 : 6 * 60;
  const bestKey = `william-world-quiz-best-${selection}`;
  const remaining = Math.max(0, limit - seconds);
  const percent = activeCountries.length ? Math.round((answers.length / activeCountries.length) * 100) : 0;

  useEffect(() => {
    const value = Number(window.localStorage.getItem(bestKey));
    setBest(value > 0 ? value : null);
  }, [bestKey]);

  useEffect(() => {
    if (phase !== "running") return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [phase]);

  useEffect(() => {
    const controller = new AbortController();
    setLeaderboardLoading(true);
    setLeaderboardNotice("");
    fetch("/api/leaderboard?mode=" + encodeURIComponent(selection), { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Topplisten er ikke tilgjengelig.");
        setLeaderboard(data.entries as LeaderboardEntry[]);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLeaderboardNotice(error instanceof Error ? error.message : "Topplisten er ikke tilgjengelig.");
      })
      .finally(() => { if (!controller.signal.aborted) setLeaderboardLoading(false); });
    return () => controller.abort();
  }, [selection]);
  useEffect(() => {
    if (phase !== "running" || startedAt === null) return;
    const interval = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(elapsed);
      if (elapsed >= limit) setPhase("finished");
    }, 250);
    return () => window.clearInterval(interval);
  }, [phase, startedAt, limit]);

  useEffect(() => {
    if (phase === "running" && answers.length === activeCountries.length) setPhase("finished");
  }, [answers.length, activeCountries.length, phase]);

  useEffect(() => {
    if (phase === "finished") {
      const score = Math.round((answers.length / Math.max(activeCountries.length, 1)) * 100);
      if (best === null || score > best) {
        setBest(score);
        window.localStorage.setItem(bestKey, String(score));
      }
    }
  }, [phase, answers.length, activeCountries.length, best, bestKey]);

  function start() {
    setAnswers([]);
    setGuess("");
    setMessage("");
    setScoreSaved(false);
    setLeaderboardNotice("");
    setSeconds(0);
    setStartedAt(Date.now());
    setPhase("running");
  }

  async function saveScore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingScore || !playerName.trim()) return;
    setSavingScore(true);
    setLeaderboardNotice("");
    try {
      const response = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName.trim(), mode: selection, found: answers.length, total: activeCountries.length, seconds }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Kunne ikke lagre resultatet.");
      setLeaderboard(data.entries as LeaderboardEntry[]);
      setScoreSaved(true);
    } catch (error) {
      setLeaderboardNotice(error instanceof Error ? error.message : "Kunne ikke lagre resultatet.");
    } finally {
      setSavingScore(false);
    }
  }
  function canContinueCountryName(value: string, currentCountryId: string) {
    return activeCountries.some((country) => country.id !== currentCountryId && [country.english, country.norwegian, ...(country.aliases ?? [])].some((name) => normalize(name).startsWith(value)));
  }
  function handleGuessChange(value: string) {
    setGuess(value);
    if (phase !== "running") return;
    const normalized = normalize(value);
    if (!normalized) return;
    const match = activeCountries.find((country) => [country.english, country.norwegian, ...(country.aliases ?? [])].some((name) => normalize(name) === normalized));
    if (!match) return;
    if (answers.includes(match.id)) {
      const canContinue = canContinueCountryName(normalized, match.id);
      setMessage(match.norwegian + " er allerede med!" + (canContinue ? " Fortsett å skrive." : ""));
      if (!canContinue) setGuess("");
      return;
    }
    setAnswers((current) => current.includes(match.id) ? current : [...current, match.id]);
    setMessage("Riktig! " + match.norwegian + " ✦");
    setGuess("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "running") return;
    const value = normalize(guess);
    if (!value) return;
    const match = activeCountries.find((country) => [country.english, country.norwegian, ...(country.aliases ?? [])].some((name) => normalize(name) === value));
    if (!match) {
      setMessage("Det landet fant jeg ikke. Prøv et annet navn.");
      return;
    }
    if (found.has(match.id)) {
      const canContinue = canContinueCountryName(value, match.id);
      setMessage(match.norwegian + " er allerede med!" + (canContinue ? " Fortsett å skrive." : ""));
      if (!canContinue) setGuess("");
      return;
    }
    setAnswers((current) => [...current, match.id]);
    setMessage(`Riktig! ${match.norwegian} ✦`);
    setGuess("");
  }

  function pickContinent(id: string) {
    if (phase === "running") return;
    setSelection(id);
    setAnswers([]);
    setSeconds(0);
    setMessage("");
    setPhase("ready");
  }

  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  const progressLabel = phase === "finished" ? (percent === 100 ? "Hele kartet er ditt." : "Tiden er ute. En runde til?") : "Skriv navn på norsk eller engelsk.";

  return (
    <main className="min-h-screen overflow-hidden bg-[#081316] text-[#f1efe4]">
      <div className="pointer-events-none fixed inset-0 opacity-[.13] [background-image:linear-gradient(rgba(167,193,164,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(167,193,164,.12)_1px,transparent_1px)] [background-size:46px_46px]" />
      <div className="pointer-events-none fixed -right-40 -top-48 h-[560px] w-[560px] rounded-full bg-[#365f53]/20 blur-[100px]" />
      <header className="relative z-10 mx-auto flex min-h-[76px] w-[min(100%-36px,1180px)] items-center justify-between border-b border-white/10">
        <Link href="/" className="text-sm font-semibold tracking-[-.04em]">WILLIAM<span className="text-[#c5f06b]">TOOLS</span></Link>
        <span className="text-[10px] uppercase tracking-[.22em] text-white/45">Geography arcade · 01</span>
        <Link href="/" className="text-xs text-white/65 underline underline-offset-4">Tilbake</Link>
      </header>

      <section className="relative z-10 mx-auto w-[min(100%-36px,1180px)] pb-12 pt-10 sm:pt-16">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
          <div>
            <p className="text-[10px] uppercase tracking-[.3em] text-[#c5f06b]">En liten test av verdensminnet</p>
            <h1 className="mt-4 text-[clamp(3.5rem,10vw,8rem)] font-semibold leading-[.82] tracking-[-.095em]">LAND<br/><span className="font-serif font-normal italic text-[#c5f06b]">for land.</span></h1>
          </div>
          <div className="relative overflow-hidden border border-white/10 bg-[#101e20]/85 p-6 sm:p-8">
            <div className="pointer-events-none absolute -right-8 -top-14 h-52 w-52 rounded-full border border-[#c5f06b]/20 shadow-[0_0_80px_rgba(197,240,107,.08)]" />
            <div className="pointer-events-none absolute -right-1 -top-7 h-40 w-40 rounded-full border border-dashed border-[#c5f06b]/15" />
            <div className="relative flex items-start justify-between gap-6">
              <div><p className="text-[10px] uppercase tracking-[.2em] text-white/45">Din utfordring</p><p className="mt-2 text-2xl font-medium tracking-[-.04em]">{selection === "World" ? "Hele verden" : continents.find((item) => item.id === selection)?.norwegian}</p><p className="mt-1 text-sm text-white/50">{activeCountries.length} land · {selection === "World" ? "15" : "6"} minutter</p></div>
              <div className="text-right"><p className="text-[10px] uppercase tracking-[.2em] text-white/45">Personlig rekord</p><p className="mt-2 font-mono text-2xl tabular-nums text-[#c5f06b]">{best === null ? "—" : `${best}%`}</p></div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {continents.map((item) => <button key={item.id} onClick={() => pickContinent(item.id)} disabled={phase === "running"} aria-pressed={selection === item.id} className={`border px-3 py-2 text-[11px] transition ${selection === item.id ? "border-[#c5f06b] bg-[#c5f06b] text-[#081316]" : "border-white/15 bg-white/[.03] text-white/65 hover:border-white/40 hover:text-white"} disabled:opacity-40`}>
                <span className="mr-1.5" aria-hidden="true">{item.symbol}</span>{item.norwegian}
              </button>)}
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="border border-white/10 bg-[#0d1b1d]/90 p-5 sm:p-7" aria-label="Spillbrett">
            <div className="mb-5 flex items-end justify-between gap-4 border-b border-white/10 pb-4">
              <div><p className="text-[10px] uppercase tracking-[.22em] text-white/40">Atlas board</p><h2 className="mt-1 text-xl font-medium">{phase === "ready" ? "Klar når du er" : phase === "running" ? "Kartet fylles ut" : "Runden er over"}</h2></div>
              <span className="font-mono text-xs tabular-nums text-white/45">{answers.length} / {activeCountries.length}</span>
            </div>
            <WorldMap activeCountries={activeCountries} found={found}/>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(selection === "World" ? continents.slice(1) : continents.filter((item) => item.id === selection)).map((continent) => {
                const list = activeCountries.filter((country) => country.continent === continent.id);
                const count = list.filter((country) => found.has(country.id)).length;
                return <section key={continent.id} className="min-h-36 border border-white/[.08] bg-white/[.025] p-3">
                  <div className="mb-3 flex items-center justify-between"><h3 className="text-[10px] uppercase tracking-[.16em] text-[#c5f06b]/80">{labels[continent.id]}</h3><span className="font-mono text-[10px] text-white/45">{count}/{list.length}</span></div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((country) => found.has(country.id) ? <span key={country.id} className="animate-[pop_.22s_ease-out] border border-[#c5f06b]/35 bg-[#c5f06b]/10 px-2 py-1 text-[10px] text-[#d7f6a2]">{country.norwegian}</span> : <span key={country.id} aria-label="Ikke funnet" className="h-[22px] min-w-7 border border-white/[.06] bg-white/[.025] px-2 py-1 text-[10px] text-transparent">•••</span>)}
                  </div>
                </section>;
              })}
            </div>
            {phase === "ready" && <div className="mt-5 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center"><p className="max-w-lg text-sm leading-6 text-white/55">Finn så mange land du klarer før klokka stopper. Svar godtas på norsk og engelsk, inkludert noen vanlige kortformer.</p><button onClick={start} className="shrink-0 bg-[#c5f06b] px-6 py-3 text-sm font-semibold text-[#081316] transition hover:bg-[#d6ff7d]">Start quizzen <span aria-hidden="true">↗</span></button></div>}
            {phase === "finished" && <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5"><p className="text-lg">{progressLabel} <span className="font-mono text-[#c5f06b]">{percent}%</span></p><button onClick={start} className="bg-[#c5f06b] px-5 py-3 text-sm font-semibold text-[#081316]">Spill igjen ↗</button></div>}
          </section>

          <aside className="flex flex-col border border-white/10 bg-[#101e20]/90 p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <div><p className="text-[10px] uppercase tracking-[.2em] text-white/45">På klokka</p><p className={`mt-2 font-mono text-5xl tabular-nums tracking-[-.06em] ${remaining <= 30 && phase === "running" ? "text-[#ff8d72]" : "text-[#f1efe4]"}`}>{minutes}:{secs}</p></div>
              <div className="pt-1 text-right"><p className="text-[10px] uppercase tracking-[.16em] text-white/40">Funnet</p><p className="mt-1 font-mono text-xl text-[#c5f06b]">{answers.length}</p></div>
            </div>
            <div className="mt-4 h-1 overflow-hidden bg-white/10"><div className="h-full bg-[#c5f06b] transition-all duration-500" style={{ width: `${percent}%` }}/></div>
            <form onSubmit={submit} className="mt-7">
              <label htmlFor="country-guess" className="text-[10px] uppercase tracking-[.2em] text-white/45">Skriv et land · svar registreres automatisk</label>
              <div className="mt-2 flex border border-white/15 bg-[#071113] focus-within:border-[#c5f06b]/70">
                <input ref={inputRef} id="country-guess" autoComplete="off" autoCapitalize="words" spellCheck={false} disabled={phase !== "running"} value={guess} onChange={(event) => handleGuessChange(event.target.value)} placeholder={phase === "running" ? "f.eks. Norge / Norway" : "Start en runde først"} className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm outline-none placeholder:text-white/25 disabled:opacity-50"/>
                
              </div>
            </form>
            <p aria-live="polite" className={`mt-3 min-h-6 text-xs ${message.startsWith("Riktig") ? "text-[#c5f06b]" : "text-white/55"}`}>{message || progressLabel}</p>
            <div className="mt-auto pt-8">
              <div className="border-t border-white/10 pt-5"><div className="flex items-center justify-between text-xs"><span className="text-white/45">Framdrift</span><span className="font-mono text-white/75">{percent}%</span></div><div className="mt-2 h-1 bg-white/10"><div className="h-full bg-[#c5f06b] transition-all" style={{ width: `${percent}%` }}/></div></div>
              {phase === "running" && <button onClick={() => setPhase("finished")} className="mt-5 text-xs text-white/45 underline underline-offset-4 hover:text-white">Avslutt runden</button>}
            </div>
          </aside>
        </div>
        <p className="mt-5 text-center text-[10px] tracking-[.12em] text-white/30">COUNTRIES · 195 · NORWEGIAN + ENGLISH · WILLIAM TOOLS</p>
      </section>
      <style jsx global>{`@keyframes pop { from { opacity: 0; transform: scale(.8); } to { opacity: 1; transform: scale(1); } }`}</style>
    </main>
  );
}
