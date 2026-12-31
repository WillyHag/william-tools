import {addDaily,type DailyHistory,type DailyResult} from "./daily-history";
import type { GameId } from "../config/registry";
import type { GameResult } from "../types";
import { validRound, type GeoRound } from "../geography/history";
import { countries, isInContinent } from "../../../app/lib/countries";

export type MedalId = "first" | "both" | "days" | "improve" | "cartographer" | "world" | "number" | "genius";
export const medals: {id:MedalId; name:string; description:string; condition:string; rarity:string; asset:string}[] = [
  {id:"first",name:"Første steg",description:"Din første kvalifiserende aktivitet.",condition:"Fullfør en aktivitet som gir XP.",rarity:"Vanlig",asset:"01"},
  {id:"both",name:"Begge fag",description:"Utforsk begge spillene.",condition:"Fullfør en XP-kvalifiserende aktivitet i begge spill.",rarity:"Vanlig",asset:"02"},
  {id:"days",name:"Sju aktive dager",description:"Bygg en spillehistorikk.",condition:"Få XP på sju ulike UTC-dager. Dagene trenger ikke være sammenhengende.",rarity:"Uvanlig",asset:"03"},
  {id:"improve",name:"Et steg videre",description:"Forbedre en personlig tidsrekord.",condition:"Etter fem gyldige sammenlignbare forsøk, slå tidligere beste tid med minst 5 %.",rarity:"Uvanlig",asset:"04"},
  {id:"cartographer",name:"Kartograf",description:"Fullfør en hel verdensdel.",condition:"Svar riktig og uhjulpet på alle land i én avsluttet verdensdel i samme ferdighet.",rarity:"Sjelden",asset:"05"},
  {id:"world",name:"Verdensborger",description:"Fullfør hele verden.",condition:"Svar riktig og uhjulpet på alle 197 land i én verdensrunde i samme ferdighet.",rarity:"Legendarisk",asset:"06"},
  {id:"number",name:"Tallknuser",description:"Bygg erfaring i Numerix.",condition:"Fullfør 100 ulike Numerix-oppgaver som gir XP.",rarity:"Sjelden",asset:"07"},
  {id:"genius",name:"Genistrek",description:"Løs en ekspertoppgave.",condition:"Fullfør en ekspertoppgave uten konkrete hint eller løsning. Strategitips er tillatt.",rarity:"Episk",asset:"08"},
];
export const rulesVersion="balance-v2";
export function threshold(k:number,b:number,d:number,m=5) {
  k=Math.max(0,Math.floor(k)); const q=Math.floor(k/m),r=k%m;
  return b*k+d*(m*q*(q-1)/2+q*r);
}
export function levelAt(x:number,b=100,d=25) {
  x=Math.max(0,Number.isFinite(x)?x:0);
  let lo=0,hi=Math.floor(x/b)+1;
  while(lo+1<hi){const mid=Math.floor((lo+hi)/2);if(threshold(mid,b,d)<=x)lo=mid;else hi=mid;}
  return {level:lo+1,from:threshold(lo,b,d),to:threshold(lo+1,b,d)};
}
export const gameLevel=(xp:number)=>levelAt(xp,75,15);
export type Skill="recall"|"name"|"locate";
export type Ledger={
  version:2; rules:typeof rulesVersion; xp:Record<GameId,number>;
  numeric:Record<string,number>; numericDaily:Record<string,string>; day:string; countries:string[]; scopeBonus:number; daily:GameId[];
  days:string[]; geoRecordsSeen:string[]; unlocked:Partial<Record<MedalId,string>>;
  records:Record<string,{count:number;best:number}>;
  dailyHistory?:DailyHistory;
};
export type NumericEvent=Omit<GameResult,"xp">;
export type GeoInput={id:string;day:string;skill:Skill;scope:string;daily:boolean;
  state:"complete"|"timeout"|"ended"|"abandoned"; dailyDay?:string; durationMs?:number; available?:number; assisted?:boolean; comparison?:{mode:"text"|"map";durationMs:number;eligible:boolean}; answers:{countryId:string;correct:boolean;day:string}[]};
export type Event={type:"numerix";result:NumericEvent}|{type:"geo";round:GeoInput};
export type Outcome={ledger:Ledger;xp:number;game:GameId;bonus:number;unlocked:MedalId[];
  before:number;after:number;gameBefore:number;gameAfter:number; daily?:{day:string;result:DailyResult}};
