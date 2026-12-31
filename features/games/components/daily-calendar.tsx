"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {monthCells,shiftDay,shiftMonth,streakAt,type DailyHistory,type DailyResult} from "../progression/daily-history";
import type {Ledger} from "../progression/balance";
import type {GameId} from "../config/registry";
import {formatDay} from "../i18n/messages";
import {clockText} from "../sharing/result";
import {ShareResult} from "../sharing/share-dialog";

const names:Record<GameId,string>={numerix:"Numerix","land-for-land":"Land for land"};
const weekdays=["Mandag","Tirsdag","Onsdag","Torsdag","Fredag","Lørdag","Søndag"];
type DisplayResult=DailyResult&{summaryMissing?:boolean};
export function dayResults(l:Ledger,day:string):Partial<Record<GameId,DisplayResult>> {
  const result:Partial<Record<GameId,DisplayResult>>={...l.dailyHistory?.days[day]};
  if(l.day===day)for(const g of l.daily)if(!result[g])result[g]={qualified:true,assisted:false,durationMs:0,xp:0,medals:[],summaryMissing:true};
  return result;
}
export function StreakSummary({history,day}:{history?:DailyHistory;day:string}) {
  const s=streakAt(history,day);
  return <div className="gp-streak-stats">
    <div><strong>{s.current}</strong><span>Dagsrekke</span></div>
    <div><strong>{s.best}</strong><span>Beste dagsrekke</span></div>
    <div><strong>{s.total}</strong><span>Aktive dager</span></div>
  </div>;
}
export function DailyCalendar({ledger,day,compact=false}:{ledger:Ledger;day:string;compact?:boolean}) {
  const [month,setMonth]=useState(day),[selected,setSelected]=useState(day);
  const [inspected,setInspected]=useState(false);
  useEffect(()=>{
    if(compact)return;
    const date=new URLSearchParams(location.search).get("dato");
    if(!date||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return;
    const frame=requestAnimationFrame(()=>{setMonth(date);setSelected(date);});
    return ()=>cancelAnimationFrame(frame);
  },[compact]);
  const cells=compact?Array.from({length:7},(_,i)=>shiftDay(day,i-((new Date(day).getUTCDay()+6)%7))):monthCells(month);
  const details=selected===day?dayResults(ledger,day):ledger.dailyHistory?.days[selected]??{};
  const monthLabel=new Intl.DateTimeFormat("nb-NO",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month));
  function move(n:number){const m=shiftMonth(month,n);setMonth(m);setSelected(m);}
  return <section className={"gp-calendar "+(compact?"compact":"")} aria-label="Aktivitetskalender">
    <div className="gp-calendar-heading"><div><p className="gp-eyebrow">Aktivitet</p><h2>{compact?"Denne uken":monthLabel}</h2></div>
      {compact?<Link href={"/spill/min-profil?fane=utvikling&dato="+selected} prefetch={false} className="gp-text-link">Kalender →</Link>:
        <div className="gp-actions"><button className="gp-secondary" onClick={()=>move(-1)} aria-label="Forrige måned">←</button>
          <button className="gp-secondary" onClick={()=>move(1)} aria-label="Neste måned">→</button></div>}
    </div>
    <div className="gp-calendar-grid">
      {weekdays.map(w=><span key={w} className="gp-weekday"><abbr title={w}>{w.slice(0,2)}</abbr></span>)}
      {cells.map((d,i)=>{
        const r=dayResults(ledger,d),n=Number(Boolean(r.numerix?.qualified))+Number(Boolean(r["land-for-land"]?.qualified));
        const desc=n===2?"Begge spill fullført":n===1?"Ett spill fullført":"Ingen kvalifiserende aktivitet";
        return <button key={d} type="button" className={"gp-calendar-day "+(d.slice(0,7)!==month.slice(0,7)&&!compact?"outside":"")}
          aria-label={formatDay(d)+", "+desc+(d===day?", i dag":"")} aria-pressed={selected===d} aria-current={d===day?"date":undefined}
          onClick={()=>{setSelected(d);setInspected(true);}} onKeyDown={e=>{
            const delta:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
            if(e.key in delta){e.preventDefault();const next=shiftDay(d,delta[e.key]);if(compact&&!cells.includes(next))return;
              if(!compact&&next.slice(0,7)!==month.slice(0,7))setMonth(next);
              setSelected(next);requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[data-calendar-day="'+next+'"]')?.focus());}
          }} data-calendar-day={d}>
          <span>{Number(d.slice(-2))}</span><i aria-hidden="true">
            <b className={r.numerix?.qualified?"on":""}/><b className={r["land-for-land"]?.qualified?"on geo":""}/>
          </i>{i<0&&null}
        </button>;
      })}
    </div>
    {compact&&inspected&&<p className="gp-note" role="status">{formatDay(selected)} · {Object.values(details).filter(r=>r.qualified).length} av 2 kvalifisert</p>}
    {!compact&&<div className="gp-calendar-details" aria-live="polite"><h3>{formatDay(selected)}</h3>
      {Object.keys(details).length? <ul className="gp-list">{(Object.entries(details) as [GameId,DailyResult][]).map(([g,r])=>
        <li key={g}><div><strong>{names[g]}</strong><p>{r.assisted?"Med hint":r.qualified?"Kvalifisert":"Fullført"}{r.durationMs>0?" · "+clockText(r.durationMs):""}
          {r.correct!==undefined?" · "+r.correct+"/"+r.total+" riktige":""}{!(r as DisplayResult).summaryMissing?" · "+r.xp+" XP":""}</p>
          {r.medals.length>0&&<p>Ny prestasjon registrert</p>}{r.level&&<p>Nivå {r.level}</p>}</div>
          {!(r as DisplayResult).summaryMissing&&<ShareResult data={{kind:g,day:selected,...r}}/>}</li>)}</ul>:<p>Ingen lagrede dagsresultater for denne dagen.</p>}
    </div>}
    <p className="gp-note"><span className="gp-legend-num">●</span> Numerix · <span className="gp-legend-geo">●</span> Land for land</p>
  </section>;
}
