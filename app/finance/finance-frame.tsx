"use client";
import Link from "next/link";
import { track } from "../lib/analytics-client";
import { usePathname } from "next/navigation";
import { Fragment, useRef, useState, type ReactNode } from "react";
import { trapDialogTab, useDialogFocus } from "../lib/dialog-focus";
import { blankFinance, currentMonth, exampleFinance, migrateAnnual, migrateBudget, parseFinance } from "./finance-core";
import type { ImportMode } from "../aarsplan/annual-core";
import { downloadJson, legacyData, RESTORE_BACKUP_KEY, useFinance } from "./finance-store";
import "./finance.css";

const links = [
  ["/min-okonomi","Oversikt"], ["/budget","Budsjett"], ["/aarsplan","Årsplan"],
  ["/min-okonomi/scenarioer","Scenarioer"], ["/min-okonomi/sparemaal","Sparemål"], ["/min-okonomi/historikk","Historikk"],
];
export function FinanceDialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref=useRef<HTMLDialogElement>(null);
  useDialogFocus(ref);
  return <dialog className="finance-dialog" ref={ref} onKeyDown={trapDialogTab} onCancel={close} aria-labelledby="finance-dialog-title">
    <div className="finance-dialog-head"><h2 id="finance-dialog-title">{title}</h2><button type="button" onClick={close} aria-label="Lukk">×</button></div>{children}
  </dialog>;
}
export function FinanceFrame({children}: {children: ReactNode}) {
  const path=usePathname(), f=useFinance();
  const dark=useStoredValue("william-world-quiz-theme")==="dark";
  const [error,setError]=useState("");
  const file=useRef<HTMLInputElement>(null);
  const legacy=f.status==="empty" || f.status==="ready" ? legacyData() : null;
  function init(mode: "empty"|"demo"|"budget"|"annual", importMode: ImportMode = "monthly") {
    const start=currentMonth();
    let data=blankFinance(start);
    if(mode==="demo") {
      data=exampleFinance(start);
    } else if(mode==="budget" || mode==="annual") {
      const raw=legacyData()?.[mode];
      const migrated=raw ? (mode==="budget" ? migrateBudget(raw,start,importMode) : migrateAnnual(raw)) : null;
      if(!migrated){setError("Den tidligere lagringen kunne ikke leses trygt. Originalen er beholdt.");return}
      data=migrated;
    }
    const result=f.initialize(data,mode==="demo");
    setError(result??"");
    if (!result) {
      if (mode==="empty") track("budget_created");
      else if (mode==="demo") track("example_explored");
      else track("budget_imported");
    }
  }
  async function restore(input: File | undefined) {
    if(!input)return;
    if(input.size>5_000_000){setError("Filen er for stor.");return}
    try {
      const raw=await input.text();
      const current=parseFinance(raw);
      const data=current??migrateBudget(raw,currentMonth())??migrateAnnual(raw);
      if(!data){setError("Filen er ikke en gyldig sikkerhetskopi. Tidligere beløp må kunne representeres i hele øre.");return}
      if(f.demo){setError("Avslutt eksempelet før du gjenoppretter egne data.");return}
      if(!window.confirm((current?"Gjenopprette sikkerhetskopien?":"Importere den tidligere sikkerhetskopien?")+" Gjeldende data sikkerhetskopieres før de erstattes."))return;
      if(f.status==="ready") {
        const result=f.restore(data);
        setError(result??"Data er gjenopprettet. Tidligere data er sikkerhetskopiert lokalt.");
        if (!result) track("budget_imported");
      } else {
        const result=f.initialize(data,false,f.status==="invalid");
        setError(result??"");
        if (!result) track("budget_imported");
      }
    } catch {setError("Kunne ikke lese filen.")}
  }
  return <div className="finance-shell" data-theme={dark?"dark":"light"}>
    <div className="wrap finance-wrap">
      <nav className="finance-nav" aria-label="Min økonomi">
        {links.map(([href,label])=><Link key={href} href={href} aria-current={path===href?"page":undefined}>{label}</Link>)}
      </nav>
      {f.demo && <div className="finance-banner"><span>Eksempelmodus · Endringene gjelder bare denne nettleserøkten.</span>
        <button onClick={f.exitDemo}>Avslutt eksempel</button></div>}
      {f.status==="ready" ? <>
        {/* Discard unsaved form state when switching between datasets. */}
        <Fragment key={f.demo ? "demo" : "personal"}>{children}</Fragment>
        <details className="finance-backup"><summary>Lagring og sikkerhetskopi</summary>
          <p>Data lagres lokalt i denne nettleserprofilen. De synkroniseres ikke mellom enheter. Hvis du sletter nettstedsdata, kan økonomien gå tapt.</p>
          <div className="finance-actions"><button onClick={()=>{downloadJson("min-okonomi-sikkerhetskopi.json",f.data);if(!f.demo) track("budget_exported");}}>Eksporter JSON</button>
            {!f.demo && <button onClick={()=>{const result=f.initialize(exampleFinance(currentMonth()),true);setError(result??"");if(!result) track("example_explored");}}>Utforsk eksempel</button>}
            {!f.demo && <button onClick={()=>file.current?.click()}>Gjenopprett JSON</button>}
            {!f.demo && <button onClick={()=>{try {const raw=localStorage.getItem(RESTORE_BACKUP_KEY);
              if(raw) downloadJson("min-okonomi-for-gjenoppretting.json",raw,true);
              else setError("Det finnes ingen lokal kopi fra før gjenoppretting.");}
              catch {setError("Kunne ikke lese sikkerhetskopien.");}}}>Last ned kopi før siste gjenoppretting</button>}</div>
          {!f.demo && (legacy?.budget || legacy?.annual) && <div className="finance-actions">
            {legacy.budget && <button onClick={()=>downloadJson("tidligere-budsjett.json",legacy.budget,true)}>Last ned tidligere budsjett</button>}
            {legacy.annual && <button onClick={()=>downloadJson("tidligere-aarsplan.json",legacy.annual,true)}>Last ned tidligere årsplan</button>}
          </div>}
        </details>
      </> : <section className="finance-onboard">
        <p className="finance-kicker">Personlig økonomi</p><h1>Min økonomi<span>.</span></h1>
        {f.status==="loading" ? <p>Laster økonomien …</p> : f.status==="unavailable" ? <p role="alert">Nettleserlagring er utilgjengelig. Tillat lokal lagring og last siden på nytt.</p> :
          f.status==="invalid" ? <>
            <p role="alert">Den lagrede økonomien kunne ikke leses. Originalen er beholdt. Last ned rådata før du gjenoppretter en gyldig kopi.</p>
            <button onClick={()=>downloadJson("min-okonomi-uleselig.json",f.raw,true)}>Last ned lagret innhold</button>
            <button onClick={()=>file.current?.click()}>Gjenopprett JSON</button>
          </> : <>
            <p>Sett opp økonomien én gang. Oppdater når livet endrer seg.</p>
            <div className="finance-actions"><button className="finance-primary" onClick={()=>init("empty")}>Opprett mitt budsjett</button>
              <button onClick={()=>init("demo")}>Utforsk et eksempel</button>
              <button onClick={()=>file.current?.click()}>Importer sikkerhetskopi</button></div>
            {legacy && (legacy.budget || legacy.annual) && <div className="finance-callout">
              <h2>Eksisterende data funnet</h2>
              <p>Velg hvilket datasett som skal være utgangspunkt. De opprinnelige lagringene beholdes. Budsjett og årsplan slås ikke automatisk sammen. Ved import av budsjett behandles utgiftene som månedlige grunnposter. Sparemål kopieres uten planlagte bidrag.</p>
              <div className="finance-actions">{legacy.budget && <button onClick={()=>init("budget")}>Bruk tidligere budsjett</button>}
                {legacy.budget && path==="/aarsplan" && <button onClick={()=>init("budget","first")}>Kopier uten fast merking til startmåneden</button>}
              {legacy.annual && <button onClick={()=>init("annual")}>Bruk tidligere årsplan</button>}</div>
              {legacy.budget && path==="/aarsplan" && <small>Ved kopiering til startmåneden gjentas faste utgifter hver måned. Øvrige utgifter legges kun i startmåneden.</small>}
              {legacy.budget && legacy.annual && <small>Ved valg av budsjett følger tidligere årsplan med i sikkerhetskopien, og omvendt.</small>}
            </div>}
          </>}
      </section>}
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>{void restore(e.target.files?.[0]);e.target.value=""}}/>
      {error && <p className="finance-error" role="status">{error}</p>}
    </div>
  </div>;
}
import { useStoredValue } from "../lib/browser-store";
