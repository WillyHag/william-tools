import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {countries}=require("../app/lib/countries.ts");
const {emptyMastery,applyMastery,masteryStats,roundEvents,parseMastery,summary}=require("../features/games/geography/mastery.ts");
const {selectPractice,practiceResult}=require("../features/games/geography/adaptive.ts");
const {demoMastery}=require("../features/games/geography/demo.ts");
const day=n=>new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10);
const event=(n,skill="recall",answers=[{countryId:"norway",correct:true}])=>({version:1,id:"test:"+skill+":"+n,day:day(n),skill,answers});
const base={version:1,rules:"land-for-land-v1",id:"geo:example",mode:"map",scope:"World",
 startedAt:"2026-01-01T10:00:00Z",completedAt:"2026-01-01T10:10:00Z",durationMs:600000,activeMs:600000,
 available:197,correct:1,incorrect:1,state:"ended",assistance:"none",recordEligible:true,xpEligible:false,
 observations:[{countryId:"norway",kind:"presented",utcDate:day(0)},
 {countryId:"norway",kind:"incorrect",selectedId:"sweden",utcDate:day(0)},
 {countryId:"norway",kind:"identified",utcDate:day(0)},
 {countryId:"sweden",kind:"skipped",utcDate:day(0)}]};
test("terskler, uavhengige dager, feil og ferdigheter",()=>{
 let m=emptyMastery();
 for(let i=0;i<8;i++){
  m=applyMastery(m,event(i));
  const s=masteryStats(m.countries.norway.recall,day(100));
  assert.equal(s.level,i===0?1:i<2?1:i<4?2:i<7?3:4);
  assert.equal(s.review,true);
 }
 assert.equal(masteryStats(m.countries.norway.locate).level,0);
 m=applyMastery(m,event(8,"recall",[{countryId:"norway",correct:false}]));
 assert.equal(masteryStats(m.countries.norway.recall).level,3);
 assert.equal(summary(m,"locate").explored,0);
});
test("duplikater, samme dag og eldre hendelser teller ikke igjen",()=>{
 const m=applyMastery(emptyMastery(),event(0));
 assert.deepEqual(applyMastery(m,event(0)),m);
 const n=applyMastery(m,{...event(0),id:"another"});
 assert.equal(n.countries.norway.recall.n,1);
 assert.equal(applyMastery(applyMastery(n,event(2)),event(1)).countries.norway.recall.n,2);
 const duplicate=applyMastery(emptyMastery(),event(0,"name",[{countryId:"norway",correct:false},{countryId:"norway",correct:true}]));
 assert.equal(duplicate.countries.norway.name.correct,0);
});
test("bare eksplisitte svar, ingen ubesvarte eller forlatte runder",()=>{
 const events=roundEvents(base);
 assert.deepEqual(events[0].answers,[{countryId:"norway",correct:false}]);
 assert.equal(events[0].skill,"locate");
 assert.deepEqual(roundEvents({...base,state:"abandoned"}),[]);
 assert.deepEqual(roundEvents({...base,assistance:"practice"}),[]);
 const recall=roundEvents({...base,mode:"text",observations:[{countryId:"niger",kind:"recalled",utcDate:day(0)}]});
 assert.equal(recall[0].skill,"recall");
 assert.deepEqual(recall[0].answers,[{countryId:"niger",correct:true}]);
});
test("langvarig sammendrag forblir avgrenset og overlever historikkens 50 runder",()=>{
 let m=emptyMastery();
 for(let i=0;i<400;i++)m=applyMastery(m,event(i));
 const e=m.countries.norway.recall;
 assert.equal(e.n,400);assert.equal(e.recent.length,32);assert.equal(e.first.length,3);
 assert.equal(m.events.length,256);
 assert.equal(applyMastery(m,event(0)).countries.norway.recall.n,400);
 assert.deepEqual(parseMastery(JSON.stringify(m)),m);
 assert.equal(parseMastery("{"),null);assert.equal(parseMastery('{"version":9}'),null);
 assert.equal(parseMastery(JSON.stringify({...m,countries:{bogus:{}}})),null);
});
test("tilpasset utvalg dekker verden, kontinent, ny spiller og prioriterer feil",()=>{
 const fresh=selectPractice(emptyMastery(),"name","World",42);
 assert.equal(fresh.length,6);assert.equal(new Set(fresh.map(c=>c.id)).size,6);
 assert.ok(fresh.every(c=>c.reason==="Utforsk et nytt land"));
 const m=applyMastery(emptyMastery(),event(0,"locate",[{countryId:"norway",correct:false}]));
 const picks=selectPractice(m,"locate","Europe",43);
 assert.ok(picks.some(c=>c.id==="norway"&&c.reason==="Feil i tidligere øving"));
 assert.ok(picks.every(c=>countries.find(x=>x.id===c.id).continent==="Europe"||countries.find(x=>x.id===c.id).additionalContinents.includes("Europe")));
 const next=selectPractice(emptyMastery(),"name","World",42,fresh.map(c=>c.id));
 assert.ok(next.every(c=>!fresh.some(p=>p.id===c.id)));
});
test("resultat viser hjelp og skiller ny mestring fra nivåøkning",()=>{
 let m=emptyMastery();for(let i=0;i<7;i++)m=applyMastery(m,event(i,"name"));
 const r=practiceResult(m,[event(7,"name")],["norway","sweden"],"name");
 assert.equal(r.correct,1);assert.deepEqual(r.mastered,["norway"]);assert.deepEqual(r.further,["sweden"]);
});
test("demoprofiler er isolerte og viser ulike ferdigheter",()=>{
 assert.equal(summary(demoMastery("ny"),"recall").explored,0);
 const m=demoMastery("erfaren",Date.UTC(2026,1,1));
 assert.ok(summary(m,"recall").mastered>summary(m,"locate").mastered);
 assert.ok(summary(demoMastery("underveis"),"recall").mastered<summary(m,"recall").mastered);
});
test("forhåndsvisningsporten holder mestring og demo stengt i produksjon",()=>{
 const {gamePreviewEnabled}=require("../features/games/config/release.ts");
 assert.equal(gamePreviewEnabled({NODE_ENV:"production",VERCEL_ENV:"production"}),false);
 assert.equal(gamePreviewEnabled({NODE_ENV:"production",VERCEL_ENV:"preview"}),true);
 assert.equal(gamePreviewEnabled({NODE_ENV:"development"}),true);
 assert.equal(gamePreviewEnabled({NODE_ENV:"production"}),false);
});
