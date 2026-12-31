"use client";
import {useState} from "react";
import {ProgressionCelebration} from "./progression-celebration";
import {emptyLedger, type Outcome} from "../progression/balance";
// Legacy demonstration component uses the same manually dismissed presentation.
export function LevelCelebration({from,to,scope="player"}:{from:number;to:number;scope?:"game"|"player"}) {
  const [visible,setVisible]=useState(true);
  const before=scope==="player"?(from-1)*100:0;
  const outcome:Outcome={ledger:emptyLedger(),xp:0,bonus:0,game:"numerix",unlocked:[],
    before,after:scope==="player"?Math.max(before+100,(to-1)*100):0,
    gameBefore:scope==="game"?0:0,gameAfter:scope==="game"?Math.max(75,(to-1)*75):0};
  return visible?<ProgressionCelebration outcome={outcome} onDismiss={()=>setVisible(false)}/>:null;
}
