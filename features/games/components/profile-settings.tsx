"use client";
import {useEffect,useState} from "react";
import {usePlatform} from "./platform";
import {useStoredValue} from "@/app/lib/browser-store";
import {HISTORY_SETTING,deleteHistory,setHistoryEnabled} from "@/app/lib/quiz-history";
import {useGeographyHistory} from "../geography/history-context";
import {useGeographyMastery} from "../geography/mastery-context";

export function ProfileSettings(){
  const {persistent,dailyPersistent,setDailyStorage,enable,disable,reset,storageNotice}=usePlatform();
  const legacy=useStoredValue(HISTORY_SETTING)==="yes";
  const history=useGeographyHistory(),mastery=useGeographyMastery();
  const [open,setOpen]=useState(false),[importHistory,setImportHistory]=useState(false),[notice,setNotice]=useState("");
  useEffect(()=>{
    const sync=()=>{if(location.hash.split("#").pop()==="innstillinger")setOpen(true);};
    sync();window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[]);
  function confirmAction(message:string,action:()=>void){if(window.confirm(message))action();}
  return <details id="innstillinger" className="gp-settings-accordion" open={open}
    onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Innstillinger <span aria-hidden="true">⌄</span></summary>
    <div className="gp-settings-content">
      <div className="gp-setting-row"><div><strong>Lokal spillprofil</strong>
        <p>Valgfri lagring av fremdrift på denne enheten. Uten lagring beholdes den i økten.</p></div>
        <button type="button" role="switch" aria-checked={persistent} aria-label={persistent?"Slå av og slett lokal kopi":"Lagre fremdrift på denne enheten"} className="gp-switch"
          onClick={()=>persistent?disable():enable()}/></div>
      <div className="gp-setting-row"><div><strong>Dagsrekke og aktivitetskalender</strong>
        <p>Valgfritt tillegg til spillprofilen. Lagrer dagsresultater og rekke lokalt, med inntil 400 dager med detaljer. Uten dette valget beholdes kalenderen bare i økten.</p></div>
        <button type="button" role="switch" aria-checked={dailyPersistent} disabled={!persistent}
          aria-label={dailyPersistent?"Slå av og slett lagret dagskalender":"Lagre dagskalender på enheten"} className="gp-switch"
          onClick={()=>void setDailyStorage(!dailyPersistent)}/></div>
      <div className="gp-setting-row"><div><strong>Land for land · eldre rekorder</strong>
        <p>Styrer eldre quizrekorder og øvingsdata.</p></div>
        <button type="button" role="switch" aria-checked={legacy} aria-label="Husk resultatene mine" className="gp-switch"
          onClick={()=>{setHistoryEnabled(!legacy);setNotice("");}}/></div>
      <div className="gp-setting-row"><div><strong>Detaljert geografihistorikk</strong>
        <p>Valgfritt. Inntil 50 nye runder og landvalg lagres lokalt.</p></div>
        <button type="button" role="switch" aria-checked={history.enabled} aria-label={history.enabled?"Slå av og slett detaljert historikk":"Lagre nye geografirunder"} className="gp-switch"
          disabled={!history.ready} onClick={()=>history.enabled?confirmAction("Slette detaljert geografihistorikk og mestring, og slå av begge lagringsvalg?",history.remove):history.enable()}/></div>
      <div className="gp-setting-row"><div><strong>Lokal geografimestring</strong>
        <p>Eget valg for landvise sammendrag. Mestring påvirker ingen XP eller topplister.</p>
        {!mastery.enabled&&history.enabled&&<label className="geo-consent"><input type="checkbox" checked={importHistory} onChange={e=>setImportHistory(e.target.checked)}/>Importer validerte observasjoner fra lagret historikk</label>}</div>
        <button type="button" role="switch" aria-checked={mastery.enabled} aria-label={mastery.enabled?"Slå av og slett mestring":"Lagre geografimestring"} className="gp-switch"
          disabled={!mastery.ready} onClick={()=>mastery.enabled?confirmAction("Slette lokal mestring og slå av lagring?",mastery.remove):mastery.enable(importHistory)}/></div>
      <p className="gp-note">Sletting av detaljert historikk sletter også mestring. Nettleserdata kan gå tapt ved sletting eller bytte av enhet.</p>
      {[storageNotice,history.notice,mastery.notice,notice].filter(Boolean).map((n,i)=><p key={i} role="status" className="gp-note">{n}</p>)}
      <details className="gp-data-actions"><summary>Databehandling og sletting</summary>
        <div className="gp-actions">
          {!persistent&&<button className="gp-text-button" onClick={()=>confirmAction("Slette den lokale kopien? Øktens fremdrift beholdes.",disable)}>Slett eventuell lokal kopi</button>}
          <button className="gp-text-button" onClick={()=>confirmAction("Nullstille spillprofilen og slette dens lokale kopi?",reset)}>Nullstill spillprofil</button>
          <button className="gp-text-button" onClick={()=>confirmAction("Slette eldre quizrekorder og øvingsdata? Detaljert geografihistorikk slettes separat.",()=>setNotice(deleteHistory()?"Eldre quizdata er slettet.":"Kunne ikke slette eldre quizdata."))}>Slett eldre rekorder og øvingsdata</button>
          {!history.enabled&&history.notice&&<button className="gp-text-button" onClick={()=>confirmAction("Slette eventuell lokal kopi av detaljert geografihistorikk?",history.remove)}>Slett eventuell geografihistorikk</button>}
          {!mastery.enabled&&mastery.notice&&<button className="gp-text-button" onClick={()=>confirmAction("Slette eventuell lokal mestringslagring?",mastery.remove)}>Slett eventuell lokal mestring</button>}
        </div>
      </details>
    </div>
  </details>;
}
