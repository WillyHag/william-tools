import {countries} from "../../../app/lib/countries";
import {applyMastery,emptyMastery,SKILLS,utcDate,type Mastery,type Skill} from "./mastery";
export const DEMOS=["ny","underveis","erfaren"] as const;
export type Demo=typeof DEMOS[number];
export const demoLabels:Record<Demo,string>={ny:"Ny spiller",underveis:"Ujevn kunnskap",erfaren:"Erfaren spiller"};
export function demoFrom(value:unknown):Demo|null {
  return typeof value==="string"&&DEMOS.includes(value as Demo)?value as Demo:null;
}
export function demoMastery(demo:Demo,now=Date.now()):Mastery {
  let model=emptyMastery();
  if(demo==="ny")return model;
  for(let day=13;day>=1;day--){
    const date=utcDate(now-day*86400000);
    for(const skill of SKILLS){
      const answers=countries.flatMap((c,i)=>{
        if(demo==="underveis"&&skill==="name"&&c.id==="norway")
          return day%2===1?[{countryId:c.id,correct:true}]:[];
        if(demo==="underveis"&&skill==="recall"&&i%7===0)
          return [{countryId:c.id,correct:true}];
        const hash=(i*37+19)%100;
        const coverage=demo==="erfaren"?(skill==="locate"?84:96):(skill==="locate"?28:55);
        if(hash>=coverage || (demo==="underveis"&&day<8&&i%3===0))return [];
        const correct=demo==="erfaren"?(i%17!==0||day%5!==0):((i+day*3+(skill==="locate"?4:0))%5!==0);
        return [{countryId:c.id,correct}];
      });
      model=applyMastery(model,{version:1,id:"demo:"+skill+":"+date,day:date,skill,answers});
    }
  }
  return model;
}
export function skillLabel(skill:Skill){return skill==="recall"?"Landnavn":skill==="name"?"Navngi på kart":"Kartplassering";}
