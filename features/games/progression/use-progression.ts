"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {Player} from "../types";
import {CONSENT_KEY} from "../storage/player-storage";
import {applyEvent,emptyLedger,migrate,type Event,type Ledger,type Outcome} from "./balance";
import {DAILY_CONSENT_KEY,forStorage,LEDGER_KEY,parseLedger} from "./ledger-storage";

export function useProgression(player:Player,persistent:boolean,ready:boolean) {
  const [ledger,setLedger]=useState<Ledger>(emptyLedger);
  const [dailyPersistent,setDailyPersistent]=useState(false);
  const [loaded,setLoaded]=useState(false),[notice,setNotice]=useState("");
  const current=useRef(ledger),initialized=useRef(false),enabled=useRef(false),blocked=useRef(false);
  const pending=useRef<{event:Event}[]>([]);
  const update=useCallback((l:Ledger)=>{current.current=l;setLedger(l);},[]);
  const replay=useCallback((base:Ledger)=>pending.current.reduce((l,p)=>applyEvent(l,p.event).ledger,base),[]);
  useEffect(()=>{
    if(!ready)return;
    let active=true;
    enabled.current=persistent;
    if(!initialized.current){update(migrate(player.results));initialized.current=true;}
    if(!persistent){queueMicrotask(()=>{if(active){setLoaded(true);setDailyPersistent(false);}});return ()=>{active=false;};}
    queueMicrotask(()=>{if(active)setLoaded(false);});
    const initialize=()=>{
      if(!active||localStorage.getItem(CONSENT_KEY)!=="yes")return;
      const raw=localStorage.getItem(LEDGER_KEY),stored=raw===null?null:parseLedger(raw);
      if(raw!==null&&!stored){blocked.current=true;setNotice("Ukjent progresjonsdata er bevart. Spill fungerer i økten. Slett lokal kopi for å starte på nytt.");return;}
      const includeDaily=localStorage.getItem(DAILY_CONSENT_KEY)==="yes";
      setDailyPersistent(includeDaily);
      const base=stored??current.current;
      if(raw===null)localStorage.setItem(LEDGER_KEY,JSON.stringify(forStorage(base,includeDaily)));
      blocked.current=false;update(replay(base));
    };
    if(!navigator.locks){blocked.current=true;queueMicrotask(()=>{if(active){setNotice("Sikker lagring mellom faner støttes ikke. Progresjon beholdes i økten.");setLoaded(true);}});return ()=>{active=false;};}
    void navigator.locks.request(LEDGER_KEY,initialize).catch(()=>{
      blocked.current=true;setNotice("Lokal progresjon kunne ikke leses. Fremdriften beholdes i økten.");
    }).finally(()=>{if(active)setLoaded(true);});
    return ()=>{active=false;};
    // Player changes after initialization do not trigger another migration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[ready,persistent,update,replay]);
  useEffect(()=>{
    function sync(e:StorageEvent){
      if(e.key===DAILY_CONSENT_KEY){setDailyPersistent(e.newValue==="yes"&&enabled.current);return;}
      if(e.key!==LEDGER_KEY||!enabled.current||!e.newValue)return;
      const parsed=parseLedger(e.newValue);
      if(parsed&&!blocked.current){
        const next=replay(parsed);
        if(!parsed.dailyHistory&&localStorage.getItem(DAILY_CONSENT_KEY)!=="yes")next.dailyHistory=current.current.dailyHistory;
        update(next);
      }
      else if(!parsed){blocked.current=true;setNotice("Ukjente progresjonsdata er bevart.");}
    }
    window.addEventListener("storage",sync);return ()=>window.removeEventListener("storage",sync);
  },[update,replay]);
  const award=useCallback((event:Event):Outcome=>{
    const outcome=applyEvent(current.current,event);
    update(outcome.ledger);
    if(!enabled.current||blocked.current)return outcome;
    const item={event};pending.current.push(item);
    if(!navigator.locks){pending.current=pending.current.filter(p=>p!==item);return outcome;}
    void navigator.locks.request(LEDGER_KEY,()=>{
      if(!enabled.current||localStorage.getItem(CONSENT_KEY)!=="yes"){pending.current=pending.current.filter(p=>p!==item);return;}
      const raw=localStorage.getItem(LEDGER_KEY),base=raw===null?null:parseLedger(raw);
      if(!base)throw new Error("Progresjonslageret mangler eller er ukjent.");
      const next=applyEvent(base,event).ledger;
      const includeDaily=localStorage.getItem(DAILY_CONSENT_KEY)==="yes";
      localStorage.setItem(LEDGER_KEY,JSON.stringify(forStorage(next,includeDaily)));
      pending.current=pending.current.filter(p=>p!==item);
      const visible=replay(next);
      if(!includeDaily)visible.dailyHistory=current.current.dailyHistory;
      update(visible);
    }).catch(()=>{
      blocked.current=true;pending.current=pending.current.filter(p=>p!==item);
      setNotice("Kunne ikke lagre progresjon sikkert. Øktens fremdrift beholdes til siden lukkes.");
    });
    return outcome;
  },[update,replay]);
  const setDailyStorage=useCallback(async (on:boolean)=>{
    if(!enabled.current||!navigator.locks)return;
    try {
      if(!on)localStorage.removeItem(DAILY_CONSENT_KEY);
      await navigator.locks.request(LEDGER_KEY,()=>{
        if(localStorage.getItem(CONSENT_KEY)!=="yes")return;
        const raw=localStorage.getItem(LEDGER_KEY),base=raw===null?null:parseLedger(raw);
        if(!base)throw new Error("Ukjent progresjonslager");
        if(on){
          const next={...base,dailyHistory:base.dailyHistory??current.current.dailyHistory};
          localStorage.setItem(DAILY_CONSENT_KEY,"yes");
          try{localStorage.setItem(LEDGER_KEY,JSON.stringify(next));}
          catch(e){localStorage.removeItem(DAILY_CONSENT_KEY);throw e;}
        }else localStorage.setItem(LEDGER_KEY,JSON.stringify(forStorage(base,false)));
        setDailyPersistent(on);
      });
    }catch{setNotice("Kunne ikke endre lagring av dagskalenderen sikkert. Kontroller lokal lagring.");}
  },[]);
  const reset=useCallback(()=>{pending.current=[];blocked.current=false;update(emptyLedger());},[update]);
  return {ledger,award,loaded,notice,reset,dailyPersistent,setDailyStorage};
}