export const emptyLedger=():Ledger=>({version:2,rules:rulesVersion,xp:{numerix:0,"land-for-land":0},
  numeric:{},numericDaily:{},day:"",countries:[],scopeBonus:0,daily:[],days:[],geoRecordsSeen:[],unlocked:{},records:{}});
export const total=(l:Ledger)=>l.xp.numerix+l.xp["land-for-land"];
const validDay=(s:string)=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const dayOf=(s:string)=>s.slice(0,10);
const countryIds=new Set(countries.map(c=>c.id));
const group=(scope:string)=>countries.filter(c=>scope==="World"||isInContinent(c,scope));
const numXp={easy:10,medium:20,hard:35,expert:50};
function unlock(l:Ledger,id:MedalId,day:string,added:MedalId[]){
  if(!l.unlocked[id]){l.unlocked[id]=day;added.push(id);}
}
function activity(l:Ledger,day:string,added:MedalId[]){
  if(!l.days.includes(day))l.days=[...l.days,day].sort().slice(0,7);
  unlock(l,"first",day,added);
  if(l.xp.numerix>0&&l.xp["land-for-land"]>0)unlock(l,"both",day,added);
  if(l.days.length>=7)unlock(l,"days",day,added);
}
function currentDay(l:Ledger,day:string) {
  if(day<l.day)return false;
  if(day>l.day){l.day=day;l.countries=[];l.scopeBonus=0;l.daily=[];l.geoRecordsSeen=[];}
  return true;
}
// Daily puzzle identities are stored as monthly bitmaps, one per year and version.
function dailySlot(id:string){
  const m=/^numerix:daily:(v[12]):(\d{4})-(\d\d)-(\d\d)$/.exec(id);
  return m?{key:m[1]+":"+m[2],month:Number(m[3])-1,bit:Number(m[4])-1}:null;
}
export function numericCount(l:Ledger){
  let count=Object.keys(l.numeric).length;
  for(const bitmap of Object.values(l.numericDaily))for(let m=0;m<12;m++){
    let bits=parseInt(bitmap.slice(m*8,m*8+8),16)>>>0;
    while(bits){bits=(bits&(bits-1))>>>0;count++;}
  }
  return count;
}
function hasNumeric(l:Ledger,id:string){
  const slot=dailySlot(id);
  if(!slot)return Object.hasOwn(l.numeric,id);
  const bits=parseInt((l.numericDaily[slot.key]??"").slice(slot.month*8,slot.month*8+8)||"0",16);
  return Boolean(bits&(1<<slot.bit));
}
function markNumeric(l:Ledger,id:string,xp:number){
  const slot=dailySlot(id);
  if(!slot){l.numeric[id]=xp;return;}
  const bitmap=l.numericDaily[slot.key]??"0".repeat(96),offset=slot.month*8;
  const bits=(parseInt(bitmap.slice(offset,offset+8),16)|(1<<slot.bit))>>>0;
  l.numericDaily[slot.key]=bitmap.slice(0,offset)+bits.toString(16).padStart(8,"0")+bitmap.slice(offset+8);
}
function numericKey(r:NumericEvent){
  const version=r.id.split(":")[2]==="v2"?"v2":"v1";
  return ["numerix",r.mode,r.difficulty,version].join(":");
}
function compareTime(l:Ledger,key:string,ms:number,day:string,added:MedalId[]){
  if(!Number.isFinite(ms)||ms<=0)return;
  const old=l.records[key];
  if(old&&old.count>=5&&ms<=old.best*.95)unlock(l,"improve",day,added);
  l.records[key]={count:Math.min(6,(old?.count??0)+1),best:Math.min(old?.best??Infinity,ms)};
}
function validNumeric(r:NumericEvent){
  if(r.game!=="numerix"||!Object.hasOwn(numXp,r.difficulty)||!["daily","practice"].includes(r.mode))return false;
  const daily=/^numerix:daily:v[12]:(\d{4}-\d\d-\d\d)$/.exec(r.id);
  const practice=/^numerix:practice:v[12]:(easy|medium|hard|expert):(?:\d{1,3}|\d{1,2}-\d{1,2}-\d{1,2}-\d{1,2}:\d{1,3})$/.exec(r.id);
  return Boolean(r.mode==="daily"?daily&&validDay(daily[1])&&r.difficulty==="easy":practice&&practice[1]===r.difficulty);
}
export function applyEvent(previous:Ledger,event:Event):Outcome {
  const game:GameId=event.type==="numerix"?"numerix":"land-for-land";
  const l=structuredClone(previous),before=total(l),gb=l.xp[game],unlocked:MedalId[]=[];
  let xp=0,bonus=0,dailyQualified=false,daily:Outcome["daily"];
  const finish=():Outcome=>{
    const r=event.type==="numerix"?event.result:null,g=event.type==="geo"?event.round:null;
    const day=r?.mode==="daily"?r.id.split(":").at(-1):g?.daily?g.dailyDay:undefined;
    const completedDay=r?dayOf(r.completedAt):g?.day;
    const assisted=Boolean(r&&(r.usedHint||r.solutionRevealed)||g?.assisted);
    const completed=r?Boolean(validNumeric(r)):Boolean(g&&["complete","timeout","ended"].includes(g.state));
    if(day&&validDay(day)&&day===completedDay&&completed&&(dailyQualified||assisted||g&&(xp>0||g.comparison?.eligible!==false))){
      const old=l.dailyHistory?.days[day]?.[game];
      const alreadyPaid=l.day===day&&l.daily.includes(game)&&!dailyQualified;
      if(!old?.qualified&&!alreadyPaid){
        const result:DailyResult={qualified:dailyQualified,assisted,durationMs:Math.min(86400000,Math.max(0,r?.durationMs??g?.durationMs??0)),
          xp:xp+bonus,medals:[...unlocked],...(levelAt(total(l)).level>levelAt(before).level?{level:levelAt(total(l)).level}:{}),
          ...(g?{correct:g.answers.filter(a=>a.correct).length,total:g.available??30}:{})};
        if(r&&!assisted&&dailyQualified&&r.recordEligible!==false){
          const prior=previous.records[numericKey(r)];
          if(prior&&r.durationMs<prior.best)result.record=true;
        }
        l.dailyHistory=addDaily(l.dailyHistory,day,game,result);
        daily={day,result};
      }
    }
    return {ledger:l,xp,bonus,game,unlocked,before,after:total(l),gameBefore:gb,gameAfter:l.xp[game],daily};
  };
  if(event.type==="numerix"){
    const r=event.result,day=dayOf(r.completedAt);
    if(!validDay(day)||!validNumeric(r)||
      r.usedHint||r.solutionRevealed||hasNumeric(l,r.id)||(!dailySlot(r.id)&&Object.keys(l.numeric).length>=10000))return finish();
    // An old tab cannot roll back the daily deduplication window.
    if(!currentDay(l,day))return finish();
    markNumeric(l,r.id,numXp[r.difficulty]);xp=numXp[r.difficulty];
    if(r.mode==="daily"&&day===r.id.split(":").at(-1)&&!l.daily.includes(game)){bonus=5;dailyQualified=true;l.daily.push(game);}
    if(r.difficulty==="expert")unlock(l,"genius",day,unlocked);
    if(numericCount(l)>=100)unlock(l,"number",day,unlocked);
    if(r.recordEligible!==false&&Number.isFinite(r.durationMs)&&r.durationMs>0){
      compareTime(l,numericKey(r),r.durationMs,day,unlocked);
    }
  }else{
    const r=event.round,day=r.day;
    if(!validDay(day)||!["recall","name","locate"].includes(r.skill))return finish();
    // Pay answers on their actual UTC day, including rounds spanning midnight.
    const answerDays=[...new Set(r.answers.map(a=>a.day).filter(d=>validDay(d)&&d<=day))].sort();
    let newlyToday=0,correctToday=0;
    for(const answerDay of answerDays){
      if(!currentDay(l,answerDay))continue;
      const first=new Map<string,boolean>();
      for(const a of r.answers)if(countryIds.has(a.countryId)&&a.day===answerDay&&!first.has(a.countryId))first.set(a.countryId,a.correct);
      for(const [id,ok] of first){
        if(!ok)continue;
        if(answerDay===day)correctToday++;
        const key=r.skill+":"+id;
        if(!l.countries.includes(key)){l.countries.push(key);xp++;if(answerDay===day)newlyToday++;}
      }
    }
    if(!currentDay(l,day)){l.xp[game]+=xp;if(xp)activity(l,dayOf(r.day),unlocked);return finish();}
    const first=new Map<string,boolean>();
    for(const a of r.answers)if(countryIds.has(a.countryId)&&validDay(a.day)&&a.day<=day&&!first.has(a.countryId))first.set(a.countryId,a.correct);
    const scope=group(r.scope),finished=r.state==="complete"||r.state==="timeout"||r.state==="ended";
    const isScope=r.scope==="World"||["Africa","Asia","Europe","North America","South America","Oceania"].includes(r.scope);
    // Count only countries in the fixed scope for bonuses and medals.
    const scopeIds=new Set(scope.map(c=>c.id));
    const inScope=[...first].filter(([id,ok])=>ok&&scopeIds.has(id)).length;
    if(finished&&isScope&&scope.length&&newlyToday>0){
      const award=inScope===scope.length?(r.scope==="World"?50:20):
        inScope>=Math.ceil(scope.length*.9)?(r.scope==="World"?25:10):0;
      bonus=Math.max(0,award-l.scopeBonus);l.scopeBonus=Math.max(l.scopeBonus,award);
    }
    if(finished&&isScope&&inScope===scope.length&&scope.length){
      unlock(l,r.scope==="World"?"world":"cartographer",day,unlocked);
    }
    if(isScope&&finished&&r.state==="complete"&&r.comparison?.eligible&&r.id.startsWith("geo:")&&
      r.id.length<=100&&["text","map"].includes(r.comparison.mode)&&!l.geoRecordsSeen.includes(r.id)&&l.geoRecordsSeen.length<512){
      l.geoRecordsSeen.push(r.id);
      compareTime(l,["geo",r.scope,r.comparison.mode,"v1"].join(":"),r.comparison.durationMs,day,unlocked);
    }
    if(r.daily&&r.dailyDay===day&&finished&&correctToday>=8&&r.comparison?.eligible!==false&&!r.assisted&&!l.daily.includes(game)){bonus+=5;dailyQualified=true;l.daily.push(game);}
  }
  l.xp[game]+=xp+bonus;
  if(xp+bonus>0)activity(l,event.type==="numerix"?dayOf(event.result.completedAt):event.round.day,unlocked);
  return finish();
}
// Only validated v1 Numerix results are imported. No geography is inferred.
export function migrate(results:readonly GameResult[]):Ledger {
  const l=emptyLedger();
  for(const r of [...results].sort((a,b)=>a.completedAt.localeCompare(b.completedAt))){
    if(!validNumeric(r)||r.usedHint||r.solutionRevealed||r.xp!==numXp[r.difficulty]||
      !validDay(dayOf(r.completedAt))||hasNumeric(l,r.id)||(!dailySlot(r.id)&&Object.keys(l.numeric).length>=10000))continue;
    const day=dayOf(r.completedAt),added:MedalId[]=[];
    markNumeric(l,r.id,r.xp);l.xp.numerix+=r.xp;
    activity(l,day,added);
    if(r.difficulty==="expert")unlock(l,"genius",day,added);
    if(numericCount(l)>=100)unlock(l,"number",day,added);
    if(r.recordEligible!==false&&r.durationMs>0){
      const key=numericKey(r),old=l.records[key];
      if(old&&old.count>=5&&r.durationMs<=old.best*.95)unlock(l,"improve",day,added);
      l.records[key]={count:Math.min(6,(old?.count??0)+1),best:Math.min(old?.best??Infinity,r.durationMs)};
    }
  }
  if(l.days.length)l.day=[...results].filter(r=>r.game==="numerix"&&r.xp>0&&validDay(dayOf(r.completedAt))).map(r=>dayOf(r.completedAt)).sort().at(-1)??"";
  return l;
}
export function geoFromRound(r:GeoRound):GeoInput {
  const seen=new Set<string>();
  const answers:GeoInput["answers"]=[];
  for(const o of validRound(r)?r.observations:[]){
    if(o.kind==="presented"||o.kind==="skipped"||o.kind==="assisted"||seen.has(o.countryId))continue;
    if(!["identified","recalled","incorrect"].includes(o.kind))continue;
    seen.add(o.countryId);answers.push({countryId:o.countryId,correct:o.kind!=="incorrect",day:o.utcDate});
  }
  return {id:r.id,day:dayOf(r.completedAt),skill:r.mode==="map"?"locate":"recall",scope:r.scope,
    daily:r.scope==="Daily",dailyDay:dayOf(r.startedAt),state:r.state,durationMs:r.durationMs,available:r.available,assisted:r.assistance!=="none",
    comparison:{mode:r.mode,durationMs:r.durationMs,eligible:r.recordEligible&&r.assistance==="none"},answers:r.assistance==="none"?answers:[]};
}
export function medalProgress(l:Ledger,id:MedalId):{value:number;target:number}{
  if(l.unlocked[id])return {value:1,target:1};
  if(id==="days")return {value:l.days.length,target:7};
  if(id==="number")return {value:numericCount(l),target:100};
  if(id==="both")return {value:Number(l.xp.numerix>0)+Number(l.xp["land-for-land"]>0),target:2};
  return {value:0,target:1};
}
