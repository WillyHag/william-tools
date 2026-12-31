/* eslint-disable @typescript-eslint/no-require-imports -- Local measurements. */
const fs=require("node:fs");
const zlib=require("node:zlib");
const { performance }=require("node:perf_hooks");
require("../tests/game-platform-loader.cjs");
const engine=require("../features/games/numerix/engine.ts");
const raw=fs.readFileSync("features/games/numerix/catalogue.json");
const sample=Array.from({length:100},(_,i)=>engine.practicePuzzle(["easy","medium","hard","expert"][i%4],i));
function measure(name,count,fn) {
  for(let i=0;i<10;i++) fn(i);
  const start=performance.now();
  for(let i=0;i<count;i++) fn(i);
  console.log(name,((performance.now()-start)/count).toFixed(3),"ms per kall, n =",count);
}
measure("Oppgavevalg",1000,i=>engine.choosePracticeIndex("easy",i,[]));
measure("Løsning",100,i=>engine.solvePuzzle(sample[i%100]));
measure("Hint",100,i=>engine.hintMove(engine.tiles(sample[i%100].numbers),sample[i%100].target));
measure("Alternative løsninger",40,i=>engine.otherSolutions(sample[i%100]));
console.log("Katalog byte",raw.length,"gzip",zlib.gzipSync(raw).length);
if(global.gc) {
  global.gc(); const before=process.memoryUsage().heapUsed;
  const copies=Array.from({length:30},()=>JSON.parse(raw));
  global.gc(); console.log("Omtrentlig heap per innlest katalog",Math.round((process.memoryUsage().heapUsed-before)/copies.length),"byte");
}
