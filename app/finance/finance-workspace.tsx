"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { editMoney, entry, interval, money, monthName, parseMoney, project, shiftMonth, uid, validMonth, type Entry, type Frequency, type Kind } from "../aarsplan/annual-core";
import { budgetSummary, currentMonth, goalStats, historyStats, monthlyAmount, simulate, type Finance, type Goal, type Observation, type Scenario } from "./finance-core";
import { FinanceDialog } from "./finance-frame";
import { useFinance } from "./finance-store";

type Section = "overview"|"budget"|"scenarios"|"goals"|"history";
type Editor = {type:"entry"; id?:string; kind?:Kind} | {type:"category"} | {type:"goal";id?:string} | {type:"history";id?:string;category?:string} | {type:"scenario";id?:string;template?:string} | {type:"apply-history";category:string;average:number};
const freq: Record<Frequency,string> = {monthly:"Månedlig",quarterly:"Kvartalsvis",semiannual:"Halvårlig",annual:"Årlig",once:"Én gang"};
const kinds: Record<Kind,string> = {income:"Inntekt",expense:"Utgift",saving:"Sparing"};
const templates = ["Eie til leie","Kjøpe bil","Endret lønn","Abonnement","Økt sparing","Permisjon","Egendefinert"];
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const text=(fd:FormData,k:string)=>String(fd.get(k)??"").trim();
function field(label:string,name:string,value:string|number="",type="text",extra:React.InputHTMLAttributes<HTMLInputElement>={}) {
  return <label className="finance-field">{label}<input name={name} type={type} defaultValue={value} required {...extra}/></label>;
}
function cashField(label:string,name:string,value=0,signed=false) {
  return field(label,name,editMoney(value),"text",{inputMode:"decimal",placeholder:signed?"0 eller -100":"0"});
}
function select(label:string,name:string,values: [string,string][],value:string) {
  return <label className="finance-field">{label}<select name={name} defaultValue={value}>{values.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>;
}
function chartPoints(values:number[]) {
  const lo=Math.min(0,...values),hi=Math.max(1,...values),range=hi-lo;
  return values.map((v,i)=>[12+i*576/(values.length-1),146-(v-lo)/range*128]);
}
function Projection({plan}:{plan:Finance["plan"]}) {
  const months=project(plan), points=chartPoints([plan.balance,...months.map(m=>m.balance)]);
  const line=points.map(p=>p.join(",")).join(" ");
  return <div className="finance-projection">
    <svg viewBox="0 0 600 164" role="img" aria-label="Forventet disponibel saldo de neste tolv månedene">
      {[18,82,146].map(y=><line key={y} x1="12" x2="588" y1={y} y2={y} className="finance-gridline"/>)}
      <polygon points={"12,146 "+line+" 588,146"} className="finance-area"/>
      <polyline points={line} className="finance-line"/>
      {points.slice(1).map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3" className="finance-dot"/>)}
    </svg>
    <div className="finance-axis"><span>{cap(monthName(months[0].month,true))}</span><span>{cap(monthName(months[5].month,true))}</span><span>{cap(monthName(months[11].month,true))}</span></div>
    <details><summary>Vis saldo måned for måned</summary><div className="finance-table">
      {months.map(m=><div className="finance-row" key={m.month}><span>{cap(monthName(m.month,true))}</span><b>{money(m.balance)}</b></div>)}
    </div></details>
  </div>;
}
function Overview({data}:{data:Finance}) {
  const t=budgetSummary(data), months=project(data.plan);
  const positive=t.free>=0, rate=t.income?Math.round(t.saving/t.income*100):null;
  const parts=[["Faste utgifter",t.fixed,"#315b48"],["Variable utgifter",t.variable,"#a17b48"],["Sparing",t.saving,"#78947e"],["Tilgjengelig",Math.max(0,t.free),"#c6cdb1"]] as const;
  const total=parts.reduce((a,p)=>a+p[1],0);
  const negative=months.filter(m=>m.flow<0).length;
  const upcoming=months.flatMap(m=>m.items.filter(e=>e.frequency==="once").map(e=>({name:e.name,month:m.month}))).slice(0,3);
  return <>
    <header className="finance-heading"><p className="finance-kicker">Personlig økonomi</p><h1>Min økonomi<span>.</span></h1><p>Oversikt over den planlagte økonomien din.</p></header>
    <section className="finance-hero">
      <div><p className="finance-kicker">Tilgjengelig per måned</p><div className={"finance-big "+(!positive?"finance-negative":"")}>{money(Math.round(t.free))}</div>
        <p>Etter budsjetterte utgifter og sparing. Beløpet er et månedlig gjennomsnitt.</p>
        <Link className="finance-primary" href="/budget">Åpne budsjett <span aria-hidden>→</span></Link></div>
      <div><p className="finance-kicker">Fordeling av nettolønn · {money(Math.round(t.income))}</p>
        <div className="finance-allocation" role="img" aria-label="Fordeling av inntekt">{parts.map(([l,v,c])=><i key={l} style={{background:c,width:(total?v/total*100:0)+"%"}}/>)}</div>
        {parts.map(([l,v,c])=><div className="finance-legend" key={l}><span><i style={{background:c}}/>{l}</span><b>{money(Math.round(v))}</b></div>)}
        {!positive && <p className="finance-negative">Budsjettet har et underskudd på {money(Math.round(-t.free))} per måned.</p>}
      </div>
    </section>
    <div className="finance-dashboard-grid">
      <section className="finance-panel"><div className="finance-section-head"><h2>Utvikling gjennom året</h2><Link href="/aarsplan">Årsplan →</Link></div>
        <p className="finance-muted">Forventet disponibel saldo etter sparing</p><Projection plan={data.plan}/></section>
      <section className="finance-panel"><p className="finance-kicker">Året i korte trekk</p>
        <h2>{money(months.reduce((a,m)=>a+m.flow,0))}</h2><p className="finance-muted">Samlet kontantstrøm etter sparing</p>
        <div className="finance-observation">{negative ? `${negative} av 12 måneder har negativ kontantstrøm.` : "Alle måneder har null eller positiv kontantstrøm."}</div>
        <div className="finance-row"><span>Spareandel</span><b>{rate===null?"–":rate+" %"}</b></div>
        <div className="finance-row"><span>Faste forpliktelser</span><b>{money(Math.round(t.commitments))} / mnd.</b></div>
        {t.income>0 && <p className="finance-muted">{Math.round(t.fixed/t.income*100)} % av inntekten går til faste utgifter.</p>}
        {upcoming.length>0 && <p className="finance-muted">Kommende engangsposter: {upcoming.map(e=>e.name+" · "+monthName(e.month,true)).join(", ")}.</p>}
        <Link href="/min-okonomi/scenarioer">Sammenlign scenarioer →</Link>
      </section>
    </div>
  </>;
}
function InlineAmount({value,save,label}:{value:number;save:(n:number)=>void;label:string}) {
  const [draft,setDraft]=useState(editMoney(value));
  const cancel=useRef(false);
  const [invalid,setInvalid]=useState(false);
  return <div><input aria-label={label} aria-invalid={invalid||undefined} inputMode="decimal" className="finance-inline-money" value={draft} onChange={e=>{setDraft(e.target.value);setInvalid(false)}}
    onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape"){cancel.current=true;setDraft(editMoney(value));setInvalid(false);e.currentTarget.blur()}}}
    onBlur={()=>{if(cancel.current){cancel.current=false;return} const n=parseMoney(draft);if(n===null){setInvalid(true);return} if(n!==value)save(n);setDraft(editMoney(n));}}/>
    {invalid && <small role="alert">Oppgi et gyldig beløp med maks to desimaler.</small>}</div>;
}
function InlineName({value,save}:{value:string;save:(v:string)=>void}) {
  const [draft,setDraft]=useState(value);
  const cancel=useRef(false);
  return <input aria-label={"Navn på "+value} value={draft} maxLength={100} onChange={e=>setDraft(e.target.value)}
    onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape"){cancel.current=true;setDraft(value);e.currentTarget.blur()}}}
    onBlur={()=>{if(cancel.current){cancel.current=false;return}const n=draft.trim();if(n&&n!==value)save(n);else setDraft(value)}}/>;
}
function Budget({data,edit,save}:{data:Finance;edit:(e:Editor)=>void;save:(f:Finance)=>void}) {
  const t=budgetSummary(data);
  const update=(id:string,patch:Partial<Entry>)=>save({...data,plan:{...data.plan,entries:data.plan.entries.map(e=>e.id===id?{...e,...patch}:e)}});
  const groups: [string,Kind,boolean][]=[["Inntekter","income",false],["Faste utgifter","expense",false],["Variable utgifter","expense",true],["Planlagt sparing","saving",false]];
  return <>
    <header className="finance-heading"><p className="finance-kicker">Min økonomi</p><h1>Budsjett<span>.</span></h1><p>Rediger grunnlaget direkte. Egne månedsverdier i årsplanen beholdes.</p></header>
    <div className="finance-metrics">{[["Inntekt",t.income],["Utgifter",t.fixed+t.variable],["Sparing",t.saving],["Tilgjengelig",t.free]].map(([l,n])=>
      <div key={String(l)}><span>{l} / mnd.</span><b className={Number(n)<0?"finance-negative":undefined}>{money(Math.round(Number(n)))}</b></div>)}</div>
    <div className="finance-section-head"><h2>Grunnbudsjett</h2><button onClick={()=>edit({type:"category"})}>+ Kategori</button></div>
    <div className="finance-sheet-head finance-column-labels" aria-hidden="true"><span>Post</span><span>Beløp</span><span>Frekvens</span><span>Snitt / mnd.</span><span/></div>
    {groups.map(([label,kind,variable])=>{
      const rows=data.plan.entries.filter(e=>e.kind===kind && e.frequency!=="once" && (kind!=="expense" || !!e.variable===variable));
      const sum=rows.reduce((a,e)=>a+monthlyAmount(e),0);
      const categories=[...new Set(rows.map(e=>kind==="expense"?(e.category??"Annet"):label))];
      return <details className="finance-group" key={label} open><summary><span>{label}</span><b>{money(Math.round(sum))} / mnd.</b></summary>
        <p className="finance-group-total">{money(Math.round(sum*12))} / år · {t.income?Math.round(sum/t.income*100)+" % av inntekt":"Andel av inntekt ikke beregnbar"}</p>
        {categories.map(category=><details className="finance-subgroup" key={category} open>
          <summary>{category}<b>{money(Math.round(rows.filter(e=>(kind==="expense"?(e.category??"Annet"):label)===category).reduce((a,e)=>a+monthlyAmount(e),0)))}</b></summary>
        {rows.filter(e=>(kind==="expense"?(e.category??"Annet"):label)===category).map(e=><div className="finance-sheet-row" key={e.id}>
          <div><InlineName key={e.id+e.name} value={e.name} save={name=>update(e.id,{name})}/></div>
          <InlineAmount key={e.id+e.amount} value={e.amount} label={"Beløp for "+e.name} save={amount=>{if(e.principal!==undefined&&amount<e.principal){edit({type:"entry",id:e.id});return}update(e.id,{amount})}}/>
          <span>{freq[e.frequency]}</span><b>{money(Math.round(monthlyAmount(e)))}</b>
          <button className="finance-icon" aria-label={"Rediger innstillinger for "+e.name} onClick={()=>edit({type:"entry",id:e.id})}><Pencil/></button>
        </div>)}
        </details>)}
        <button className="finance-add" onClick={()=>edit({type:"entry",kind})}>+ Legg til {label.toLowerCase()}</button>
      </details>;
    })}
    <p className="finance-footnote">Periodiske betalinger fordeles på måneder i oversikten. Årsplanen bruker de faktiske betalingsmånedene. Avdrag inngår i kontantutgiftene.</p>
  </>;
}
function Pencil(){return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/></svg>}
function Goals({data,edit}:{data:Finance;edit:(e:Editor)=>void}) {
  return <>
    <header className="finance-heading"><p className="finance-kicker">Min økonomi</p><h1>Sparemål<span>.</span></h1><p>Følg registrert sparing og planlegg veien til målet.</p></header>
    <div className="finance-section-head"><h2>Mine mål</h2><button onClick={()=>edit({type:"goal"})}>+ Sparemål</button></div>
    {!data.goals.length && <p className="finance-callout">Du har ingen sparemål ennå.</p>}
    {data.goals.map(g=>{const s=goalStats(g,data,currentMonth());return <section className="finance-panel finance-goal" key={g.id}>
      <div className="finance-section-head"><h2>{g.name}</h2><button aria-label={"Rediger "+g.name} onClick={()=>edit({type:"goal",id:g.id})}><Pencil/></button></div>
      <div className="finance-progress" role="progressbar" aria-label="Registrert fremdrift" aria-valuenow={Math.round(s.percent)} aria-valuemin={0} aria-valuemax={100}><i style={{width:s.percent+"%"}}/></div>
      <div className="finance-row"><span>Registrert spart</span><b>{money(g.saved)} av {money(g.target)}</b></div>
      <div className="finance-row"><span>Gjenstår</span><b>{money(s.remaining)}</b></div>
      <div className="finance-row"><span>Planlagt per måned</span><b>{money(s.monthly)}</b></div>
      <div className="finance-row"><span>Forventet ferdig</span><b>{s.completion?cap(monthName(s.completion,true)):"Ikke beregnbart"}</b></div>
      {s.required!==null && <div className="finance-row"><span>Behov per måned til fristen</span><b>{money(s.required)}</b></div>}
    </section>})}
    <p className="finance-footnote">Registrert sparing oppdateres manuelt. Et mål koblet til en budsjettpost teller bidraget én gang. Et ukoblet mål endrer ikke budsjettet.</p>
  </>;
}
function History({data,edit}:{data:Finance;edit:(e:Editor)=>void}) {
  const [category,setCategory]=useState(data.history[0]?.category??data.categories[0]??"Annet"),[end,setEnd]=useState(currentMonth());
  const stats=historyStats(data.history,category,validMonth(end)?end:currentMonth());
  const budgetRows=data.plan.entries.filter(e=>e.kind==="expense"&&e.frequency!=="once"&&(e.category??"Annet")===category);
  const budget=budgetRows.reduce((sum,e)=>sum+monthlyAmount(e),0);
  const items=data.history.filter(h=>h.category===category).sort((a,b)=>b.date.localeCompare(a.date));
  return <>
    <header className="finance-heading"><p className="finance-kicker">Min økonomi</p><h1>Historikk<span>.</span></h1><p>Valgfri oversikt over kostnader som varierer.</p></header>
    <div className="finance-section-head"><h2>Registrerte kostnader</h2><button onClick={()=>edit({type:"history",category})}>+ Registrer kostnad</button></div>
    <div className="finance-fields"><label className="finance-field">Kategori<select value={category} onChange={e=>setCategory(e.target.value)}>{data.categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label className="finance-field">Siste måned<input type="month" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>
    <section className="finance-panel"><div className="finance-row"><span>Snitt av registrerte måneder</span><b>{stats.average===null?"Ingen data":money(stats.average)}</b></div>
      <div className="finance-row"><span>Høyeste måned</span><b>{stats.high?monthName(stats.high[0],true)+" · "+money(stats.high[1]):"–"}</b></div>
      <div className="finance-row"><span>Laveste måned</span><b>{stats.low?monthName(stats.low[0],true)+" · "+money(stats.low[1]):"–"}</b></div>
      <div className="finance-row"><span>Budsjettert per måned</span><b>{budgetRows.length?money(Math.round(budget)):"Ingen budsjettpost"}</b></div>
      {stats.average!==null && budgetRows.length>0 && <div className="finance-row"><span>Snitt minus budsjett</span><b>{money(Math.round(stats.average-budget))}</b></div>}
      {stats.average!==null && <button onClick={()=>edit({type:"apply-history",category,average:stats.average!})}>Bruk snitt i budsjettet</button>}
      <details><summary>Siste 12 måneder</summary>{Array.from({length:12},(_,i)=>shiftMonth(validMonth(end)?end:currentMonth(),-i)).map(m=><div className="finance-row" key={m}><span>{monthName(m,true)}</span><b>{stats.values.find(([k])=>k===m)?money(stats.values.find(([k])=>k===m)![1]):"Mangler data"}</b></div>)}</details>
    </section>
    {items.map(h=><button className="finance-history-row" key={h.id} onClick={()=>edit({type:"history",id:h.id})}><span>{h.date} · {h.name}</span><b>{money(h.amount)}</b><Pencil/></button>)}
    <p className="finance-footnote">Flere regninger i samme måned summeres før snittet beregnes. Måneder uten registreringer utelates fra snittet.</p>
  </>;
}
function ComparisonChart({base,alt}:{base:ReturnType<typeof project>;alt:ReturnType<typeof project>}) {
  const all=[...base,...alt].map(m=>m.balance),lo=Math.min(0,...all),hi=Math.max(1,...all);
  const line=(items:ReturnType<typeof project>)=>items.map((m,i)=>[12+i*52,146-(m.balance-lo)/(hi-lo)*128].join(",")).join(" ");
  return <div className="finance-projection">
    <svg viewBox="0 0 600 164" role="img" aria-label="Forventet saldo med og uten scenario">
      {[18,82,146].map(y=><line key={y} x1="12" x2="584" y1={y} y2={y} className="finance-gridline"/>)}
      <polyline points={line(base)} className="finance-line"/>
      <polyline points={line(alt)} className="finance-scenario-line"/>
    </svg><div className="finance-legend"><span>● Grunnbudsjett</span><span className="finance-negative">● Scenario</span></div>
    <details><summary>Saldo måned for måned</summary>{base.map((m,i)=><div className="finance-row" key={m.month}>{monthName(m.month,true)} · {money(m.balance)} / {money(alt[i].balance)}</div>)}</details>
  </div>;
}
function Scenarios({data,edit,save,selected,setSelected}:{data:Finance;edit:(e:Editor)=>void;save:(f:Finance)=>void;selected:string;setSelected:(id:string)=>void}) {
  const scenario=data.scenarios.find(s=>s.id===selected)??data.scenarios[0];
  const base=project(data.plan), alt=scenario?project(simulate(data,scenario)):null;
  const startIndex=scenario?Math.max(0,base.findIndex(m=>m.month===scenario.start)):0;
  const difference=alt?alt.reduce((a,m)=>a+m.flow,0)-base.reduce((a,m)=>a+m.flow,0):0;
  return <>
    <header className="finance-heading"><p className="finance-kicker">Min økonomi</p><h1>Scenarioer<span>.</span></h1><p>Prøv økonomiske valg uten å endre budsjettet.</p></header>
    <div className="finance-section-head"><h2>Velg et utgangspunkt</h2><button onClick={()=>edit({type:"scenario"})}>+ Eget scenario</button></div>
    <div className="finance-actions">{templates.slice(0,-1).map(t=><button key={t} onClick={()=>edit({type:"scenario",template:t})}>{t}</button>)}</div>
    <div className="finance-section-head"><h2>Mine scenarioer</h2></div>
    {data.scenarios.length>0 ? <div className="finance-scenario-list" role="group" aria-label="Lagrede scenarioer">
      {data.scenarios.map(s=><button key={s.id} aria-pressed={scenario?.id===s.id} onClick={()=>setSelected(s.id)}>
        <strong>{s.name}</strong><small>Fra {monthName(s.start,true)}</small>
      </button>)}</div> : <p className="finance-muted">Du har ingen lagrede scenarioer ennå.</p>}
    {scenario && alt && <section className="finance-panel"><div className="finance-section-head"><h2>{scenario.name}</h2><button onClick={()=>edit({type:"scenario",id:scenario.id})}><Pencil/> Rediger</button></div>
      {[["Kontantstrøm i startmåneden",base[startIndex].flow,alt[startIndex].flow],
        ["Kontantstrøm i perioden",base.reduce((a,m)=>a+m.flow,0),alt.reduce((a,m)=>a+m.flow,0)],
        ["Saldo ved periodens slutt",base[11].balance,alt[11].balance]].map(([l,a,b])=><div key={String(l)} className="finance-compare"><span>{l}</span><b>{money(Number(a))} → {money(Number(b))}</b><small>Forskjell {money(Number(b)-Number(a))}</small></div>)}
      <div className="finance-row"><span>Gjennomsnittlig endring i kontantstrøm per måned</span><b>{money(Math.round(difference/12))}</b></div>
      <div className="finance-row"><span>Endring i faste forpliktelser ved start</span><b>{money(budgetSummary({...data,plan:simulate(data,scenario)}).commitments-budgetSummary(data).commitments)}</b></div>
      <ComparisonChart base={base} alt={alt}/>
      <div className="finance-actions"><button className="finance-primary" onClick={()=>{if(window.confirm("Bruke scenarioet i grunnbudsjettet? Egne månedsverdier beholdes."))save({...data,plan:simulate(data,scenario)})}}>Bruk i budsjettet</button>
        <button onClick={()=>{if(window.confirm("Slette dette scenarioet?"))save({...data,scenarios:data.scenarios.filter(s=>s.id!==scenario.id)})}}>Slett scenario</button></div>
      <p className="finance-footnote">Sammenligningen viser kontantstrøm og disponibel saldo. Avdrag kan bygge egenkapital. Boligverdi og nettoformue beregnes ikke.</p>
    </section>}
  </>;
}
type DraftAdjustment={id:string;name:string;kind:Kind;value:string;frequency?:"monthly"|"once";end?:string;entryId?:string};
function scenarioDraft(data:Finance,template?:string, original?:Scenario): DraftAdjustment[] {
  if(original)return original.adjustments.map(a=>({id:a.id,name:a.name,kind:a.kind,value:editMoney(a.monthly),frequency:a.frequency,end:a.end,entryId:a.entryId}));
  if(template==="Eie til leie") {
    const housing=data.plan.entries.filter(e=>e.kind==="expense"&&e.category==="Bolig"&&e.frequency!=="once");
    return [...housing.map(e=>({id:uid(),name:e.name,kind:"expense" as Kind,value:editMoney(-e.amount),entryId:e.id})),
      {id:uid(),name:"Husleie",kind:"expense",value:"0"}];
  }
  const preset: Record<string,[string,Kind,string][]> = {
    "Eie til leie":[["Reduser boligkostnader","expense","-0"],["Husleie","expense","0"]],
    "Kjøpe bil":[["Bilutgifter per måned","expense","0"]],
    "Endret lønn":[["Endring i nettolønn","income","0"]],
    "Abonnement":[["Endring i abonnement","expense","0"]],
    "Økt sparing":[["Ekstra sparing","saving","0"]],
    "Permisjon":[["Redusert nettolønn","income","-0"]],
  };
  return (preset[template??""]??[["Ny justering","expense","0"]]).map(([name,kind,value])=>({id:uid(),name,kind,value}));
}
function EditorForm({editor,data,close,save}:{editor:Editor;data:Finance;close:()=>void;save:(f:Finance)=>string|null}) {
  const [error,setError]=useState("");
  const oldEntry=editor.type==="entry"?data.plan.entries.find(e=>e.id===editor.id):undefined;
  const oldGoal=editor.type==="goal"?data.goals.find(g=>g.id===editor.id):undefined;
  const oldHistory=editor.type==="history"?data.history.find(h=>h.id===editor.id):undefined;
  const oldScenario=editor.type==="scenario"?data.scenarios.find(s=>s.id===editor.id):undefined;
  const [adjustments,setAdjustments]=useState(()=>scenarioDraft(data,editor.type==="scenario"?editor.template:undefined,oldScenario));
  const [linked,setLinked]=useState(oldGoal?.entryId??"");
  function commit(next:Finance) {const message=save(next);if(message)setError(message);else close()}
  function remove() {
    if(!window.confirm("Vil du slette denne posten?"))return;
    if(editor.type==="entry" && oldEntry) {
      commit({...data,plan:{...data.plan,entries:data.plan.entries.filter(e=>e.id!==oldEntry.id)},
        goals:data.goals.map(g=>g.entryId===oldEntry.id?{...g,entryId:undefined,monthly:0}:g)});
    } else if(editor.type==="goal")commit({...data,goals:data.goals.filter(g=>g.id!==editor.id)});
    else if(editor.type==="history")commit({...data,history:data.history.filter(h=>h.id!==editor.id)});
    else if(editor.type==="scenario")commit({...data,scenarios:data.scenarios.filter(s=>s.id!==editor.id)});
  }
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setError("");
    const fd=new FormData(e.currentTarget), n=text(fd,"name");
    if(editor.type!=="apply-history" && (!n||n.length>100)){setError("Oppgi et navn på inntil 100 tegn.");return}
    const read=(k:string,signed=false)=>parseMoney(text(fd,k),signed);
    if(editor.type==="category") {
      if(data.categories.some(c=>c.toLocaleLowerCase("nb")===n.toLocaleLowerCase("nb"))){setError("Kategorien finnes allerede.");return}
      commit({...data,categories:[...data.categories,n]});return;
    }
    if(editor.type==="entry") {
      const amount=read("amount"),principal=read("principal"),start=text(fd,"start"),frequency=text(fd,"frequency") as Frequency;
      if(amount===null||principal===null||principal>amount||!validMonth(start)||!Object.hasOwn(freq,frequency)){setError("Kontroller beløp, avdrag og første måned.");return}
      const kind=text(fd,"kind") as Kind, category=text(fd,"category"),variable=fd.get("variable")==="on";
      if(oldEntry && (oldEntry.start!==start||oldEntry.frequency!==frequency) &&
        (Object.keys(oldEntry.changes).length||Object.keys(oldEntry.overrides).length||oldEntry.omitted?.length) &&
        !window.confirm("Endret betalingsplan fjerner tidligere månedsjusteringer for denne posten. Fortsette?"))return;
      const changed=oldEntry && (oldEntry.start!==start||oldEntry.frequency!==frequency);
      const next:Entry={...(oldEntry??entry(n,kind,amount,start,frequency)),name:n,kind,amount,start,frequency,
        category,variable,principal:kind==="expense"?principal:0,
        ...(changed?{changes:{},overrides:{},nameChanges:{},nameOverrides:{},omitted:[]}: {})};
      commit({...data,plan:{...data.plan,entries:oldEntry?data.plan.entries.map(r=>r.id===oldEntry.id?next:r):[...data.plan.entries,next]}});return;
    }
    if(editor.type==="goal") {
      const target=read("target"),saved=read("saved"),monthly=read("monthly"),deadline=text(fd,"deadline");
      if(target===null||target<=0||saved===null||monthly===null){setError("Oppgi gyldige beløp.");return}
      const goal:Goal={id:oldGoal?.id??uid(),name:n,target,saved,monthly:linked?0:monthly,deadline,...(linked?{entryId:linked}:{})};
      commit({...data,goals:oldGoal?data.goals.map(g=>g.id===oldGoal.id?goal:g):[...data.goals,goal]});return;
    }
    if(editor.type==="history") {
      const amount=read("amount"),date=text(fd,"date"),category=text(fd,"category");
      if(amount===null||!date){setError("Oppgi dato og gyldig beløp.");return}
      const item:Observation={id:oldHistory?.id??uid(),name:n,amount,date,category};
      commit({...data,history:oldHistory?data.history.map(h=>h.id===oldHistory.id?item:h):[...data.history,item]});return;
    }
    if(editor.type==="apply-history") {
      const id=text(fd,"entry"),target=data.plan.entries.find(r=>r.id===id);
      if(!target||target.kind!=="expense"||!interval(target.frequency)){setError("Velg en fast utgift.");return}
      const amount=Math.round(editor.average*interval(target.frequency));
      if(target.principal!==undefined&&amount<target.principal){setError("Snittet er lavere enn registrert avdrag. Rediger posten først.");return}
      if(!window.confirm("Oppdatere grunnbeløpet? Egne månedsverdier beholdes."))return;
      commit({...data,plan:{...data.plan,entries:data.plan.entries.map(r=>r.id===id?{...r,amount}:r)}});return;
    }
    if(editor.type==="scenario") {
      const start=text(fd,"start");
      if(!validMonth(start)||start<data.plan.start||start>shiftMonth(data.plan.start,11)){setError("Velg en måned i årsplanen.");return}
      const parsed=adjustments.map(a=>({id:a.id,name:a.name.trim(),kind:a.kind,frequency:a.frequency??"monthly",end:a.end||undefined,entryId:a.entryId||undefined,monthly:parseMoney(a.value,true)}));
      if(parsed.some(a=>!a.name||a.monthly===null||(a.end&&(!validMonth(a.end)||a.end<start)))){setError("Kontroller navn og beløp for alle justeringer.");return}
      const scenario:Scenario={id:oldScenario?.id??uid(),name:n,start,adjustments:parsed.map(a=>({...a,monthly:a.monthly!}))};
      commit({...data,scenarios:oldScenario?data.scenarios.map(s=>s.id===oldScenario.id?scenario:s):[...data.scenarios,scenario]});
    }
  }
  const title=editor.type==="entry"?(oldEntry?"Rediger post":"Ny post"):editor.type==="category"?"Ny kategori":
    editor.type==="goal"?(oldGoal?"Rediger sparemål":"Nytt sparemål"):editor.type==="history"?(oldHistory?"Rediger kostnad":"Registrer kostnad"):
    editor.type==="scenario"?(oldScenario?"Rediger scenario":"Nytt scenario"):"Bruk historisk snitt";
  const nameValue=oldEntry?.name??oldGoal?.name??oldHistory?.name??oldScenario?.name??(editor.type==="scenario"?editor.template??"":"");
  function changeAdjustment(id:string, patch:Partial<DraftAdjustment>){setAdjustments(a=>a.map(r=>r.id===id?{...r,...patch}:r))}
  return <FinanceDialog title={title} close={close}><form className={"finance-form finance-form-"+editor.type} onSubmit={submit}>
    {editor.type!=="apply-history" && field("Navn","name",nameValue,"text",{maxLength:100})}
    {editor.type==="entry" && <>
      {select("Type","kind",Object.entries(kinds),oldEntry?.kind??editor.kind??"expense")}
      {cashField("Beløp per betaling (kr)","amount",oldEntry?.amount??0)}
      {select("Kategori","category",data.categories.map(c=>[c,c]),oldEntry?.category??(data.categories.includes("Annet")?"Annet":data.categories[0]))}
      {select("Frekvens","frequency",Object.entries(freq),oldEntry?.frequency??"monthly")}
      {field("Første betalingsmåned","start",oldEntry?.start??data.plan.start,"month")}
      {cashField("Avdrag inkludert i beløpet (kr)","principal",oldEntry?.principal??0)}
      <label className="finance-check"><input name="variable" type="checkbox" defaultChecked={!!oldEntry?.variable}/> Variabel utgift</label>
      {oldEntry && <p className="finance-footnote">Endringer i grunnbeløpet beholder egne månedsverdier.</p>}
    </>}
    {editor.type==="goal" && <>
      {cashField("Målbeløp (kr)","target",oldGoal?.target??0)}
      {cashField("Registrert spart (kr)","saved",oldGoal?.saved??0)}
      <label className="finance-field">Koble til sparepost<select value={linked} onChange={e=>setLinked(e.target.value)}><option value="">Ingen kobling</option>
        {data.plan.entries.filter(e=>e.kind==="saving"&&e.frequency!=="once").map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select></label>
      {linked?<input type="hidden" name="monthly" value="0"/>:cashField("Planlagt per måned (kun for målet)","monthly",oldGoal?.monthly??0)}
      {field("Frist (valgfritt)","deadline",oldGoal?.deadline??"","date",{required:false})}
    </>}
    {editor.type==="history" && <>
      {field("Dato","date",oldHistory?.date??currentMonth()+"-01","date")}
      {select("Kategori","category",data.categories.map(c=>[c,c]),oldHistory?.category??editor.category??data.categories[0])}
      {cashField("Beløp (kr)","amount",oldHistory?.amount??0)}
    </>}
    {editor.type==="apply-history" && <>
      <p>Bruk {money(editor.average)} per måned som grunnlag for «{editor.category}».</p>
      {select("Budsjettpost","entry",data.plan.entries.filter(r=>r.kind==="expense"&&r.frequency!=="once"&&r.category===editor.category).map(r=>[r.id,r.name]),"")}
      <p className="finance-footnote">Beløpet omregnes til postens betalingsfrekvens.</p>
    </>}
    {editor.type==="scenario" && <>
      {field("Startmåned","start",oldScenario?.start??data.plan.start,"month",{min:data.plan.start,max:shiftMonth(data.plan.start,11)})}
      <p className="finance-footnote">Bruk positive beløp for økning og negative for reduksjon per måned.</p>
      {adjustments.map(a=><div className="finance-adjustment" key={a.id}>
        <label className="finance-field">Beskrivelse<input value={a.name} required maxLength={100} onChange={e=>changeAdjustment(a.id,{name:e.target.value})}/></label>
        <label className="finance-field">Type<select value={a.kind} onChange={e=>changeAdjustment(a.id,{kind:e.target.value as Kind,entryId:undefined})}>{Object.entries(kinds).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
        <label className="finance-field">Endring per betaling (kr)<input inputMode="decimal" value={a.value} required onChange={e=>changeAdjustment(a.id,{value:e.target.value})}/></label>
        <details className="finance-adjustment-options"><summary>Flere innstillinger</summary>
        <label className="finance-field">Knytt til budsjettpost<select value={a.entryId??""} onChange={e=>changeAdjustment(a.id,{entryId:e.target.value||undefined})}><option value="">Ny justering</option>
          {data.plan.entries.filter(r=>r.kind===a.kind&&r.frequency!=="once").map(r=><option key={r.id} value={r.id}>{r.name} · {freq[r.frequency]}</option>)}</select></label>
        <label className="finance-field">Gjentakelse<select value={a.frequency??"monthly"} onChange={e=>changeAdjustment(a.id,{frequency:e.target.value as "monthly"|"once",end:undefined})}><option value="monthly">Månedlig</option><option value="once">Én gang</option></select></label>
        {a.frequency!=="once" && <label className="finance-field">Siste måned (valgfritt)<input type="month" value={a.end??""} onChange={e=>changeAdjustment(a.id,{end:e.target.value})}/></label>}
        </details>
      {adjustments.length>1 && <button type="button" onClick={()=>setAdjustments(rows=>rows.filter(r=>r.id!==a.id))}>Fjern justering</button>}
      </div>)}
      <button type="button" onClick={()=>setAdjustments(rows=>[...rows,{id:uid(),name:"",kind:"expense",value:"0"}])}>+ Legg til justering</button>
    </>}
    {error && <p role="alert" className="finance-error">{error}</p>}
    <div className="finance-actions">
      {((editor.type==="entry"&&oldEntry)||(editor.type==="goal"&&oldGoal)||(editor.type==="history"&&oldHistory)||(editor.type==="scenario"&&oldScenario)) && <button type="button" onClick={remove}>Slett</button>}
      <button type="button" onClick={close}>Avbryt</button><button className="finance-primary" type="submit">Lagre</button>
    </div>
  </form></FinanceDialog>;
}
export default function FinanceWorkspace({section}:{section:Section}) {
  const f=useFinance(),[editor,setEditor]=useState<Editor|null>(null),[error,setError]=useState(""),[selected,setSelected]=useState("");
  if(!f.data)return null;
  const data=f.data;
  function save(next:Finance) {const message=f.save(next);setError(message??"");
    if(!message) {const created=next.scenarios.find(s=>!data.scenarios.some(old=>old.id===s.id));if(created)setSelected(created.id)}
    return message}
  return <div className="finance-content">
    {section==="overview" && <Overview data={data}/>}
    {section==="budget" && <Budget data={data} edit={setEditor} save={save}/>}
    {section==="goals" && <Goals data={data} edit={setEditor}/>}
    {section==="history" && <History data={data} edit={setEditor}/>}
    {section==="scenarios" && <Scenarios data={data} edit={setEditor} save={save} selected={selected} setSelected={setSelected}/>}
    {error && <p role="alert" className="finance-error">{error}</p>}
    {editor && <EditorForm key={JSON.stringify(editor)} editor={editor} data={data} close={()=>setEditor(null)} save={save}/>}
  </div>;
}
