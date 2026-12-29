"use client";
import { useState, type FormEvent } from "react";
import { amountAt, editMoney, money, monthName, nameAt, parseMoney, scheduled, shiftMonth, uid, validMonth, type Entry, type Kind } from "../aarsplan/annual-core";
import { currentMonth, type Adjustment, type Finance, type Scenario } from "./finance-core";

const kindLabels: Record<Kind,string> = { income:"Inntekt", expense:"Utgift", saving:"Sparing" };
const frequencyLabels: Record<Entry["frequency"],string> = {
  monthly:"månedlig", quarterly:"kvartalsvis", semiannual:"halvårlig", annual:"årlig", once:"én gang"
};
type Draft = Omit<Adjustment,"monthly"> & { value:string; legacy?:boolean };
const housing = (e:Entry) => e.kind==="expense" && (
  e.category==="Bolig" || /boliglån|huslån|boligforsikring|strøm|renovasjon|kommunale avgifter|eiendomsskatt|felleskostnader/i.test(e.name)
);
function linkedDraft(e:Entry, action:"remove"|"set", start:string):Draft {
  const value=scheduled(e,start)&&!e.omitted?.includes(start)?amountAt(e,start):e.amount;
  return {id:uid(),name:e.name,kind:e.kind,entryId:e.id,action,value:editMoney(value),frequency:"monthly"};
}
function initial(data:Finance, template:string|undefined, old:Scenario|undefined, start:string):Draft[] {
  if (old) return old.adjustments.map(({monthly,...a})=>({...a,value:editMoney(monthly),legacy:!a.action}));
  if (template==="Eie til leie") return [
    ...data.plan.entries.filter(e=>housing(e)&&e.frequency!=="once").map(e=>linkedDraft(e,"remove",start)),
    {id:uid(),name:"Husleie",kind:"expense",value:"",frequency:"monthly"}
  ];
  if (template==="Endret lønn" || template==="Permisjon") {
    const income=data.plan.entries.find(e=>e.kind==="income"&&e.frequency!=="once");
    if (income) return [{...linkedDraft(income,"set",start),value:""}];
  }
  const presets:Record<string,[string,Kind]> = {
    "Kjøpe bil":["Bilutgifter","expense"], "Endret lønn":["Ny inntekt","income"],
    "Abonnement":["Nytt abonnement","expense"], "Økt sparing":["Ekstra sparing","saving"],
    "Permisjon":["Endret nettolønn","income"]
  };
  const preset=template?presets[template]:undefined;
  return preset?[{id:uid(),name:preset[0],kind:preset[1],value:"",frequency:"monthly"}]:[];
}
function clampStart(data:Finance) {
  const start=currentMonth(), first=data.plan.start, last=shiftMonth(first,11);
  return start<first?first:start>last?last:start;
}
export function ScenarioEditor({data,template,id,close,save}:{data:Finance;template?:string;id?:string;close:()=>void;save:(f:Finance)=>string|null}) {
  const old=data.scenarios.find(s=>s.id===id);
  const [name,setName]=useState(old?.name??template??"");
  const [start,setStart]=useState(old?.start??clampStart(data));
  const [drafts,setDrafts]=useState<Draft[]>(()=>initial(data,template,old,old?.start??clampStart(data)));
  const [filter,setFilter]=useState<Kind>("expense");
  const [search,setSearch]=useState("");
  const [error,setError]=useState("");
  const entries=data.plan.entries.filter(e=>e.kind===filter && nameAt(e,validMonth(start)?start:data.plan.start).toLocaleLowerCase("nb").includes(search.toLocaleLowerCase("nb")));
  function patch(key:string, changes:Partial<Draft>) { setDrafts(rows=>rows.map(r=>r.id===key?{...r,...changes}:r)); }
  function addLinked(e:Entry,action:"remove"|"set") {
    const d=linkedDraft(e,action,validMonth(start)?start:data.plan.start);
    setDrafts(rows=>[...rows,d]);
  }
  function addCustom() {
    setDrafts(rows=>[...rows,{id:uid(),name:"",kind:"expense",value:"",frequency:"monthly"}]);
  }
  function submit(event:FormEvent) {
    event.preventDefault(); setError("");
    if (!name.trim() || !validMonth(start) || start<data.plan.start || start>shiftMonth(data.plan.start,11)) {
      setError("Oppgi navn og en startmåned i årsplanen.");return;
    }
    if (!drafts.length) {setError("Legg til minst én endring.");return;}
    const adjustments:Adjustment[]=[];
    for (const d of drafts) {
      const value=d.action==="remove"?0:parseMoney(d.value,!!d.legacy);
      if (!d.name.trim() || value===null || (d.end && (!validMonth(d.end)||d.end<start))) {
        setError("Kontroller navn, beløp og siste måned for alle endringer.");return;
      }
      adjustments.push({id:d.id,name:d.name.trim(),kind:d.kind,monthly:value,
        ...(d.entryId?{entryId:d.entryId}:{}),...(d.action?{action:d.action}:{}),
        frequency:d.frequency??"monthly",...(d.end&&d.frequency!=="once"?{end:d.end}:{})});
    }
    const scenario:Scenario={id:old?.id??uid(),name:name.trim(),start,adjustments};
    const message=save({...data,scenarios:old?data.scenarios.map(s=>s.id===old.id?scenario:s):[...data.scenarios,scenario]});
    if (message) setError(message); else close();
  }
  return <section className="finance-scenario-editor">
    <header className="finance-heading"><p className="finance-kicker">Scenarioer</p>
      <h1>{old?"Rediger scenario":"Nytt scenario"}<span>.</span></h1>
      <p>Velg poster fra grunnbudsjettet og bestem hva som skal endres fra startmåneden.</p></header>
    <form onSubmit={submit}>
      <div className="finance-fields">
        <label className="finance-field">Scenarionavn<input value={name} required maxLength={100} onChange={e=>setName(e.target.value)}/></label>
        <label className="finance-field">Startmåned<input type="month" required value={start} min={data.plan.start} max={shiftMonth(data.plan.start,11)} onChange={e=>setStart(e.target.value)}/></label>
      </div>
      <section className="finance-panel">
        <h2>Poster i grunnbudsjettet</h2>
        <p className="finance-muted">Velg en post for å fjerne den eller sette et nytt beløp i scenarioet. Grunnbudsjettet beholdes.</p>
        <div className="finance-fields">
          <label className="finance-field">Vis poster<select value={filter} onChange={e=>setFilter(e.target.value as Kind)}>
            {Object.entries(kindLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
          <label className="finance-field">Søk etter post<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Søk i navn"/></label>
        </div>
        <div className="finance-baseline-list">
          {!entries.length && <p className="finance-muted">Ingen poster å vise.</p>}
          {entries.map(e=>{
            const month=validMonth(start)?start:data.plan.start;
            const selected=drafts.some(d=>d.entryId===e.id);
            const due=scheduled(e,month)&&!e.omitted?.includes(month);
            return <div className="finance-baseline-row" key={e.id}>
              <div><strong>{nameAt(e,month)}</strong><small>{e.category??kindLabels[e.kind]} · {money(due?amountAt(e,month):e.amount)} {due?"":"grunnbeløp"} · {frequencyLabels[e.frequency]}</small>
                {!due && <small>Ingen betaling i {monthName(month,true)}</small>}</div>
              {selected?<span className="finance-muted">Valgt</span>:<div className="finance-actions">
                <button type="button" onClick={()=>addLinked(e,"remove")}>Fjern i scenario</button>
                <button type="button" onClick={()=>addLinked(e,"set")}>Endre beløp</button>
              </div>}
            </div>;
          })}
        </div>
      </section>
      <section className="finance-panel">
        <h2>Endringer i scenarioet</h2>
        {!drafts.length && <p className="finance-muted">Ingen endringer valgt ennå.</p>}
        {drafts.map(d=>{
          const source=data.plan.entries.find(e=>e.id===d.entryId);
          return <div className="finance-draft" key={d.id}>
            <div className="finance-section-head"><strong>{source?.name??"Ny post"}</strong>
              <button type="button" onClick={()=>setDrafts(rows=>rows.filter(r=>r.id!==d.id))}>Angre valg</button></div>
            {source && d.action && <label className="finance-field">Handling<select value={d.action} onChange={e=>{
              const month=validMonth(start)?start:data.plan.start;
              patch(d.id,{action:e.target.value as "remove"|"set",value:editMoney(scheduled(source,month)?amountAt(source,month):source.amount)});
            }}>
              <option value="remove">Fjern denne posten</option><option value="set">Sett nytt beløp</option></select></label>}
            {source && <p className="finance-muted">Grunnbeløp {money(source.amount)} · {frequencyLabels[source.frequency]}</p>}
            {!d.action && <div className="finance-fields">
              <label className="finance-field">Beskrivelse<input required maxLength={100} value={d.name} onChange={e=>patch(d.id,{name:e.target.value})}/></label>
              {!d.entryId && <label className="finance-field">Type<select value={d.kind} onChange={e=>patch(d.id,{kind:e.target.value as Kind})}>
                {Object.entries(kindLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}
            </div>}
            {d.action!=="remove" && <label className="finance-field">{d.action==="set"?"Nytt beløp per betaling (kr)":d.entryId?"Endring per betaling (kr)":"Beløp (kr)"}
              <input required inputMode="decimal" value={d.value} onChange={e=>patch(d.id,{value:e.target.value})}/></label>}
            {!d.action && <label className="finance-field">Gjentakelse<select value={d.frequency??"monthly"} onChange={e=>patch(d.id,{frequency:e.target.value as "monthly"|"once",end:undefined})}>
              <option value="monthly">Månedlig</option><option value="once">Én gang</option></select></label>}
            {d.frequency!=="once" && <label className="finance-field">Siste måned (valgfritt)
              <input type="month" min={start} max={shiftMonth(data.plan.start,11)} value={d.end??""} onChange={e=>patch(d.id,{end:e.target.value})}/></label>}
          </div>;
        })}
        <button type="button" onClick={addCustom}>+ Legg til ny post</button>
      </section>
      {error && <p role="alert" className="finance-error">{error}</p>}
      <div className="finance-actions"><button type="button" onClick={close}>Avbryt</button>
        <button className="finance-primary" type="submit">Lagre scenario</button></div>
    </form>
  </section>;
}
