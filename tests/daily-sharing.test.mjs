import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const h=require("../features/games/progression/daily-history.ts");
const b=require("../features/games/progression/balance.ts");
const store=require("../features/games/progression/ledger-storage.ts");
const share=require("../features/games/sharing/result.ts");
const daily=require("../features/games/config/daily.ts");
const release=require("../features/games/config/release.ts");
const {countries}=require("../app/lib/countries.ts");
const sample={qualified:true,assisted:false,durationMs:38000,xp:15,medals:[]};
const num=(day,extra={})=>({type:"numerix",result:{id:daily.numerixDailyId(day),game:"numerix",mode:"daily",
  difficulty:"easy",usedHint:false,durationMs:38000,completedAt:day+"T12:00:00Z",...extra}});
const geo=(day,extra={})=>({type:"geo",round:{id:"geo:synthetic",day,skill:"recall",scope:"Daily",daily:true,
  dailyDay:day,state:"timeout",durationMs:90000,available:30,comparison:{mode:"text",durationMs:90000,eligible:true},
  answers:countries.slice(0,8).map(c=>({countryId:c.id,correct:true,day})),...extra}});
test("UTC, skuddår og kalender starter mandag gjennom årsskifte",()=>{
  assert.equal(daily.utcDay(new Date("2028-03-01T00:30:00+02:00")),"2028-02-29");
  for(const [a,n,z] of [["2028-02-28",1,"2028-02-29"],["2028-02-29",1,"2028-03-01"],
    ["2026-12-31",1,"2027-01-01"],["2027-01-01",-1,"2026-12-31"],["2026-03-29",1,"2026-03-30"]])
    assert.equal(h.shiftDay(a,n),z);
  assert.equal(h.validUtcDay("2027-02-29"),false);
  assert.equal(h.shiftMonth("2028-01-31",1),"2028-02-01");
  const cells=h.monthCells("2028-02-29");
  assert.equal(cells.length,42);assert.equal(new Date(cells[0]).getUTCDay(),1);
  assert.ok(cells.includes("2028-02-29"));assert.equal(h.monthCells("2027-01-01")[0],"2026-12-28");
  assert.equal(daily.numerixDailyId("2027-01-31"),"numerix:daily:v1:2027-01-31");
  assert.equal(daily.numerixDailyId("2027-02-01"),"numerix:daily:v2:2027-02-01");
});
test("felles rekke øker én gang per dag og bevarer best ved pause",()=>{
  let v=h.addDaily(undefined,"2026-12-30","numerix",sample);
  v=h.addDaily(v,"2026-12-30","land-for-land",sample);
  v=h.addDaily(v,"2026-12-31","numerix",sample);
  assert.deepEqual(h.streakAt(v,"2027-01-01"),{last:"2026-12-31",current:2,best:2,total:2});
  assert.equal(h.streakAt(v,"2027-01-02").current,0);
  v=h.addDaily(v,"2027-01-03","numerix",sample);
  assert.deepEqual(v.streak,{last:"2027-01-03",current:1,best:2,total:3});
  v=h.addDaily(v,"2027-01-04","numerix",{...sample,qualified:false,assisted:true,xp:0});
  assert.equal(h.streakAt(v,"2027-01-04").current,1);
  assert.equal(h.streakAt(v,"2027-01-05").current,0);
});
test("XP, hint, replays, kryssing av midnatt og geografi følger samme motor",()=>{
  const day="2026-12-31";
  let o=b.applyEvent(b.emptyLedger(),num(day,{usedHint:true}));
  assert.equal(o.xp+o.bonus,0);assert.equal(o.daily.result.assisted,true);
  assert.equal(o.ledger.dailyHistory.streak.total,0);
  o=b.applyEvent(o.ledger,num(day,{strategyUsed:true}));assert.equal(o.xp+o.bonus,15);
  assert.equal(o.ledger.dailyHistory.streak.total,1);
  let l=o.ledger;assert.equal(b.applyEvent(l,num(day)).xp+b.applyEvent(l,num(day)).bonus,0);
  o=b.applyEvent(l,geo(day));assert.equal(o.bonus,5);assert.equal(o.ledger.dailyHistory.streak.total,1);
  assert.deepEqual(o.ledger.daily.sort(),["land-for-land","numerix"]);
  assert.equal(b.applyEvent(o.ledger,geo(day)).bonus,0);
  assert.equal(b.applyEvent(b.emptyLedger(),geo(day,{comparison:{eligible:false}})).bonus,0);
  assert.equal(b.applyEvent(b.emptyLedger(),geo(day,{answers:geo(day).round.answers.slice(0,7)})).bonus,0);
  const late=b.applyEvent(b.emptyLedger(),num(day,{completedAt:"2027-01-01T00:00:01Z"}));
  assert.equal(late.bonus,0);assert.equal(late.daily,undefined);
  assert.equal(b.applyEvent(b.emptyLedger(),geo("2027-01-01",{dailyDay:day})).bonus,0);
});
test("Sju aktive dager forblir en XP-prestasjon, uavhengig av dagsrekke",()=>{
  let l=b.emptyLedger();
  for(let i=0;i<7;i++) {
    const day=h.shiftDay("2026-12-01",i*2);
    const o=b.applyEvent(l,{type:"numerix",result:{id:"numerix:practice:v1:easy:"+i,game:"numerix",
      mode:"practice",difficulty:"easy",usedHint:false,durationMs:1000,completedAt:day+"T12:00:00Z"}});
    l=o.ledger;
  }
  assert.ok(l.unlocked.days);assert.equal(l.dailyHistory,undefined);
});
test("begrenset historikk, eldre format, korrupt data og eksplisitt lagringsvalg",()=>{
  let v;
  for(let i=0;i<450;i++)v=h.addDaily(v,h.shiftDay("2025-01-01",i),"numerix",sample);
  assert.equal(Object.keys(v.days).length,400);assert.equal(v.streak.best,450);assert.equal(v.streak.total,450);
  let l={...b.emptyLedger(),dailyHistory:v};
  assert.deepEqual(store.parseLedger(JSON.stringify(l)),l);
  assert.equal(store.forStorage(l,false).dailyHistory,undefined);
  assert.equal(store.forStorage(l,true).dailyHistory,v);
  assert.ok(store.parseLedger(JSON.stringify(b.emptyLedger())));
  assert.equal(store.parseLedger(JSON.stringify({...l,dailyHistory:{version:99}})),null);
  assert.equal(store.parseLedger("{"),null);
  const touched=[];assert.ok(store.clearLedger({removeItem:k=>touched.push(k)}));assert.deepEqual(touched,[store.LEDGER_KEY]);
});
test("låst sekvens av faner og gjentatte hendelser betaler én gang",()=>{
  let disk=b.emptyLedger();
  const events=[num("2026-12-31"),geo("2026-12-31"),num("2026-12-31"),geo("2026-12-31")];
  const bonuses=[];
  for(const e of events){const o=b.applyEvent(disk,e);disk=store.parseLedger(JSON.stringify(o.ledger));bonuses.push(o.bonus);}
  assert.deepEqual(bonuses,[5,5,0,0]);assert.equal(disk.dailyHistory.streak.total,1);
});
test("delingsdata har fast innhold uten svar, navn, intern ID eller lenke",()=>{
  const injected={kind:"numerix",day:"2026-12-31",durationMs:38000,name:"HEMMELIG",numbers:[1,2,3],id:"secret",
    solution:"secret",countries:["secret"],url:"https://private.test",assisted:true,record:true};
  const text=share.shareText(injected);
  assert.match(text,/Med hint/);assert.doesNotMatch(text,/HEMMELIG|secret|private|Personlig rekord/);
  for(const kind of ["numerix","land-for-land","both","record","streak","achievement","level"]){
    assert.ok(share.shareContent({...injected,kind}).title);assert.equal(share.publicChallengeUrl(kind),null);
  }
  assert.equal(release.gamePreviewEnabled({NODE_ENV:"production",VERCEL_ENV:"production"}),false);
  assert.equal(release.gamePreviewEnabled({NODE_ENV:"development"}),true);
});

