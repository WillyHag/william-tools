import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {appendRound,parseRounds,validRound,comparisonKey,comparableRounds,MAX_ROUNDS,GEO_RULES}=require("../features/games/geography/history.ts");
const base={version:1,rules:GEO_RULES,id:"geo:1",mode:"map",scope:"World",startedAt:"2026-12-30T10:00:00.000Z",
 completedAt:"2026-12-30T10:01:00.000Z",durationMs:60000,activeMs:58000,available:197,correct:4,incorrect:1,state:"ended",
 assistance:"none",recordEligible:true,xpEligible:false,observations:[{countryId:"norway",kind:"presented",utcDate:"2026-12-30"},
 {countryId:"norway",kind:"incorrect",selectedId:"sweden",utcDate:"2026-12-30"},{countryId:"norway",kind:"identified",responseMs:1200,utcDate:"2026-12-30"}]};
test("validering, idempotens, avgrensning og korrupte data",()=>{
 assert.ok(validRound(base));assert.equal(appendRound([base],base).length,1);
 assert.equal(appendRound(Array.from({length:MAX_ROUNDS},(_,i)=>({...base,id:"geo:"+i})),{...base,id:"geo:new"}).length,MAX_ROUNDS);
 assert.deepEqual(parseRounds("{"),[]);assert.deepEqual(parseRounds('{"version":2,"rounds":[]}'),[]);
 assert.equal(validRound({...base,observations:[{countryId:"unknown",kind:"identified"}]}),false);
 assert.equal(validRound({...base,observations:[{countryId:"norway",kind:"identified",utcDate:"ukjent"}]}),false);
 assert.equal(validRound({...base,correct:198}),false);
 assert.deepEqual(parseRounds(JSON.stringify({version:1,rounds:[base,base,{}]})),[base]);
});
test("sammenligning krever lik modus, område, antall, regler og hjelp",()=>{
 for(const change of [{mode:"text"},{scope:"Europe"},{available:50},{rules:"v2"},{assistance:"practice"}])
  assert.notEqual(comparisonKey(base),comparisonKey({...base,...change}));
 assert.equal(comparableRounds([{...base,id:"geo:2"},{...base,id:"geo:3",recordEligible:false}],base).length,1);
 assert.notEqual(comparisonKey({...base,scope:"Daily"}),comparisonKey({...base,scope:"Daily",startedAt:"2026-12-31T10:00:00.000Z"}));
});
