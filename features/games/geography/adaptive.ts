import {countries,isInContinent} from "../../../app/lib/countries";
import {masteryStats,type Mastery,type Skill,type MasteryEvent,applyMastery} from "./mastery";

function rank(id:string,seed:number){
  let h=2166136261;
  for(const c of id+":"+seed)h=Math.imul(h^c.charCodeAt(0),16777619);
  return h>>>0;
}
export type Choice={id:string;reason:string};
export function selectPractice(model:Mastery,skill:Skill,scope:string,seed:number,previous:readonly string[]=[]):Choice[]{
  const group=countries.filter(c=>scope==="World"||isInContinent(c,scope)).map(c=>({
    id:c.id,s:masteryStats(model.countries[c.id]?.[skill]),
    last:model.countries[c.id]?.[skill]?.recent.at(-1)?.correct,
    rank:rank(c.id,seed),previous:previous.includes(c.id)
  })).sort((a,b)=>Number(a.previous)-Number(b.previous)||a.rank-b.rank);
  const chosen:Choice[]=[];
  function take(reason:string,predicate:(c:typeof group[number])=>boolean,amount:number,score?:(c:typeof group[number])=>number){
    const candidates=group.filter(c=>!chosen.some(x=>x.id===c.id)&&predicate(c))
      .sort((a,b)=>Number(a.previous)-Number(b.previous)||(score?score(b)-score(a):0)||a.rank-b.rank);
    for(const c of candidates.slice(0,amount))chosen.push({id:c.id,reason});
  }
  take("Feil i tidligere øving",c=>c.s.correct<c.s.n,2,c=>1-c.s.accuracy+(c.last===false?1:0));
  take("Trenger mer øving",c=>c.s.n>0&&c.s.level<3,1,c=>1-c.s.accuracy);
  take("Lite grunnlag",c=>c.s.n>0&&c.s.n<3,1);
  take("Repetisjon er forfalt",c=>c.s.review,1);
  take("Utforsk et nytt land",c=>c.s.n===0,1);
  take("Utforsk et nytt land",c=>c.s.n===0,6-chosen.length);
  take("Varier øvingen",()=>true,6-chosen.length);
  // Mix categories so the order is not always predictable.
  return chosen.sort((a,b)=>rank(a.id,seed+1)-rank(b.id,seed+1));
}
export function practiceResult(before:Mastery,events:MasteryEvent[],queue:readonly string[],skill:Skill){
  const after=events.reduce(applyMastery,before);
  const pairs=events.flatMap(e=>e.answers.map(a=>({id:a.countryId,skill:e.skill,correct:a.correct})));
  const unique=[...new Map(pairs.map(p=>[p.id+":"+p.skill,p])).values()];
  return {after,correct:unique.filter(p=>p.correct).length,
    improved:unique.filter(p=>masteryStats(after.countries[p.id]?.[p.skill]).level>masteryStats(before.countries[p.id]?.[p.skill]).level).map(p=>p.id),
    mastered:unique.filter(p=>masteryStats(after.countries[p.id]?.[p.skill]).level===4&&masteryStats(before.countries[p.id]?.[p.skill]).level<4).map(p=>p.id),
    further:queue.filter(id=>!unique.some(p=>p.id===id&&p.correct)||masteryStats(after.countries[id]?.[skill]).level<4)};
}
