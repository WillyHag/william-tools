"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {emptyLedger,levelAt,total,type Ledger,type Outcome} from "../progression/balance";
import {addDaily,shiftDay,type DailyResult} from "../progression/daily-history";
import {DailyCalendar,StreakSummary} from "./daily-calendar";
import {ProgressionCelebration} from "../feedback/progression-celebration";
import {ShareResult} from "../sharing/share-dialog";
import type {ShareData,ShareKind} from "../sharing/result";
import {formatDay} from "../i18n/messages";
import {brand} from "../config/brand";
import {games} from "../config/registry";
import {Mascot} from "./mascot";

const scenarios=[
  ["first","Ny spiller"],["return","Tilbakevendende spiller"],["one","Én utfordring fullført"],
  ["both","Begge utfordringer fullført"],["seven","Sju dagers rekke"],["thirty","30 dagers rekke"],
  ["miss","Nylig brutt dagsrekke"],["record","Personlig rekord"],["achievement","Ny prestasjon"],
  ["level","Nytt globalt nivå"],["hint","Fullført med hint"],["memory","Kun økten"]
] as const;
type Scenario=typeof scenarios[number][0];
const sample=(extra:Partial<DailyResult>={}):DailyResult=>({qualified:true,assisted:false,durationMs:38000,xp:15,medals:[],...extra});
function fixture(s:Scenario,day:string):Ledger {
  const l=emptyLedger();
  const n=s==="thirty"?30:s==="seven"?7:s==="first"||s==="memory"?0:4;
  for(let i=n;i>=1;i--){
    if(s==="miss"&&i===1)continue;
    const d=shiftDay(day,-i);
    l.dailyHistory=addDaily(l.dailyHistory,d,"numerix",sample());
    l.dailyHistory=addDaily(l.dailyHistory,d,"land-for-land",sample({durationMs:74000,correct:18,total:30,xp:23}));
  }
  if(["one","both","record","achievement","level"].includes(s)){
    l.dailyHistory=addDaily(l.dailyHistory,day,"land-for-land",sample({durationMs:42000,correct:18,total:30,xp:23}));
    l.daily=["land-for-land"];l.day=day;
    if(s!=="one"){
      l.dailyHistory=addDaily(l.dailyHistory,day,"numerix",sample({record:s==="record",
        medals:s==="achievement"?["both"]:[],level:s==="level"?6:undefined}));
      l.daily.push("numerix");
    }
  }
  if(s==="hint"){l.dailyHistory=addDaily(l.dailyHistory,day,"numerix",sample({qualified:false,assisted:true,xp:0}));l.day=day;}
  l.xp={numerix:n*15,"land-for-land":n*23};
  return l;
}
const kinds:ShareKind[]=["numerix","land-for-land","both","record","streak","achievement","level"];
export function DailyDemo({initialScenario}:{initialScenario?:string}) {
  const [scenario,setScenario]=useState<Scenario>(scenarios.find(([id])=>id===initialScenario)?.[0]??"first");
  const [day,setDay]=useState("2026-12-31"),[theme,setTheme]=useState<"light"|"dark">("light");
  const [celebration,setCelebration]=useState(false),[hydrated,setHydrated]=useState(false);
  useEffect(()=>{const frame=requestAnimationFrame(()=>setHydrated(true));return ()=>cancelAnimationFrame(frame);},[]);
  const l=fixture(scenario,day),xp=total(l),level=levelAt(xp).level;
  const entry=l.dailyHistory?.days[day]??{},count=Number(Boolean(entry.numerix))+Number(Boolean(entry["land-for-land"]));
  const outcome:Outcome={ledger:fixture(scenario==="level"?"level":scenario==="achievement"?"achievement":"both",day),game:"numerix",xp:10,bonus:5,unlocked:scenario==="achievement"?["both"]:[],
    before:scenario==="level"?490:0,after:scenario==="level"?505:15,gameBefore:0,gameAfter:15,
    daily:{day,result:sample()}};
  function share(kind:ShareKind):ShareData {
    return {kind,day,game:kind==="land-for-land"?"land-for-land":"numerix",durationMs:38000,
      correct:18,total:30,numerixMs:38000,geoCorrect:18,geoTotal:30,record:kind==="record",value:kind==="streak"?7:6,medal:"both"};
  }
  return <div className="game-platform" data-theme={theme}>
    <header className="gp-header"><div className="gp-header-inner"><Link href="/spill" className="gp-brand">{brand.shortName}<b>.</b></Link>
      <nav className="gp-nav" aria-label="Spillnavigasjon"><Link href="/spill">I dag</Link><Link href="/spill/arkade">Arkade</Link><Link href="/spill/min-profil">Min profil</Link></nav>
      <button className="gp-secondary" onClick={()=>setTheme(theme==="light"?"dark":"light")}>Bytt tema</button></div></header>
    <main className="gp-content gp-section" data-demo-ready={hydrated}>
      <section className="gp-demo-controls gp-panel"><p className="gp-eyebrow">Kun forhåndsvisning · fiktive data</p>
        <h2>Daglig demonstrasjon</h2><p>Ingen spillerdata leses eller lagres her. Bilder kan lagres lokalt.</p>
        <div className="gp-actions"><label>Scenario <select value={scenario} onChange={e=>setScenario(e.target.value as Scenario)}>
          {scenarios.map(([id,label])=><option key={id} value={id}>{id==="thirty"?"30 dagers rekke":label}</option>)}</select></label>
          <button className="gp-secondary" onClick={()=>setDay(shiftDay(day,-1))}>← Forrige UTC-dag</button>
          <button className="gp-secondary" onClick={()=>setDay(shiftDay(day,1))}>Neste UTC-dag →</button></div>
      </section>
      <section className="gp-section">
        <div className="gp-editorial-intro"><div><p className="gp-eyebrow">{formatDay(day)} · I dag</p><h1>Dagens <em>utfordringer</em></h1>
          <p>{count===2?"Begge dagens utfordringer er fullført.":"Velg dagens spill og bygg dagsrekken din."}</p></div><Mascot decorative/></div>
        <div className="gp-today-bar"><strong>{count} av 2 fullført</strong><StreakSummary history={l.dailyHistory} day={day}/></div>
        <div className="gp-card-grid">{games.map(g=><article className="gp-card" key={g.id}>
          <div className={"gp-art "+g.style}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={g.artwork} alt=""/></div>
          <div className="gp-card-body"><p className="gp-eyebrow">{g.category}</p><h2>{g.name}</h2>
            <p>{entry[g.id]?.assisted?"Fullført med hint":entry[g.id]?"Fullført":"Klar til spill"}</p>
            <Link href={g.dailyHref} className="gp-button">Åpne spill →</Link></div></article>)}</div>
        <p className="gp-note">Eksempelprofil · nivå {level} · {xp} XP{scenario==="memory"?" · Kun økten":""}</p>
        <DailyCalendar ledger={l} day={day}/>
      </section>
      <section className="gp-panel"><h2>Feiring og deling</h2>
        <button className="gp-button" onClick={()=>setCelebration(true)}>Vis fullføringsfeiring</button>
        <div className="gp-actions">{kinds.map(k=><div key={k}><p className="gp-note">{({numerix:"Numerix","land-for-land":"Land for land",both:"Begge spill",record:"Rekord",streak:"Dagsrekke",achievement:"Prestasjon",level:"Nivå"} as const)[k]}</p>
          <ShareResult data={share(k)} previewOnly/></div>)}</div>
      </section>
      {celebration&&<ProgressionCelebration previewOnly outcome={outcome} onDismiss={()=>setCelebration(false)}/>}
    </main>
  </div>;
}
