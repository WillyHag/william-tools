"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { readStored, subscribeStored } from "@/app/lib/browser-store";
import { HISTORY_SETTING, readHistory } from "@/app/lib/quiz-history";
import { geographyRecords, type GeographySnapshot } from "../geography/records";
import { formatTime } from "../progression/performance";

const empty=JSON.stringify({enabled:false,records:[]});
const serverSnapshot=()=>empty;
function snapshot() {
  const enabled=readStored(HISTORY_SETTING)==="yes";
  const today=new Date().toISOString().slice(0,10);
  return JSON.stringify(geographyRecords(enabled,today,readHistory));
}
export function GeographyStatistics() {
  const data=JSON.parse(useSyncExternalStore(subscribeStored,snapshot,serverSnapshot)) as GeographySnapshot;
  return <section className="gp-panel gp-geography-stats" id="land-for-land-statistikk">
    <div className="gp-stats-heading"><div><p className="gp-eyebrow">Geografi</p><h2>Land for land</h2></div>
      <Link href="/verdensquiz?fra=arkade" prefetch={false} className="gp-text-link">Spill Land for land →</Link></div>
    {!data.enabled ? <p>Aktiver «Husk resultatene mine» i Land for land for å vise lagrede rekorder her. Historikken styres separat fra Numerix.</p> :
      !data.records.length ? <p>Ingen lagrede rekorder funnet ennå. Fullfør en runde i Land for land for å bygge historikken.</p> :
      <><p className="gp-note">Lagrede personlige bestetall. Poeng, antall land og tid kan komme fra ulike runder. Tid lagres ved 100 %.</p>
      <ul className="gp-list">{data.records.map(r=><li key={r.label}><strong>{r.label}</strong>
        <span>{r.score===null ? "Ingen prosent" : r.score+" %"}{r.count!==null && " · "+r.count+" land"}
          {r.seconds!==null && " · "+formatTime(r.seconds*1000)}</span></li>)}</ul></>}
    <p className="gp-note">Viser verdens-, kontinent- og kartrekorder samt dagens og de seks foregående dagenes utfordringer når de finnes. Øvingsutvalg og enkeltrunder vises ikke. Resultatene gir ikke Numerix-XP.</p>
  </section>;
}
