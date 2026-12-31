import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const { rewardFor }=require("../features/games/progression/rewards.ts");
const { freshPlayer }=require("../features/games/progression/progression.ts");
const result={id:"new",game:"numerix",mode:"practice",difficulty:"medium",durationMs:18400,usedHint:false,completedAt:"2026-01-01T00:00:00Z"};
test("belønning kombinerer nivå, rekord og øktmilepæl",()=>{
  const p=freshPlayer();
  p.results=[{...result,id:"old",durationMs:20700,xp:90}];
  const session=[{...result,id:"a",xp:20},{...result,id:"b",xp:20}];
  const r=rewardFor(p,session,result,20);
  assert.equal(r.tier,3); assert.equal(r.levelAfter,2); assert.equal(r.after,110);
  assert.equal(r.recordDelta,2300); assert.equal(r.milestone,3);
  const assisted=rewardFor(p,session,{...result,usedHint:true},0);
  assert.equal(assisted.tier,0); assert.equal(assisted.recordDelta,null);
  assert.equal(assisted.after,90); assert.equal(assisted.streak,0);
});
test("milepæler og rekord krever uavhengige resultater",()=>{
  const p=freshPlayer();
  for(const n of [3,5,10]) {
    const s=Array.from({length:n-1},(_,i)=>({...result,id:String(i),xp:20}));
    assert.equal(rewardFor(p,s,result,20).milestone,n);
    s.push({...result,id:"hint",usedHint:true,xp:0});
    assert.equal(rewardFor(p,s,result,20).streak,1);
  }
});

test("avbrutt forsøk kan ikke gi tidsrekord",()=>{
  const p=freshPlayer();
  p.results=[{...result,id:"old",durationMs:20700,xp:20}];
  assert.equal(rewardFor(p,[],{...result,recordEligible:false},20).recordDelta,null);
});
