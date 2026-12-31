"use client";
import { useState } from "react";
import Link from "next/link";
import { useStoredValue } from "@/app/lib/browser-store";
import { HISTORY_SETTING, deleteHistory, setHistoryEnabled } from "@/app/lib/quiz-history";
import { useGeographyHistory } from "./history-context";
import { useGeographyMastery } from "./mastery-context";
import { GeographyHistoryControls } from "./history-controls";

export function GeographySettings() {
  const enabled=useStoredValue(HISTORY_SETTING)==="yes";
  const [notice,setNotice]=useState("");
  const mastery=useGeographyMastery();
  const history=useGeographyHistory();
  const [importHistory,setImportHistory]=useState(false);
  return <>
    <section className="gp-panel">
      <h2>Land for land · rekorder</h2>
      <p>Velg om eldre quizrekorder og øvingsdata skal lagres på denne enheten. Dette valget styrer ikke detaljert geografihistorikk.</p>
      <button type="button" className="gp-secondary" role="switch" aria-checked={enabled}
        onClick={()=>{setHistoryEnabled(!enabled);setNotice("");}}>Husk resultatene mine</button>
      <button type="button" className="gp-text-button" onClick={()=>{
        if(window.confirm("Slette eldre quizrekorder og øvingsdata? Detaljert geografihistorikk slettes separat.")) {
          setNotice(deleteHistory()?"Eldre quizdata er slettet.":"Kunne ikke slette eldre quizdata.");
        }
      }}>Slett eldre rekorder og øvingsdata</button>
      <p role="status">{notice}</p>
      <p className="gp-note">Dagens første forsøk registreres for å beskytte topplisten. Nettleser-ID-en varer til neste UTC-midnatt, og forsøket beholdes på serveren i 48 timer.</p>
    </section>
    <GeographyHistoryControls/>
    <section className="gp-panel">
      <h2>Lokal geografimestring</h2>
      <p>Et eget valg lagrer landvise sammendrag av tellende dager, inkludert denne øktens mestring, i denne nettleseren. Uten lagring beholdes mestring bare i økten.</p>
      {!mastery.enabled&&history.enabled&&<label className="geo-consent"><input type="checkbox" checked={importHistory} onChange={e=>setImportHistory(e.target.checked)}/>
        Importer også validerte observasjoner fra lagret geografihistorikk</label>}
      {mastery.enabled?<button className="gp-secondary" onClick={()=>{if(window.confirm("Slette lokal mestring og slå av lagring?"))mastery.remove();}}>Slå av og slett mestring</button>:
        <button className="gp-secondary" disabled={!mastery.ready} onClick={()=>mastery.enable(importHistory)}>Lagre geografimestring</button>}
      {!mastery.enabled&&mastery.notice&&<button className="gp-text-button" onClick={()=>{if(window.confirm("Slette eventuell lokal mestringslagring?"))mastery.remove();}}>Slett eventuell lokal mestring</button>}
      <p className="gp-note">Sletting av detaljert geografihistorikk sletter også mestring og slår av dens lagring. Mestring påvirker ingen XP eller topplister.</p>
      <p role="status">{mastery.notice}</p>
    </section>
  </>;
}

export function GeographySettingsLink() {
  return <Link href="/spill/min-profil#innstillinger" prefetch={false} className="geo-settings-link" aria-label="Innstillinger for Land for land" title="Innstillinger">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/>
      <path d="m9.5 3-.6 2.2-2 .9-2-.9-2.4 4.1 1.8 1.5v2.4l-1.8 1.5 2.4 4.1 2-.9 2 .9.6 2.2h5l.6-2.2 2-.9 2 .9 2.4-4.1-1.8-1.5v-2.4l1.8-1.5-2.4-4.1-2 .9-2-.9-.6-2.2Z"/>
    </svg>
  </Link>;
}
