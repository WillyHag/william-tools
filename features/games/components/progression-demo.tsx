"use client";
import {useState} from "react";
import Link from "next/link";
import {countries,isInContinent} from "../../../app/lib/countries";
import {applyEvent,emptyLedger,gameLevel,levelAt,medals,threshold,total,type Event,type Ledger,type Outcome} from "../progression/balance";
import {ProgressionCelebration} from "../feedback/progression-celebration";
import {AchievementCards} from "./achievements";

const scenarios=["Ny spiller","Nær spillernivå 2","Numerix · nytt spillnivå","Land for land · nytt spillnivå",
  "Nytt spillernivå samlet","Første prestasjon","Flere belønninger","Erfaren spiller","Nær alle åtte prestasjoner",
  "Numerix med konkret hint","Geografisk omfangsbonus","Kun denne økten"];
const day="2026-06-15";
function num(i:number,expert=false,hint=false):Event{
  return {type:"numerix",result:{id:"numerix:practice:v1:"+(expert?"expert":"easy")+":"+i,game:"numerix",mode:"practice",difficulty:expert?"expert":"easy",
    durationMs:10000-i*10,usedHint:hint,completedAt:day+"T12:00:00.000Z"}};
}
function geo(scope:string,count:number):Event{
  return {type:"geo",round:{id:"geo:demo",day,skill:"recall",scope,daily:false,state:"complete",
    answers:countries.filter(c=>scope==="World"||isInContinent(c,scope)).slice(0,count)
      .map(c=>({countryId:c.id,correct:true,day}))}};
}
function fixture(index:number):{ledger:Ledger;event:Event}{
  let l=emptyLedger(),event=num(100);
  if(index===1)l.xp.numerix=90;
  if(index===2)l.xp.numerix=70;
  if(index===3){l.xp["land-for-land"]=74;event=geo("Adaptive",0);
    event={type:"geo",round:{id:"geo:demo",day,skill:"name",scope:"Adaptive",daily:false,state:"complete",
      answers:[{countryId:countries[0].id,correct:true,day}]}};}
  if(index===4)l.xp.numerix=90;
  if(index===6){l.xp.numerix=70;event=num(100,true);}
  if(index===7||index===8){
    for(let i=0;i<(index===7?100:99);i++)l=applyEvent(l,num(i,i===5)).ledger;
    l=applyEvent(l,geo("Europe",197)).ledger;
    if(index===7)l=applyEvent(l,geo("World",197)).ledger;
    l.days=Array.from({length:7},(_,i)=>"2026-06-"+String(i+1).padStart(2,"0"));
    l.unlocked.days=day;
    event=index===8?num(100,true):num(101,true);
  }
  if(index===9)event=num(1,false,true);
  if(index===10)event=geo("World",197);
  return {ledger:l,event};
}
export function ProgressionDemo({celebrations=false}:{celebrations?:boolean}){
  const [choice,setChoice]=useState(celebrations?6:0),[ledger,setLedger]=useState(()=>fixture(celebrations?6:0).ledger);
  const [outcome,setOutcome]=useState<Outcome|null>(null),[last,setLast]=useState<Outcome|null>(null);
  const [level,setLevel]=useState(1);
  function select(i:number){setChoice(i);setLedger(fixture(i).ledger);setOutcome(null);setLast(null);}
  function play(){
    const f=fixture(choice),o=applyEvent(f.ledger,f.event);
    setLedger(o.ledger);setLast(o);
    if(o.unlocked.length||levelAt(o.after).level>levelAt(o.before).level||
      gameLevel(o.gameAfter).level>gameLevel(o.gameBefore).level)setOutcome(o);
  }
  function inspect(n:number){
    const l=emptyLedger();l.xp.numerix=threshold(n-1,100,25);setLevel(n);setLedger(l);setOutcome(null);setLast(null);
  }
  const xp=total(ledger),g=levelAt(xp);
  return <section className="gp-section">
    <Link className="gp-text-link" href="/spill/min-profil" prefetch={false}>← Min profil</Link>
    <div className="gp-heading"><div><p className="gp-eyebrow">Kun forhåndsvisning · fiktive data</p>
      <h1>{celebrations?"Feiringer":"Progresjonsdemo"}</h1><p>Eksemplene lagres aldri i spillerprofilen.</p></div></div>
    <label>Scenario <select value={choice} onChange={e=>select(Number(e.target.value))}>
      {scenarios.map((s,i)=><option key={s} value={i}>{i+1}. {s}</option>)}</select></label>
    <div className="gp-demo-controls"><button className="gp-button" onClick={play}>{last?"Spill av igjen":"Utløs eksempel"} →</button>
      <button className="gp-secondary" onClick={()=>select(choice)}>Nullstill eksempel</button></div>
    {!celebrations&&<label>Utforsk spillernivå {level} <input type="range" min="1" max="30" value={level}
      onChange={e=>inspect(Number(e.target.value))}/></label>}
    <article className="gp-panel"><h2>Spillernivå {g.level}</h2><p>{xp} XP · {g.to-xp} XP til neste nivå</p>
      <progress value={xp-g.from} max={g.to-g.from} aria-label="Fiktiv global fremdrift"/>
      {(["numerix","land-for-land"] as const).map(id=><p key={id}>{id==="numerix"?"Numerix":"Land for land"} · nivå {gameLevel(ledger.xp[id]).level} · {ledger.xp[id]} XP</p>)}
      {last&&<p role="status">Siste eksempel · +{last.xp} XP og +{last.bonus} bonus-XP</p>}
    </article>
    <h2>Prestasjoner</h2><p>{Object.keys(ledger.unlocked).length} av {medals.length} opptjent</p>
    <AchievementCards ledger={ledger}/>
    {outcome&&<ProgressionCelebration outcome={outcome} onDismiss={()=>setOutcome(null)}/>}
  </section>;
}
