"use client";
import Link from "next/link";
import { useState } from "react";
import { usePlatform } from "./platform";
import { Mascot } from "./mascot";
import { avatars } from "../progression/progression";
import {levelAt,gameLevel,total} from "../progression/balance";
import {AchievementCards} from "./achievements";
import { games } from "../config/registry";
import { formatDay, formatNumber } from "../i18n/messages";

import { GeographyMasterySummary } from "../geography/mastery-summary";
import { useGeographyMastery } from "../geography/mastery-context";
import { GeographySettings } from "../geography/settings";
import { GeographyStatistics } from "./geography-statistics";
import { NumerixStatistics } from "./numerix-statistics";

const avatarNames = { orbit: "Bane", prism: "Prisme", wave: "Bølge", spark: "Gnist" };
function Avatar({ id }: { id: typeof avatars[number] }) {
  return <span className="gp-avatar-art">{/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={"/game-platform/avatar-" + id + ".svg"} alt="" width="64" height="64" /></span>;
}
export function Profile() {
  const { player, setPlayer, persistent, enable, disable, reset, storageNotice,progression } = usePlatform();
  const xp = total(progression), level = levelAt(xp);
  const mastery=useGeographyMastery();
  const [editing, setEditing] = useState(false);
  return <section className="gp-section">
    <div className="gp-heading"><div><p className="gp-eyebrow">Spillerprofil</p><h1>Min profil</h1>
      <p>Din fremdrift i spillene på denne enheten.</p><a href="#innstillinger" className="gp-text-link">Gå til innstillinger ↓</a></div></div>
    <div className="gp-profile-hero"><Avatar id={player.avatar} /><div>
      <h2>{player.name || "Ny spiller"}</h2><p>Nivå {level.level} · {formatNumber(xp)} XP</p>
      <div className="gp-progress-track"><i style={{ width: Math.min(100, (xp-level.from)/(level.to-level.from)*100) + "%" }} /></div>
      <p className="gp-note">{formatNumber(level.to-xp)} XP til neste nivå</p>
    </div>{!player.results.length && <div className="gp-profile-mascot"><Mascot motion="ear" /><small>Elefanten venter på første oppgave.</small></div>}<button className="gp-secondary" onClick={() => setEditing(!editing)}>{editing ? "Lukk redigering" : "Rediger profil"}</button></div>
    {editing && <div className="gp-panel"><label htmlFor="gp-name">Visningsnavn (valgfritt)</label>
      <input id="gp-name" value={player.name} maxLength={40} onChange={e => setPlayer(p => ({ ...p, name: e.target.value }))} />
      <fieldset><legend>Velg avatar</legend><div className="gp-avatar-options">
        {avatars.map(id => <button type="button" key={id} aria-pressed={player.avatar === id}
          onClick={() => setPlayer(p => ({ ...p, avatar: id }))}><Avatar id={id} />{avatarNames[id]}</button>)}
      </div></fieldset>
    </div>}
    <section className="gp-section"><h2>Spillnivåer</h2>
      <div className="gp-profile-grid">{games.map(g=>{
        const x=progression.xp[g.id],l=gameLevel(x);
        return <article key={g.id} className="gp-panel"><h3>{g.name}</h3><p>Nivå {l.level} · {formatNumber(x)} XP</p>
          <progress value={x-l.from} max={l.to-l.from} aria-label={"Fremdrift i "+g.name}/>
          <p className="gp-note">{formatNumber(l.to-x)} XP til neste nivå</p>
          <Link className="gp-text-link" href={g.href} prefetch={false}>Åpne spill →</Link></article>;
      })}</div>
    </section>
    <section className="gp-section"><div className="gp-section-rule"><h2>Nylige prestasjoner</h2>
      <Link className="gp-text-link" href="/spill/prestasjoner" prefetch={false}>Hele samlingen →</Link></div>
      {Object.keys(progression.unlocked).length?<AchievementCards ledger={progression} compact/>:
        <p>De første medaljene venter i samlingen.</p>}
      <Link className="gp-text-link" href="/spill/prestasjoner" prefetch={false}>Utforsk prestasjoner →</Link>
    </section>
    <NumerixStatistics player={player}/>
    <GeographyStatistics/>
    <GeographyMasterySummary model={mastery.model}/>
    <div className="gp-profile-grid">
      <article className="gp-panel"><h2>Dagens og nylig spill</h2>
        {player.results.length ? <ul className="gp-list">{player.results.slice(-5).reverse().map(r =>
          <li key={r.id}><span>{r.mode === "daily" ? "Dagens Numerix" : "Numerix · klassisk"}</span>
            <small>{formatDay(r.completedAt.slice(0,10))}</small></li>)}</ul> :
          <p>Ingen fullførte oppgaver ennå.</p>}
        <Link href="/spill/numerix" prefetch={false} className="gp-text-link">Spill Numerix →</Link>
        <Link href={games.find(g=>g.id==="land-for-land")!.href} prefetch={false} className="gp-text-link">Land for land har egen historikk →</Link>
      </article>

    </div>
    <section id="innstillinger" className="gp-section geo-profile-settings">
      <div className="gp-heading"><div><p className="gp-eyebrow">Spillerprofil</p><h2>Innstillinger</h2></div></div>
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
      <GeographySettings/>
      <article className="gp-panel"><h2>Forhåndsvisning</h2>
        <Link className="gp-text-link" href="/spill/progresjon-demo" prefetch={false}>Utforsk fiktiv progresjon →</Link>
        <Link className="gp-text-link" href="/spill/feiring-demo" prefetch={false}>Prøv feiringer →</Link></article>
    </section>
  </section>;
}
