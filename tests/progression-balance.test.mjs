import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const b=require("../features/games/progression/balance.ts");
const store=require("../features/games/progression/ledger-storage.ts");
const {countries,isInContinent}=require("../app/lib/countries.ts");
const engine=require("../features/games/numerix/engine.ts");
const day="2026-06-15",next="2026-06-16";
const number=(i=0,extra={})=>({type:"numerix",result:{id:"numerix:practice:v1:easy:"+i,game:"numerix",
  mode:"practice",difficulty:"easy",usedHint:false,durationMs:10000,completedAt:day+"T12:00:00Z",...extra}});
const geo=(scope,skill="recall",date=day,rows=countries)=>({type:"geo",round:{id:"geo:test",day:date,skill,scope,
  daily:false,state:"complete",answers:rows.map(c=>({countryId:c.id,correct:true,day:date}))}});
const run=(l,e)=>b.applyEvent(l,e);
test("godkjente nivågrenser og uavhengig referanseberegning",()=>{
  for(const [base,delta] of [[100,25],[75,15]]){
    let sum=0;
    for(let k=0;k<10000;k++){
      assert.equal(b.threshold(k,base,delta),sum);
      assert.equal(b.levelAt(sum,base,delta).level,k+1);
      if(k)assert.equal(b.levelAt(sum-1,base,delta).level,k);
      sum+=base+delta*Math.floor(k/5);
    }
  }
  assert.deepEqual([99,100,499,500,600].map(x=>b.levelAt(x).level),[1,2,5,6,6]);
  assert.deepEqual([374,375].map(x=>b.gameLevel(x).level),[5,6]);
  assert.equal(b.levelAt(600).to,625);
  assert.equal(b.gameLevel(375).to,465);
});
test("Numerix bruker faktisk oppgave-ID, hjelp, dagsbonus og deduplisering",()=>{
  let l=b.emptyLedger();
  const p=engine.practicePuzzle("hard",0);
  const e=number(0,{id:p.id,difficulty:"hard",strategyUsed:true});
  let o=run(l,e);assert.equal(o.xp,35);assert.equal(o.after,35);assert.equal(o.gameAfter,35);
  l=o.ledger;assert.equal(run(l,e).xp,0);
  assert.equal(run(l,number(1,{usedHint:true})).xp,0);
  assert.equal(run(l,number(1,{solutionRevealed:true})).xp,0);
  assert.equal(run(l,number(1,{id:"bad"})).xp,0);
  const daily=number(0,{id:"numerix:daily:v1:"+day,mode:"daily"});
  o=run(l,daily);assert.equal(o.bonus,5);l=o.ledger;
  assert.equal(run(l,daily).bonus,0);
  assert.deepEqual(store.parseLedger(JSON.stringify(l)),l);
  const late=number(1,{id:"numerix:daily:v1:"+day,mode:"daily",completedAt:next+"T00:01:00Z"});
  assert.equal(run(l,late).bonus,0);
});
test("geografi betaler første svar per land, ferdighet og UTC-dag",()=>{
  let l=b.emptyLedger(),e=geo("Adaptive","name",day,countries.slice(0,2));
  e.round.answers.unshift({...e.round.answers[0],correct:false});
  let o=run(l,e);assert.equal(o.xp,1);l=o.ledger;
  assert.equal(run(l,e).xp,0);
  o=run(l,geo("Adaptive","locate",day,countries.slice(0,2)));assert.equal(o.xp,2);l=o.ledger;
  o=run(l,geo("Adaptive","name",next,countries.slice(0,2)));assert.equal(o.xp,2);l=o.ledger;
  assert.equal(run(l,e).xp,0);
  assert.equal(run(l,geo("Adaptive","recall",next,countries.slice(0,2))).bonus,0);
});
test("omfangsbonus er differensiell og krever nybetaling",()=>{
  const europe=countries.filter(c=>isInContinent(c,"Europe"));
  assert.equal(europe.length,47);assert.equal(countries.length,197);
  let o=run(b.emptyLedger(),geo("Europe","recall",day,europe));assert.equal(o.bonus,20);
  o=run(o.ledger,geo("World","recall",day,countries.slice(0,178)));assert.equal(o.bonus,5);
  o=run(o.ledger,geo("World"));assert.equal(o.bonus,25);assert.ok(o.unlocked.includes("world"));
  assert.equal(run(o.ledger,geo("World")).bonus,0);
  let a=run(b.emptyLedger(),geo("World","recall",day,countries.slice(0,178)));
  assert.equal(a.bonus,25);a=run(a.ledger,geo("World"));assert.equal(a.bonus,25);
  const aborted=geo("Europe","recall",day,europe);aborted.round.state="abandoned";
  assert.equal(run(b.emptyLedger(),aborted).bonus,0);
  assert.equal(run(b.emptyLedger(),geo("Adaptive","name")).bonus,0);
});
test("daglig geografi krever åtte, riktig dag og avslutning",()=>{
  const e=geo("Daily","recall",day,countries.slice(0,8));e.round.daily=true;e.round.dailyDay=day;
  let o=run(b.emptyLedger(),e);assert.equal(o.bonus,5);assert.equal(run(o.ledger,e).bonus,0);
  for(const change of [{state:"abandoned"},{dailyDay:next}]){
    assert.equal(run(b.emptyLedger(),{...e,round:{...e.round,...change}}).bonus,0);
  }
  assert.equal(run(b.emptyLedger(),{...e,round:{...e.round,answers:e.round.answers.slice(0,7)}}).bonus,0);
});
test("prestasjoner låses én gang og gir ingen ekstra XP",()=>{
  let l=b.emptyLedger(),all=[];
  for(let i=0;i<100;i++){
    const date="2026-06-"+String(1+Math.floor(i/15)).padStart(2,"0");
    const o=run(l,number(i,{completedAt:date+"T12:00:00Z",difficulty:i===5?"expert":"easy",
      id:"numerix:practice:v1:"+(i===5?"expert":"easy")+":"+i,durationMs:i===6?9000:10000}));
    l=o.ledger;all.push(...o.unlocked);
  }
  for(const id of ["first","days","number","genius"])assert.ok(all.includes(id),id);
  // Compare the sixth independent result in the same setup with the earlier best.
  let r=b.emptyLedger();
  for(let i=0;i<5;i++)r=run(r,number(i)).ledger;
  const better=run(r,number(5,{durationMs:9500}));assert.ok(better.unlocked.includes("improve"));
  const both=run(better.ledger,geo("World"));assert.ok(both.unlocked.includes("both"));assert.ok(both.unlocked.includes("world"));
  assert.equal(b.total(both.ledger)-b.total(better.ledger),247);
  assert.equal(new Set(all).size,all.length);
});
test("migrering beholder Numerix, lager ingen geografi og tåler gjentakelse",()=>{
  const r={...number().result,xp:10};
  const l=b.migrate([r,r,{...r,id:"numerix:practice:v1:easy:1",usedHint:true,xp:0},
    {...r,game:"land-for-land"}]);
  assert.equal(l.xp.numerix,10);assert.equal(l.xp["land-for-land"],0);
  assert.deepEqual(b.migrate([r]),l);
  assert.deepEqual(store.parseLedger(JSON.stringify(l)),l);
  assert.equal(store.parseLedger("{broken"),null);assert.equal(store.parseLedger('{"version":3}'),null);
});
test("to faner med samme hendelse og avbrutt skriving gir én tildeling",()=>{
  const initial=b.emptyLedger(),e=geo("Adaptive","name",day,countries.slice(0,4));
  // The lock callback always reads the latest persisted value.
  let raw=JSON.stringify(initial);
  const transaction=()=>{const current=store.parseLedger(raw);const o=run(current,e);raw=JSON.stringify(o.ledger);return o.xp;};
  assert.equal(transaction(),4);assert.equal(transaction(),0);
  const before=raw;
  assert.throws(()=>{const next=run(store.parseLedger(raw),number());assert.ok(next.xp);throw Error("write failed");});
  assert.equal(raw,before);assert.equal(transaction(),0);
});
test("sletting berører kun progresjonsnøkkelen",()=>{
  const data=new Map([[store.LEDGER_KEY,"x"],["finance:synthetic","keep"],["other","keep"]]);
  assert.ok(store.clearLedger({removeItem:k=>data.delete(k)}));
  assert.deepEqual([...data.keys()],["finance:synthetic","other"]);
});
test("geografiske tidsrekorder sammenlignes bare innen samme oppsett og runde",()=>{
  let l=b.emptyLedger();
  const timed=(i,scope="Europe",mode="text",ms=10000)=>{
    const e=geo(scope,"recall",day,countries.filter(c=>isInContinent(c,scope)));
    e.round.id="geo:round-"+i;e.round.comparison={mode,durationMs:ms,eligible:true};return e;
  };
  for(let i=0;i<5;i++)l=run(l,timed(i)).ledger;
  assert.equal(run(l,timed(0,"Europe","text",9000)).unlocked.includes("improve"),false);
  assert.equal(run(l,timed(5,"Europe","map",9000)).unlocked.includes("improve"),false);
  const o=run(l,timed(5,"Europe","text",9500));
  assert.ok(o.unlocked.includes("improve"));
  assert.deepEqual(store.parseLedger(JSON.stringify(o.ledger)),o.ledger);
});
test("daglige Numerix-ID-er komprimeres og beholdes gjennom årsskifte",()=>{
  let l=b.emptyLedger();
  for(const date of ["2025-12-31","2026-01-01","2026-01-31"]){
    const o=run(l,number(0,{id:"numerix:daily:v2:"+date,mode:"daily",completedAt:date+"T12:00:00Z"}));
    assert.equal(o.xp,10);assert.equal(o.bonus,5);l=o.ledger;
  }
  assert.equal(b.numericCount(l),3);
  assert.equal(Object.keys(l.numeric).length,0);
  assert.equal(Object.keys(l.numericDaily).length,2);
  assert.deepEqual(store.parseLedger(JSON.stringify(l)),l);
  const replay=number(0,{id:"numerix:daily:v2:2025-12-31",mode:"daily",completedAt:"2026-02-01T12:00:00Z"});
  assert.equal(run(l,replay).xp,0);
});
