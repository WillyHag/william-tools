import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("../tests/game-platform-loader.cjs");
const {demoMastery}=require("../features/games/geography/demo.ts");
const {emptyMastery,applyMastery}=require("../features/games/geography/mastery.ts");
const {countries}=require("../app/lib/countries.ts");
const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
if(!["localhost","127.0.0.1"].includes(new URL(origin).hostname))throw Error("Kun lokal måling");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try{
 for(const route of process.argv.slice(2)){
  const context=await browser.newContext();
  await context.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
  const page=await context.newPage();
  await page.goto(origin+route,{waitUntil:"networkidle"});
  if(route.includes("/mestring"))await page.locator("svg[role=img] path[data-country-id]").first().waitFor({timeout:60000});
  const sizes=await page.evaluate(()=>performance.getEntriesByType("resource").map(e=>({name:e.name,bytes:e.encodedBodySize})));
  const sum=p=>sizes.filter(r=>p.test(new URL(r.name).pathname)).reduce((n,r)=>n+r.bytes,0);
  console.log(JSON.stringify({route,js:sum(/\.js$/),css:sum(/\.css$/),map:sum(/\/atlas\/countries-50m\.json$/)}));
  await context.close();
 }
 let stress=emptyMastery();
 for(let i=0;i<40;i++)for(const skill of ["recall","name","locate"]){
  const day=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10);
  stress=applyMastery(stress,{version:1,id:"stress:"+i+":"+skill,day,skill,answers:countries.map(c=>({countryId:c.id,correct:i%5!==0}))});
 }
 console.log(JSON.stringify({storageUtf8Bytes:Object.fromEntries(["ny","underveis","erfaren"].map(d=>[d,Buffer.byteLength(JSON.stringify(demoMastery(d)))])),
   allCountriesThreeSkillsFortyDays:Buffer.byteLength(JSON.stringify(stress))}));
}finally{await browser.close();}
