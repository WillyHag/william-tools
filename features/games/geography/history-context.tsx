"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { appendRound, GEO_HISTORY_KEY, parseRounds, validRound, type GeoRound } from "./history";

type HistoryContext = {
  rounds: GeoRound[]; enabled: boolean; ready: boolean; notice: string;
  enable: () => void; remove: () => void; record: (round: GeoRound) => void;
};
const Context=createContext<HistoryContext|null>(null);
export function GeographyHistoryProvider({children}:{children:React.ReactNode}) {
  const [rounds,setRounds]=useState<GeoRound[]>([]);
  const [enabled,setEnabled]=useState(false);
  const [ready,setReady]=useState(false);
  const [notice,setNotice]=useState("");
  const session=useRef<GeoRound[]>([]);
  const saved=useRef<GeoRound[]>([]);
  const consent=useRef(false);
  useEffect(()=>{
    let active=true;
    function load() {
     try {
      const raw=window.localStorage.getItem(GEO_HISTORY_KEY);
      if (raw) {
        const parsed=JSON.parse(raw);
        if (parsed.version===1 && parsed.enabled===true && Array.isArray(parsed.rounds)) {
          saved.current=parseRounds(raw);consent.current=true;
          const persistedIds=new Set(saved.current.map(r=>r.id));
          session.current=[...saved.current,...session.current.filter(r=>!persistedIds.has(r.id))].slice(-50);
          setRounds(session.current);setEnabled(true);
        } else {
          consent.current=false;setEnabled(false);
          setNotice("En ukjent historikkversjon er bevart. Slett den før ny lagring.");
        }
      } else if(consent.current) {
        consent.current=false;saved.current=[];session.current=[];setRounds([]);setEnabled(false);
      }
     } catch { setNotice("Geografihistorikken kunne ikke leses. Spillet fungerer fortsatt i økten."); }
    }
    const sync=(event:StorageEvent)=>{if(event.key===GEO_HISTORY_KEY) {load();if(event.newValue===null) window.dispatchEvent(new Event("geography-history-deleted"));}};
    window.addEventListener("storage",sync);
    queueMicrotask(()=>{if(active){load();setReady(true);}});
    return ()=>{active=false;window.removeEventListener("storage",sync);};
  },[]);
  const record=useCallback((round:GeoRound)=>{
    if (!validRound(round) || session.current.some(r=>r.id===round.id)) return;
    session.current=appendRound(session.current,round);setRounds(session.current);
    if (consent.current) {
      try {
        const raw=window.localStorage.getItem(GEO_HISTORY_KEY);
        const data=raw ? JSON.parse(raw) : null;
        if (!data || data.version!==1 || data.enabled!==true || !Array.isArray(data.rounds)) {
          consent.current=false;setEnabled(false);
          setNotice("Lokal lagring er slått av. Runden beholdes i økten.");return;
        }
        const next=appendRound(parseRounds(raw),round);
        window.localStorage.setItem(GEO_HISTORY_KEY,JSON.stringify({version:1,enabled:true,rounds:next}));
        saved.current=next;
      } catch { setNotice("Kunne ikke lagre runden. Den beholdes i økten."); }
    }
  },[]);
  function enable() {
    try {
      const raw=window.localStorage.getItem(GEO_HISTORY_KEY);
      if (raw) {
        const data=JSON.parse(raw);
        if (data.version!==1 || data.enabled!==true || !Array.isArray(data.rounds)) { setNotice("Slett den eksisterende kopien før du aktiverer lagring.");return; }
        saved.current=parseRounds(raw);
      }
      window.localStorage.setItem(GEO_HISTORY_KEY,JSON.stringify({version:1,enabled:true,rounds:saved.current}));
      consent.current=true;setEnabled(true);setNotice("Nye geografirunder lagres på denne enheten.");
    } catch { setNotice("Kunne ikke aktivere lokal lagring."); }
  }
  function remove() {
    try {
      window.localStorage.removeItem(GEO_HISTORY_KEY);
      window.dispatchEvent(new Event("geography-history-deleted"));
      consent.current=false;saved.current=[];session.current=[];setRounds([]);setEnabled(false);
      setNotice("Detaljert geografihistorikk er slettet. Andre spill er uendret.");
    } catch { setNotice("Kunne ikke slette den lokale kopien."); }
  }
  return <Context.Provider value={{rounds,enabled,ready,notice,enable,remove,record}}>{children}</Context.Provider>;
}
export function useGeographyHistory() {
  const value=useContext(Context);
  if (!value) throw new Error("Geografihistorikken mangler.");
  return value;
}
