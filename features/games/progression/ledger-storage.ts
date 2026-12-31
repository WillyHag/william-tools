import {validDailyHistory} from "./daily-history";
import { countries } from "../../../app/lib/countries";
import { emptyLedger, medals, numericCount, rulesVersion, type Ledger } from "./balance";
export const DAILY_CONSENT_KEY="polymath:daily-history-consent:v1";
export function forStorage(l:Ledger,includeDaily:boolean):Ledger {
  if(includeDaily)return l;
  const copy={...l};delete copy.dailyHistory;return copy;
}
export const LEDGER_KEY="polymath:progression:v2";
const ids=new Set(countries.map(c=>c.id));
const day=(s:unknown):s is string=>typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const integer=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
export function parseLedger(raw:string):Ledger|null {
  try {
    const v=JSON.parse(raw) as Ledger;
    if(!v||v.version!==2||v.rules!==rulesVersion||!v.xp||!integer(v.xp.numerix)||!integer(v.xp["land-for-land"])||
      !v.numeric||typeof v.numeric!=="object"||Array.isArray(v.numeric)||Object.keys(v.numeric).length>10000||
      !Object.entries(v.numeric).every(([id,x])=>id.startsWith("numerix:practice:")&&id.length<=120&&[10,20,35,50].includes(x))||
      !v.numericDaily||typeof v.numericDaily!=="object"||Array.isArray(v.numericDaily)||
      Object.keys(v.numericDaily).length>20000||!Object.entries(v.numericDaily).every(([key,bits])=>
        /^v[12]:\d{4}$/.test(key)&&typeof bits==="string"&&/^[0-9a-f]{96}$/.test(bits))||
      !(v.day===""||day(v.day))||!Array.isArray(v.countries)||v.countries.length>ids.size*3||
      !v.countries.every(k=>typeof k==="string"&&k.split(":").length===2&&["recall","name","locate"].includes(k.split(":")[0])&&ids.has(k.split(":")[1]))||
      ![0,10,20,25,50].includes(v.scopeBonus)||!Array.isArray(v.daily)||v.daily.length>2||
      !v.daily.every(g=>g==="numerix"||g==="land-for-land")||!Array.isArray(v.days)||v.days.length>7||
      !v.days.every(day)||new Set(v.days).size!==v.days.length||!Array.isArray(v.geoRecordsSeen)||v.geoRecordsSeen.length>512||
      !v.geoRecordsSeen.every(id=>typeof id==="string"&&id.startsWith("geo:")&&id.length<=100)||!v.unlocked||typeof v.unlocked!=="object"||
      !Object.entries(v.unlocked).every(([id,d])=>medals.some(m=>m.id===id)&&day(d))||
      !v.records||typeof v.records!=="object"||Object.keys(v.records).length>30||
      !Object.entries(v.records).every(([k,r])=>(/^numerix:(daily|practice):(easy|medium|hard|expert):v[12]$/.test(k)||
        /^geo:(World|Africa|Asia|Europe|North America|South America|Oceania):(text|map):v1$/.test(k))&&
        r&&integer(r.count)&&r.count>0&&r.count<=6&&Number.isFinite(r.best)&&r.best>0))return null;
    if(v.dailyHistory!==undefined&&!validDailyHistory(v.dailyHistory,medals.map(m=>m.id)))return null;
    const base=Object.values(v.numeric).reduce((a,b)=>a+b,0)+10*(numericCount(v)-Object.keys(v.numeric).length);
    const dailyCount=numericCount(v)-Object.keys(v.numeric).length;
    const bonus=v.xp.numerix-base;
    if(bonus<0||bonus%5!==0||bonus>dailyCount*5)return null;
    return v;
  }catch{return null;}
}
export function clearLedger(store:Pick<Storage,"removeItem">):boolean {
  try{store.removeItem(LEDGER_KEY);return true;}catch{return false;}
}
export { emptyLedger };
