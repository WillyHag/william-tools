import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||"playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
if(!["localhost","127.0.0.1"].includes(new URL(origin).hostname)) throw Error("Bare lokal måling er tillatt.");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try {
 for(const route of (process.argv.slice(2).length?process.argv.slice(2):["/spill","/spill/arkade","/spill/numerix","/verdensquiz","/spill/land-for-land"])) {
  const context=await browser.newContext({serviceWorkers:"block"});
  await context.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
  const page=await context.newPage();
  await page.goto(origin+route,{waitUntil:"networkidle"});
  if(route.includes("verdensquiz")||route.includes("land-for-land"))
    await page.locator("#quiz-review-map svg[role=img]").first().waitFor({timeout:60000});
  const resources=await page.evaluate(()=>performance.getEntriesByType("resource").map(e=>({name:e.name,bytes:e.encodedBodySize})));
  const sum=pattern=>resources.filter(r=>pattern.test(new URL(r.name).pathname)).reduce((n,r)=>n+r.bytes,0);
  console.log(JSON.stringify({route,js:sum(/\.js$/),css:sum(/\.css$/),map:sum(/\/atlas\/countries-50m\.json$/),mapRequests:resources.filter(r=>r.name.includes("/atlas/countries-50m.json")).length}));
  await context.close();
 }
} finally {await browser.close();}
