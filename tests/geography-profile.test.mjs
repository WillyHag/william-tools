import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {geographyKeys,geographyRecords}=require("../features/games/geography/records.ts");
test("historikk leses bare ved samtykke og bare fra kjente spillnøkler",()=>{
  assert.deepEqual(geographyRecords(false,"2026-12-30",()=>{throw Error("Uventet lesing")}),{enabled:false,records:[]});
  const allowed=new Set(geographyKeys("2026-12-30").flatMap(([,k])=>[k,k+"-count",k+"-time"]));
  const values=new Map([["william-world-quiz-best-v2-World","75"],["william-world-quiz-best-v2-World-count","150"],
    ["william-world-quiz-best-v2-Daily-2026-12-30","0"],["william-world-quiz-best-Africa","ugyldig"]]);
  const result=geographyRecords(true,"2026-12-30",k=>{assert.ok(allowed.has(k));return values.get(k)??null});
  assert.deepEqual(result.records,[{label:"Hele verden",score:75,count:150,seconds:null},
    {label:"Dagens utfordring · 2026-12-30",score:0,count:null,seconds:null}]);
});
