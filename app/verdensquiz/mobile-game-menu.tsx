"use client";
import {useLayoutEffect,useRef} from "react";
import {continents,isInContinent,type Country} from "../lib/countries";
import type {MobileMapCommand} from "./mobile-map";

export function MobileGameMenu({active,found,timeLabel,confirm,setConfirm,onResume,onEnd,onRestart,onMap,
  language,onLanguage,settingsHref}:{active:Country[];found:ReadonlySet<string>;
  timeLabel:string;confirm:boolean;setConfirm:(v:boolean)=>void;onResume:()=>void;onEnd:()=>void;onRestart:()=>void;
  onMap:(command:MobileMapCommand)=>void;language:"no"|"en";onLanguage:(v:"no"|"en")=>void;settingsHref?:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const element=dialog.current;
    if(!element)return;
    element.showModal();
    return ()=>{if(element.open)element.close();};
  },[]);
  return <dialog ref={dialog} className="geo-mobile-dialog" aria-labelledby="geo-menu-title"
    onCancel={e=>{e.preventDefault();onResume();}}>
    <h2 id="geo-menu-title">Runden er pauset</h2>
    <p className="text-sm">Tid igjen · {timeLabel}</p>
    <button type="button" className="geo-menu-primary" onClick={onResume}>Fortsett runden</button>
    <details open>
      <summary>Fremgang per verdensdel</summary>
      <dl className="geo-menu-counts">{continents.slice(1).map(continent=>{
        const group=active.filter(c=>isInContinent(c,continent.id));
        const count=group.filter(c=>found.has(c.id)).length;
        return group.length>0&&<div key={continent.id}><dt>{continent.norwegian}</dt><dd>{count}/{group.length}</dd></div>;
      })}</dl>
    </details>
    <details className="geo-menu-secondary">
      <summary>Innstillinger og tilgjengelighet</summary>
      <div className="geo-menu-language">
        <label>Landnavn <select value={language} onChange={e=>onLanguage(e.target.value as "no"|"en")}>
          <option value="no">Norsk</option><option value="en">English</option>
        </select></label>
        {settingsHref&&<a href={settingsHref}>Innstillinger i Min profil</a>}
      </div>
      <p>Alternativ kartnavigasjon</p>
      <div className="geo-menu-map">
        {([["zoom-in","Zoom inn"],["zoom-out","Zoom ut"],["north","Nord"],["south","Sør"],["west","Vest"],["east","Øst"]] as const)
          .map(([command,label])=><button type="button" key={command} onClick={()=>onMap(command)}>{label}</button>)}
      </div>
      <p>Velg en handling for å fortsette på kartet.</p>
    </details>
    {confirm?<div className="geo-menu-confirm" role="group" aria-label="Bekreft avslutning">
      <p>Avslutte denne runden?</p>
      <button type="button" onClick={onEnd}>Ja, avslutt runden</button>
      <button type="button" onClick={()=>setConfirm(false)}>Avbryt</button>
    </div>:<div className="geo-menu-actions">
      <button type="button" onClick={onRestart}>Start på nytt</button>
      <button type="button" onClick={()=>setConfirm(true)}>Avslutt runden</button>
    </div>}
  </dialog>;
}
