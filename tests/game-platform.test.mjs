import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const engine = require("../features/games/numerix/engine.ts");
const board = require("../features/games/numerix/board.ts");
const progress = require("../features/games/progression/progression.ts");
const storage = require("../features/games/storage/player-storage.ts");
const release = require("../features/games/config/release.ts");
const { directionalFocus } = require("../features/games/numerix/focus-navigation.ts");
const legacy = JSON.parse(readFileSync(new URL("../features/games/numerix/legacy-daily.json", import.meta.url)));

function reference(expression) {
  const tokens = expression.match(/\d+|[()+−×÷]/g);
  assert.equal(tokens.join(""), expression.replace(/\s/g, ""));
  let i = 0; const numbers = [];
  function term() {
    if (/^\d+$/.test(tokens[i])) { const n = Number(tokens[i++]); numbers.push(n); return n; }
    assert.equal(tokens[i++], "(");
    const a = term(), op = tokens[i++], b = term();
    assert.equal(tokens[i++], ")");
    if (op === "+") return a+b;
    if (op === "−") return a-b;
    if (op === "×") return a*b;
    assert.equal(op, "÷"); assert.notEqual(b, 0); assert.equal(a%b, 0); return a/b;
  }
  const value = term(); assert.equal(i, tokens.length);
  return { value, numbers: numbers.sort((a,b) => a-b) };
}
test("tidligere dagsoppgaver beholder gyldige referanseløsninger", () => {
    assert.equal(legacy.length, 24);
    legacy.forEach((p, i) => {
      const result = reference(p.solution);
      assert.equal(result.value, p.target, String(i));
      assert.deepEqual(result.numbers, [...p.numbers].sort((a,b) => a-b));
      assert.ok(engine.hintMove(engine.tiles(p.numbers), p.target));
    });
});
test("deling og like brikker følger reglene", () => {
  assert.equal(engine.calculate(8,4,"÷"), 2);
  assert.equal(engine.calculate(7,2,"÷"), null);
  assert.equal(engine.calculate(2,0,"÷"), null);
  assert.equal(engine.calculate(2,5,"−"), -3);
  const [a,b] = engine.tiles([4,4]);
  assert.notEqual(a.id,b.id); assert.equal(engine.combine(a,b,"+","r").value,8);
  assert.equal(engine.combine(a,a,"+","r"),null);
});
test("piltaster følger raden og velger nærmeste kolonne ved vertikal flytting", () => {
  const rect = (left, top, width, height) => ({ left, right:left+width, top, bottom:top+height });
  const controls = [0, 100, 200, 300].map(x => rect(x,0,80,44));
  controls.push(rect(0,58,85,44), rect(95,58,120,44), rect(225,58,60,44));
  assert.equal(directionalFocus(controls,3,"ArrowLeft"),2);
  assert.equal(directionalFocus(controls,2,"ArrowLeft"),1);
  assert.equal(directionalFocus(controls,1,"ArrowLeft"),0);
  assert.equal(directionalFocus(controls,0,"ArrowLeft"),null);
  assert.equal(directionalFocus(controls,2,"ArrowDown"),6);
  assert.equal(directionalFocus(controls,5,"ArrowUp"),1);
  assert.equal(directionalFocus(controls,6,"ArrowDown"),null);
});
test("daglig oppgave er stabil og øving er separat", () => {
  assert.deepEqual(engine.dailyPuzzle("2026-08-11"),engine.dailyPuzzle("2026-08-11"));
  assert.notEqual(engine.dailyPuzzle("2026-08-11").id,engine.dailyPuzzle("2026-08-12").id);
  assert.notEqual(engine.dailyPuzzle("2026-08-11").id,engine.practicePuzzle("easy",0).id);
});
test("angre og omstart bevarer hintgrunnlag", () => {
  const p = { id:"numerix:practice:v1:easy:0", numbers:[8,4,6,3], target:18, difficulty:"easy" };
  let b = board.newBoard(p,true);
  b = board.selectTile(b,0,p,100);
  b = { ...b, operator:"÷" };
  b = board.selectTile(b,1,p,200);
  assert.equal(b.slots[0].value,2); assert.equal(b.slots[1],null);
  assert.deepEqual(b.undo[0].calculation,{left:8,operator:"÷",right:4,result:2});
  b = board.undoMove(b,300); assert.equal(b.slots[0].value,8); assert.equal(b.usedHint,true);
  assert.equal(b.undo.length,0);
  assert.equal(board.newBoard(p,b.usedHint).usedHint,true);
});
const result = { id:"numerix:practice:v1:easy:0", game:"numerix", mode:"practice", difficulty:"easy",
  durationMs:1234, usedHint:false, completedAt:"2026-08-11T12:00:00.000Z" };
