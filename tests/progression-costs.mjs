import {createRequire} from "node:module";
import {gzipSync} from "node:zlib";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const b=require("../features/games/progression/balance.ts");
const {countries}=require("../app/lib/countries.ts");
const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const origins=[process.env.BASELINE_ORIGIN,process.env.TEST_ORIGIN||"http://127.0.0.1:3180"].filter(Boolean);
for(const origin of origins)if(!["localhost","127.0.0.1"].includes(new URL(origin).hostname))throw Error("Kun lokale målinger.");
let l=b.emptyLedger();
for(let i=0;i<1000;i++){
  l=b.applyEvent(l,{type:"numerix",result:{id:"numerix:practice:v1:easy:"+i,game:"numerix",mode:"practice",
    difficulty:"easy",durationMs:10000,usedHint:false,completedAt:"2026-06-15T12:00:00Z"}}).ledger;
}
l=b.applyEvent(l,{type:"geo",round:{id:"geo:synthetic",day:"2026-06-15",scope:"World",skill:"recall",daily:false,
  state:"complete",answers:countries.map(c=>({countryId:c.id,correct:true,day:"2026-06-15"}))}}).ledger;
const raw=JSON.stringify(l);
console.log("Lagring",JSON.stringify({numericTasks:1000,geoCountries:197,bytes:Buffer.byteLength(raw),gzipBytes:gzipSync(raw).length}));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try{
  for(const origin of origins)for(const route of ["/spill","/spill/numerix","/spill/land-for-land","/spill/min-profil"]){
    const context=await browser.newContext();
    const page=await context.newPage();
    await page.goto(origin+route,{waitUntil:"networkidle"});
    const data=await page.evaluate(()=>{
      const entries=performance.getEntriesByType("resource").filter(e=>e.name.includes("/_next/static/")&&e.name.includes(".js"));
      const unique=[...new Map(entries.map(e=>[e.name,e])).values()];
      return {files:unique.length,encodedBytes:unique.reduce((n,e)=>n+e.encodedBodySize,0),
        decodedBytes:unique.reduce((n,e)=>n+e.decodedBodySize,0)};
    });
    console.log(origin,route,JSON.stringify(data));await context.close();
  }
}finally{await browser.close();}
