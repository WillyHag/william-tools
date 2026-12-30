import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const engine=require("../features/games/numerix/engine.ts");
const solver=require("../features/games/numerix/solver.ts");
const { assess, canonical, levels }=require("../features/games/numerix/difficulty.ts");
const { hintFor }=require("../features/games/numerix/hints.ts");
const board=require("../features/games/numerix/board.ts");
const progress=require("../features/games/progression/progression.ts");
const storage=require("../features/games/storage/player-storage.ts");
const { utcDay, numerixDailyId }=require("../features/games/config/daily.ts");
const catalogue=JSON.parse(readFileSync(new URL("../features/games/numerix/catalogue.json",import.meta.url)));

// Independent subset dynamic programming with BigInt. No production arithmetic,
// expression parsing or search is used to establish reachability.
function referenceReachable(numbers, target) {
  const sets=Array.from({length:16},()=>new Set());
  numbers.forEach((n,i)=>sets[1<<i].add(BigInt(n)));
  const limit=1000000n, goal=BigInt(target);
  for (let mask=1;mask<16;mask++) {
    if ((mask & (mask-1)) === 0) continue;
    for (let left=(mask-1)&mask;left;left=(left-1)&mask) {
      const right=mask^left;
      if (!right || left>right) continue;
      for (const a of sets[left]) for (const b of sets[right]) {
        const values=[a+b,a-b,b-a,a*b];
        if (b!==0n && a%b===0n) values.push(a/b);
        if (a!==0n && b%a===0n) values.push(b/a);
        for (const v of values) {
          if (v < -limit || v > limit) continue;
          if (mask===15 && v===goal) return true;
          if (mask!==15) sets[mask].add(v);
        }
      }
    }
  }
  return false;
}

