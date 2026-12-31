"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import type {Player} from "../types";
import {CONSENT_KEY} from "../storage/player-storage";
import {applyEvent,emptyLedger,migrate,type Event,type Ledger,type Outcome} from "./balance";
import {LEDGER_KEY,parseLedger} from "./ledger-storage";

export function useProgression(player:Player,persistent:boolean,ready:boolean) {
  const [ledger,setLedger]=useState<Ledger>(emptyLedger);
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
    if(!persistent){queueMicrotask(()=>{if(active)setLoaded(true);});return ()=>{active=false;};}
    queueMicrotask(()=>{if(active)setLoaded(false);});
    const initialize=()=>{
      if(!active||localStorage.getItem(CONSENT_KEY)!=="yes")return;
      const raw=localStorage.getItem(LEDGER_KEY),stored=raw===null?null:parseLedger(raw);
      if(raw!==null&&!stored){blocked.current=true;setNotice("Ukjent progresjonsdata er bevart. Spill fungerer i økten. Slett lokal kopi for å starte på nytt.");return;}
      const base=stored??current.current;
      if(raw===null)localStorage.setItem(LEDGER_KEY,JSON.stringify(base));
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
      if(e.key!==LEDGER_KEY||!enabled.current||!e.newValue)return;
      const parsed=parseLedger(e.newValue);
      if(parsed&&!blocked.current)update(replay(parsed));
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
      localStorage.setItem(LEDGER_KEY,JSON.stringify(next));
      pending.current=pending.current.filter(p=>p!==item);
      update(replay(next));
    }).catch(()=>{
      blocked.current=true;pending.current=pending.current.filter(p=>p!==item);
      setNotice("Kunne ikke lagre progresjon sikkert. Øktens fremdrift beholdes til siden lukkes.");
    });
    return outcome;
  },[update,replay]);
  const reset=useCallback(()=>{pending.current=[];blocked.current=false;update(emptyLedger());},[update]);
  return {ledger,award,loaded,notice,reset};
}
