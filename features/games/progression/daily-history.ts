import type { GameId } from "../config/registry";
import type { MedalId } from "./balance";

const DAY=86_400_000;
export const HISTORY_LIMIT=400;
export const validUtcDay=(s:unknown):s is string=>typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function shiftDay(day:string,n:number) {
  if(!validUtcDay(day)||!Number.isInteger(n))throw new Error("Ugyldig UTC-dato");
  return new Date(Date.parse(day)+n*DAY).toISOString().slice(0,10);
}
export function monthCells(day:string) {
  const first=day.slice(0,7)+"-01";
  const offset=(new Date(first+"T00:00:00Z").getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>shiftDay(first,i-offset));
}
export function shiftMonth(day:string,n:number) {
  const d=new Date(day.slice(0,7)+"-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth()+n);
  return d.toISOString().slice(0,10);
}
export type DailyResult={qualified:boolean;assisted:boolean;durationMs:number;correct?:number;total?:number;
  xp:number;medals:MedalId[];level?:number;record?:boolean};
export type DailyHistory={version:1;days:Record<string,Partial<Record<GameId,DailyResult>>>;
  streak:{last:string;current:number;best:number;total:number}};
export const emptyDaily=():DailyHistory=>({version:1,days:{},streak:{last:"",current:0,best:0,total:0}});
export function streakAt(h:DailyHistory|undefined,day:string) {
  const s=h?.streak??emptyDaily().streak;
  return {...s,current:s.last===day||s.last===shiftDay(day,-1)?s.current:0};
}
export function addDaily(h:DailyHistory|undefined,day:string,game:GameId,result:DailyResult):DailyHistory {
  const next=structuredClone(h??emptyDaily());
  if(!validUtcDay(day))return next;
  const entry=next.days[day]??{};
  if(entry[game]?.qualified||entry[game]&&!result.qualified)return next;
  const wasActive=Object.values(entry).some(r=>r.qualified);
  next.days[day]={...entry,[game]:result};
  if(result.qualified&&!wasActive&&(!next.streak.last||day>next.streak.last)){
    const current=next.streak.last===shiftDay(day,-1)?next.streak.current+1:1;
    next.streak={last:day,current,best:Math.max(next.streak.best,current),total:next.streak.total+1};
  }
  const keys=Object.keys(next.days).sort();
  for(const key of keys.slice(0,Math.max(0,keys.length-HISTORY_LIMIT)))delete next.days[key];
  return next;
}
export function validDailyHistory(h:unknown,medalIds:readonly string[]):h is DailyHistory {
  if(!h||typeof h!=="object")return false;
  const v=h as DailyHistory,integer=(n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
  if(v.version!==1||!v.days||typeof v.days!=="object"||Array.isArray(v.days)||Object.keys(v.days).length>HISTORY_LIMIT||
    !v.streak||!(v.streak.last===""||validUtcDay(v.streak.last))||
    ![v.streak.current,v.streak.best,v.streak.total].every(integer)||v.streak.current>v.streak.best||
    v.streak.best>v.streak.total||Boolean(v.streak.last)!==Boolean(v.streak.total))return false;
  return Object.entries(v.days).every(([d,entries])=>validUtcDay(d)&&entries&&typeof entries==="object"&&
    !Array.isArray(entries)&&Object.entries(entries).every(([g,r])=>
      ["numerix","land-for-land"].includes(g)&&r&&typeof r.qualified==="boolean"&&typeof r.assisted==="boolean"&&
      !(r.qualified&&r.assisted)&&Number.isFinite(r.durationMs)&&r.durationMs>=0&&r.durationMs<=86400000&&
      integer(r.xp)&&r.xp<=1000&&Array.isArray(r.medals)&&r.medals.every(m=>medalIds.includes(m))&&
      (r.correct===undefined||integer(r.correct)&&r.correct<=197)&&
      (r.total===undefined||integer(r.total)&&r.total<=197)&&
      (r.level===undefined||integer(r.level)&&r.level>0)&&(r.record===undefined||typeof r.record==="boolean")));
}