test("XP, hint, duplikater og tidsrekorder", () => {
  let p = progress.freshPlayer();
  p = progress.markAssisted(p,result.id);
  p = progress.complete(p,result);
  assert.equal(progress.totalXp(p),0); assert.equal(progress.bestTime(p,"easy"),null);
  assert.equal(progress.complete(p,result),p);
  p = progress.complete(p,{...result,id:"numerix:practice:v1:easy:1",durationMs:2000});
  assert.equal(progress.totalXp(p),10); assert.equal(progress.bestTime(p,"easy"),2000);
  p = progress.complete(p,{...result,id:"numerix:practice:v1:hard:0",difficulty:"hard"});
  assert.equal(progress.totalXp(p),45);
});
function fakeStore(initial) {
  const data = new Map(Object.entries(initial)), touched = [];
  return { data, touched,
    getItem(k) { touched.push(k); return data.get(k) ?? null; },
    setItem(k,v) { touched.push(k); data.set(k,v); },
    removeItem(k) { touched.push(k); data.delete(k); },
    clear() { throw Error("Global sletting er forbudt"); },
  };
}
test("lokal lagring og sletting berører aldri økonomi eller geografihistorikk", () => {
  const unrelated = {"finance:synthetic":"private-test", "william-world-quiz-best-v1":"42"};
  const s = fakeStore(unrelated);
  assert.equal(storage.loadPlayer(s).enabled,false);
  const p = progress.complete(progress.freshPlayer(),result);
  assert.ok(storage.enableStorage(s,p)); assert.ok(storage.savePlayer(s,p));
  assert.equal(storage.loadPlayer(s).player.results.length,1);
  assert.ok(storage.deleteStorage(s));
  for (const [k,v] of Object.entries(unrelated)) assert.equal(s.data.get(k),v);
  assert.ok(s.touched.every(k => [storage.STORAGE_KEY,storage.CONSENT_KEY].includes(k)));
});
test("ødelagt eller utilgjengelig lagring overskrives ikke", () => {
  const s = fakeStore({[storage.CONSENT_KEY]:"yes",[storage.STORAGE_KEY]:"{broken"});
  const state = storage.loadPlayer(s);
  assert.equal(state.enabled,false); assert.ok(state.warning);
  assert.equal(storage.enableStorage(s,state.player),false);
  assert.equal(s.data.get(storage.STORAGE_KEY),"{broken");
  assert.equal(storage.loadPlayer({getItem(){throw Error("blocked");}}).enabled,false);
  assert.equal(storage.parsePlayer('{"version":2}'),null);
});
test("produksjon er stengt også ved en senere sammenslåing", () => {
  assert.equal(release.gamePreviewEnabled({NODE_ENV:"production",VERCEL_ENV:"production"}),false);
  assert.equal(release.gamePreviewEnabled({NODE_ENV:"production"}),false);
  assert.equal(release.gamePreviewEnabled({NODE_ENV:"production",VERCEL_ENV:"preview"}),true);
  assert.equal(release.gamePreviewEnabled({NODE_ENV:"development"}),true);
});

test("nullstilling og angre bevarer tid, hjelp og rekordvilkår", () => {
  const p = { id:"numerix:practice:v1:easy:0", numbers:[8,4,6,3], target:18, difficulty:"easy" };
  let b = { ...board.newBoard(p,true), startedAt:100, hintLevel:2, recordEligible:false };
  b = board.selectTile(b,0,p,200);
  b = board.selectTile({ ...b, operator:"÷" },1,p,300);
  b = board.undoMove(b,500);
  assert.equal(board.elapsed(b,700),600);
  b = board.resetBoard(b,p);
  assert.equal(board.elapsed(b,1000),900);
  assert.equal(b.usedHint,true); assert.equal(b.hintLevel,2); assert.equal(b.recordEligible,false);
  assert.deepEqual(b.slots.map(t=>t.value),p.numbers);
});
test("strategitips røper ingen tall eller regnetegn", () => {
  const { hintFor } = require("../features/games/numerix/hints.ts");
  const tip=hintFor(engine.tiles([8,4,6,3]),18,1,[],null);
  assert.doesNotMatch(tip,/[0-9+−×÷]/);
  const p=progress.complete(progress.freshPlayer(),result);
  assert.equal(progress.totalXp(p),10); assert.equal(progress.bestTime(p,"easy"),1234);
  const interrupted=progress.complete(progress.freshPlayer(),{...result,recordEligible:false});
  assert.equal(progress.totalXp(interrupted),10); assert.equal(progress.bestTime(interrupted,"easy"),null);
  assert.equal(progress.complete(interrupted,result),interrupted);
});

