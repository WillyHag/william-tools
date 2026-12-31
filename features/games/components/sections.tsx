"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { games, type GameDefinition } from "../config/registry";
import { numerixDailyId } from "../config/daily";
import { formatDay, formatNumber, t } from "../i18n/messages";
import { bestTime } from "../progression/progression";
import {levelAt,total} from "../progression/balance";
import { formatTime } from "../progression/performance";
import { readStored, subscribeStored } from "@/app/lib/browser-store";
import { HISTORY_SETTING, readHistory } from "@/app/lib/quiz-history";
import { usePlatform } from "./platform";
import { Mascot } from "./mascot";
import { useGeographyHistory } from "../geography/history-context";

type GeoDaily = "unknown" | "played" | "complete";
const serverGeo = (): GeoDaily => "unknown";
function useGeoDaily(day: string): GeoDaily {
  return useSyncExternalStore(subscribeStored, () => {
    if (readStored(HISTORY_SETTING) !== "yes") return "unknown";
    const key = "william-world-quiz-best-v2-Daily-" + day;
    const score = readHistory(key), count = readHistory(key + "-count");
    if (score !== null && Number(score) === 100) return "complete";
    return Number(score) > 0 || Number(count) > 0 ? "played" : "unknown";
  }, serverGeo);
}

function Art({ game }: { game: GameDefinition }) {
  return <div className={"gp-art " + game.style}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={game.artwork} alt="" width="600" height="258" />
  </div>;
}
function GameCard({ game, daily = false, geo = "unknown" }: {
  game: GameDefinition; daily?: boolean; geo?: GeoDaily;
}) {
  const { player, day } = usePlatform();
  const done = daily && (game.id === "numerix"
    ? player.results.some(r => r.id === numerixDailyId(day))
    : geo === "complete");
  const best = game.id === "numerix" ? bestTime(player, "easy") : null;
  return <article className="gp-card">
    <Art game={game} />
    <div className="gp-card-body">
      <div className="gp-card-meta"><span>{game.category}</span>
        {daily && <span className="gp-card-status">{done ? "Fullført" :
          game.id === "land-for-land" && geo === "played" ? "Runde registrert" : "Klar til spill"}</span>}
      </div>
      <h2>{game.name}</h2><p>{game.description}</p>
      {!daily && best !== null && <p className="gp-note">Beste tid, lett · {formatTime(best)}</p>}
      <div className="gp-actions">
        <Link className="gp-button" href={daily ? game.dailyHref : game.href} prefetch={false}>
          {game.status === "external" ? daily ? "Dagens utfordring i Land for land" : "Åpne Land for land" :
            done ? "Spill dagens igjen" : "Spill " + game.name} <span aria-hidden="true">→</span>
        </Link>
        {!daily && <Link className="gp-text-link" href={game.dailyHref} prefetch={false}>Dagens utfordring</Link>}
      </div>
    </div>
  </article>;
}
export function Today() {
  const { player, day,progression } = usePlatform();
  const legacyGeo = useGeoDaily(day);
  const {rounds}=useGeographyHistory();
  const dailyRounds=rounds.filter(r=>r.scope==="Daily" && r.startedAt.slice(0,10)===day && r.recordEligible);
  const geo:GeoDaily=dailyRounds.some(r=>r.state==="complete") ? "complete" :
    legacyGeo==="complete" ? "complete" : dailyRounds.some(r=>r.correct>0) || legacyGeo==="played" ? "played" : "unknown";
  const xp = total(progression), level = levelAt(xp);
  const numDone = player.results.some(r => r.id === numerixDailyId(day));
  const complete = numDone && geo === "complete";
  const count = Number(numDone) + Number(geo !== "unknown");
  return <section className="gp-section gp-today">
    <div className="gp-editorial-intro">
      <div><p className="gp-eyebrow">{formatDay(day)}</p>
        <h1>Dagens <em>utfordringer</em></h1>
        <p>{player.name ? "Velkommen tilbake, " + player.name + ". Velg hvor du vil begynne." :
          "En ny dag. Velg hvor du vil begynne."}</p>
      </div>
      <Mascot automatic={complete} />
    </div>
    {complete && <div className="gp-daily-summary"><strong>Dagens utfordringer er fullført.</strong><span>Godt spilt.</span></div>}
    <div className="gp-section-rule"><h2>Spill i dag</h2>
      <div className="gp-daily-meter" aria-live="polite"><i aria-hidden="true" style={{ "--progress": count * 50 + "%" } as React.CSSProperties}/>
        <span><strong>{count} av 2 registrert</strong><small>Geografi følger valgfri historikk</small></span></div>
    </div>
    <div className="gp-card-grid">{games.map(g => <GameCard key={g.id} game={g} daily geo={geo} />)}</div>
    <div className="gp-below-grid">
      <Link href="/spill/min-profil" prefetch={false} className="gp-profile-strip">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={"/game-platform/avatar-" + player.avatar + ".svg"} alt="" width="44" height="44" />
        <span><strong>{player.name || "Din spillerprofil"} · Nivå {level.level}</strong>
          <i className="gp-progress-track"><b style={{width:Math.min(100,(xp-level.from)/(level.to-level.from)*100)+"%"}}/></i>
          <small>{formatNumber(xp)} / {formatNumber(level.to)} XP</small></span>
      </Link>
      <div className="gp-section-end"><Link href="/spill/arkade" prefetch={false} className="gp-text-link">Utforsk Arkade →</Link></div>
    </div>
  </section>;
}
export function Arcade() {
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">Spillbibliotek</p>
      <h1>{t.arcade}</h1><p>Velg et spill og spill klassisk så mye du vil.</p></div></div>
    <div className="gp-card-grid">{games.map(g => <GameCard key={g.id} game={g} />)}</div>
  </section>;
}
