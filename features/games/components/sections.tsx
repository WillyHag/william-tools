"use client";
import Link from "next/link";

import { games, type GameDefinition } from "../config/registry";
import { numerixDailyId } from "../config/daily";
import { formatDay, formatNumber, t } from "../i18n/messages";
import { bestTime } from "../progression/progression";
import {streakAt} from "../progression/daily-history";
import {levelAt,total} from "../progression/balance";
import { formatTime } from "../progression/performance";

import { usePlatform } from "./platform";
import { Mascot } from "./mascot";
import {DailyCalendar,dayResults} from "./daily-calendar";
import {ShareResult} from "../sharing/share-dialog";

function Art({ game }: { game: GameDefinition }) {
  return <div className={"gp-art " + game.style}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={game.artwork} alt="" width="600" height="258" />
  </div>;
}
function GameCard({ game, daily = false }: {game:GameDefinition;daily?:boolean}) {
  const { player, day,progression,dailyAttempts,boards } = usePlatform();
  const result=dayResults(progression,day)[game.id];
  const numeric=player.results.find(r=>r.id===numerixDailyId(day));
  const done=Boolean(result||game.id==="numerix"&&numeric);
  const attempt=dailyAttempts[game.id];
  const active=game.id==="numerix"&&(player.active??[]).includes(numerixDailyId(day));
  const status=result?.assisted||game.id==="numerix"&&numeric?.usedHint?"Fullført med hint":
    done?"Fullført":attempt?.day===day?attempt.state==="progress"?"Pågår":"Avbrutt":
    active?boards[numerixDailyId(day)]?.startedAt?"Pågår":"Avbrutt":"Klar til spill";
  const best = game.id === "numerix" ? bestTime(player, "easy") : null;
  return <article className="gp-card">
    <Art game={game} />
    <div className="gp-card-body">
      <div className="gp-card-meta"><span>{game.category}</span>
        {daily && <span className="gp-card-status">{status}</span>}
      </div>
      <h2>{game.name}</h2><p>{game.description}</p>
      {!daily && best !== null && <p className="gp-note">Beste tid, lett · {formatTime(best)}</p>}
      <div className="gp-actions">
        <Link className="gp-button" href={daily ? game.dailyHref : game.href} prefetch={false}>
          {daily ? done ? "Spill dagens igjen" : "Start dagens " + game.name :
            game.status === "external" ? "Åpne Land for land" : "Spill " + game.name} <span aria-hidden="true">→</span>
        </Link>
        {!daily && <Link className="gp-text-link" href={game.dailyHref} prefetch={false}>Dagens utfordring</Link>}
      </div>
    </div>
  </article>;
}
export function Today() {
  const {player,day,progression}=usePlatform();
  const results=dayResults(progression,day);
  const num=player.results.find(r=>r.id===numerixDailyId(day));
  const count=Number(Boolean(results.numerix||num))+Number(Boolean(results["land-for-land"]));
  const complete=Boolean(results.numerix?.qualified&&results["land-for-land"]?.qualified);
  const xp=total(progression),level=levelAt(xp);
  return <section className="gp-section gp-today">
    <div className="gp-editorial-intro">
      <div><p className="gp-eyebrow">{formatDay(day)} · I dag</p>
        <h1>Dagens <em>utfordringer</em></h1>
        <p>{complete?"Begge dagens utfordringer er kvalifisert.":"Velg dagens spill og bygg dagsrekken din."}</p>
      </div><Mascot automatic/>
    </div>
    <div className="gp-today-bar">
      <div className="gp-daily-meter" aria-live="polite"><i aria-hidden="true" style={{"--progress":count*50+"%"} as React.CSSProperties}/>
        <span><strong>{count} av 2 fullført</strong><small>Dagens utfordringer</small></span></div>
      <span className="gp-today-streak">Dagsrekke · {<StreakSummaryInline ledger={progression} day={day}/>}</span>
    </div>
    <div className="gp-card-grid">{games.map(g=><GameCard key={g.id} game={g} daily/>)}</div>
    {complete&&<div className="gp-daily-summary"><strong>Begge spill er fullført.</strong>
      <ShareResult data={{kind:"both",day,numerixMs:results.numerix?.durationMs||undefined,
        geoCorrect:results["land-for-land"]?.correct,geoTotal:results["land-for-land"]?.total}}/></div>}
    <div className="gp-below-grid">
      <DailyCalendar ledger={progression} day={day} compact/>
      <div className="gp-today-next">
        <Link href="/spill/min-profil" prefetch={false} className="gp-profile-strip">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={"/game-platform/avatar-"+player.avatar+".svg"} alt="" width="44" height="44"/>
          <span><strong>{player.name||"Din spillerprofil"} · Nivå {level.level}</strong>
          <i className="gp-progress-track"><b style={{width:Math.min(100,(xp-level.from)/(level.to-level.from)*100)+"%"}}/></i>
          <small>{formatNumber(xp)} / {formatNumber(level.to)} XP</small></span>
        </Link>
        <Link href="/spill/arkade" prefetch={false} className="gp-text-link">Utforsk Arkade →</Link>
        <p className="gp-note">Neste utfordring blir tilgjengelig ved UTC-midnatt.</p>
      </div>
    </div>
  </section>;
}
function StreakSummaryInline({ledger,day}:{ledger:ReturnType<typeof usePlatform>["progression"];day:string}){
  return <strong>{streakAt(ledger.dailyHistory,day).current} dager</strong>;
}
export function Arcade() {
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">Spillbibliotek</p>
      <h1>{t.arcade}</h1><p>Velg et spill og spill klassisk så mye du vil.</p></div></div>
    <div className="gp-card-grid">{games.map(g => <GameCard key={g.id} game={g} />)}</div>
  </section>;
}
