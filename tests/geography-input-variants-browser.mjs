import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const engines=require(process.env.PLAYWRIGHT_PATH||"playwright");
const engine=process.env.BROWSER_ENGINE||"chromium";
const browser=await engines[engine].launch(engine==="chromium"?{executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox"]}:{});
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
assert.ok(["localhost","127.0.0.1"].includes(new URL(origin).hostname));
try{
 for(const path of ["/spill/land-for-land","/verdensquiz"])for(const variant of ["a","b","c","d"]){
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  await context.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+path+"?inputTest="+variant);
  await page.getByRole("button",{name:/Start quizzen/}).click();
  const isolated=variant==="c"||variant==="d";
  const input=isolated?page.frameLocator("iframe.geo-isolated-answer").locator("#game-entry"):page.locator("#game-entry");
  await input.waitFor();
  assert.equal(await input.getAttribute("type"),variant==="b"||variant==="d"?"search":"text");
  assert.equal(await input.getAttribute("autocorrect"),"on");
  assert.equal(await input.getAttribute("spellcheck"),"true");
  assert.equal(await input.evaluate(e=>e.form),null);
  for(const [i,name] of ["UK","Ukraine","Niger","Nigeria","Guinea","Guinea-Bissau"].entries()){
   await input.fill(name);
   await page.waitForFunction(n=>Number(document.querySelector(".hud strong").textContent)===n,i+1);
  }
  await input.fill("Niger");
  await input.press("Enter");
  assert.equal(await input.inputValue(),"");
  await page.getByRole("button",{name:/Nullstill kart til/}).click();
  if(engine==="chromium"){
   const map=page.locator("#quiz-review-map svg[role=img]");
   const box=await map.boundingBox(),x=box.x+box.width*.55,y=box.y+box.height*.45;
   const cdp=await context.newCDPSession(page);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-60,y}]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   await cdp.detach();
   assert.ok(await input.evaluate(e=>e.ownerDocument.activeElement===e),"Kartbevegelse beholder fokus");
  }
  if(isolated){
   await input.press("Escape");
   await page.getByRole("dialog",{name:"Runden er pauset"}).waitFor();
   await page.getByRole("button",{name:"Fortsett runden"}).click();
  }
  await page.getByRole("button",{name:"Pause",exact:true}).click();
  await page.getByRole("button",{name:"Fortsett runden"}).click();
  await input.waitFor();
  await input.fill("kuqait");
  await input.selectText();
  await input.evaluate(e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"Kuwait ");e.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.waitForFunction(()=>Number(document.querySelector(".hud strong").textContent)===7);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(engine,path,variant,"bestått");
 }
}finally{await browser.close();}