test("alle 4000 katalogoppgaver er unike, løsbare og riktig klassifisert", () => {
  const ids=new Set();
  for (const level of levels) {
    assert.equal(catalogue[level].length,1000,level);
    const numberCounts=new Map(), targetCounts=new Map();
    for (const [a,b,c,d,target,score] of catalogue[level]) {
      const numbers=[a,b,c,d], key=canonical(numbers,target);
      const numberKey=numbers.join("-");
      numberCounts.set(numberKey,(numberCounts.get(numberKey)||0)+1);
      targetCounts.set(target,(targetCounts.get(target)||0)+1);
      assert.ok(!ids.has(key),"Duplikat " + key); ids.add(key);
      assert.ok(numbers.every(n=>Number.isInteger(n)&&n>0));
      assert.ok(referenceReachable(numbers,target),level + " " + key);
      const rating=assess(numbers,target);
      assert.ok(rating, key); assert.equal(rating.level,level,key); assert.equal(rating.score,score,key);
      if (level==="easy") assert.equal(rating.divisionRequired,false,key);
    }
    assert.ok(Math.max(...numberCounts.values()) <= {easy:6,medium:4,hard:3,expert:3}[level]);
    assert.ok(Math.max(...targetCounts.values()) <= {easy:45,medium:25,hard:20,expert:15}[level]);
  }
  assert.equal(ids.size,4000);
});
test("løseren håndterer like brikker, retning, grenser og ekvivalente uttrykk", () => {
  assert.ok(solver.solveOne(engine.tiles([8,4,6,3]),18));
  assert.ok(solver.solveOne(engine.tiles([2,2,3,3]),9));
  assert.equal(solver.solveOne(engine.tiles([2,2]),99),null);
  assert.equal(engine.calculate(7,2,"÷"),null);
  assert.equal(engine.calculate(1,0,"÷"),null);
  assert.equal(engine.calculate(2,5,"−"),-3);
  assert.equal(engine.calculate(1000000,2,"×"),null);
  assert.equal(engine.calculate(1.5,1,"+"),null);
  const n=v=>({key:"n"+v});
  const shape=solver.combineShape;
  assert.equal(shape(shape(n(8),n(3),"−"),n(4),"+").key,shape(shape(n(8),n(4),"+"),n(3),"−").key);
  assert.equal(shape(shape(n(8),n(4),"÷"),n(3),"×").key,shape(shape(n(8),n(3),"×"),n(4),"÷").key);
  const all=solver.solutions(engine.tiles([2,2,3,3]),9);
  assert.equal(new Set(all.map(s=>s.key)).size,all.length);
  const cancellation=shape(n(8),shape(n(8),shape(n(7),n(4),"−"),"−"),"−").key;
  const cancelled=solver.solutions(engine.tiles([4,7,8,8]),3).find(s=>s.key===cancellation);
  assert.ok(cancelled); assert.equal(cancelled.clean,false);
});
test("de 40 dokumenterte løsningsveiene kan spilles av med uavhengig heltallsregning", () => {
  for (const level of levels) for (const row of catalogue[level].slice(0,10)) {
    const puzzle={numbers:row.slice(0,4),target:row[4]};
    const solution=engine.solvePuzzle(puzzle);
    assert.ok(solution); assert.equal(solution.steps.length,3);
    const available=new Map(puzzle.numbers.map((v,i)=>["n"+i,BigInt(v)]));
    solution.steps.forEach((step,i)=>{
      assert.notEqual(step.a,step.b);
      assert.ok(available.has(step.a) && available.has(step.b));
      const a=available.get(step.a), b=available.get(step.b);
      let value;
      if (step.op==="+") value=a+b;
      else if (step.op==="−") value=a-b;
      else if (step.op==="×") value=a*b;
      else {
        assert.equal(step.op,"÷"); assert.notEqual(b,0n); assert.equal(a%b,0n); value=a/b;
      }
      assert.ok(value >= -1000000n && value <= 1000000n);
      assert.equal(BigInt(step.value),value);
      available.delete(step.a); available.delete(step.b); available.set("s"+i,value);
    });
    assert.deepEqual([...available.values()],[BigInt(puzzle.target)]);
  }
});
test("hint, blindvei og angre gir gyldige råd", () => {
  const puzzle={numbers:[8,4,6,3],target:18};
  let b=board.newBoard(puzzle);
  assert.match(hintFor(b.slots,18,1,b.undo,null),/Se etter/);
  assert.match(hintFor(b.slots,18,2,b.undo,null),/Se nærmere/);
  assert.match(hintFor(b.slots,18,3,b.undo,null),/Prøv/);
  b=board.selectTile(b,1,puzzle,10); b={...b,operator:"−"};
  b=board.selectTile(b,3,puzzle,20);
  const possible=solver.solveOne(b.slots.filter(Boolean),18);
  assert.equal(possible,null);
  assert.match(hintFor(b.slots,18,3,b.undo,null),/Angre det siste trekket/);
  const dead=[{id:"n0",value:1,expression:"1"},{id:"n1",value:1,expression:"1"}];
  assert.equal(solver.solveOne(dead,100),null);
  b=board.undoMove(b,30); assert.equal(b.slots.filter(Boolean).length,4);
});
test("utvalg unngår nylige oppgaver og har en avgrenset reserve", () => {
  const ids=Array.from({length:1000},(_,i)=>engine.practicePuzzle("easy",i).id);
  assert.equal(engine.choosePracticeIndex("easy",0,[ids[0],ids[1]]),2);
  assert.equal(engine.choosePracticeIndex("easy",27,[...ids.slice(1),ids[0]]),1);
  assert.equal(engine.practicePuzzle("easy",1000).id,ids[0]);
});
test("daglig versjon, UTC-overskifte og uavhengig øvingsnivå", () => {
  const fingerprint=createHash("sha256").update(JSON.stringify(catalogue.easy.slice(0,1000).map(r=>r.slice(0,5)))).digest("hex");
  assert.equal(fingerprint,"e54ffc407826c214c353eb66e889332483300e40f0995f464039b9f024e5e708");
  assert.equal(utcDay(new Date("2027-01-31T23:59:59.999Z")),"2027-01-31");
  assert.equal(utcDay(new Date("2027-02-01T00:00:00Z")),"2027-02-01");
  assert.equal(numerixDailyId("2027-01-31"),"numerix:daily:v1:2027-01-31");
  assert.equal(numerixDailyId("2027-02-01"),"numerix:daily:v2:2027-02-01");
  assert.deepEqual(engine.dailyPuzzle("2027-02-01"),engine.dailyPuzzle("2027-02-01"));
  const keys=new Set();
  for (let i=0;i<1000;i++) {
    const day=new Date(Date.UTC(2027,1,1+i)).toISOString().slice(0,10), p=engine.dailyPuzzle(day);
    assert.equal(p.difficulty,"easy"); keys.add(canonical(p.numbers,p.target));
  }
  assert.equal(keys.size,1000);
});
test("avviste oppgaveeksempler har ingen lovlig løsning", () => {
  for (const [numbers,target] of [[[1,2,3,4],59],[[2,3,4,5],97],[[4,5,6,7],149],[[6,7,8,9],199]]) {
    assert.equal(referenceReachable(numbers,target),false);
    assert.equal(assess(numbers,target),null);
  }
});
test("hjelp, løsning, gamle profiler, rekorder og XP forblir adskilt", () => {
  let p=progress.freshPlayer();
  const a=engine.practicePuzzle("hard",0).id, b=engine.practicePuzzle("hard",1).id;
  p=progress.markAssisted(p,a,true);
  const base={game:"numerix",mode:"practice",difficulty:"hard",durationMs:1200,usedHint:false,completedAt:"2027-02-01T12:00:00Z"};
  p=progress.complete(p,{...base,id:a});
  assert.equal(p.results[0].xp,0); assert.equal(p.results[0].solutionRevealed,true);
  assert.equal(progress.bestTime(p,"hard"),null);
  p=progress.complete(p,{...base,id:b});
  assert.equal(progress.totalXp(p),35); assert.equal(progress.complete(p,{...base,id:b}),p);
  assert.deepEqual(progress.numerixStats(p),{total:2,independent:1,assisted:1,revealed:1,streak:1,xp:35,daily:0,practice:2,averageMs:1200});
  assert.ok(storage.parsePlayer(JSON.stringify(p)));
  const old={version:1,name:"",avatar:"orbit",assisted:[],results:[]};
  assert.ok(storage.parsePlayer(JSON.stringify(old)));
});
