"use client";
import Link from "next/link";
import { games, type GameDefinition } from "../config/registry";
import { dailyId, numerixDailyId } from "../config/daily";
import { brand } from "../config/brand";
import { formatDay, formatNumber, t } from "../i18n/messages";
import { levelFor, totalXp } from "../progression/progression";
import { usePlatform } from "./platform";

function Art({ game }: { game: GameDefinition }) {
  return <div className={"gp-art " + game.style}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={game.artwork} alt="" width="440" height="236" />
  </div>;
}
function GameCard({ game, daily = false }: { game: GameDefinition; daily?: boolean }) {
  const { player, day } = usePlatform();
  const done = daily && player.results.some(r => r.id === (game.id === "numerix" ? numerixDailyId(day) : dailyId(game.id, day)));
  return <article className="gp-card">
    <Art game={game} />
    <div className="gp-card-body">
      <div className="gp-card-meta"><span>{game.category}</span><span>{game.status === "external" ? "Åpnes i eget spill" : done ? "Fullført" : daily ? "Åpen" : "Klassisk"}</span></div>
      <h2>{game.name}</h2><p>{game.description}</p>
      {game.status === "external" && <p className="gp-note">{daily ? "Åpner dagens utfordring i Land for land." : "Åpner det eksisterende geografispillet."} Resultater vises på spillsiden.</p>}
      <div className="gp-actions">
        <Link className="gp-button" href={daily ? game.dailyHref : game.href} prefetch={false}>
          {game.status === "external" ? daily ? "Dagens utfordring i Land for land" : "Åpne Land for land" : done ? "Spill dagens igjen" : "Spill " + game.name} <span aria-hidden="true">→</span>
        </Link>
        {!daily && <Link className="gp-text-link" href={game.dailyHref} prefetch={false}>Dagens utfordring</Link>}
      </div>
    </div>
  </article>;
}
export function Today() {
  const { player, day } = usePlatform();
  const xp = totalXp(player), level = levelFor(xp);
  const done = player.results.some(r => r.id === numerixDailyId(day));
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">{formatDay(day)}</p><h1>Dagens utfordringer</h1>
      <p>To korte spill. Velg hvor du vil begynne.</p></div>
      <div className="gp-daily-summary" aria-live="polite">
        <strong>{done ? "1 av 1 fullført" : "0 av 1 fullført"}</strong>
        <span className="gp-note">Land for land følger egen fremdrift.</span>
      </div>
    </div>
    {done && <div className="gp-daily-summary"><strong>✓ Dagens Numerix er fullført.</strong>
      <span>Du kan spille klassisk i Arkade.</span></div>}
    <div className="gp-card-grid">{games.map(g => <GameCard key={g.id} game={g} daily />)}</div>
    <div className="gp-below-grid"><Link href="/spill/min-profil" prefetch={false} className="gp-profile-strip">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={"/game-platform/avatar-" + player.avatar + ".svg"} alt="" width="48" height="48" />
      <span><strong>{player.name || "Din spillerprofil"} · Nivå {level.level}</strong>
        <i className="gp-progress-track"><b style={{width:Math.min(100,(xp-level.from)/(level.to-level.from)*100)+"%"}} /></i>
        <small>{formatNumber(xp)} / {formatNumber(level.to)} XP</small></span><span aria-hidden="true">→</span>
    </Link>
    <div className="gp-section-end"><p>Vil du spille mer?</p><Link href="/spill/arkade" prefetch={false} className="gp-text-link">Utforsk Arkade →</Link></div></div>
  </section>;
}
export function Arcade() {
  return <section className="gp-section"><div className="gp-heading"><div><p className="gp-eyebrow">{brand.name}</p>
    <h1>{t.arcade}</h1><p>Velg et spill og spill klassisk så mye du vil.</p></div></div>
    <div className="gp-card-grid">{games.map(g => <GameCard key={g.id} game={g} />)}</div>
  </section>;
}
