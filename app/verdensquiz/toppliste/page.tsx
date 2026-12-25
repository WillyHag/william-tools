"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { continents } from "../../lib/countries";

type LeaderboardEntry = {
  name: string;
  mode: string;
  found: number;
  total: number;
  percent: number;
  seconds: number;
  createdAt: string;
};

const modes = [
  { id: "Daily", label: "I dag", detail: "Dagens utfordring" },
  { id: "World", label: "Verden", detail: "Hele verden" },
  { id: "Map60", label: "Kart 60s", detail: "Finn landet på kartet · 60 sekunder" },
  ...continents.slice(1).map((continent) => ({ id: continent.id, label: continent.norwegian, detail: continent.norwegian })),
];

function formatDuration(value: number) {
  return String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
}

export default function LeaderboardPage() {
  const [mode, setMode] = useState("Daily");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [dailyDate, setDailyDate] = useState("");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const apiMode = mode === "Daily" ? "Daily-" + dailyDate : mode;
  const activeMode = useMemo(() => modes.find((item) => item.id === mode), [mode]);

  useEffect(() => setDailyDate(new Date().toISOString().slice(0, 10)), []);
  useEffect(() => {
    if (window.localStorage.getItem("william-world-quiz-theme") === "light") setTheme("light");
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("william-world-quiz-theme", next);
  }

  useEffect(() => {
    if (mode === "Daily" && !dailyDate) return;
    const controller = new AbortController();
    setLoading(true);
    setNotice("");
    fetch("/api/leaderboard?mode=" + encodeURIComponent(apiMode), { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Topplisten er ikke tilgjengelig.");
        setEntries(data.entries as LeaderboardEntry[]);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setEntries([]);
          setNotice(error instanceof Error ? error.message : "Topplisten er ikke tilgjengelig.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [apiMode, dailyDate, mode]);

  return (
    <main data-theme={theme} className={`min-h-screen overflow-hidden ${theme === "light" ? "bg-[#f5f2e8] text-[#14272a]" : "bg-[#081316] text-[#f1efe4]"}`}>
      <div className={`pointer-events-none fixed inset-0 ${theme === "light" ? "opacity-[.06]" : "opacity-[.13]"} [background-image:linear-gradient(rgba(167,193,164,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(167,193,164,.12)_1px,transparent_1px)] [background-size:46px_46px]`}/>
      <div className="pointer-events-none fixed -right-40 -top-48 h-[560px] w-[560px] rounded-full bg-[#365f53]/20 blur-[100px]"/>

      <header className="relative z-10 mx-auto flex min-h-[76px] w-[min(100%-36px,1180px)] items-center justify-between border-b border-white/10">
        <Link href="/" className="text-sm font-semibold tracking-[-.04em]">WILLIAM<span className="text-[#c5f06b]">TOOLS</span></Link>
        <span className="hidden text-[10px] uppercase tracking-[.22em] text-white/45 sm:inline">Geography arcade · 01</span>
        <div className="flex items-center gap-3"><button type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Bytt til lys modus" : "Bytt til mørk modus"} aria-pressed={theme === "light"} className="border border-white/15 px-2.5 py-2 text-xs text-white/65 transition hover:border-[#c5f06b]/50 hover:text-[#c5f06b]">{theme === "dark" ? "☼ Lys" : "☾ Mørk"}</button><Link href="/verdensquiz" className="text-xs text-[#c5f06b] underline underline-offset-4">Spill quizzen</Link></div>
      </header>

      <section className="relative z-10 mx-auto w-[min(100%-36px,1180px)] pb-16 pt-10 sm:pt-16">
        <Link href="/verdensquiz" className="text-xs text-white/45 underline underline-offset-4 hover:text-white">← Tilbake til kartet</Link>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-[10px] uppercase tracking-[.3em] text-[#c5f06b]">Resultater fra hele verden</p>
            <h1 className="mt-3 text-[clamp(3.5rem,10vw,7rem)] font-semibold leading-[.84] tracking-[-.095em]">TOPP<span className="font-serif font-normal italic text-[#c5f06b]">liste.</span></h1>
          </div>
          <div className="border border-white/10 bg-[#101e20]/85 px-4 py-3 text-right">
            <p className="text-[10px] uppercase tracking-[.18em] text-white/40">Valgt liste</p>
            <p className="mt-1 text-sm text-white/80">{activeMode?.detail}{mode === "Daily" && dailyDate ? " · " + dailyDate : ""}</p>
          </div>
        </div>

        <nav aria-label="Velg toppliste" className="mt-8 flex flex-wrap gap-2">
          {modes.map((item) => (
            <button key={item.id} onClick={() => setMode(item.id)} aria-pressed={mode === item.id} className={`border px-3 py-2.5 text-xs transition ${mode === item.id ? "border-[#c5f06b] bg-[#c5f06b] font-semibold text-[#081316]" : "border-white/15 bg-white/[.03] text-white/65 hover:border-white/40 hover:text-white"}`}>
              {item.label}
            </button>
          ))}
        </nav>

        <section className="mt-4 border border-white/10 bg-[#101e20]/90 p-4 sm:p-7" aria-label={activeMode?.detail + " toppliste"}>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-[.2em] text-[#c5f06b]">{activeMode?.detail}</p>
              <h2 className="mt-2 text-2xl font-medium tracking-[-.04em]">{mode === "Daily" ? "Dagens utfordring" : mode === "World" ? "Hele verden" : activeMode?.detail}</h2>
              <p className="mt-1 text-xs text-white/45">{mode === "Daily" ? "Samme 30 land for alle spillere i dag." : "Resultater fra spillere over hele verden."}</p>
            </div>
            <Link href="/verdensquiz" className="bg-[#c5f06b] px-4 py-3 text-xs font-semibold text-[#081316] transition hover:bg-[#d6ff7d]">Spill nå ↗</Link>
          </div>

          <div className="mt-3 grid grid-cols-[32px_minmax(0,1fr)_74px_64px] gap-2 border-b border-white/10 px-1 py-3 text-[9px] uppercase tracking-[.16em] text-white/35 sm:grid-cols-[42px_minmax(0,1fr)_110px_86px]">
            <span>Nr.</span><span>Spiller</span><span className="text-right">Poeng</span><span className="text-right">Tid</span>
          </div>
          {loading ? <p className="py-8 text-center text-sm text-white/45">Laster topplisten…</p> : notice ? <p role="status" className="py-8 text-center text-sm text-[#ffad99]">{notice}</p> : entries.length ? entries.slice(0, 20).map((entry, index) => (
            <div key={entry.name + entry.createdAt + index} className="grid grid-cols-[32px_minmax(0,1fr)_74px_64px] items-center gap-2 border-b border-white/[.07] px-1 py-3 text-sm sm:grid-cols-[42px_minmax(0,1fr)_110px_86px]">
              <span className={`font-mono ${index === 0 ? "text-[#c5f06b]" : "text-white/35"}`}>{String(index + 1).padStart(2, "0")}</span>
              <span className="min-w-0 truncate">{entry.name}<small className="block text-[11px] text-white/65 sm:ml-2 sm:inline">{entry.found}/{entry.total} land</small></span>
              <span className="text-right font-mono tabular-nums text-[#c5f06b]">{entry.percent}%</span>
              <span className="text-right font-mono tabular-nums text-white/55">{entry.percent === 100 ? formatDuration(entry.seconds) : "—"}</span>
            </div>
          )) : <p className="py-10 text-center text-sm text-white/45">Ingen resultater på denne lista ennå. Spill en runde og bli den første!</p>}
          {(mode==="Daily"||mode==="Map60") && <p className="mt-4 text-xs text-white/65">{mode==="Daily"?"Ett tellende forsøk per nettleser per UTC-døgn. Senere runder er øving.":"Feil land trekker to sekunder fra spilletiden."} Denne listen bruker de nye reglene.</p>}
          <p className="mt-4 text-[10px] text-white/30">Tiden vises for spillere som fant alle landene.</p>
        </section>
      </section>
      <style jsx global>{`[data-theme="light"] [class*="text-white"] { color: rgba(20,39,42,.62) !important; }
        [data-theme="light"] [class*="text-[#f1efe4]"] { color: #14272a !important; }
        [data-theme="light"] [class*="border-white/"] { border-color: rgba(20,39,42,.16) !important; }
        [data-theme="light"] [class*="bg-[#081316]"] { background-color: rgba(245,242,232,.96) !important; }
        [data-theme="light"] [class*="bg-[#101e20]"], [data-theme="light"] [class*="bg-[#071113]"] { background-color: #fffdf6 !important; }
        [data-theme="light"] [class*="bg-white/[.03]"] { background-color: rgba(20,39,42,.035) !important; }
        [data-theme="light"] [class*="text-white/30"] { color: rgba(20,39,42,.4) !important; }
        [data-theme="light"] [class*="text-white/35"] { color: rgba(20,39,42,.44) !important; }
        [data-theme="light"] [class*="text-white/40"] { color: rgba(20,39,42,.5) !important; }
        [data-theme="light"] [class*="text-white/45"] { color: rgba(20,39,42,.55) !important; }
        [data-theme="light"] [class*="text-white/50"] { color: rgba(20,39,42,.6) !important; }
        [data-theme="light"] [class*="text-white/55"] { color: rgba(20,39,42,.64) !important; }
        [data-theme="light"] [class*="text-white/60"] { color: rgba(20,39,42,.7) !important; }
        [data-theme="light"] [class*="text-white/65"] { color: rgba(20,39,42,.74) !important; }
        [data-theme="light"] [class*="text-white/75"] { color: rgba(20,39,42,.82) !important; }
        [data-theme="light"] [class*="text-[#c5f06b]"], [data-theme="light"] [class*="text-[#d7f6a2]"] { color:#176041 !important; }
        [data-theme="light"] [class*="text-[#ff"], [data-theme="light"] [class*="text-[#ffc"] { color:#a53222 !important; }
        [data-theme="light"] [class*="text-[#081316]"] { color:#081316 !important; }
        [data-theme="light"] [class*="border-[#c5f06b]"] { border-color:#679665 !important; }
        [data-theme="light"] [class*="text-white/"] { color:#455b59 !important; }
        [data-theme="light"] input::placeholder { color:#536761; }
        [data-theme] button:disabled { cursor:default; }
        [data-theme] button, [data-theme] input { font-family:inherit; }
        @media (prefers-reduced-motion: reduce) { [data-theme] * { animation:none !important; transition:none !important; } }`}</style>
    </main>
  );
}
