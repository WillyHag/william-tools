"use client";
import Link from "next/link";
import { useState } from "react";
import { usePlatform } from "./platform";
import { achievements, avatars, bestTime, levelFor, numerixStats, totalXp } from "../progression/progression";
import { difficultyLabel, difficulties, games } from "../config/registry";
import { formatDay, formatNumber } from "../i18n/messages";

const avatarNames = { orbit: "Bane", prism: "Prisme", wave: "Bølge", spark: "Gnist" };
function Avatar({ id }: { id: typeof avatars[number] }) {
  return <span className="gp-avatar-art">{/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={"/game-platform/avatar-" + id + ".svg"} alt="" width="64" height="64" /></span>;
}
export function Profile() {
  const { player, setPlayer, persistent, enable, disable, reset, storageNotice } = usePlatform();
  const xp = totalXp(player), level = levelFor(xp);
  const stats = numerixStats(player);
  const [editing, setEditing] = useState(false);
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">Spillerprofil</p><h1>Min profil</h1>
      <p>Din fremdrift i spillene på denne enheten.</p></div></div>
    <div className="gp-profile-hero"><Avatar id={player.avatar} /><div>
      <h2>{player.name || "Ny spiller"}</h2><p>Nivå {level.level} · {formatNumber(xp)} XP</p>
      <div className="gp-progress-track"><i style={{ width: Math.min(100, (xp-level.from)/(level.to-level.from)*100) + "%" }} /></div>
      <p className="gp-note">{formatNumber(level.to-xp)} XP til neste nivå</p>
    </div><button className="gp-secondary" onClick={() => setEditing(!editing)}>{editing ? "Lukk redigering" : "Rediger profil"}</button></div>
    {editing && <div className="gp-panel"><label htmlFor="gp-name">Visningsnavn (valgfritt)</label>
      <input id="gp-name" value={player.name} maxLength={40} onChange={e => setPlayer(p => ({ ...p, name: e.target.value }))} />
      <fieldset><legend>Velg avatar</legend><div className="gp-avatar-options">
        {avatars.map(id => <button type="button" key={id} aria-pressed={player.avatar === id}
          onClick={() => setPlayer(p => ({ ...p, avatar: id }))}><Avatar id={id} />{avatarNames[id]}</button>)}
      </div></fieldset>
    </div>}
    <div className="gp-profile-grid">
      <article className="gp-panel"><h2>Prestasjoner</h2>
        {achievements(player).length ? <ul className="gp-list">{achievements(player).map(a => <li key={a}>{a}</li>)}</ul> :
          <p>Prestasjoner vises når du har fullført oppgaver.</p>}
      </article>
      <article className="gp-panel"><h2>Spillstatistikk</h2><p>{stats.total} fullførte Numerix-oppgaver</p>
        <p>{stats.independent} uten konkrete hint · {stats.assisted} med konkrete hint</p>
        <p>{stats.daily} dagsoppgaver · {stats.practice} klassiske oppgaver</p>
        <p>{stats.revealed} med vist løsning · {stats.streak} uten konkrete hint på rad</p>
        <p>{stats.xp} Numerix-XP</p>
        <p>Gjennomsnitt uten konkrete hint {stats.averageMs === null ? "–" : (stats.averageMs/1000).toFixed(1).replace(".",",") + " s"}</p>
        <p>Land for land har egen historikk på spillsiden.</p>
        <Link href={games.find(g => g.id === "land-for-land")!.href} prefetch={false} className="gp-text-link">Åpne Land for land →</Link>
      </article>
      <article className="gp-panel"><h2>Personlige tider</h2><p className="gp-note">Beste tid i klassisk modus uten konkrete hint.</p>
        <ul className="gp-list">{difficulties.map(d => {
          const ms = bestTime(player, d);
          return <li key={d}><span>{difficultyLabel(d)}</span><strong>{ms === null ? "Ingen tid ennå" : (ms/1000).toFixed(1).replace(".", ",") + " s"}</strong></li>;
        })}</ul>
      </article>
      <article className="gp-panel"><h2>Dagens og nylig spill</h2>
        {player.results.length ? <ul className="gp-list">{player.results.slice(-5).reverse().map(r =>
          <li key={r.id}><span>{r.mode === "daily" ? "Dagens Numerix" : "Numerix · klassisk"}</span>
            <small>{formatDay(r.completedAt.slice(0,10))}</small></li>)}</ul> :
          <p>Ingen fullførte oppgaver ennå.</p>}
        <Link href="/spill/numerix" prefetch={false} className="gp-text-link">Spill Numerix →</Link>
      </article>
      <article className="gp-panel"><h2>Lokal lagring</h2>
        <p>Fremdriften er midlertidig som standard. Lokal lagring er valgfri og gjelder bare denne nettleseren.</p>
        <p className="gp-note">Fremdrift kan gå tapt hvis nettleserdata slettes eller du bytter enhet.</p>
        <button className="gp-secondary" onClick={persistent ? disable : enable}>
          {persistent ? "Slå av og slett lokal kopi" : "Lagre fremdrift på denne enheten"}
        </button>
        {!persistent && <button className="gp-text-button" onClick={() => {
          if (window.confirm("Slette den lokale kopien? Øktens fremdrift beholdes.")) disable();
        }}>Slett eventuell lokal kopi</button>}
        <button className="gp-text-button" onClick={() => {
          if (window.confirm("Nullstille spillprofilen og slette dens lokale kopi?")) reset();
        }}>Nullstill spillprofil</button>
        <p role="status">{storageNotice}</p>
      </article>
    </div>
  </section>;
}
