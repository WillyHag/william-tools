"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import Link from "next/link";
import WorldMap,{type MapStatus,type CameraRequest} from "../../../app/verdensquiz/world-map";
import {countries,continents,isInContinent} from "../../../app/lib/countries";
import {countryDisplayName,type CountryNameDisplay} from "../../../app/lib/country-display";
import {normalizeAnswer} from "../../../app/verdensquiz/quiz-core";
import {usePlatform} from "../components/platform";
import {useGeographyMastery} from "./mastery-context";
import {LEVELS,SKILLS,SKILL_LABELS,masteryStats,type Skill} from "./mastery";
import {DEMOS,demoLabels,demoMastery,type Demo} from "./demo";

const none=new Set<string>();
const filters=[
  {id:"all",label:"Alle",levels:[0,1,2,3,4]},
  {id:"unknown",label:"Ikke utforsket",levels:[0]},
  {id:"learning",label:"Under utvikling",levels:[1,2,3]},
  {id:"started",label:LEVELS[1],levels:[1]},
  {id:"progress",label:LEVELS[2],levels:[2]},
  {id:"control",label:LEVELS[3],levels:[3]},
  {id:"mastered",label:LEVELS[4],levels:[4]},
] as const;
type Filter=typeof filters[number]["id"];
function matchesSearch(country:typeof countries[number],query:string){
  return [country.norwegian,country.english,...(country.aliases??[])].some(n=>normalizeAnswer(n).includes(query));
}
export function DemoNavigation({demo,route}:{demo:Demo;route:"mestring"|"oving"}){
  return <nav className="geo-demo-nav" aria-label="Fiktive profiler">
    <strong>Fiktive profiler</strong>
    {DEMOS.map(d=><Link key={d} aria-current={demo===d?"page":undefined} href={"/spill/land-for-land/"+route+"?demo="+d} prefetch={false}>{demoLabels[d]}</Link>)}
    <span>Eksempeldata. Endringer nullstilles ved navigasjon.</span>
  </nav>;
}
export function MasteryView({demo}:{demo:Demo|null}){
  const real=useGeographyMastery(),{theme}=usePlatform();
  const [example]=useState(()=>demo?demoMastery(demo):null);
  const model=example??real.model;
  const [skill,setSkill]=useState<Skill>("recall");
  const [scope,setScope]=useState("World");
  const [nameDisplay,setNameDisplay]=useState<CountryNameDisplay>("no");
  const [filter,setFilter]=useState<Filter>("all");
  const [search,setSearch]=useState("");
  const [open,setOpen]=useState(false);
  const [activeIndex,setActiveIndex]=useState(-1);
  const [selected,setSelected]=useState<string|null>(null);
  const [status,setStatus]=useState<MapStatus>("loading");
  const [canGoBack,setCanGoBack]=useState(false);
  const [camera,setCamera]=useState<CameraRequest>({type:"scope",sequence:0});
  const sequence=useRef(0),searchRef=useRef<HTMLInputElement>(null),listRef=useRef<HTMLUListElement>(null);
  const detailRef=useRef<HTMLElement>(null);
  const group=useMemo(()=>countries.filter(c=>scope==="World"||isInContinent(c,scope)),[scope]);
  const levels=useMemo(()=>new Map(countries.map(c=>[c.id,masteryStats(model.countries[c.id]?.[skill]).level])),[model,skill]);
  const counts=useMemo(()=>filters.map(f=>group.filter(c=>(f.levels as readonly number[]).includes(levels.get(c.id)??0)).length),[group,levels]);
  const visibleLevels=useMemo(()=>new Set<number>(filters.find(f=>f.id===filter)!.levels),[filter]);
  const query=normalizeAnswer(search);
  const filtered=useMemo(()=>group.filter(c=>visibleLevels.has(levels.get(c.id)??0)&&matchesSearch(c,query))
    .sort((a,b)=>a.norwegian.localeCompare(b.norwegian,"nb")),[group,visibleLevels,levels,query]);
  const searchIds=useMemo(()=>query?new Set(filtered.map(c=>c.id)):undefined,[query,filtered]);
  const info=countries.find(c=>c.id===selected);
  const stats=masteryStats(selected?model.countries[selected]?.[skill]:undefined);
  const improved=group.filter(c=>(masteryStats(model.countries[c.id]?.[skill]).change??0)>0)
    .sort((a,b)=>(model.countries[b.id]?.[skill]?.recent.at(-1)?.day??"").localeCompare(model.countries[a.id]?.[skill]?.recent.at(-1)?.day??"")).slice(0,4);
  const recommended=group.filter(c=>{const s=masteryStats(model.countries[c.id]?.[skill]);return s.n>0&&(s.review||s.level<3);})
    .sort((a,b)=>masteryStats(model.countries[a.id]?.[skill]).level-masteryStats(model.countries[b.id]?.[skill]).level).slice(0,4);
  const suffix=demo?"?demo="+demo:"";
  function request(type:"scope"|"previous"|"country"|"continent"|"world",id?:string){
    const n=++sequence.current;
    setCamera(type==="country"&&id?{type,id,sequence:n}:
      type==="previous"?{type:"previous",sequence:n}:type==="continent"?{type:"continent",sequence:n}:
      type==="world"?{type:"world",sequence:n}:{type:"scope",sequence:n});
  }
  function resetScope(next:string){
    setScope(next);setSelected(null);setOpen(false);setActiveIndex(-1);request("scope");
  }
  function changeFilter(next:Filter){
    setFilter(next===filter?"all":next);setSelected(null);setOpen(false);setActiveIndex(-1);request("scope");
  }
  function choose(id:string,fromList:boolean){
    if(!group.some(c=>c.id===id&&visibleLevels.has(levels.get(c.id)??0)))return;
    if(!filtered.some(c=>c.id===id)){
      if(fromList)return;
      setSearch("");setActiveIndex(-1);
    }
    setSelected(id);setOpen(false);setActiveIndex(-1);request("country",id);
    if(window.matchMedia("(max-width: 800px)").matches){
      if(fromList)searchRef.current?.blur();
      requestAnimationFrame(()=>detailRef.current?.scrollIntoView({block:fromList?"nearest":"start",
        behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"}));
    }
  }
  function returnToList(){
    setOpen(true);
    searchRef.current?.focus({preventScroll:true});
    searchRef.current?.scrollIntoView({block:"nearest",behavior:"instant"});
  }
  useEffect(()=>{
    const list=listRef.current,option=list?.children[activeIndex] as HTMLElement|undefined;
    if(!list||!option)return;
    if(option.offsetTop<list.scrollTop)list.scrollTop=option.offsetTop;
    else if(option.offsetTop+option.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=option.offsetTop+option.offsetHeight-list.clientHeight;
  },[activeIndex,filtered,open]);
  return <section className="gp-section geo-mastery">
    <nav className="gp-actions" aria-label="Geografi"><Link href="/spill/land-for-land" prefetch={false}>← Land for land</Link>
      <Link href={"/spill/land-for-land/oving"+suffix} prefetch={false}>Øv på det du ikke kan →</Link></nav>
    {demo&&<DemoNavigation demo={demo} route="mestring"/>}
    <div className="gp-heading"><div><p className="gp-eyebrow">Geografi · personlig utvikling</p><h1>Mestringskart</h1>
      <p>Utforsk kunnskapen din, én ferdighet om gangen.</p></div></div>
    <div className="geo-mastery-controls">
      <label>Ferdighet <select aria-label="Ferdighet" value={skill} onChange={e=>{setSkill(e.target.value as Skill);setSelected(null);setOpen(false);setActiveIndex(-1);request("scope");}}>{SKILLS.map(s=><option key={s} value={s}>{SKILL_LABELS[s]}</option>)}</select></label>
      <label>Område <select aria-label="Område" value={scope} onChange={e=>resetScope(e.target.value)}>{continents.map(c=><option key={c.id} value={c.id}>{c.id==="World"?"Verden":c.norwegian}</option>)}</select></label>
      <label>Landnavn <select aria-label="Landnavn" value={nameDisplay} onChange={e=>setNameDisplay(e.target.value as CountryNameDisplay)}>
        <option value="no">Norsk</option><option value="en">Engelsk</option><option value="both">Begge</option>
      </select></label>
    </div>
    <div className="geo-status-filters" role="group" aria-label="Filtrer etter mestring">
      {filters.map((f,i)=><button type="button" key={f.id} aria-pressed={filter===f.id} onClick={()=>changeFilter(f.id)}>
        {f.levels.length===1&&<i className={"geo-level-"+f.levels[0]} aria-hidden="true"/>}
        <span>{f.label}</span><b>{counts[i]}</b>
      </button>)}
    </div>
    <div className="geo-mastery-grid">
      <div className="geo-map-panel">
        <WorldMap status={status} onStatus={setStatus} activeCountries={group} found={none} language="no" scope={scope}
          theme={theme} reveal masteryLevels={levels} highlightCountry={selected} hideLegend cameraRequest={camera} nameDisplay={nameDisplay}
          onCameraHistoryChange={setCanGoBack} onCameraRestored={id=>setSelected(id&&filtered.some(c=>c.id===id)?id:null)}
          visibleLevels={visibleLevels} visibleCountryIds={selected?undefined:searchIds}
          onCountrySelect={id=>{if(id)choose(id,false);}}/>
        <nav className="geo-camera-nav" aria-label="Kartutsnitt for mestring">
          <button type="button" disabled={!canGoBack} onClick={()=>request("previous")}>← Forrige utsnitt</button>
          {scope!=="World"&&<button type="button" onClick={()=>request("continent")}>Til valgt område</button>}
          <button type="button" onClick={()=>request("world")}>Til verdenskartet</button>
          {selected&&<button type="button" onClick={returnToList}>Finn et annet land</button>}
        </nav>
      </div>
      <aside className="gp-panel geo-country-panel">
        <h2>Finn land</h2>
        <div className="geo-search-control" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
        <label htmlFor="mastery-search">Søk etter land</label>
        <div className="geo-search-input">
          <input id="mastery-search" ref={searchRef} type="search" role="combobox" aria-autocomplete="list" aria-expanded={open}
            aria-controls={open?"mastery-results":undefined} aria-activedescendant={open&&activeIndex>=0&&filtered[activeIndex]?"mastery-option-"+filtered[activeIndex].id:undefined}
            value={search} placeholder="Søk eller bla i land"
            onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)}
            onChange={e=>{setSearch(e.target.value);setOpen(true);setActiveIndex(0);setSelected(null);}}
            onKeyDown={e=>{
              if(e.key==="Escape"){e.preventDefault();setOpen(false);setActiveIndex(-1);}
              else if(e.key==="ArrowDown"||e.key==="ArrowUp"){
                e.preventDefault();setOpen(true);
                setActiveIndex(i=>!filtered.length?-1:e.key==="ArrowDown"?Math.min(filtered.length-1,i+1):i<0?filtered.length-1:Math.max(0,i-1));
              }else if(e.key==="Enter"&&open&&filtered[activeIndex]){
                e.preventDefault();choose(filtered[activeIndex].id,true);
              }
            }}/>
          {search?<button type="button" aria-label="Tøm søk" onClick={()=>{setSearch("");setActiveIndex(-1);setOpen(true);searchRef.current?.focus();}}>×</button>:
            <span className="geo-search-chevron" aria-hidden="true">⌄</span>}
        </div>
        {open&&<>
          <div className="geo-results-heading"><span role="status">{filtered.length} land</span></div>
          <ul id="mastery-results" ref={listRef} role="listbox" aria-label="Land fra listen" className="geo-results">
            {filtered.map((c,i)=><li key={c.id} id={"mastery-option-"+c.id} role="option" aria-selected={i===activeIndex}
              data-current={selected===c.id||undefined} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(c.id,true)}>
              <span>{countryDisplayName(c,nameDisplay)}</span><small>{LEVELS[levels.get(c.id)??0]}</small>
            </li>)}
          </ul>
          {!filtered.length&&<p className="gp-note">Ingen land samsvarer. Prøv et annet navn eller endre filteret.</p>}
        </>}
        </div>
      </aside>
      {info&&<section ref={detailRef} aria-live="polite" className="gp-panel geo-detail-panel">
        <h2>{countryDisplayName(info,nameDisplay)}</h2><p><strong>{LEVELS[stats.level]}</strong></p>
        <div className="geo-detail">
          <dl><div><dt>Tellende dager</dt><dd>{stats.n}</dd></div>
            <div><dt>Riktige svar</dt><dd>{stats.correct}</dd></div>
            <div><dt>Treffandel</dt><dd>{stats.n>=3?Math.round(stats.accuracy*100)+" %":"For lite grunnlag"}</dd></div>
            <div><dt>Sist øvd</dt><dd>{stats.last??"Ingen data"}</dd></div>
            <div><dt>Endring</dt><dd>{stats.change===null?"For få dager":(stats.change>0?"+":"")+stats.change+" prosentpoeng"}</dd></div>
            <div><dt>Neste repetisjon</dt><dd>{stats.due??"Etter første forsøk"}</dd></div></dl>
          {stats.early!==null&&stats.late!==null&&<div className="geo-trend">
            {[["Første 3 dager",stats.early],["Siste 3 dager",stats.late]].map(([label,value])=><div key={String(label)}>
              <span>{label} · {Math.round(Number(value)*100)} %</span>
              <progress max={1} value={Number(value)} aria-label={String(label)}/>
            </div>)}
          </div>}
          {stats.n>0&&<p className="gp-note">Siste tellende svar · {model.countries[info.id]?.[skill]?.recent.slice(-3).map(d=>d.day+" "+(d.correct?"riktig":"feil")).join(" · ")}</p>}
          <Link className="gp-text-link" href={"/spill/land-for-land/oving?skill="+(skill==="recall"?"name":skill)+"&country="+info.id+(demo?"&demo="+demo:"")} prefetch={false}>{skill==="recall"?"Øv på navnet på kartet →":"Øv på denne ferdigheten →"}</Link>
        </div>
      </section>}
    </div>
    <div className="geo-mastery-grid geo-overview">
      <section className="gp-panel"><h2>Bedring over tid</h2>
        {improved.length?<ul>{improved.map(c=><li key={c.id}>{countryDisplayName(c,nameDisplay)} · +{masteryStats(model.countries[c.id]?.[skill]).change} prosentpoeng</li>)}</ul>:
          <p>Vises når minst seks tellende dager gir grunnlag for sammenligning.</p>}</section>
      <section className="gp-panel"><h2>Forslag til øving</h2>
        {recommended.length?<p>{recommended.map(c=>countryDisplayName(c,nameDisplay)).join(" · ")}</p>:<p>En kort økt kan gi et første grunnlag.</p>}
        <Link className="gp-text-link" href={"/spill/land-for-land/oving"+suffix} prefetch={false}>Øv på det du ikke kan →</Link></section>
    </div>
    <details className="gp-panel"><summary>Slik beregnes mestring</summary>
      <p>Første selvstendige svar per land, ferdighet og UTC-dag teller. Ett treff gir under læring. På vei krever minst 3 dager og 67 % treff, god kontroll minst 5 dager og 80 %. Mestret krever 8 dager, 90 %, minst 7 dagers spenn og tre siste riktige. Repetisjon forfaller etter 1, 3, 7 eller 30 dager. Tid alene senker ikke nivået.</p>
      <p>Fri gjenkalling, navngivning på kart og kartplassering vurderes hver for seg. Endring sammenligner de tre første og tre siste dagene. Modellen er en produktregel som bør prøves i bruk.</p>
    </details>
  </section>;
}
