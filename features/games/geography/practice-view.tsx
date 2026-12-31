"use client";
import {useRef,useState} from "react";
import Link from "next/link";
import WorldMap,{type MapStatus} from "../../../app/verdensquiz/world-map";
import {findAnswer,hasCountryContinuation} from "../../../app/verdensquiz/quiz-core";
import {countries,continents,isInContinent} from "../../../app/lib/countries";
import {usePlatform} from "../components/platform";
import {SuccessBurst} from "../feedback/success-burst";
import {useGeographyMastery} from "./mastery-context";
import {applyMastery,utcDate,type MasteryEvent,type Skill,type Mastery} from "./mastery";
import {practiceResult,selectPractice,type Choice} from "./adaptive";
import {demoMastery,type Demo} from "./demo";
import {DemoNavigation} from "./mastery-view";

const none=new Set<string>();
type PracticeSkill=Extract<Skill,"name"|"locate">;
export function PracticeView({demo,initialSkill,initialCountry}:{demo:Demo|null;initialSkill:string;initialCountry:string}){
  const real=useGeographyMastery(),{theme,award}=usePlatform();
  const [example,setExample]=useState<Mastery|null>(()=>demo?demoMastery(demo):null);
  const model=example??real.model;
  const [skill,setSkill]=useState<PracticeSkill>(initialSkill==="locate"?"locate":"name");
  const [scope,setScope]=useState("World");
  const [phase,setPhase]=useState<"setup"|"playing"|"done">("setup");
  const [queue,setQueue]=useState<Choice[]>([]);
  const [index,setIndex]=useState(0),[status,setStatus]=useState<MapStatus>("loading");
  const [value,setValue]=useState(""),[feedback,setFeedback]=useState("");
  const [resolved,setResolved]=useState(false),[wrong,setWrong]=useState(false);
  const [events,setEvents]=useState<MasteryEvent[]>([]);
  const [result,setResult]=useState<ReturnType<typeof practiceResult>|null>(null);
  const [assisted,setAssisted]=useState(false);
  const previous=useRef<string[]>([]),roundId=useRef(""),before=useRef(model),finished=useRef(false);
  const input=useRef<HTMLInputElement>(null),composing=useRef(false);
  const country=countries.find(c=>c.id===queue[index]?.id);
  function start(){
    const seed=Date.now();
    let choices=selectPractice(model,skill,scope,seed,previous.current);
    const requested=countries.find(c=>c.id===initialCountry&&(scope==="World"||isInContinent(c,scope)));
    if(requested&&!previous.current.length){
      choices=[{id:requested.id,reason:"Valgt fra mestringskartet"},...choices.filter(c=>c.id!==requested.id)].slice(0,6);
    }
    if(!choices.length)return;
    previous.current=choices.map(c=>c.id);roundId.current=globalThis.crypto?.randomUUID()??String(seed);
    before.current=model;finished.current=false;setQueue(choices);setIndex(0);setEvents([]);setResult(null);
    setValue("");setFeedback("");setResolved(false);setWrong(false);setAssisted(false);setPhase("playing");
    requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));
  }
  function resolve(correct:boolean,showAnswer=false,listed=false){
    if(resolved||!country)return;
    const independent=!showAnswer&&!listed;
    const next=independent?[...events,{version:1 as const,id:"practice:"+roundId.current+":"+index,
      day:utcDate(),skill,answers:[{countryId:country.id,correct:correct&&!wrong}]}]:wrong?
      [...events,{version:1 as const,id:"practice:"+roundId.current+":"+index,day:utcDate(),skill,answers:[{countryId:country.id,correct:false}]}]:events;
    setEvents(next);setResolved(true);setAssisted(!independent);
    setFeedback((correct&&!wrong&&!listed?"Riktig! ":"Landet er ")+country.norwegian+(correct&&!wrong&&!listed?".":"."));
  }
  function check(text:string,explicit=false){
    if(composing.current||resolved||!country)return;
    const hit=findAnswer(countries,text);
    if(!hit)return;
    if(hit.id===country.id){
      if(!explicit&&hasCountryContinuation(countries,text,hit.id))return;
      resolve(true);
    }else if(explicit){
      setWrong(true);setFeedback("Det er "+hit.norwegian+". Prøv igjen.");
    }
  }
  function next(){
    if(index+1<queue.length){
      setIndex(i=>i+1);setValue("");setFeedback("");setResolved(false);setWrong(false);setAssisted(false);
      requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));return;
    }
    if(finished.current)return;
    finished.current=true;
    const outcome=practiceResult(before.current,events,queue.map(c=>c.id),skill);
    setResult(outcome);
    if(demo)setExample(events.reduce(applyMastery,before.current));else {
      real.record(events);
      for(const e of events)award({type:"geo",round:{id:e.id,day:e.day,skill:e.skill,scope:"Adaptive",daily:false,
        state:"complete",answers:e.answers.map(a=>({...a,day:e.day}))}});
    }
    setPhase("done");
  }
  const suffix=demo?"?demo="+demo:"";
  return <section className="gp-section geo-practice">
    <nav className="gp-actions" aria-label="Geografi"><Link href="/spill/land-for-land" prefetch={false}>← Land for land</Link>
      <Link href={"/spill/land-for-land/mestring"+suffix} prefetch={false}>Se mestringskart →</Link></nav>
    {demo&&<DemoNavigation demo={demo} route="oving"/>}
    <div className="gp-heading"><div><p className="gp-eyebrow">Geografi · tilpasset øving</p><h1>Øv på det du ikke kan</h1>
      <p>Seks land med utgangspunkt i ferdigheten du velger.</p></div></div>
    {phase==="setup"&&<div className="gp-panel geo-practice-setup">
      <div className="geo-mastery-controls">
        <label>Ferdighet <select aria-label="Ferdighet" value={skill} onChange={e=>setSkill(e.target.value as PracticeSkill)}>
          <option value="name">Navngi på kart</option><option value="locate">Finn på kart</option></select></label>
        <label>Område <select aria-label="Område" value={scope} onChange={e=>setScope(e.target.value)}>
          {continents.map(c=><option key={c.id} value={c.id}>{c.id==="World"?"Verden":c.norwegian}</option>)}</select></label>
      </div>
      <p>Utvalget varierer mellom feil, repetisjon, lite grunnlag og nye land. Øving sendes aldri til topplisten.</p>
      <button type="button" className="gp-button" onClick={start}>Start øvingsøkt →</button>
    </div>}
    {phase==="playing"&&country&&<div className="geo-mastery-grid">
      <div><WorldMap status={status} onStatus={setStatus} activeCountries={countries} found={none} language="no"
        scope={skill==="name"?country.continent:scope} theme={theme} hideLegend
        highlightCountry={skill==="name"?country.id:null}
        onCountrySelect={skill==="locate"?(id=>{if(!id||resolved)return;if(id===country.id)resolve(true);
          else {setWrong(true);setFeedback("Det var et annet land. Prøv igjen.");}}):undefined}/>
      </div>
      <aside className="gp-panel geo-practice-panel">
        <p className="gp-eyebrow">Land {index+1} av {queue.length}</p>
        <progress value={index+(resolved?1:0)} max={queue.length} aria-label="Øvingsfremdrift"/>
        <h2>{skill==="name"?"Navngi det markerte landet":country.norwegian}</h2>
        <p className="gp-note">{queue[index].reason}</p>
        {skill==="name"?<form onSubmit={e=>{e.preventDefault();check(value,true);}}>
          <label>Landnavn <input ref={input} type="search" value={value} disabled={resolved} autoComplete="off"
            onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={e=>{composing.current=false;check(e.currentTarget.value);}}
            onChange={e=>{setValue(e.target.value);check(e.target.value);}}/></label>
          {!resolved&&<button className="gp-secondary" type="submit">Svar</button>}
        </form>:<>
          <p>Velg landet på kartet.</p>
          {!resolved&&<details><summary>Bruk landliste med hjelp</summary><label>Landliste
            <select aria-label="Landliste" value="" onChange={e=>{if(e.target.value===country.id)resolve(true,false,true);else {setFeedback("Det var et annet land.");}}}>
              <option value="">Velg land</option>{countries.filter(c=>scope==="World"||isInContinent(c,scope)).slice()
                .sort((a,b)=>a.norwegian.localeCompare(b.norwegian,"nb")).map(c=><option key={c.id} value={c.id}>{c.norwegian}</option>)}</select>
          </label><p className="gp-note">Listevalg gir hjelp og teller ikke som selvstendig kartplassering.</p></details>}
        </>}
        <p role="status" aria-live="polite">{feedback}</p>
        {resolved?<><p className="gp-note">{assisted?"Hjelp registreres uten selvstendig treff.":""}</p>
          <button type="button" className="gp-button" onClick={next}>{index+1===queue.length?"Se resultat":"Neste land"} →</button></>:
          <button type="button" className="gp-secondary" onClick={()=>resolve(false,true)}>Vis svar</button>}
      </aside>
    </div>}
    {phase==="done"&&result&&<section className="gp-panel geo-practice-result">
      <SuccessBurst tier={result.mastered.length?2:1}/>
      <p className="gp-eyebrow">Økt fullført</p><h2>{result.correct} av {queue.length} riktige på første forsøk</h2>
      <div className="geo-summary-metrics"><span><b>{result.improved.length}</b> med nivåøkning</span>
        <span><b>{result.mastered.length}</b> nylig mestret</span><span><b>{result.further.length}</b> trenger øving</span></div>
      {result.mastered.length>0&&<p>Nylig mestret · {result.mastered.map(id=>countries.find(c=>c.id===id)?.norwegian).join(", ")}</p>}
      {result.further.length>0&&<p>Øv videre · {result.further.map(id=>countries.find(c=>c.id===id)?.norwegian).join(", ")}</p>}
      <div className="gp-actions"><button className="gp-button" type="button" onClick={start}>Fortsett å øve →</button>
        <Link className="gp-secondary" href={"/spill/land-for-land/mestring"+suffix} prefetch={false}>Se mestringskart</Link>
        <Link className="gp-text-link" href="/spill/land-for-land" prefetch={false}>Tilbake til Land for land</Link></div>
    </section>}
  </section>;
}
