import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdirSync} from "node:fs";
import {mapPoint} from "./map-pointer.mjs";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {countries}=require("../app/lib/countries.ts");
const engines=require(process.env.PLAYWRIGHT_PATH||"playwright");
const engine=process.env.BROWSER_ENGINE||"chromium";
const browser=await engines[engine].launch(engine==="chromium"
  ?{executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox"]}:{});
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
assert.ok(["localhost","127.0.0.1"].includes(new URL(origin).hostname),"Kun lokal testing");
const shots=process.env.SCREENSHOT_DIR;
if(shots)mkdirSync(shots,{recursive:true});
const map=page=>page.locator("#quiz-review-map svg[role=img]");
const field=page=>page.locator(":is(#quiz-answer,#game-entry)");
const count=async page=>Number(await page.locator(".hud strong").first().innerText());
const view=async page=>(await map(page).getAttribute("viewBox")).split(" ").map(Number);
async function settleMap(page){
 await map(page).evaluate(svg=>new Promise((resolve,reject)=>{
  let last="",stable=0,frames=0;
  function frame(){
   const r=svg.getBoundingClientRect(),value=[svg.getAttribute("viewBox"),r.width,r.height].join(":");
   stable=value===last?stable+1:0;last=value;
   if(stable>=5)resolve();
   else if(++frames>120)reject(new Error("Kartet stabiliserte seg ikke"));
   else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
 }));
}
async function contextFor(viewport,dark=false){
 const mobile=viewport.width<=760 || viewport.height<=500;
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce"});
 await context.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[],eligible:true,attemptToken:"synthetic"}}));
 await context.addInitScript(()=>{
  const v=new EventTarget();
  let height=null;
  Object.defineProperty(v,"height",{get:()=>height??innerHeight});
  Object.assign(v,{width:innerWidth,offsetTop:0,offsetLeft:0,scale:1});
  Object.defineProperty(window,"visualViewport",{configurable:true,value:v});
  window.__geoViewport=(value,top=0)=>{height=value;v.offsetTop=top;v.dispatchEvent(new Event("resize"));};
 });
 const page=await context.newPage();
 if(dark)await page.addInitScript(()=>{window.__geoDark=true;});
 return {context,page};
}
async function start(page,path="/spill/land-for-land",mode="type",scope){
 await page.goto(origin+path);
 if(await page.evaluate(()=>window.__geoDark))
  await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
 if(mode==="map")await page.getByRole("button",{name:/Finn landet på kartet/}).click();
 if(scope)await page.getByRole("button",{name:new RegExp("^"+scope)}).click();
 await page.getByRole("button",{name:/Start quizzen/}).click();
 await map(page).waitFor();
 await map(page).locator("path[data-country-id]").first().waitFor({timeout:60000});
}
async function shot(page,name,height){
 if(shots)await page.screenshot({path:shots+"/"+name+".png",...(height?{clip:{x:0,y:0,width:390,height}}:{})});
}
async function touchGesture(context,page,points){
 if(engine!=="chromium")return;
 const cdp=await context.newCDPSession(page);
 await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:points[0]});
 for(const p of points.slice(1))await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:p});
 await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await cdp.detach();
}
try{
 for(const [width,height] of process.env.FOCUS_TAIL?[]:[[320,568],[375,667],[375,812],[390,844],[414,896],[430,932],[844,390],[932,430]]){
  const {context,page}=await contextFor({width,height});
  await start(page);
  await page.waitForFunction(()=>{
   const r=document.querySelector("#quiz-review-map svg[role=img]").getBoundingClientRect();
   return r.height>0&&r.bottom<=innerHeight+1;
  });
  const input=field(page);
  assert.equal(await input.getAttribute("type"),"text");
  assert.equal(await input.getAttribute("id"),"game-entry");
  assert.equal(await input.getAttribute("name"),null);
  assert.equal(await input.getAttribute("placeholder"),"Skriv svar");
  assert.equal(await input.evaluate(e=>e.form),null);
  assert.equal(await page.getByLabel("Svar i geografispillet").count(),1);
  assert.equal(await input.getAttribute("inputmode"),"text");
  assert.equal(await input.getAttribute("autocorrect"),"on");
  assert.equal(await input.getAttribute("spellcheck"),"true");
  assert.equal(await input.getAttribute("lang"),"nb");
  assert.equal(await input.getAttribute("autocomplete"),"off");
  assert.ok(await input.evaluate(e=>e===document.activeElement));
  assert.equal(await page.getByRole("navigation",{name:"Kartutsnitt"}).isVisible(),false);
  assert.equal(await page.getByRole("button",{name:"Zoom inn på kartet"}).isVisible(),false);
  const layout=await page.evaluate(()=>{
   const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();
   return {hud:r(".hud"),input:r(":is(#quiz-answer,#game-entry)"),map:r("#quiz-review-map svg[role=img]"),
     width:document.documentElement.scrollWidth};
  });
  assert.ok(layout.width<=width,"Horisontalt overløp "+width);
  assert.ok(layout.map.top>=layout.input.bottom-1&&layout.map.bottom<=height+1,"Kart og felt "+width+" "+JSON.stringify(layout));
  assert.ok(layout.map.height>=height*.65,"Kartandel "+width+" "+layout.map.height);
  if(width===390){
   await shot(page,"after-mobile");
   await settleMap(page);
   const before=await view(page);
   await page.evaluate(()=>window.__geoViewport(510));
   await page.waitForFunction(()=>document.querySelector(".geo-mobile-playing").getBoundingClientRect().height===510);
   const reduced=await map(page).boundingBox();
   assert.ok(reduced.y+reduced.height<=511);
   assert.ok(await input.evaluate(e=>e===document.activeElement));
   await shot(page,"after-keyboard-simulated",510);
   await page.evaluate(()=>window.__geoViewport(844));
   await page.waitForFunction(()=>document.querySelector(".geo-mobile-playing").getBoundingClientRect().height===844);
   await settleMap(page);
   const restored=await view(page);
   assert.ok(Math.abs(restored[0]+restored[2]/2-(before[0]+before[2]/2))<2,
     "Kartets sentrum etter tastatur: "+JSON.stringify({before,restored}));
   await input.fill("kuqait");
   // A native replacement may replace the entire word and append whitespace.
   await input.selectText();
   await page.keyboard.insertText("Kuwait ");
   assert.equal(await count(page),1);
   for(const [name,n] of [["UK",2],["Ukraine",3],["Niger",4]]){
    await input.pressSequentially(name);
    assert.equal(await count(page),n,name);
   }
   await input.fill("Niger");
   assert.equal(await count(page),4);
   assert.match(await input.inputValue(),/Niger/);
   await input.press("ControlOrMeta+A");
   await page.keyboard.insertText("Nigeria ");
   assert.equal(await count(page),5);
   for(const [name,n] of [["Guinea",6],["Guinea-Bissau",7],["Equatorial Guinea",8],["Norge",9],["Japan",10]]){
    await input.pressSequentially(name);
    assert.equal(await count(page),n,name);
   }
   assert.equal(await page.locator(".hud > div:first-child > strong:visible").count(),1,
     "Bare tiden vises som eget statusfelt på mobil");
   await input.dispatchEvent("compositionstart");
   await input.evaluate(el=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"Finland");
    el.dispatchEvent(new InputEvent("input",{bubbles:true,inputType:"insertCompositionText",isComposing:true}));
   });
   assert.equal(await count(page),10,"Venter på komposisjon");
   await input.dispatchEvent("compositionend",{data:"Finland"});
   assert.equal(await count(page),11,"Komposisjon registreres straks");
   await page.getByRole("button",{name:"Tøm svarfelt"}).click();
   assert.ok(await input.evaluate(e=>e===document.activeElement));
   const box=await map(page).boundingBox(),x=box.x+box.width*.55,y=box.y+box.height*.45;
   const panBefore=await view(page);
   await touchGesture(context,page,[[{x,y}],[{x:x-35,y}],[{x:x-70,y}]]);
   if(engine==="chromium")assert.notDeepEqual(await view(page),panBefore,"Pan");
   assert.ok(await input.evaluate(e=>e===document.activeElement),"Pan bevarer fokus");
   const pinchBefore=await view(page);
   await touchGesture(context,page,[[{x:x-25,y},{x:x+25,y}],[{x:x-50,y},{x:x+50,y}],[{x:x-70,y},{x:x+70,y}]]);
   if(engine==="chromium")assert.ok((await view(page))[2]<pinchBefore[2],"Pinch");
   assert.ok(await input.evaluate(e=>e===document.activeElement),"Pinch bevarer fokus");
   await page.getByRole("button",{name:/Nullstill kart til/}).click();
   assert.deepEqual(await view(page),[0,0,1000,500]);
   assert.equal(await page.getByRole("button",{name:"Innstillinger for Land for land"}).count(),0);
   await page.getByRole("button",{name:"Pause",exact:true}).click();
   const dialog=page.getByRole("dialog",{name:"Runden er pauset"});
   await dialog.waitFor();
   assert.equal(await dialog.getByRole("button",{name:"Zoom inn"}).isVisible(),false);
   await dialog.getByText("Innstillinger og tilgjengelighet",{exact:true}).click();
   await dialog.getByLabel("Landnavn").waitFor();
   await dialog.getByRole("button",{name:"Zoom inn"}).click();
   await page.waitForFunction(()=>document.querySelector("#quiz-review-map svg[role=img]")?.getAttribute("viewBox")!=="0 0 1000 500");
   await page.getByRole("button",{name:/Nullstill kart til/}).click();
   await page.getByRole("button",{name:"Pause",exact:true}).click();
   await page.getByRole("button",{name:"Fortsett runden"}).click();
   await page.getByRole("button",{name:"Pause",exact:true}).click();
   const paused=await page.locator(".geo-mobile-dialog").innerText();
   assert.match(paused,/Europa\s+\d+\/\d+/);
   await shot(page,"pause-continent-progress");
   await page.getByRole("button",{name:"Avslutt runden",exact:true}).click();
   await page.getByRole("button",{name:"Avbryt",exact:true}).click();
   await page.getByRole("button",{name:"Fortsett runden"}).click();
   await page.getByRole("button",{name:"Pause",exact:true}).click();
   await page.getByRole("button",{name:"Avslutt runden",exact:true}).click();
   await page.getByRole("button",{name:"Ja, avslutt runden"}).click();
   await page.locator(".round-summary").waitFor();
  }
  await context.close();
  console.log(engine,width,height,"mobil bestått");
 }
 for(const path of ["/spill/land-for-land?modus=dagens","/verdensquiz"]){
  const {context,page}=await contextFor({width:390,height:844});
  await start(page,path);
  assert.equal(await field(page).getAttribute("type"),"text");
  if(path.includes("dagens")){
   for(const c of countries){
    await field(page).fill(c.norwegian+" ");
    if(await count(page))break;
   }
  }else await field(page).fill("Norge ");
  assert.equal(await count(page),1);
  await context.close();
  console.log(engine,path,"bestått");
 }
 {
  const {context,page}=await contextFor({width:390,height:844});
  await start(page,"/spill/land-for-land","map");
  const before=await count(page),box=await map(page).boundingBox();
  const x=box.x+box.width*.55,y=box.y+box.height*.5;
  await touchGesture(context,page,[[{x,y}],[{x:x-60,y}],[{x:x-90,y}]]);
  assert.equal(await count(page),before,"Pan gir ingen gjetning");
  await page.getByRole("button",{name:/Nullstill kart til/}).click();
  const target=await page.locator(".hud [aria-live] strong").innerText();
  const country=countries.find(c=>c.norwegian===target);
  assert.ok(country,target);
  const point=await mapPoint(map(page),country.id);
  assert.ok(point,"Målland kan velges "+target);
  if(engine==="chromium")await page.touchscreen.tap(point.x,point.y);
  else await page.mouse.click(point.x,point.y);
  assert.equal(await count(page),before+1);
  await shot(page,"after-map-only");
  await context.close();
  console.log(engine,"kartmodus bestått");
 }
 {
  const {context,page}=await contextFor({width:390,height:844},true);
  await start(page);
  assert.equal(await page.locator(".atlas").getAttribute("data-theme"),"dark");
  await shot(page,"after-dark");
  if(process.env.AXE_PATH){
   await page.addScriptTag({path:process.env.AXE_PATH});
   const violations=await page.evaluate(()=>axe.run(document.querySelector(".geo-mobile-playing")).then(r=>r.violations));
   assert.deepEqual(violations.map(v=>v.id),[],"Tilgjengelighet");
  }
  await context.close();
 }
 for(const viewport of [{width:1280,height:800},{width:1440,height:900}]){
  const {context,page}=await contextFor(viewport);
  await start(page);
  assert.equal(await field(page).getAttribute("type"),"search");
  assert.ok(await page.getByRole("navigation",{name:"Kartutsnitt"}).isVisible());
  assert.ok(await page.getByRole("button",{name:"Zoom inn på kartet"}).isVisible());
  if(viewport.width===1280)await shot(page,"after-desktop");
  await context.close();
  console.log(engine,viewport.width,"desktop bestått");
 }
}finally{await browser.close();}