test("offentlige utfordringslenker er faste og inneholder ingen spillerdata",()=>{
  const base="https://tools.williamhagen.no/spill";
  for(const kind of ["numerix","land-for-land"])
    assert.equal(share.publicChallengeUrl(kind,true),base+"/"+kind+"?modus=dagens");
  for(const kind of ["both","level","achievement","streak","record"])
    assert.equal(share.publicChallengeUrl(kind,true),base);
  const card=share.shareContent({kind:"level",day:"2027-01-01",game:"numerix",value:2});
  assert.equal(card.brand,"Spill");assert.equal(card.title,"Numerix");assert.equal(card.metric,"2");
});

test("omspill etter omlasting uten kalender overskriver ikke godkjent dag",()=>{
  const d="2026-12-31";
  const first=b.applyEvent(b.emptyLedger(),geo(d));
  const disk=store.forStorage(first.ledger,false);
  const round=geo(d,{comparison:{eligible:false}});
  round.round.answers.push({countryId:countries[8].id,correct:true,day:d});
  const again=b.applyEvent(disk,round);
  assert.equal(again.xp,1);assert.equal(again.bonus,0);
  assert.deepEqual(again.ledger.daily,["land-for-land"]);
  assert.equal(again.daily,undefined);assert.equal(again.ledger.dailyHistory,undefined);
});
