import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const perf=require("../features/games/progression/performance.ts");
const progress=require("../features/games/progression/progression.ts");
const storage=require("../features/games/storage/player-storage.ts");
const { rewardFor }=require("../features/games/progression/rewards.ts");
const result=(id,ms=20000,extra={})=>({id:"numerix:practice:v1:easy:"+id,game:"numerix",mode:"practice",
  difficulty:"easy",durationMs:ms,usedHint:false,recordEligible:true,completedAt:"2026-01-01T00:00:00Z",xp:10,...extra});
test("første, raskere og langsommere fullføring bruker presise tider",()=>{
  let p=progress.freshPlayer();
  assert.equal(rewardFor(p,[],result(0),10).recordDelta,null);
  p=progress.complete(p,result(0));
  assert.equal(rewardFor(p,[],result(1,18765),10).recordDelta,1235);
  assert.equal(rewardFor(p,[],result(2,21000),10).recordDelta,null);
  assert.equal(rewardFor(p,[],result(3,1000,{recordEligible:false}),10).recordDelta,null);
  assert.equal(perf.formatTime(18765),"00:18,7");
});
test("strategi er kvalifisert, konkret hjelp, løsning og avbrudd bryter rekken",()=>{
  const rows=[result(0),result(1,10000,{strategyUsed:true}),result(2,9000,{usedHint:true,xp:0}),
    result(3,8000,{usedHint:true,solutionRevealed:true,xp:0}),result(4,7000,{recordEligible:false}),result(5)];
  assert.deepEqual(perf.streaks(rows),{current:1,longest:2});
  assert.equal(perf.eligible(rows[1]),true);
  let p=progress.freshPlayer(); for(const r of rows) p=progress.complete(p,r);
  assert.equal(progress.complete(p,rows[0]),p);
  assert.equal(progress.totalXp(p),40);
  assert.equal(progress.bestTime(p,"easy"),10000);
  assert.equal(perf.numerixPerformance(p).revealed,1);
});
test("sammenlignbare perioder er separate og krever 20 målinger",()=>{
  const p=progress.freshPlayer();
  p.results=Array.from({length:120},(_,i)=>result(i,i<10?30000:24000));
  p.results.push(result(200,1,{mode:"daily"}),result(201,2,{difficulty:"hard"}),result(202,3,{usedHint:true,xp:0}));
  const rows=perf.comparable(p,"easy");
  assert.equal(rows.length,120); assert.equal(perf.average(rows.slice(0,20)),27000);
  assert.equal(perf.improvement(rows.slice(0,19)),null);
  assert.deepEqual(perf.improvement(rows.slice(0,20)),{previous:30000,recent:24000,percent:20});
  assert.equal(perf.improvement(Array.from({length:20},(_,i)=>result(i,0))),null);
  assert.equal(perf.rolling(rows,10),28800);
  assert.equal(perf.recordAt(rows,10),true);
  assert.equal(perf.recordAt(rows,11),false);
  assert.equal(perf.comparable(p,"hard").length,1);
  assert.equal(perf.comparable(p,"easy","daily").length,1);
});
test("gammel profil og nye felt bevarer XP og isolert lagring",()=>{
  const data=new Map([["annen-app","behold"]]);
  const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const old={version:1,name:"",avatar:"orbit",results:[result(1)],assisted:[]};
  assert.ok(storage.parsePlayer(JSON.stringify(old)));
  const p={...storage.parsePlayer(JSON.stringify(old)),hideTimer:true};
  assert.equal(storage.enableStorage(store,p),true);
  const loaded=storage.loadPlayer(store);
  assert.equal(loaded.player.hideTimer,true); assert.equal(progress.totalXp(loaded.player),10);
  assert.equal(storage.deleteStorage(store),true); assert.equal(data.get("annen-app"),"behold");
  assert.equal(storage.loadPlayer(store).enabled,false);
  assert.equal(progress.totalXp(storage.loadPlayer(store).player),0);
});

test("belønning avviser vist løsning, konkret hjelp og duplikater selv ved feil innsendt XP",()=>{
  let p=progress.freshPlayer();
  const revealed=result(1,1000,{solutionRevealed:true});
  assert.equal(rewardFor(p,[],revealed,10).xp,0);
  p=progress.complete(p,revealed);
  assert.equal(progress.totalXp(p),0);
  assert.equal(p.results[0].usedHint,true);
  p=progress.complete(p,result(2));
  assert.equal(rewardFor(p,[],result(2),10).xp,0);
  assert.equal(rewardFor(p,[],result(3,1000,{usedHint:true}),10).recordDelta,null);
});