test("aktiv klassisk oppgave kan finnes igjen uten å bytte vanskelighetsgrad", () => {
  const p=engine.practicePuzzle("medium",7);
  assert.equal(engine.activePracticeIndex("medium",[p.id]),7);
  assert.equal(engine.activePracticeIndex("easy",[p.id]),null);
});

test("tiden går også mens et feilslått brett venter på angre eller nullstilling", () => {
  const p={ id:"test", numbers:[1,2,3,4], target:99, difficulty:"easy" };
  let b={...board.newBoard(p),startedAt:100};
  for(const [a,c,t] of [[0,1,200],[0,2,300],[0,3,400]]) {
    b=board.selectTile(b,a,p,t);
    b=board.selectTile({...b,operator:"+"},c,p,t);
  }
  assert.equal(b.status,"stuck");
  assert.equal(board.elapsed(b,900),800);
  assert.equal(board.elapsed(board.resetBoard(b,p),1000),900);
});

test("bare eksplisitt produksjonsvalg åpner vanlige spill, aldri demoer",()=>{
  const prod={NODE_ENV:"production",VERCEL_ENV:"production"};
  for(const env of [prod,{...prod,SPILL_PUBLIC_BETA:"true"},{NODE_ENV:"production",SPILL_PUBLIC_BETA:"1"}])
    assert.equal(release.gameRoutesEnabled(env),false);
  const beta={...prod,SPILL_PUBLIC_BETA:"1"};
  assert.equal(release.gameRoutesEnabled(beta),true);
  assert.equal(release.gamePreviewEnabled(beta),false);
  for(const demo of ["ny","erfaren","",["ny","underveis"]]){
    assert.equal(release.gameRoutesEnabled(beta,demo),false);
    assert.equal(release.gameRoutesEnabled({...beta,VERCEL_ENV:"preview"},demo),true);
  }
  assert.equal(release.publicBetaEnabled({...beta,VERCEL_ENV:"preview"}),false);
});

test("kvotefeil ved samtykke etterlater ingen profildata",()=>{
  const data=new Map([["budget-v2","syntetisk"]]);
  const store={getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k),setItem(k,v){
    if(k===storage.CONSENT_KEY)throw new Error("quota");
    data.set(k,v);
  }};
  assert.equal(storage.enableStorage(store,progress.freshPlayer()),false);
  assert.deepEqual([...data],[["budget-v2","syntetisk"]]);
});

test("en lokal spillhendelse skal ikke angre en annen fanes profilredigering",()=>{
  const previous=progress.freshPlayer();
  const stored={...previous,name:"Syntetisk",avatar:"prism",hideTimer:true};
  const id="numerix:practice:v1:easy:1";
  const merged=storage.mergePlayer(stored,{...previous,active:[id]},previous);
  assert.deepEqual(merged,{...stored,active:[id]});
  assert.equal(storage.mergePlayer(stored,{...previous,name:"Ny"},previous).name,"Ny");
});

test("avvis demoer før strømming, la vanlige mestringsruter og økonomi være i fred",()=>{
  const {config,proxy}=require("../proxy.ts");
  const {NextRequest}=require("next/server");
  const {unstable_doesMiddlewareMatch:matches}=require("next/experimental/testing/server");
  const old=process.env.VERCEL_ENV;
  try{
    for(const url of ["/budget","/min-okonomi","/aarsplan","/verdensquiz","/api/leaderboard"])
      assert.equal(matches({config,url}),false);
    for(const path of ["/spill/feiring-demo","/spill/daglig-demo","/spill/progresjon-demo",
      "/spill/land-for-land/mestring?demo=ny","/spill/land-for-land/oving?demo="]){
      assert.equal(matches({config,url:path}),true);
      const request=new NextRequest("https://tools.williamhagen.no"+path);
      process.env.VERCEL_ENV="production";
      assert.equal(proxy(request).status,404);
      process.env.VERCEL_ENV="preview";
      assert.equal(proxy(request).status,200);
    }
    process.env.VERCEL_ENV="production";
    assert.equal(proxy(new NextRequest("https://tools.williamhagen.no/spill/land-for-land/oving?skill=name")).status,200);
  }finally{if(old===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=old;}
});
