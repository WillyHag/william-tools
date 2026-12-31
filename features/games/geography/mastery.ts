import { countries, isInContinent } from "../../../app/lib/countries";
import { validRound, type GeoRound } from "./history";

export const MASTERY_KEY="polymath-geography-mastery-v1";
export const SKILLS=["recall","name","locate"] as const;
export type Skill=typeof SKILLS[number];
export const SKILL_LABELS:Record<Skill,string>={recall:"Fri gjenkalling",name:"Navngi på kart",locate:"Finn på kart"};
export const LEVELS=["Ikke utforsket","Under læring","På vei","God kontroll","Mestret"] as const;
const intervals=[0,1,3,7,30];
const ids=new Set(countries.map(c=>c.id));
const DAY=86400000;
export const utcDate=(now=Date.now())=>new Date(now).toISOString().slice(0,10);
function validDay(day:unknown):day is string {
  return typeof day==="string" && /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10)===day;
}
export type Answer={countryId:string;correct:boolean};
export type MasteryEvent={version:1;id:string;day:string;skill:Skill;answers:Answer[]};
type DayResult={day:string;correct:boolean};
export type Evidence={n:number;correct:number;first:DayResult[];recent:DayResult[]};
export type Mastery={version:1;countries:Record<string,Partial<Record<Skill,Evidence>>>;events:string[]};
export const emptyMastery=():Mastery=>({version:1,countries:{},events:[]});
export function validEvent(e:MasteryEvent):boolean {
  return !!e && e.version===1 && typeof e.id==="string" && e.id.length>0 && e.id.length<=150 &&
    validDay(e.day) && SKILLS.includes(e.skill) && Array.isArray(e.answers) && e.answers.length<=countries.length &&
    e.answers.every(a=>a && ids.has(a.countryId) && typeof a.correct==="boolean");
}
// A country contributes at most its first independent answer on a UTC day.
// The last day also acts as a high-water mark after the event ID leaves the cache.
export function applyMastery(previous:Mastery,event:MasteryEvent):Mastery {
  if(!validEvent(event)||previous.events.includes(event.id))return previous;
  const next:Mastery={version:1,countries:{...previous.countries},events:[...previous.events,event.id].slice(-256)};
  const seen=new Set<string>();
  for(const answer of event.answers){
    if(seen.has(answer.countryId))continue;
    seen.add(answer.countryId);
    const country=next.countries[answer.countryId]??{};
    const old=country[event.skill];
    if(old && old.recent.at(-1)!.day>=event.day)continue;
    const entry={day:event.day,correct:answer.correct};
    const evidence:Evidence={n:(old?.n??0)+1,correct:(old?.correct??0)+Number(answer.correct),
      first:[...(old?.first??[]),entry].slice(0,3),recent:[...(old?.recent??[]),entry].slice(-32)};
    next.countries[answer.countryId]={...country,[event.skill]:evidence};
  }
  return next;
}
export function masteryStats(e?:Evidence,today=utcDate()){
  const n=e?.n??0,correct=e?.correct??0,accuracy=n?correct/n:0;
  const last=e?.recent.at(-1)?.day??null, first=e?.first[0]?.day;
  const span=first&&last?(Date.parse(last)-Date.parse(first))/DAY:0;
  let level=0;
  if(n)level=1;
  if(n>=3 && accuracy>=.67)level=2;
  if(n>=5 && accuracy>=.8)level=3;
  if(n>=8 && accuracy>=.9 && span>=7 && e!.recent.slice(-3).every(d=>d.correct))level=4;
  const due=last?new Date(Date.parse(last)+intervals[level]*DAY).toISOString().slice(0,10):null;
  const early=n>=6&&e?e.first.slice(0,3).filter(d=>d.correct).length/3:null;
  const late=n>=6&&e?e.recent.slice(-3).filter(d=>d.correct).length/3:null;
  const change=early!==null&&late!==null?Math.round((late-early)*100):null;
  return {n,correct,accuracy,level,last,due,review:!!due&&due<=today,change,early,late};
}
export function roundEvents(round:GeoRound):MasteryEvent[]{
  if(!validRound(round)||round.state==="abandoned"||round.assistance!=="none")return [];
  const skill:Skill=round.mode==="map"?"locate":"recall";
  const days=new Map<string,Map<string,boolean>>();
  // Presented, skipped and assisted observations carry no independent answer.
  for(const o of round.observations){
    if(!(round.mode==="map"?["identified","incorrect"].includes(o.kind):o.kind==="recalled"))continue;
    const day=days.get(o.utcDate)??new Map<string,boolean>();
    if(!day.has(o.countryId))day.set(o.countryId,o.kind!=="incorrect");
    days.set(o.utcDate,day);
  }
  return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([day,answers])=>({
    version:1,id:round.id+":"+day,day,skill,answers:[...answers].map(([countryId,correct])=>({countryId,correct}))
  }));
}
export function parseMastery(raw:string|null):Mastery|null {
  if(!raw)return null;
  try{
    const v=JSON.parse(raw);
    if(v.version!==1 || !v.countries || typeof v.countries!=="object" || Array.isArray(v.countries) ||
      !Array.isArray(v.events)||v.events.length>256||!v.events.every((id:unknown)=>typeof id==="string"&&id.length>0&&id.length<=150))return null;
    const result=emptyMastery();
    result.events=[...new Set(v.events)] as string[];
    for(const [id,skills] of Object.entries(v.countries)){
      if(!ids.has(id)||!skills||typeof skills!=="object"||Array.isArray(skills))return null;
      for(const [skill,value] of Object.entries(skills)){
        if(!SKILLS.includes(skill as Skill)||!value||typeof value!=="object")return null;
        const e=value as Evidence;
        const validResult=(d:DayResult)=>!!d&&validDay(d.day)&&typeof d.correct==="boolean";
        if(!Number.isSafeInteger(e.n)||e.n<1||e.n>1000000||!Number.isSafeInteger(e.correct)||e.correct<0||e.correct>e.n||
          !Array.isArray(e.first)||e.first.length!==Math.min(3,e.n)||!e.first.every(validResult)||
          !Array.isArray(e.recent)||e.recent.length!==Math.min(32,e.n)||!e.recent.every(validResult))return null;
        if(e.recent.some((d,i)=>i>0&&d.day<=e.recent[i-1].day)||e.first.some((d,i)=>i>0&&d.day<=e.first[i-1].day))return null;
        (result.countries[id]??={})[skill as Skill]=e;
      }
    }
    return result;
  }catch{return null;}
}
export function summary(model:Mastery,skill:Skill,scope="World"){
  const group=countries.filter(c=>scope==="World"||isInContinent(c,scope));
  const stats=group.map(c=>masteryStats(model.countries[c.id]?.[skill]));
  return {total:group.length,explored:stats.filter(s=>s.n>0).length,
    mastered:stats.filter(s=>s.level===4).length,learning:stats.filter(s=>s.level>0&&s.level<4).length};
}
