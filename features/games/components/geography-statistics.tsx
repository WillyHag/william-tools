"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { readStored, subscribeStored } from "@/app/lib/browser-store";
import { HISTORY_SETTING, readHistory } from "@/app/lib/quiz-history";
import { geographyRecords, type GeographySnapshot } from "../geography/records";
import { useGeographyHistory } from "../geography/history-context";
import { comparisonKey } from "../geography/history";
import { formatTime } from "../progression/performance";

const empty=JSON.stringify({enabled:false,records:[]});
const serverSnapshot=()=>empty;
function snapshot() {
  const enabled=readStored(HISTORY_SETTING)==="yes";
  const today=new Date().toISOString().slice(0,10);
  return JSON.stringify(geographyRecords(enabled,today,readHistory));
}
export function GeographyStatistics() {
  const {rounds}=useGeographyHistory();
  const data=JSON.parse(useSyncExternalStore(subscribeStored,snapshot,serverSnapshot)) as GeographySnapshot;
  return <section className="gp-panel gp-geography-stats" id="land-for-land-statistikk">
    <div className="gp-stats-heading"><div><p className="gp-eyebrow">Geografi</p><h2>Land for land</h2></div>
      <Link href="/spill/land-for-land" prefetch={false} className="gp-text-link">Spill Land for land →</Link></div>
    {!data.enabled ? <p>Aktiver «Husk resultatene mine» under <a href="#innstillinger">Innstillinger</a> for å vise eldre rekorder. Historikken styres separat fra Numerix.</p> :
      !data.records.length ? <p>Ingen lagrede rekorder funnet ennå. Fullfør en runde i Land for land for å bygge historikken.</p> :
      <><p className="gp-note">Lagrede personlige bestetall. Poeng, antall land og tid kan komme fra ulike runder. Tid lagres ved 100 %.</p>
      <ul className="gp-list">{data.records.map(r=><li key={r.label}><strong>{r.label}</strong>
        <span>{r.score===null ? "Ingen prosent" : r.score+" %"}{r.count!==null && " · "+r.count+" land"}
          {r.seconds!==null && " · "+formatTime(r.seconds*1000)}</span></li>)}</ul></>}
    <Link href="/spill/land-for-land/mestring" prefetch={false} className="gp-text-link">Mestringskart →</Link>
    <h3>Nylige runder</h3>
    {rounds.length ? <ul className="gp-list">{rounds.slice(-8).reverse().map(r=><li key={r.id}>
      <strong>{r.scope==="World"?"Hele verden":r.scope==="Daily"?"Dagens utfordring":({Africa:"Afrika",Asia:"Asia",Europe:"Europa","North America":"Nord-Amerika","South America":"Sør-Amerika",Oceania:"Oseania"} as Record<string,string>)[r.scope]} · {r.mode==="map"?"Kart":"Navn"}</strong>
      <span>{r.correct}/{r.available} · {Math.round(r.correct/r.available*100)} % · {formatTime(r.durationMs)}</span>
      <small>{r.completedAt.slice(0,10)} · {({complete:"Fullført",timeout:"Tidsgrense",ended:"Avsluttet",abandoned:"Forlatt"})[r.state]}{r.assistance==="practice"?" · Øving":""}</small>
    </li>)}</ul> : <p>Ingen nye runder i denne økten ennå.</p>}
    {rounds.some(r=>r.recordEligible) && <><h3>Beste sammenlignbare resultater</h3>
      <ul className="gp-list">{[...new Map(rounds.filter(r=>r.recordEligible).map(r=>[comparisonKey(r),r])).entries()].map(([key,example])=>{
        const group=rounds.filter(r=>r.recordEligible&&comparisonKey(r)===key);
        const best=group.reduce((a,b)=>b.correct>a.correct || b.correct===a.correct && b.durationMs<a.durationMs?b:a);
        const scope=best.scope==="World"?"Hele verden":best.scope==="Daily"?"Dagens utfordring "+best.startedAt.slice(0,10):({Africa:"Afrika",Asia:"Asia",Europe:"Europa","North America":"Nord-Amerika","South America":"Sør-Amerika",Oceania:"Oseania"} as Record<string,string>)[best.scope];
        const complete=group.filter(r=>r.state==="complete").sort((a,b)=>a.durationMs-b.durationMs)[0];
        return <li key={key}><strong>{scope} · {example.mode==="map"?"Kart":"Navn"}</strong><span>Best {best.correct}/{best.available}{complete?" · Raskest "+formatTime(complete.durationMs):""}</span></li>;
      })}</ul></>}
    <p className="gp-note">Viser verdens-, kontinent- og kartrekorder samt dagens og de seks foregående dagenes utfordringer når de finnes. Øvingsutvalg og enkeltrunder vises ikke. Resultatene gir ikke Numerix-XP.</p>
  </section>;
}
