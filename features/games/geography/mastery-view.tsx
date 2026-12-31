"use client";
import {useMemo,useState} from "react";
import Link from "next/link";
import WorldMap,{type MapStatus} from "../../../app/verdensquiz/world-map";
import {countries,continents,isInContinent} from "../../../app/lib/countries";
import {usePlatform} from "../components/platform";
import {useGeographyMastery} from "./mastery-context";
import {LEVELS,SKILLS,SKILL_LABELS,masteryStats,summary,type Skill} from "./mastery";
import {DEMOS,demoLabels,demoMastery,type Demo} from "./demo";

const none=new Set<string>();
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
  const [search,setSearch]=useState("");
  const [selected,setSelected]=useState<string|null>(null);
  const [status,setStatus]=useState<MapStatus>("loading");
  const group=useMemo(()=>countries.filter(c=>scope==="World"||isInContinent(c,scope)),[scope]);
  const filtered=group.filter(c=>[c.norwegian,c.english,...(c.aliases??[])].some(n=>n.toLocaleLowerCase("nb").includes(search.toLocaleLowerCase("nb").trim())))
    .sort((a,b)=>a.norwegian.localeCompare(b.norwegian,"nb"));
  const levels=useMemo(()=>new Map(countries.map(c=>[c.id,masteryStats(model.countries[c.id]?.[skill]).level])),[model,skill]);
  const info=countries.find(c=>c.id===selected);
  const stats=masteryStats(selected?model.countries[selected]?.[skill]:undefined);
  const totals=summary(model,skill,scope);
  const improved=group.filter(c=>(masteryStats(model.countries[c.id]?.[skill]).change??0)>0)
    .sort((a,b)=>(model.countries[b.id]?.[skill]?.recent.at(-1)?.day??"").localeCompare(model.countries[a.id]?.[skill]?.recent.at(-1)?.day??"")).slice(0,4);
  const recommended=group.filter(c=>{const s=masteryStats(model.countries[c.id]?.[skill]);return s.n>0&&(s.review||s.level<3);})
    .sort((a,b)=>masteryStats(model.countries[a.id]?.[skill]).level-masteryStats(model.countries[b.id]?.[skill]).level).slice(0,4);
  const suffix=demo?"?demo="+demo:"";
  function chooseScope(next:string){setScope(next);setSearch("");if(selected&&!countries.some(c=>c.id===selected&&(next==="World"||isInContinent(c,next))))setSelected(null);}
  return <section className="gp-section geo-mastery">
    <nav className="gp-actions" aria-label="Geografi"><Link href="/spill/land-for-land" prefetch={false}>← Land for land</Link>
      <Link href={"/spill/land-for-land/oving"+suffix} prefetch={false}>Øv på det du ikke kan →</Link></nav>
    {demo&&<DemoNavigation demo={demo} route="mestring"/>}
    <div className="gp-heading"><div><p className="gp-eyebrow">Geografi · personlig utvikling</p><h1>Mestringskart</h1>
      <p>Utforsk kunnskapen din, én ferdighet om gangen.</p></div></div>
    <div className="geo-mastery-controls">
      <label>Ferdighet <select aria-label="Ferdighet" value={skill} onChange={e=>setSkill(e.target.value as Skill)}>{SKILLS.map(s=><option key={s} value={s}>{SKILL_LABELS[s]}</option>)}</select></label>
      <label>Område <select aria-label="Område" value={scope} onChange={e=>chooseScope(e.target.value)}>{continents.map(c=><option key={c.id} value={c.id}>{c.id==="World"?"Verden":c.norwegian}</option>)}</select></label>
    </div>
    <div className="geo-summary-metrics" aria-live="polite">
      <span><b>{totals.mastered} / {totals.total}</b> mestret</span><span><b>{totals.learning}</b> under utvikling</span>
      <span><b>{totals.total-totals.explored}</b> ikke utforsket</span>
    </div>
    <div className="geo-mastery-grid">
      <div>
        <WorldMap status={status} onStatus={setStatus} activeCountries={group} found={none} language="no" scope={scope}
          theme={theme} reveal masteryLevels={levels} highlightCountry={selected} hideLegend
          onCountrySelect={id=>{if(id&&group.some(c=>c.id===id))setSelected(id);}}/>
        <div className="geo-level-legend" aria-label="Mestringsnivåer">{LEVELS.map((l,i)=>
          <span key={l}><i className={"geo-level-"+i} aria-hidden="true"/>{l}</span>)}</div>
      </div>
      <aside className="gp-panel geo-country-panel">
        <h2>Landdetaljer</h2>
        <label>Søk etter land <input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Norsk eller engelsk navn"/></label>
        {info?<div aria-live="polite" className="geo-detail">
          <h3>{info.norwegian}</h3><p><strong>{LEVELS[stats.level]}</strong></p>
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
        </div>:<p>Velg et land på kartet eller i listen.</p>}
        <label>Velg land fra listen <select size={Math.min(3,Math.max(2,filtered.length))} value={selected??""} onChange={e=>setSelected(e.target.value||null)}>
          <option value="">Velg land</option>{filtered.map(c=><option key={c.id} value={c.id}>{c.norwegian}</option>)}</select></label>
        {!filtered.length&&<p role="status">Ingen land samsvarer med søket.</p>}
      </aside>
    </div>
    <div className="geo-mastery-grid geo-overview">
      <section className="gp-panel"><h2>Bedring over tid</h2>
        {improved.length?<ul>{improved.map(c=><li key={c.id}>{c.norwegian} · +{masteryStats(model.countries[c.id]?.[skill]).change} prosentpoeng</li>)}</ul>:
          <p>Vises når minst seks tellende dager gir grunnlag for sammenligning.</p>}</section>
      <section className="gp-panel"><h2>Forslag til øving</h2>
        {recommended.length?<p>{recommended.map(c=>c.norwegian).join(" · ")}</p>:<p>En kort økt kan gi et første grunnlag.</p>}
        <Link className="gp-text-link" href={"/spill/land-for-land/oving"+suffix} prefetch={false}>Øv på det du ikke kan →</Link></section>
    </div>
    <details className="gp-panel"><summary>Slik beregnes mestring</summary>
      <p>Første selvstendige svar per land, ferdighet og UTC-dag teller. Ett treff gir under læring. På vei krever minst 3 dager og 67 % treff, god kontroll minst 5 dager og 80 %. Mestret krever 8 dager, 90 %, minst 7 dagers spenn og tre siste riktige. Repetisjon forfaller etter 1, 3, 7 eller 30 dager. Tid alene senker ikke nivået.</p>
      <p>Fri gjenkalling, navngivning på kart og kartplassering vurderes hver for seg. Endring sammenligner de tre første og tre siste dagene. Modellen er en produktregel som bør prøves i bruk.</p>
    </details>
  </section>;
}
