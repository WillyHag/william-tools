"use client";
import {PublicBeta} from "../config/public-beta";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";
import { usePlatform } from "./platform";
import { Mascot } from "./mascot";
import { avatars } from "../progression/progression";
import {levelAt,gameLevel,total} from "../progression/balance";
import {AchievementCards} from "./achievements";
import { games } from "../config/registry";
import { formatDay, formatNumber } from "../i18n/messages";

import { GeographyMasterySummary } from "../geography/mastery-summary";
import { useGeographyMastery } from "../geography/mastery-context";
import {DailyCalendar,StreakSummary,dayResults} from "./daily-calendar";
import {ShareResult} from "../sharing/share-dialog";
import { ProfileSettings } from "./profile-settings";
import { GeographyStatistics } from "./geography-statistics";
import { NumerixStatistics, NumerixDevelopment } from "./numerix-statistics";

const profileTabs=[["oversikt","Oversikt"],["numerix","Numerix"],["land-for-land","Land for land"],["utvikling","Utvikling over tid"]] as const;
type ProfileTab=typeof profileTabs[number][0];
function profileAnchor(){return location.hash.split("#").pop()??"";}
function profileTabFromLocation():ProfileTab {
  const anchor=profileAnchor();
  if(anchor==="numerix-statistikk")return "numerix";
  if(anchor==="land-for-land-statistikk")return "land-for-land";
  if(anchor==="utvikling-over-tid")return "utvikling";
  const value=new URLSearchParams(location.search).get("fane");
  return profileTabs.find(([id])=>id===value)?.[0]??"oversikt";
}
const avatarNames = { orbit: "Bane", prism: "Prisme", wave: "Bølge", spark: "Gnist" };
function Avatar({ id }: { id: typeof avatars[number] }) {
  return <span className="gp-avatar-art">{/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={"/game-platform/avatar-" + id + ".svg"} alt="" width="64" height="64" /></span>;
}
export function Profile() {
  const publicBeta=useContext(PublicBeta);
  const { player, setPlayer,progression,day,persistent,dailyPersistent } = usePlatform();
  const xp = total(progression), level = levelAt(xp);
  const mastery=useGeographyMastery();
  const [editing, setEditing] = useState(false);
  const [tab,setTab]=useState<ProfileTab>("oversikt");
  useEffect(()=>{
    const sync=()=>{
      const anchor=profileAnchor();
      if(location.hash.indexOf("#",1)!==-1){
        const url=new URL(location.href);url.hash=anchor;window.history.replaceState(null,"",url);
      }
      setTab(profileTabFromLocation());
    };
    sync();window.addEventListener("popstate",sync);window.addEventListener("hashchange",sync);
    return ()=>{window.removeEventListener("popstate",sync);window.removeEventListener("hashchange",sync);};
  },[]);
  useEffect(()=>{
    const anchor=profileAnchor();
    if(["numerix-statistikk","land-for-land-statistikk","utvikling-over-tid"].includes(anchor)){
      const frame=requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView());
      return ()=>cancelAnimationFrame(frame);
    }
  },[tab]);
  function selectTab(next:ProfileTab){
    const url=new URL(location.href);url.searchParams.set("fane",next);url.hash="";
    window.history.pushState(null,"",url);setTab(next);
  }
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
    <nav className="gp-profile-tabs" aria-label="Profilfaner">
      {profileTabs.map(([id,label])=><a key={id} href={"?fane="+id} aria-current={tab===id?"page":undefined}
        onClick={e=>{if(e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();selectTab(id);}}}>{label}</a>)}
    </nav>
    {tab==="oversikt"&&<>
    <section className="gp-section"><h2>Dagsrekke</h2><StreakSummary history={progression.dailyHistory} day={day}/>
      <p className="gp-note">Én kvalifisert daglig utfordring er nok til å fortsette rekken.</p>
      {persistent&&!dailyPersistent&&<p className="gp-note">Dagsrekken beholdes i økten. <a href="#innstillinger">Aktiver kalenderlagring i innstillingene</a> for å beholde den.</p>}
      {[7,30].includes(progression.dailyHistory?.streak.current??0)&&
        progression.dailyHistory?.streak.last===day&&<ShareResult data={{kind:"streak",day,value:progression.dailyHistory.streak.current}}/>}
    </section>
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
    </>}
    {tab==="numerix"&&<><DailyGameResults game="numerix"/><NumerixStatistics player={player}/></>}
    {tab==="land-for-land"&&<><DailyGameResults game="land-for-land"/><GeographyStatistics/><GeographyMasterySummary model={mastery.model}/></>}
    {tab==="utvikling"&&<><DailyCalendar ledger={progression} day={day}/><NumerixDevelopment player={player}/></>}
    <ProfileSettings/>
    {!publicBeta&&<div className="gp-actions"><Link className="gp-text-link" href="/spill/daglig-demo" prefetch={false}>Daglig demonstrasjon →</Link><Link className="gp-text-link" href="/spill/progresjon-demo" prefetch={false}>Progresjonsdemo →</Link>
      <Link className="gp-text-link" href="/spill/feiring-demo" prefetch={false}>Feiringsdemo →</Link></div>}
  </section>;
}

function DailyGameResults({game}:{game:"numerix"|"land-for-land"}){
  const {progression,day}=usePlatform();
  const dates=Object.keys(progression.dailyHistory?.days??{}).sort().reverse().filter(d=>progression.dailyHistory?.days[d]?.[game]).slice(0,7);
  if(!dates.length&&dayResults(progression,day)[game])dates.push(day);
  return <section className="gp-panel"><h2>Daglige resultater</h2>
    {dates.length?<ul className="gp-list">{dates.map(d=>{const r=dayResults(progression,d)[game]!;
      return <li key={d}><span>{formatDay(d)} · {r.assisted?"Med hint":"Fullført"}{r.durationMs>0?" · "+Math.floor(r.durationMs/1000)+" sek":""}</span>
        <ShareResult data={{kind:game,day:d,...r}}/></li>;})}</ul>:<p>Ingen dagsresultater registrert i denne økten.</p>}
  </section>;
}
