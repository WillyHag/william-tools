"use client";

import { Globe } from "../../components/illustrations";
import "../atlas.css";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStoredValue, useUtcDay } from "../../lib/browser-store";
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
  const theme = useStoredValue("william-world-quiz-theme") === "dark" ? "dark" : "light";
  const dailyDate = useUtcDay();
  const [result, setResult] = useState<{ mode: string; entries: LeaderboardEntry[]; notice: string } | null>(null);
  const apiMode = mode === "Daily" ? "Daily-" + dailyDate : mode;
  const activeMode = useMemo(() => modes.find((item) => item.id === mode), [mode]);
  const loading = !result || result.mode !== apiMode;
  const entries = loading ? [] : result.entries;
  const notice = loading ? "" : result.notice;


  useEffect(() => {
    if (mode === "Daily" && !dailyDate) return;
    const controller = new AbortController();
    fetch("/api/leaderboard?mode=" + encodeURIComponent(apiMode), { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Topplisten er ikke tilgjengelig.");
        if (!controller.signal.aborted) setResult({mode:apiMode, entries:data.entries as LeaderboardEntry[], notice:""});
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({mode:apiMode, entries:[], notice:error instanceof Error ? error.message : "Topplisten er ikke tilgjengelig."});
      });
    return () => controller.abort();
  }, [apiMode, dailyDate, mode]);

  return (
    <div className="atlas rankings wrap" data-theme={theme}>
      <header className="tool-heading">
        <Globe /><h1>Topp<em>liste</em></h1>
        <p>Land for land · De 20 beste resultatene i hver spillmodus.</p>
      </header>
      <nav aria-label="Velg toppliste">
        {modes.map(item => (
          <button key={item.id} onClick={() => setMode(item.id)} aria-pressed={mode === item.id}>
            {item.label}
          </button>
        ))}
      </nav>
      <section aria-label={activeMode?.detail + " toppliste"}>
        <header>
          <div>
            <h2 className="subhead">{activeMode?.detail}</h2>
            <p>{mode === "Daily" ? "Samme 30 land for alle spillere i dag." : "Resultater fra spillere over hele verden."}</p>
          </div>
          <Link href="/verdensquiz" className="action">Spill nå ↗</Link>
        </header>
        {loading ? <p role="status">Laster topplisten …</p> : notice ? (
          <p role="alert">{notice} Velg en annen liste eller prøv igjen senere.</p>
        ) : entries.length ? (
          <table>
            <caption className="sr-only">{activeMode?.detail}</caption>
            <thead>
              <tr><th scope="col">Nr.</th><th scope="col">Spiller</th><th scope="col">Poeng</th><th scope="col">Tid</th></tr>
            </thead>
            <tbody>
              {entries.slice(0, 20).map((entry, index) => (
                <tr key={entry.name + entry.createdAt + index}>
                  <td>{String(index + 1).padStart(2, "0")}</td>
                  <th scope="row">{entry.name}<small>{entry.found}/{entry.total} land</small></th>
                  <td>{entry.percent}%</td>
                  <td>{entry.percent === 100 ? formatDuration(entry.seconds) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p role="status">Ingen resultater på denne lista ennå. Spill en runde og bli den første!</p>}
        {mode === "Daily" && <p>Det første forsøket per nettleser hvert UTC-døgn teller. Senere runder er øving.</p>}
        {mode === "Map60" && <p>Feil land trekker to sekunder fra spilletiden.</p>}
        <p>Tiden vises i minutter og sekunder for spillere som fant alle landene.</p>
        <p>Kallenavn, spillmodus, resultat og tidspunkt lagres hos Upstash uten automatisk utløp. Bare eieren av nettstedet kan fjerne resultater.</p>
      </section>
    </div>
  );
}
