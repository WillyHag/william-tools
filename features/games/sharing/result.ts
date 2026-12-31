import {validUtcDay,type DailyResult} from "../progression/daily-history";
import type {GameId} from "../config/registry";
import {brand} from "../config/brand";
import {medals,type MedalId} from "../progression/balance";

export type ShareKind="numerix"|"land-for-land"|"both"|"record"|"streak"|"achievement"|"level";
export type ShareData={kind:ShareKind;day:string;game?:GameId;durationMs?:number;correct?:number;total?:number;
  assisted?:boolean;record?:boolean;value?:number;medal?:MedalId;numerixMs?:number;geoCorrect?:number;geoTotal?:number;second?:DailyResult};
const number=(n:unknown,max:number)=>typeof n==="number"&&Number.isFinite(n)?Math.max(0,Math.min(max,Math.round(n))):0;
export function clockText(ms:number) {
  const s=Math.floor(number(ms,86400000)/1000);
  return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
}
export function shareDate(day:string) {
  return validUtcDay(day)?new Intl.DateTimeFormat("nb-NO",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(day)):"";
}
// Only fixed text and bounded numbers enter exported cards or the clipboard.
export function shareContent(d:ShareData) {
  const game=d.game==="land-for-land"||d.kind==="land-for-land"?"Land for land":"Numerix";
  const assisted=Boolean(d.assisted),time=clockText(d.durationMs??0);
  let out={kicker:"Dagens utfordring",title:game,metric:time,unit:"Fullført på",
    detail:game==="Land for land"?number(d.correct,197)+" av "+number(d.total,197)+" riktige":"Dagens talloppgave",
    tag:assisted?"Med hint":"Fullført",medal:undefined as MedalId|undefined};
  if(d.kind==="both")out={...out,kicker:"Dagens segl",title:"Begge spill fullført",metric:"2 av 2",
    unit:"Dagens utfordringer",detail:assisted?"Fullført med hjelp":
      d.numerixMs!==undefined&&d.geoCorrect!==undefined&&d.geoTotal!==undefined?
      "Numerix "+clockText(d.numerixMs)+" · Land for land "+number(d.geoCorrect,197)+"/"+number(d.geoTotal,197):"Numerix og Land for land",tag:assisted?"Med hint":"Fullført dag"};
  if(["record","numerix","land-for-land"].includes(d.kind)&&!assisted&&d.record)out={...out,kicker:"Personlig rekord",tag:"Personlig rekord"};
  if(d.kind==="streak")out={...out,kicker:"Dagsrekke",title:"Dager på rad",metric:String(number(d.value,99999)),unit:"Sammenhengende dager",detail:"Dagsrekke",tag:"Milepæl"};
  if(d.kind==="achievement"){
    const m=medals.find(m=>m.id===d.medal);
    out={...out,kicker:"Prestasjon",title:"Nytt merke",metric:m?.name??"Prestasjon",unit:"Nordisk emalje",detail:"Opplåst",tag:"Prestasjon",medal:m?.id};
  }
  if(d.kind==="level")out={...out,kicker:d.game?"Nytt spillnivå":"Nytt spillernivå",title:d.game?game:"Globalt nivå",metric:String(number(d.value,99999)),unit:"Nivå",detail:"Ny milepæl i spillhistorikken",tag:"Nivåøkning"};
  if(assisted&&["numerix","land-for-land","both","record"].includes(d.kind))out={...out,kicker:"Dagens utfordring",tag:"Med hint"};
  return {...out,date:shareDate(d.day),brand:brand.name};
}
export function shareText(d:ShareData) {
  const c=shareContent(d);
  return [c.brand,c.title,c.metric+" · "+c.unit,c.detail,c.tag,c.date].filter(Boolean).join(" · ");
}
export function publicChallengeUrl(kind:ShareKind,publicBeta=false):string|null {
  if(!publicBeta)return null;
  return kind==="numerix"||kind==="land-for-land"
    ? brand.publicBaseUrl+"/"+kind+"?modus=dagens"
    : brand.publicBaseUrl;
}
