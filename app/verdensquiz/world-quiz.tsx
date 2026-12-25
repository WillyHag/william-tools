"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { continents, countries, isInContinent } from "../lib/countries";
import WorldMap from "./world-map";

const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
const labels: Record<string, string> = { "Africa": "AFRIKA", "Asia": "ASIA", "Europe": "EUROPA", "North America": "NORD-AMERIKA", "South America": "SØR-AMERIKA", "Oceania": "OSEANIA" };
type LeaderboardEntry = { name: string; mode: string; found: number; total: number; percent: number; seconds: number; createdAt: string };

export default function WorldQuiz() {
  const [selection, setSelection] = useState<string>("World");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [gameMode, setGameMode] = useState<"type" | "map">("type");
  const [mapTargetIds, setMapTargetIds] = useState<string[]>([]);
  const [wrongCountryId, setWrongCountryId] = useState<string | null>(null);
  const [dailyDate, setDailyDate] = useState("");
  const [practiceCountries, setPracticeCountries] = useState<typeof countries | null>(null);
  const [phase, setPhase] = useState<"ready" | "running" | "paused" | "finished">("ready");
  const [displayLanguage, setDisplayLanguage] = useState<"no" | "en">("no");
  const [answers, setAnswers] = useState<string[]>([]);
  const [guess, setGuess] = useState("");
  const [message, setMessage] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const [bestTime, setBestTime] = useState<number | null>(null);
  const [newRecord, setNewRecord] = useState(false);
  const [combo, setCombo] = useState(0);
  const [milestone, setMilestone] = useState<number | null>(null);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [playerName, setPlayerName] = useState("");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardNotice, setLeaderboardNotice] = useState("");
  const [savingScore, setSavingScore] = useState(false);
  const [scoreSaved, setScoreSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const boardRef = useRef<HTMLElement>(null);
  const lastAnswerAt = useRef<number | null>(null);
  const finishTimeRef = useRef<number | null>(null);

  useEffect(() => setDailyDate(new Date().toISOString().slice(0, 10)), []);
  useEffect(() => {
    if (!dailyDate) return;
    try {
      const saved = JSON.parse(window.localStorage.getItem("william-world-quiz-daily-streak-v1") || "{}") as { lastDate?: string; streak?: number };
      setDailyStreak(Number.isInteger(saved.streak) ? Math.max(0, saved.streak ?? 0) : 0);
    } catch {
      setDailyStreak(0);
    }
  }, [dailyDate]);
  useEffect(() => {
    if (phase !== "finished" || selection !== "Daily" || !dailyDate) return;
    let saved: { lastDate?: string; streak?: number } = {};
    try {
      saved = JSON.parse(window.localStorage.getItem("william-world-quiz-daily-streak-v1") || "{}") as { lastDate?: string; streak?: number };
    } catch {
      saved = {};
    }
    if (saved.lastDate === dailyDate) {
      setDailyStreak(saved.streak ?? 1);
      return;
    }
    const yesterdayDate = new Date(dailyDate + "T00:00:00.000Z");
    yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
    const nextStreak = saved.lastDate === yesterdayDate.toISOString().slice(0, 10) ? (saved.streak ?? 0) + 1 : 1;
    window.localStorage.setItem("william-world-quiz-daily-streak-v1", JSON.stringify({ lastDate: dailyDate, streak: nextStreak }));
    setDailyStreak(nextStreak);
  }, [phase, selection, dailyDate]);
  useEffect(() => {
    if (milestone === null) return;
    const timeout = window.setTimeout(() => setMilestone(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [milestone]);
  useEffect(() => {
    if (window.localStorage.getItem("william-world-quiz-theme") === "light") setTheme("light");
  }, []);
  useEffect(() => {
    if (window.localStorage.getItem("william-world-quiz-language") === "en") setDisplayLanguage("en");
  }, []);

  const dailyCountries = useMemo(() => {
    if (!dailyDate) return [];
    const score = (value: string) => {
      let hash = 2166136261;
      for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
      return hash >>> 0;
    };
    return continents.slice(1).flatMap((continent) => countries
      .filter((country) => country.continent === continent.id)
      .sort((left, right) => score(dailyDate + left.id) - score(dailyDate + right.id))
      .slice(0, 5))
      .sort((left, right) => score(dailyDate + left.id) - score(dailyDate + right.id));
  }, [dailyDate]);
  const isPractice = practiceCountries !== null;
  const activeCountries = useMemo(() => {
    if (practiceCountries) return practiceCountries;
    if (selection === "World") return countries;
    if (selection === "Daily") return dailyCountries;
    return countries.filter((country) => isInContinent(country, selection));
  }, [selection, dailyCountries, practiceCountries]);
  const isMapMode = gameMode === "map";
  const leaderboardMode = isMapMode ? "Map60" : selection === "Daily" ? "Daily-" + dailyDate : selection;
  const found = new Set(answers);
  const limit = isMapMode ? 60 : selection === "Daily" ? 90 : selection === "World" ? 15 * 60 : 6 * 60;
  const bestKey = isMapMode ? "william-world-quiz-best-map-v1" : `william-world-quiz-best${["World", "Asia", "Europe", "Daily"].includes(selection) ? "-v2" : ""}-${selection}${selection === "Daily" ? "-" + dailyDate : ""}${isPractice ? "-practice" : ""}`;
  const remaining = Math.max(0, limit - seconds);
  const percent = activeCountries.length ? Math.round((answers.length / activeCountries.length) * 100) : 0;
  const nextMilestone = [25, 50, 75, 100].find((milestone) => percent < milestone) ?? 100;
  const countriesToMilestone = Math.max(1, Math.ceil(activeCountries.length * nextMilestone / 100) - answers.length);
  const currentMapTarget = isMapMode ? activeCountries.find((country) => country.id === mapTargetIds[answers.length]) ?? null : null;
  const formatDuration = (value: number) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;

  useEffect(() => {
    const value = Number(window.localStorage.getItem(bestKey));
    const time = Number(window.localStorage.getItem(bestKey + "-time"));
    setBest(value > 0 ? value : null);
    setBestTime(time > 0 ? time : null);
  }, [bestKey]);

  useEffect(() => {
    if (phase !== "running" || isMapMode) return;
    const frame = window.requestAnimationFrame(() => {
      const mobile = window.matchMedia("(max-width: 1023px)").matches;
      if (mobile) {
        boardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        mobileInputRef.current?.focus({ preventScroll: true });
      } else {
        inputRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [phase, isMapMode]);

  useEffect(() => {
    if (isPractice || !dailyDate && selection === "Daily") {
      setLeaderboard([]);
      setLeaderboardLoading(false);
      return;
    }
    const controller = new AbortController();
    setLeaderboardLoading(true);
    setLeaderboardNotice("");
    fetch("/api/leaderboard?mode=" + encodeURIComponent(leaderboardMode), { signal: controller.signal })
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
  }, [selection, leaderboardMode, isPractice, dailyDate]);
  useEffect(() => {
    if (phase !== "running" || startedAt === null) return;
    const interval = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(elapsed);
      if (lastAnswerAt.current !== null && Date.now() - lastAnswerAt.current > 8000) {
        lastAnswerAt.current = null;
        setCombo(0);
      }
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
      if (score === 100 && startedAt !== null) {
        const finishTime = finishTimeRef.current ?? Math.floor((Date.now() - startedAt) / 1000);
        finishTimeRef.current = finishTime;
        setSeconds(finishTime);
        if (bestTime === null || finishTime < bestTime) {
          setBestTime(finishTime);
          setNewRecord(true);
          window.localStorage.setItem(bestKey + "-time", String(finishTime));
        }
      }
    }
  }, [phase, answers.length, activeCountries.length, best, bestKey, bestTime, startedAt]);

  function start() {
    setAnswers([]);
    setGuess("");
    setMessage("");
    setWrongCountryId(null);
    if (isMapMode) {
      const shuffled = [...activeCountries].map((country) => country.id);
      for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
      }
      setMapTargetIds(shuffled);
    } else {
      setMapTargetIds([]);
    }
    setScoreSaved(false);
    setLeaderboardNotice("");
    setSeconds(0);
    setCombo(0);
    setMilestone(null);
    lastAnswerAt.current = null;
    finishTimeRef.current = null;
    setNewRecord(false);
    setStartedAt(Date.now());
    setPhase("running");
  }

  function pause() {
    if (phase !== "running" || startedAt === null) return;
    const elapsed = Math.floor((Date.now() - startedAt) / 1000);
    setSeconds(Math.min(elapsed, limit));
    setPhase(elapsed >= limit ? "finished" : "paused");
  }

  function finishRound() {
    if (phase !== "running") return;
    const elapsed = startedAt === null ? seconds : Math.floor((Date.now() - startedAt) / 1000);
    setSeconds(Math.min(elapsed, limit));
    setPhase("finished");
  }

  function resume() {
    if (phase !== "paused") return;
    setStartedAt(Date.now() - seconds * 1000);
    setPhase("running");
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("william-world-quiz-theme", next);
  }

  function chooseDisplayLanguage(language: "no" | "en") {
    setDisplayLanguage(language);
    window.localStorage.setItem("william-world-quiz-language", language);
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
        body: JSON.stringify({ name: playerName.trim(), mode: leaderboardMode, found: answers.length, total: activeCountries.length, seconds }),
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
  function countryName(country: (typeof countries)[number]) {
    return displayLanguage === "no" ? country.norwegian : country.english;
  }
  function regionName(region: string) {
    if (displayLanguage === "no") return labels[region] ?? region;
    return region;
  }

  function acceptAnswer(country: (typeof countries)[number]) {
    const now = Date.now();
    const nextCombo = lastAnswerAt.current !== null && now - lastAnswerAt.current <= 8000 ? combo + 1 : 1;
    lastAnswerAt.current = now;
    setCombo(nextCombo);
    const nextPercent = Math.round(((answers.length + 1) / Math.max(activeCountries.length, 1)) * 100);
    const reachedMilestone = [25, 50, 75, 100].find((value) => percent < value && nextPercent >= value);
    setMilestone(reachedMilestone ?? null);
    setAnswers((current) => current.includes(country.id) ? current : [...current, country.id]);
    setMessage(reachedMilestone ? `🏁 ${reachedMilestone}% nådd! ${countryName(country)} funnet.` : nextCombo >= 5 ? `${nextCombo} riktige på rad! ${countryName(country)} ✦` : "Riktig! " + countryName(country) + " ✦");
    setGuess("");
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
      setMessage(countryName(match) + (displayLanguage === "no" ? " er allerede med!" : " is already in!") + (canContinue ? (displayLanguage === "no" ? " Fortsett å skrive." : " Keep typing.") : ""));
      if (!canContinue) setGuess("");
      return;
    }
    acceptAnswer(match);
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
      setMessage(countryName(match) + (displayLanguage === "no" ? " er allerede med!" : " is already in!") + (canContinue ? (displayLanguage === "no" ? " Fortsett å skrive." : " Keep typing.") : ""));
      if (!canContinue) setGuess("");
      return;
    }
    acceptAnswer(match);
  }

  function chooseGameMode(mode: "type" | "map") {
    if (phase === "running" || phase === "paused") return;
    setGameMode(mode);
    setPracticeCountries(null);
    if (mode === "map") setSelection("World");
    setAnswers([]);
    setMapTargetIds([]);
    setGuess("");
    setMessage("");
    setSeconds(0);
    setPhase("ready");
  }

  function chooseMapCountry(countryId: string | null) {
    if (phase !== "running" || !isMapMode || !currentMapTarget) return;
    if (!countryId) {
      setMessage(displayLanguage === "no" ? "Du trykket på havet. Velg et land på kartet." : "That was water. Tap a country on the map.");
      return;
    }
    const chosen = activeCountries.find((country) => country.id === countryId);
    if (!chosen) {
      setMessage(displayLanguage === "no" ? "Dette landet er ikke med i runden." : "That country is not part of this round.");
      return;
    }
    if (countryId === currentMapTarget.id) {
      setWrongCountryId(null);
      acceptAnswer(chosen);
      return;
    }
    setWrongCountryId(countryId);
    window.setTimeout(() => setWrongCountryId((current) => current === countryId ? null : current), 900);
    const chosenName = countryName(chosen);
    setMessage(displayLanguage === "no" ? `Ikke helt — du valgte ${chosenName}. Prøv igjen.` : `Not quite — you chose ${chosenName}. Try again.`);
  }

  function pickContinent(id: string) {
    if (phase === "running" || phase === "paused") return;
    setPracticeCountries(null);
    setSelection(id);
    setAnswers([]);
    setSeconds(0);
    setMessage("");
    setPhase("ready");
  }

  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");
  const progressLabel = phase === "paused" ? "Pauset — tiden står stille." : phase === "finished" ? (isMapMode ? `Du fant ${answers.length} av ${activeCountries.length} land.` : percent === 100 ? (newRecord ? "Ny rekord! Hele utfordringen er din." : "Hele utfordringen er din.") : `Du manglet ${activeCountries.length - answers.length} land.`) : isMapMode ? "Trykk på mållandet på kartet." : "Skriv navn på norsk eller engelsk.";

  return (
    <main data-theme={theme} className={`min-h-screen overflow-x-clip ${theme === "light" ? "bg-[#f5f2e8] text-[#14272a]" : "bg-[#081316] text-[#f1efe4]"}`}>
      <div className={`pointer-events-none fixed inset-0 ${theme === "light" ? "opacity-[.06]" : "opacity-[.13]"} [background-image:linear-gradient(rgba(167,193,164,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(167,193,164,.12)_1px,transparent_1px)] [background-size:46px_46px]`} />
      <div className="pointer-events-none fixed -right-40 -top-48 h-[560px] w-[560px] rounded-full bg-[#365f53]/20 blur-[100px]" />
      <div className={`pointer-events-none fixed left-1/2 top-[28%] h-[520px] w-[520px] -translate-x-1/2 rounded-full blur-[130px] transition-all duration-1000 ${phase === "running" && combo >= 5 ? "bg-[#c5f06b]/[.08] opacity-100" : "bg-[#365f53]/[.06] opacity-50"}`} />
      <header className="relative z-10 mx-auto flex min-h-[76px] w-[min(100%-36px,1180px)] items-center justify-between border-b border-white/10">
        <Link href="/" className="text-sm font-semibold tracking-[-.04em]">WILLIAM<span className="text-[#c5f06b]">TOOLS</span></Link>
        <span className="hidden text-[10px] uppercase tracking-[.22em] text-white/45 sm:inline">Geography arcade · 01</span>
        <nav className="flex items-center gap-3 text-xs"><button type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Bytt til lys modus" : "Bytt til mørk modus"} aria-pressed={theme === "light"} className="border border-white/15 px-2.5 py-2 text-white/65 transition hover:border-[#c5f06b]/50 hover:text-[#c5f06b]">{theme === "dark" ? "☼ Lys" : "☾ Mørk"}</button><Link href="/verdensquiz/toppliste" className="text-[#c5f06b] underline underline-offset-4">Toppliste</Link><Link href="/" className="text-white/65 underline underline-offset-4">Tilbake</Link></nav>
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
              <div><p className="text-[10px] uppercase tracking-[.2em] text-white/45">Din utfordring</p><p className="mt-2 text-2xl font-medium tracking-[-.04em]">{isMapMode ? "Finn landet på kartet" : isPractice ? "Øvingsrunde" : selection === "Daily" ? "Dagens utfordring" : selection === "World" ? "Hele verden" : continents.find((item) => item.id === selection)?.norwegian}</p><p className="mt-1 text-sm text-white/50">{activeCountries.length} land · {isMapMode ? "60 sekunder" : selection === "Daily" ? "90 sekunder" : selection === "World" ? "15 minutter" : "6 minutter"}</p>{selection === "Daily" && <p className="mt-2 inline-flex items-center gap-1.5 border border-[#c5f06b]/20 bg-[#c5f06b]/[.05] px-2 py-1 text-[10px] text-[#c5f06b]"><span aria-hidden="true">✦</span>{dailyStreak > 0 ? dailyStreak + (dailyStreak === 1 ? " dag på rad" : " dager på rad") : "Spill dagens utfordring for å starte"}</p>}</div>
              <div className="text-right"><p className="text-[10px] uppercase tracking-[.2em] text-white/45">Personlig rekord</p><p className="mt-2 font-mono text-2xl tabular-nums text-[#c5f06b]">{best === null ? "—" : `${best}%`}</p>{best === 100 && bestTime !== null && <p className="mt-1 text-[10px] text-white/40">Raskeste tid · {formatDuration(bestTime)}</p>}</div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
              <span className="text-[10px] uppercase tracking-[.16em] text-white/40">Vis land som</span>
              <div role="group" aria-label="Språk på landnavn" className="flex border border-white/15">
                <button type="button" onClick={() => chooseDisplayLanguage("no")} aria-pressed={displayLanguage === "no"} className={"px-3 py-1.5 text-[10px] font-semibold transition " + (displayLanguage === "no" ? "bg-[#c5f06b] text-[#081316]" : "text-white/55 hover:text-white")}>Norsk</button>
                <button type="button" onClick={() => chooseDisplayLanguage("en")} aria-pressed={displayLanguage === "en"} className={"px-3 py-1.5 text-[10px] font-semibold transition " + (displayLanguage === "en" ? "bg-[#c5f06b] text-[#081316]" : "text-white/55 hover:text-white")}>English</button>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2" role="group" aria-label="Velg spillmodus">
              <button type="button" onClick={() => chooseGameMode("type")} aria-pressed={!isMapMode} disabled={phase === "running" || phase === "paused"} className={`relative min-h-20 overflow-hidden border px-3 py-2.5 text-left transition ${!isMapMode ? "border-[#c5f06b]/70 bg-[#c5f06b]/[.08] text-[#f1efe4] shadow-[0_8px_24px_rgba(197,240,107,.08)]" : "border-white/15 bg-white/[.025] text-white/65 hover:border-white/35"} disabled:opacity-45`}>
                <span aria-hidden="true" className={`absolute right-3 top-2 text-lg ${!isMapMode ? "text-[#c5f06b]" : "text-white/25"}`}>⌨</span><span className="block text-xs font-semibold">Skriv land</span><span className="mt-1 block text-[10px] text-white/45">Skriv navn · 6–15 min</span>
              </button>
              <button type="button" onClick={() => chooseGameMode("map")} aria-pressed={isMapMode} disabled={phase === "running" || phase === "paused"} className={`relative min-h-20 overflow-hidden border px-3 py-2.5 text-left transition ${isMapMode ? "border-[#c5f06b]/70 bg-[#c5f06b]/[.08] text-[#f1efe4] shadow-[0_8px_24px_rgba(197,240,107,.08)]" : "border-white/15 bg-white/[.025] text-white/65 hover:border-white/35"} disabled:opacity-45`}>
                <span aria-hidden="true" className={`absolute right-3 top-2 text-lg ${isMapMode ? "text-[#c5f06b]" : "text-white/25"}`}>◎</span><span className="block text-xs font-semibold">Finn landet på kartet</span><span className="mt-1 block text-[10px] text-white/45">60 sekunder · hele verden</span>
              </button>
            </div>
            {isMapMode ? <p className="mt-3 border-t border-white/10 pt-3 text-xs text-white/50">Ett land om gangen. Trykk på kartet for å finne det.</p> : <div className="mt-5 flex flex-wrap gap-2">
              <button onClick={() => pickContinent("Daily")} disabled={phase === "running" || phase === "paused"} aria-pressed={selection === "Daily"} className={`border px-3 py-2 text-[11px] transition ${selection === "Daily" ? "border-[#c5f06b] bg-[#c5f06b] text-[#081316]" : "border-white/15 bg-white/[.03] text-white/65 hover:border-white/40 hover:text-white"} disabled:opacity-40`}><span className="mr-1.5" aria-hidden="true">✦</span>Dagens utfordring</button>
              {continents.map((item) => <button key={item.id} onClick={() => pickContinent(item.id)} disabled={phase === "running" || phase === "paused"} aria-pressed={selection === item.id} className={`border px-3 py-2 text-[11px] transition ${selection === item.id ? "border-[#c5f06b] bg-[#c5f06b] text-[#081316]" : "border-white/15 bg-white/[.03] text-white/65 hover:border-white/40 hover:text-white"} disabled:opacity-40`}>
                <span className="mr-1.5" aria-hidden="true">{item.symbol}</span>{item.norwegian}
              </button>)}
            </div>}
          </div>
        </div>

        <div className={`mt-5 flex flex-col items-start justify-between gap-3 border border-[#c5f06b]/25 bg-[#c5f06b]/[.06] px-4 py-3 sm:flex-row sm:items-center ${isMapMode && phase === "running" ? "hidden" : ""}`}>
          <p className="text-xs text-white/60">{phase === "ready" ? isMapMode ? "Start når du er klar. Finn så mange land som mulig på 60 sekunder." : "Start når du er klar. Svarfeltet åpnes automatisk." : phase === "running" ? isMapMode ? "Trykk på mållandet på kartet." : "Quizzen er i gang — skriv svarene med én gang." : phase === "paused" ? "Runden er pauset. Tiden står stille til du fortsetter." : "Runden er ferdig. Se hva du manglet, eller ta én runde til."}</p>
          {phase === "running" && !isMapMode && <span className="shrink-0 text-[10px] uppercase tracking-[.16em] text-[#c5f06b]">Skriv nå · ingen Enter</span>}
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-1">
          <section ref={boardRef} className={`-mx-3 scroll-mt-28 border-0 bg-transparent p-0 sm:mx-0 sm:border sm:border-white/10 sm:bg-[#0d1b1d]/90 sm:p-5 lg:scroll-mt-3 lg:p-7 ${phase === "running" ? "order-1" : "order-2 lg:order-1"}`} aria-label="Spillbrett">
            <div className={`mb-5 hidden items-end justify-between gap-4 border-b border-white/10 pb-4 ${isMapMode && phase === "running" ? "" : "lg:flex"}`}>
              <div><p className="text-[10px] uppercase tracking-[.22em] text-white/40">Atlas board</p><h2 className="mt-1 text-xl font-medium">{phase === "ready" ? "Klar når du er" : phase === "running" ? (isPractice ? "Øvingen er i gang" : "Kartet fylles ut") : phase === "paused" ? "Runden er pauset" : "Runden er over"}</h2></div>
              <span key={answers.length} className="animate-[score-pop_.18s_ease-out] font-mono text-xs tabular-nums text-white/45">{answers.length} / {activeCountries.length}</span>
            </div>
            {isMapMode && phase === "running" && currentMapTarget && <div key={currentMapTarget.id} role="status" aria-live="polite" aria-atomic="true" className="relative mb-3 hidden items-center justify-between gap-4 overflow-hidden border border-[#c5f06b]/35 bg-[radial-gradient(ellipse_at_top_left,rgba(197,240,107,.12),transparent_65%),#0c191b] px-4 py-3 shadow-[0_8px_32px_rgba(0,0,0,.16)] motion-safe:animate-[target-arrive_.32s_ease-out] lg:flex">
              <div><p className="text-[9px] uppercase tracking-[.2em] text-[#c5f06b]/75">{displayLanguage === "no" ? "Finn landet" : "Find the country"}</p><p className="mt-1 text-2xl font-semibold tracking-[-.04em]">{countryName(currentMapTarget)}</p></div>
              <div className="flex items-center gap-5"><div className="text-right"><span className="inline-block border border-[#c5f06b]/25 bg-[#c5f06b]/[.08] px-2 py-1 text-[9px] uppercase tracking-[.16em] text-[#d7f6a2]">{regionName(currentMapTarget.continent)}</span><p className={`mt-2 font-mono text-sm tabular-nums ${remaining <= 10 ? "motion-safe:animate-pulse text-[#ffad99]" : "text-white/60"}`}>{minutes}:{secs} · {answers.length + 1}/{activeCountries.length}</p></div>{combo >= 3 && <span key={combo} className="animate-[pop_.22s_ease-out] border border-[#c5f06b]/30 bg-[#c5f06b]/10 px-2 py-1 text-[9px] font-semibold tracking-[.12em] text-[#d7f6a2]">✦ {combo} PÅ RAD</span>}{milestone !== null && <span key={milestone} role="status" className="animate-[milestone-pop_.35s_ease-out] bg-[#c5f06b] px-2 py-1 text-[9px] font-bold text-[#081316]">🏁 {milestone}%</span>}<button type="button" onClick={pause} className="min-h-10 border border-[#c5f06b]/35 px-4 text-xs text-[#c5f06b] hover:bg-[#c5f06b]/10">Ⅱ Pause</button><button type="button" onClick={finishRound} className="min-h-10 shrink-0 border border-white/20 px-3 text-xs text-white/65 hover:border-[#ffad99]/60 hover:text-[#ffad99]">Avslutt runden</button></div>
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10"><div className="h-full bg-[#c5f06b] transition-all" style={{ width: `${percent}%` }}/></div>
            </div>}
            {phase !== "running" && <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center"><button type="button" onClick={phase === "paused" ? resume : start} className="w-full border border-[#c5f06b]/50 bg-[#c5f06b] px-5 py-4 text-base font-semibold text-[#081316] shadow-[0_10px_28px_rgba(197,240,107,.12)] transition hover:bg-[#d6ff7d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5f06b]">{phase === "ready" ? "Start quizzen" : phase === "paused" ? "Fortsett runden" : "Én runde til"} <span aria-hidden="true">↗</span></button><span className="hidden text-[10px] uppercase tracking-[.16em] text-white/40 sm:block">{phase === "ready" ? (isMapMode ? "60 sekunder · finn land på kartet" : "Svarfeltet åpnes automatisk") : phase === "paused" ? "Tiden står stille" : "Ny runde · samme valg"}</span></div>}{!isMapMode && phase === "running" && <div className="mb-3 hidden items-center gap-4 border border-[#c5f06b]/30 bg-[#0c191b] px-4 py-3 shadow-[0_8px_28px_rgba(0,0,0,.12)] lg:flex" aria-label="Quizkontroller">
              <div className="min-w-28 border-r border-white/10 pr-4">
                <p className="text-[9px] uppercase tracking-[.18em] text-white/45">Tid igjen</p>
                <p className={`mt-1 font-mono text-2xl tabular-nums ${remaining <= 10 ? "motion-safe:animate-pulse text-[#ffad99]" : "text-[#c5f06b]"}`}>{minutes}:{secs}</p>
              </div>
              <form onSubmit={submit} className="flex min-w-0 flex-1 items-center gap-3">
                <label htmlFor="country-guess" className="shrink-0 text-[10px] uppercase tracking-[.13em] text-white/50">Skriv land</label>
                <input ref={inputRef} id="country-guess" autoComplete="off" autoCapitalize="words" spellCheck={false} value={guess} onChange={(event) => handleGuessChange(event.target.value)} placeholder="f.eks. Norge / Norway" className="min-w-0 flex-1 border border-white/15 bg-[#071113] px-3 py-3 text-sm text-[#f1efe4] outline-none placeholder:text-white/30 focus:border-[#c5f06b]/70"/>
              </form>
              <div className="shrink-0 text-right"><p className="font-mono text-xs tabular-nums text-white/65">{answers.length}/{activeCountries.length} · {percent}%</p><p className="mt-1 text-[9px] uppercase tracking-[.1em] text-white/40">{percent < 100 ? "Neste mål · " + nextMilestone + "% · " + countriesToMilestone + " igjen" : "Alle mål nådd"}</p>{combo >= 3 && <span key={combo} className="mt-1 inline-block animate-[pop_.22s_ease-out] border border-[#c5f06b]/30 bg-[#c5f06b]/10 px-2 py-0.5 text-[9px] font-semibold tracking-[.12em] text-[#d7f6a2]">✦ {combo} PÅ RAD</span>}{milestone !== null && <span key={milestone} role="status" className="ml-1 mt-1 inline-block animate-[milestone-pop_.35s_ease-out] border border-[#c5f06b]/50 bg-[#c5f06b] px-2 py-0.5 text-[9px] font-bold text-[#081316]">🏁 {milestone}%</span>}</div>
              <button type="button" onClick={pause} className="min-h-11 shrink-0 border border-[#c5f06b]/35 px-4 text-xs text-[#c5f06b] hover:bg-[#c5f06b]/10">Ⅱ Pause</button><button type="button" onClick={finishRound} className="min-h-10 shrink-0 border border-white/20 px-3 text-xs text-white/65 hover:border-[#ffad99]/60 hover:text-[#ffad99]">Avslutt runden</button>
            </div>}
            {phase === "running" && message && <p role="status" aria-live="polite" className={`mb-3 hidden border-l-2 px-3 py-2 text-sm lg:block ${message.startsWith("Riktig") || message.startsWith("🏁") ? "border-[#c5f06b] text-[#c5f06b]" : "border-[#ffad99] text-[#ffad99]"}`}>{message}</p>}
            <WorldMap activeCountries={activeCountries} found={found} language={displayLanguage} scope={isMapMode && currentMapTarget ? currentMapTarget.continent : selection === "World" || selection === "Daily" ? "World" : selection} theme={theme} onCountrySelect={isMapMode && phase === "running" ? chooseMapCountry : undefined} incorrectCountryId={wrongCountryId}/>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(selection === "World" || selection === "Daily" ? continents.slice(1) : continents.filter((item) => item.id === selection)).map((continent) => {
                const list = activeCountries.filter((country) => selection === "World" || selection === "Daily" ? country.continent === continent.id : isInContinent(country, continent.id));
                const count = list.filter((country) => found.has(country.id)).length;
                return <section key={continent.id} className="min-h-36 border border-white/[.08] bg-white/[.025] p-3">
                  <div className="mb-3 flex items-center justify-between"><h3 className="text-[10px] uppercase tracking-[.16em] text-[#c5f06b]/80">{labels[continent.id]}</h3><span className="font-mono text-[10px] text-white/45">{count}/{list.length}</span></div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((country) => found.has(country.id) ? <span key={country.id} className="animate-[pop_.22s_ease-out] border border-[#c5f06b]/35 bg-[#c5f06b]/10 px-2 py-1 text-[10px] text-[#d7f6a2]">{countryName(country)}</span> : phase === "finished" ? <span key={country.id} className="border border-[#ffad99]/30 bg-[#ffad99]/[.08] px-2 py-1 text-[10px] text-[#ffc1b1]">{countryName(country)}</span> : <span key={country.id} aria-label="Ikke funnet" className="h-[22px] min-w-7 border border-white/[.06] bg-white/[.025] px-2 py-1 text-[10px] text-transparent">•••</span>)}
                  </div>
                </section>;
              })}
            </div>
            {phase === "finished" && percent < 100 && <section className="mt-5 border border-[#ffad99]/20 bg-[#ffad99]/[.04] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium text-[#ffad99]">Land du manglet</h3>
                <span className="text-[10px] text-white/40">{activeCountries.length - answers.length} igjen til neste runde</span>
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {(selection === "World" ? continents.slice(1) : continents.filter((item) => item.id === selection)).map((continent) => {
                  const missing = activeCountries.filter((country) => (selection === "World" || selection === "Daily" ? country.continent === continent.id : isInContinent(country, continent.id)) && !found.has(country.id));
                  if (!missing.length) return null;
                  return <div key={continent.id}>
                    <p className="mb-1.5 text-[10px] uppercase tracking-[.16em] text-white/40">{labels[continent.id]}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {missing.map((country) => <span key={country.id} className="border border-[#ffad99]/15 bg-[#ffad99]/[.05] px-2 py-1 text-[10px] text-white/70">{countryName(country)}</span>)}
                    </div>
                  </div>;
                })}
              </div>
              {!isPractice && !isMapMode && <button onClick={() => { setPracticeCountries(activeCountries.filter((country) => !found.has(country.id))); setAnswers([]); setGuess(""); setSeconds(0); setScoreSaved(false); setLeaderboardNotice(""); setPhase("ready"); }} className="mt-4 border border-[#c5f06b]/30 px-3 py-2 text-xs text-[#c5f06b] hover:bg-[#c5f06b]/10">Øv på disse landene ↗</button>}
            </section>}
                        {phase === "finished" && <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5"><p className="text-lg">{progressLabel} <span className="font-mono text-[#c5f06b]">{percent}%</span>{percent === 100 && <span className="ml-3 text-sm text-white/55">Fullført på <span className="font-mono text-[#c5f06b]">{formatDuration(seconds)}</span></span>}</p></div>}
          </section>

          <aside className={`flex-col border border-white/10 bg-[#101e20]/90 p-4 sm:p-6 ${phase === "running" ? "hidden" : "order-1 flex lg:order-2"}`}>
            <div className="flex items-start justify-between">
              <div><p className="text-[10px] uppercase tracking-[.2em] text-white/45">{phase === "paused" ? "Pauset · tiden står stille" : "På klokka"}</p><p className={`mt-2 font-mono text-4xl tabular-nums tracking-[-.06em] sm:text-5xl ${remaining <= 10 && phase === "running" ? "motion-safe:animate-pulse text-[#ff6b52] drop-shadow-[0_0_12px_rgba(255,107,82,.45)]" : remaining <= 30 && phase === "running" ? "text-[#ff8d72]" : "text-[#f1efe4]"}`}>{phase === "finished" && percent === 100 ? formatDuration(seconds) : `${minutes}:${secs}`}</p></div>
              <div className="pt-1 text-right"><p className="text-[10px] uppercase tracking-[.16em] text-white/40">Funnet</p><p className="mt-1 font-mono text-xl text-[#c5f06b]">{answers.length}</p></div>
            </div>
            <div className="relative mt-4 h-2 bg-white/10"><div className="absolute inset-y-0 left-0 bg-[#c5f06b] transition-all duration-500" style={{ width: `${percent}%` }}/>{[25, 50, 75].map((mark) => <span key={mark} aria-hidden="true" className="absolute -top-0.5 h-3 w-px bg-[#081316]/80" style={{ left: `${mark}%` }}/>)}</div>
            <div className="mt-2 flex items-center justify-between text-[10px]"><span className="text-white/40">{percent < 100 ? `Neste mål · ${nextMilestone}% (${countriesToMilestone} land)` : "Alle land funnet"}</span>{phase === "running" && combo >= 3 && <span key={combo} className="animate-[pop_.22s_ease-out] rounded-full border border-[#c5f06b]/30 bg-[#c5f06b]/10 px-2.5 py-1 font-semibold tracking-[.12em] text-[#d7f6a2] shadow-[0_0_20px_rgba(197,240,107,.12)]">✦ {combo} PÅ RAD</span>}</div>
            <p aria-live="polite" className={`mt-3 min-h-6 text-xs ${message.startsWith("Riktig") ? "text-[#c5f06b]" : "text-white/55"}`}>{message || progressLabel}</p>
            <div className="mt-auto pt-4 sm:pt-8">
              <div className="border-t border-white/10 pt-5"><div className="flex items-center justify-between text-xs"><span className="text-white/45">Framdrift</span><span className="font-mono text-white/75">{percent}%</span></div><div className="mt-2 h-1 bg-white/10"><div className="h-full bg-[#c5f06b] transition-all" style={{ width: `${percent}%` }}/></div></div>
              
            </div>
          </aside>
        </div>
        {phase === "running" && !isMapMode && <form onSubmit={submit} className="fixed inset-x-0 top-0 z-40 border-b border-[#c5f06b]/25 bg-[#081316]/97 px-3 pb-2 shadow-[0_12px_40px_rgba(0,0,0,.35)] backdrop-blur-xl lg:hidden" style={{ paddingTop: "max(.5rem, env(safe-area-inset-top))" }}>
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between gap-2 text-[9px]"><label htmlFor="country-guess-mobile" className="truncate text-white/55">Land · svar registreres automatisk</label><div className="flex shrink-0 items-center gap-2"><span className={`font-mono ${phase === "running" && remaining <= 10 ? "motion-safe:animate-pulse text-[#ffad99]" : "text-[#c5f06b]"}`}>{answers.length}/{activeCountries.length} · {minutes}:{secs}</span>{combo >= 3 && <span key={combo} className="animate-[pop_.22s_ease-out] border border-[#c5f06b]/30 px-1.5 py-0.5 text-[#d7f6a2]">✦ {combo}</span>}{milestone !== null && <span key={milestone} role="status" className="animate-[milestone-pop_.35s_ease-out] bg-[#c5f06b] px-1.5 py-0.5 font-bold text-[#081316]">🏁{milestone}%</span>}</div></div>
              <input ref={mobileInputRef} id="country-guess-mobile" autoComplete="off" autoCapitalize="words" spellCheck={false} value={guess} onChange={(event) => handleGuessChange(event.target.value)} placeholder="Skriv land · Norge / Norway" className="w-full appearance-none border border-white/15 bg-[#071113] px-3 py-2.5 text-base text-[#f1efe4] caret-[#c5f06b] outline-none focus:border-[#c5f06b]/70 placeholder:text-white/40"/>
              {message && <p role="status" aria-live="polite" className={`mt-1 truncate text-xs ${message.startsWith("Riktig") || message.startsWith("🏁") ? "text-[#c5f06b]" : "text-[#ffad99]"}`}>{message}</p>}
            </div>
            <button type="button" onClick={pause} className="min-h-10 shrink-0 border border-[#c5f06b]/35 px-3 text-xs text-[#c5f06b]">Ⅱ Pause</button><button type="button" onClick={finishRound} className="min-h-10 shrink-0 border border-white/20 px-2 text-xs text-white/65" aria-label="Avslutt runden">Avslutt</button>
          </div>
          <div className="mx-auto mt-2 h-0.5 max-w-3xl bg-white/10"><div className="h-full bg-[#c5f06b] transition-all" style={{ width: `${percent}%` }}/></div>
        </form>}
        {isMapMode && (phase === "running" || phase === "paused") && <div className="fixed inset-x-0 top-0 z-40 border-b border-[#c5f06b]/25 bg-[#081316]/95 px-3 pb-2 shadow-[0_12px_40px_rgba(0,0,0,.35)] backdrop-blur-xl lg:hidden" style={{ paddingTop: "max(.5rem, env(safe-area-inset-top))" }}>
          <div className="mx-auto flex max-w-3xl items-center gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-[9px] uppercase tracking-[.14em] text-white/50">
                <span>{phase === "paused" ? "Runde pauset" : currentMapTarget ? regionName(currentMapTarget.continent) : "Finn landet"}</span>
                <span className="flex shrink-0 items-center gap-2 font-mono text-[#c5f06b]">{answers.length}/{activeCountries.length} · {minutes}:{secs}{combo >= 3 && <span key={combo} className="animate-[pop_.22s_ease-out] border border-[#c5f06b]/30 px-1.5 py-0.5 text-[9px]">✦{combo}</span>}{milestone !== null && <span key={milestone} role="status" className="animate-[milestone-pop_.35s_ease-out] bg-[#c5f06b] px-1.5 py-0.5 font-bold text-[#081316]">🏁{milestone}%</span>}</span>
              </div>
              <p aria-live="polite" aria-atomic="true" className="truncate text-lg font-semibold leading-tight">{phase === "paused" ? "Trykk fortsett når du er klar" : currentMapTarget ? countryName(currentMapTarget) : "Runden er ferdig"}</p>
              {message && <p role="status" aria-live="polite" className={`truncate text-xs ${message.startsWith("Riktig") ? "text-[#c5f06b]" : "text-[#ffad99]"}`}>{message}</p>}
            </div>
            <button type="button" onClick={phase === "paused" ? resume : pause} className="min-h-10 shrink-0 border border-[#c5f06b]/35 px-3 text-xs text-[#c5f06b]">{phase === "paused" ? "Fortsett" : "Ⅱ Pause"}</button>{phase === "running" && <button type="button" onClick={finishRound} className="min-h-10 shrink-0 border border-white/20 px-2 text-xs text-white/65" aria-label="Avslutt runden">Avslutt</button>}
          </div>
          <div className="mx-auto mt-2 h-0.5 max-w-3xl bg-white/10"><div className="h-full bg-[#c5f06b] transition-all" style={{ width: `${percent}%` }}/></div>
        </div>}
        {phase === "finished" && isPractice && <section className="mt-5 border border-[#c5f06b]/20 bg-[#101e20]/90 p-5 sm:p-7"><p className="text-[10px] uppercase tracking-[.2em] text-[#c5f06b]">Øvingsrunde ferdig</p><h2 className="mt-2 text-2xl font-medium">{answers.length === activeCountries.length ? "Nå sitter de!" : `Du lærte ${answers.length} av ${activeCountries.length} land.`}</h2><p className="mt-1 text-sm text-white/50">Ta en ny runde når du vil teste hele kartet igjen.</p></section>}
        {phase === "finished" && !isPractice && <section className="relative mt-5 overflow-hidden border border-white/10 bg-[#101e20]/90 p-5 sm:p-7">
          {percent === 100 && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-44 overflow-hidden motion-reduce:hidden">{Array.from({ length: 28 }, (_, index) => <span key={index} className="motion-safe:animate-[confetti-fall_1.35s_ease-out_forwards] absolute top-0 h-2 w-1.5 rounded-sm opacity-0" style={{ left: `${(index * 37) % 97}%`, animationDelay: `${(index % 7) * 35}ms`, backgroundColor: ["#c5f06b", "#72d8cf", "#ffc17a", "#f1efe4"][index % 4] }} />)}</div>}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
            <div><p className="text-[10px] uppercase tracking-[.2em] text-[#c5f06b]">Global toppliste · {isMapMode ? "Finn landet på kartet · 60 sekunder" : selection === "Daily" ? "Dagens utfordring" : selection === "World" ? "Hele verden" : continents.find((item) => item.id === selection)?.norwegian}</p><h2 className="mt-2 text-3xl font-medium tracking-[-.05em]">Sett navnet ditt på kartet.</h2><p className="mt-1 text-xs text-white/45">{isMapMode ? "Resultatet lagres på topplisten for kartmodusen." : "Navn og resultat vises for alle som spiller."}</p></div>
            <span className="font-mono text-3xl text-[#c5f06b]">{percent}%</span>
          </div>
          <form onSubmit={saveScore} className="mt-5 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="leaderboard-name">Navn på topplisten</label>
            <input id="leaderboard-name" maxLength={24} value={playerName} onChange={(event) => setPlayerName(event.target.value)} placeholder="Skriv navnet ditt" className="min-w-0 flex-1 border border-white/15 bg-[#071113] px-3 py-3 text-sm outline-none placeholder:text-white/30 focus:border-[#c5f06b]/70"/>
            <button type="submit" disabled={savingScore || scoreSaved || !playerName.trim()} className="bg-[#c5f06b] px-5 py-3 text-sm font-semibold text-[#081316] disabled:opacity-40">{scoreSaved ? "Resultat lagt til ✓" : savingScore ? "Lagrer…" : "Legg til resultat"}</button>
          </form>
          {leaderboardNotice && <p role="status" className="mt-3 text-xs text-[#ffad99]">{leaderboardNotice}</p>}
          <div className="mt-6 border-t border-white/10">
            {leaderboardLoading ? <p className="py-5 text-sm text-white/45">Laster topplisten…</p> : leaderboard.length ? leaderboard.slice(0, 20).map((entry, index) => <div key={entry.name + entry.createdAt + index} className="grid grid-cols-[30px_1fr_auto] items-center gap-3 border-b border-white/[.07] py-3 text-sm"><span className="font-mono text-white/35">{String(index + 1).padStart(2, "0")}</span><span className="truncate">{entry.name}<small className="ml-2 text-[10px] text-white/35">{entry.found}/{entry.total} land{entry.percent === 100 ? ` · ${formatDuration(entry.seconds)}` : ""}</small></span><span className="font-mono tabular-nums text-[#c5f06b]">{entry.percent}%</span></div>) : !leaderboardNotice && <p className="py-5 text-sm text-white/45">Ingen resultater ennå. Bli den første på lista!</p>}
          </div>
        </section>}
        <p className="mt-5 text-center text-[10px] tracking-[.12em] text-white/30">COUNTRIES · {countries.length} · NORWEGIAN + ENGLISH · WILLIAM TOOLS</p>
      </section>
      <style jsx global>{`[data-theme="light"] [class*="text-white"] { color: rgba(20,39,42,.62) !important; }
        [data-theme="light"] [class*="text-[#f1efe4]"] { color: #14272a !important; }
        [data-theme="light"] [class*="border-white/"] { border-color: rgba(20,39,42,.16) !important; }
        [data-theme="light"] [class*="bg-[#081316]"] { background-color: rgba(245,242,232,.96) !important; }
        [data-theme="light"] [class*="bg-[#101e20]"], [data-theme="light"] [class*="bg-[#0d1b1d]"], [data-theme="light"] [class*="bg-[#071113]"] { background-color: #fffdf6 !important; }
        [data-theme="light"] [class*="bg-[#081416]"] { background-color: #f5f8f2 !important; }
        [data-theme="light"] [class*="bg-white/[.025]"], [data-theme="light"] [class*="bg-white/[.03]"] { background-color: rgba(20,39,42,.035) !important; }
        [data-theme="light"] [class*="text-white/30"] { color: rgba(20,39,42,.4) !important; }
        [data-theme="light"] [class*="text-white/35"] { color: rgba(20,39,42,.44) !important; }
        [data-theme="light"] [class*="text-white/40"] { color: rgba(20,39,42,.5) !important; }
        [data-theme="light"] [class*="text-white/45"] { color: rgba(20,39,42,.55) !important; }
        [data-theme="light"] [class*="text-white/50"] { color: rgba(20,39,42,.6) !important; }
        [data-theme="light"] [class*="text-white/55"] { color: rgba(20,39,42,.64) !important; }
        [data-theme="light"] [class*="text-white/60"] { color: rgba(20,39,42,.7) !important; }
        [data-theme="light"] [class*="text-white/65"] { color: rgba(20,39,42,.74) !important; }
        [data-theme="light"] [class*="text-white/75"] { color: rgba(20,39,42,.82) !important; }
        @keyframes pop { from { opacity: 0; transform: scale(.8); } to { opacity: 1; transform: scale(1); } }
        @keyframes milestone-pop { 0% { opacity: 0; transform: scale(.65) translateY(3px); } 65% { transform: scale(1.08); } 100% { opacity: 1; transform: scale(1); } }
        @keyframes score-pop { 0% { transform: scale(.82); color: #c5f06b; } 100% { transform: scale(1); } }
        @keyframes target-arrive { from { opacity: .5; transform: translateY(5px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes country-reveal { 0% { filter: brightness(.7); } 55% { filter: brightness(2.1); } 100% { filter: brightness(1.15); } }
        @keyframes confetti-fall { 0% { opacity: 0; transform: translateY(-12px) rotate(0deg); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateY(190px) rotate(520deg); } }`}</style>
    </main>
  );
}
