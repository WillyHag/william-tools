"use client";
import {createContext,useCallback,useContext,useEffect,useRef,useState} from "react";
import {applyMastery,emptyMastery,MASTERY_KEY,parseMastery,roundEvents,type Mastery,type MasteryEvent} from "./mastery";
import type {GeoRound} from "./history";
import {useGeographyHistory} from "./history-context";

type State={model:Mastery;enabled:boolean;ready:boolean;notice:string;
  record:(events:MasteryEvent[])=>void;recordRound:(round:GeoRound)=>void;
  enable:(importHistory:boolean)=>void;remove:()=>void};
const Context=createContext<State|null>(null);
export function GeographyMasteryProvider({children}:{children:React.ReactNode}) {
  const {rounds,enabled:historyEnabled}=useGeographyHistory();
  const [model,setModel]=useState<Mastery>(emptyMastery);
  const [enabled,setEnabled]=useState(false);
  const [ready,setReady]=useState(false);
  const [notice,setNotice]=useState("");
  const current=useRef(model),consent=useRef(false),pending=useRef<MasteryEvent[]>([]);
  const overflow=useRef(false);
  const update=useCallback((m:Mastery)=>{current.current=m;setModel(m);},[]);
  // Web Locks serializes read/modify/write across tabs where supported.
  const locked=useCallback((action:()=>void)=>{
    if(navigator.locks) void navigator.locks.request(MASTERY_KEY,action).catch(()=>setNotice("Lagringen kunne ikke oppdateres. Mestring beholdes i økten."));
    else action();
  },[]);
  useEffect(()=>{
    function load(){
      try{
        const raw=localStorage.getItem(MASTERY_KEY);
        if(raw===null){
          if(consent.current){consent.current=false;setEnabled(false);update(emptyMastery());pending.current=[];overflow.current=false;}
          return;
        }
        const parsed=parseMastery(raw);
        if(!parsed){consent.current=false;setEnabled(false);setNotice("Ukjent mestringslagring er bevart. Slett den før ny lagring.");return;}
        consent.current=true;setEnabled(true);update(parsed);
      }catch{setNotice("Lokal lagring er utilgjengelig. Mestring fungerer i økten.");}
    }
    const sync=(e:StorageEvent)=>{if(e.key===MASTERY_KEY||e.key===null)load();};
    // Deleting detailed history also deletes mastery derived from that history.
    const historyDeleted=()=>remove();
    window.addEventListener("storage",sync);
    window.addEventListener("geography-history-deleted",historyDeleted);
    queueMicrotask(()=>{load();setReady(true);});
    return ()=>{window.removeEventListener("storage",sync);window.removeEventListener("geography-history-deleted",historyDeleted);};
    // remove uses stable refs and the stable lock helper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[update]);
  function remove(){
    locked(()=>{
      try{
        localStorage.removeItem(MASTERY_KEY);
        consent.current=false;setEnabled(false);update(emptyMastery());pending.current=[];overflow.current=false;
        setNotice("Mestring er slettet og lokal lagring er slått av.");
      }catch{setNotice("Kunne ikke slette mestringslagringen.");}
    });
  }
  const record=useCallback((events:MasteryEvent[])=>{
    if(!events.length)return;
    const next=events.reduce(applyMastery,current.current);
    update(next);
    if(!consent.current){
      pending.current.push(...events);
      if(pending.current.length>1024){pending.current=pending.current.slice(-1024);overflow.current=true;}
      return;
    }
    locked(()=>{
      try{
        const raw=localStorage.getItem(MASTERY_KEY),stored=parseMastery(raw);
        if(!consent.current||!stored){consent.current=false;setEnabled(false);setNotice("Lokal mestringslagring er slått av eller utilgjengelig.");return;}
        const merged=events.reduce(applyMastery,stored);
        localStorage.setItem(MASTERY_KEY,JSON.stringify(merged));
        // Preserve later local events queued while this write was waiting.
        update(events.reduce(applyMastery,current.current).events.length?mergePending(merged,current.current):merged);
      }catch{setNotice("Kunne ikke lagre mestring. Resultatet beholdes i økten.");}
    });
  },[locked,update]);
  function enable(importHistory:boolean){
    locked(()=>{
      try{
        const raw=localStorage.getItem(MASTERY_KEY),stored=parseMastery(raw);
        if(raw!==null&&!stored){setNotice("Slett ukjent mestringslagring før du aktiverer den.");return;}
        if(importHistory&&overflow.current){setNotice("Økten er for lang til sikker import. Aktiver uten import eller last siden på nytt.");return;}
        const events=importHistory?[...(historyEnabled?rounds.flatMap(roundEvents):[]),...pending.current].sort((a,b)=>a.day.localeCompare(b.day)):[];
        const next=stored?mergePending(stored,current.current):importHistory?events.reduce(applyMastery,emptyMastery()):current.current;
        localStorage.setItem(MASTERY_KEY,JSON.stringify(next));
        consent.current=true;setEnabled(true);update(next);pending.current=[];overflow.current=false;
        setNotice("Mestring lagres lokalt på denne enheten.");
      }catch{setNotice("Kunne ikke aktivere mestringslagring.");}
    });
  }
  return <Context.Provider value={{model,enabled,ready,notice,record,recordRound:r=>record(roundEvents(r)),enable,remove}}>{children}</Context.Provider>;
}
// Keep the live session as well as the last persisted write. For equal or
// overlapping histories the live aggregate already includes the current tab.
function mergePending(stored:ReturnType<typeof emptyMastery>,live:ReturnType<typeof emptyMastery>){
  const result={...stored,countries:{...stored.countries},events:[...new Set([...stored.events,...live.events])].slice(-256)};
  for(const [id,skills] of Object.entries(live.countries)){
    const combined={...result.countries[id]};
    for(const [skill,e] of Object.entries(skills)){
      const key=skill as keyof typeof combined;
      const old=combined[key];
      if(!old||e.n>old.n || (e.n===old.n&&e.recent.at(-1)!.day>=old.recent.at(-1)!.day))combined[key]=e;
    }
    result.countries[id]=combined;
  }
  return result;
}
export function useGeographyMastery(){
  const value=useContext(Context);
  if(!value)throw new Error("Geografimestring mangler.");
  return value;
}
