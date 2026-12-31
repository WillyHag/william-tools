/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS test utility. */
/* Compare production webpack manifests and gzip sizes without changing release gates. */
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),zlib=require("node:zlib");
const [base,work]=process.argv.slice(2);
if(!base||!work)throw Error("Bruk node tests/daily-sharing-costs.cjs <grunnlag> <arbeid>");
function sizes(root,route,moduleName) {
  const next=path.join(root,".next"),sandbox={};
  vm.runInNewContext(fs.readFileSync(path.join(next,"server/app",route,"page_client-reference-manifest.js"),"utf8"),sandbox);
  const manifest=sandbox.__RSC_MANIFEST["/"+route+"/page"];
  const build=JSON.parse(fs.readFileSync(path.join(next,"build-manifest.json"),"utf8"));
  const js=new Set(build.rootMainFiles),css=new Set();
  for(const [key,m] of Object.entries(manifest.clientModules)){
    if(/features\/games\/components\/platform(?:-boundary)?\.tsx$/.test(key)||key.endsWith(moduleName)){
      for(const f of m.chunks)if(f.endsWith(".js"))js.add(f);
    }
  }
  for(const entries of Object.values(manifest.entryCSSFiles))for(const item of entries)css.add(item.path);
  const count=set=>[...set].reduce((n,f)=>n+zlib.gzipSync(fs.readFileSync(path.join(next,f))).length,0);
  return {js:count(js),css:count(css)};
}
for(const [route,component] of [["spill","components/sections.tsx"],["spill/numerix","numerix/game.tsx"],
  ["spill/land-for-land","geography/game.tsx"],["spill/min-profil","components/profile.tsx"]]){
  const a=sizes(base,route,component),b=sizes(work,route,component);
  console.log(route,JSON.stringify({base:a,updated:b,delta:{js:b.js-a.js,css:b.css-a.css}}));
}
require("./game-platform-loader.cjs");
const {emptyLedger}=require("../features/games/progression/balance.ts");
const {addDaily,shiftDay}=require("../features/games/progression/daily-history.ts");
const original=emptyLedger(),next=structuredClone(original);
const sample={qualified:true,assisted:false,durationMs:38000,xp:15,medals:[]};
for(let i=0;i<400;i++){
  const day=shiftDay("2025-01-01",i);
  next.dailyHistory=addDaily(next.dailyHistory,day,"numerix",sample);
  next.dailyHistory=addDaily(next.dailyHistory,day,"land-for-land",{...sample,correct:18,total:30});
}
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
console.log("400 dager",JSON.stringify({base:bytes(original),updated:bytes(next),delta:bytes(next)-bytes(original)}));
