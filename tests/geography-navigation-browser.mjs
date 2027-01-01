import {setting} from "./profile-settings-helper.mjs";
import {endGame,zoomMap} from "./mobile-game-test-helpers.mjs";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {countries,isInContinent}=require("../app/lib/countries.ts");
const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
if(!["localhost","127.0.0.1"].includes(new URL(origin).hostname)) throw Error("Bare lokal testing er tillatt.");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
const shots=process.env.SCREENSHOT_DIR||"docs/polymath-phase-2/screenshots/geography-2-2b1";
const names=[["Verden","World"],["Europa","Europe"],["Asia","Asia"],["Afrika","Africa"],["Nord-Amerika","North America"],["Sør-Amerika","South America"],["Oseania","Oceania"]];
const bounds={World:"0 0 1000 500",Europe:"420 32 270 135",Asia:"565 85 420 210",Africa:"330 135 440 220",
 "North America":"0 10 500 250","South America":"120 184 460 230",Oceania:"750 210 400 200"};
const portraitBounds={Europe:"425 25 255 155",Asia:"570 80 410 245",Africa:"420 128 260 240",
 "North America":"30 4 380 286","South America":"218 182 230 240",Oceania:"775 205 355 215"};
try {
 for(const [width,height] of [[1280,800],[1366,768],[1440,900],[320,740],[390,844],[430,932]]) for(const theme of ["light","dark"]) {
  const context=await browser.newContext({viewport:{width,height},reducedMotion:width===1280?"no-preference":"reduce",hasTouch:width<600});
  await context.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[],eligible:true,attemptToken:"synthetic"}}));
  const page=await context.newPage();
  await page.goto(origin+"/spill/land-for-land");
  await page.locator("#quiz-review-map svg[role=img]").waitFor();
  if(theme==="dark") await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
  await page.getByRole("button",{name:/Start quizzen/}).click();
  const input=page.locator(":is(#quiz-answer,#game-entry)"), nav=page.getByRole("navigation",{name:"Kartutsnitt"}), map=page.locator("#quiz-review-map svg[role=img]");
  if(width<600){
   await input.pressSequentially("NorgeJapanCanada");
   assert.equal(await nav.isVisible(),false);
   assert.ok(await input.evaluate(e=>e===document.activeElement));
   const timer=await page.getByRole("timer").innerText(), before=await map.getAttribute("viewBox");
   await page.getByRole("button",{name:"Pause",exact:true}).click();
   for(const [label,id] of names.slice(1)){
    const group=countries.filter(c=>isInContinent(c,id));
    const count=group.filter(c=>["norway","japan","canada"].includes(c.id)).length;
    assert.equal(await page.locator(".geo-menu-counts div").filter({hasText:label}).locator("dd").innerText(),count+"/"+group.length);
   }
   await page.getByRole("button",{name:"Fortsett runden"}).click();
   assert.ok(await input.evaluate(e=>e===document.activeElement));
   await zoomMap(page);
   assert.notEqual(await map.getAttribute("viewBox"),before);
   await input.pressSequentially("NigerNigeriaUKUkraineGuineaGuinea-Bissau");
   assert.equal(await page.locator(".hud strong").first().innerText(),"9");
   const seconds=s=>s.split(":").map(Number).reduce((n,v)=>n*60+v,0);
   assert.ok(seconds(await page.getByRole("timer").innerText())<=seconds(timer));
   await endGame(page);
   await context.close();
   console.log(width,height,theme,"mobilnavigasjon bestått");
   continue;
  }
  await input.pressSequentially("NorgeJapanCanada");
  const found=new Set(["norway","japan","canada"]);
  const timer=await page.getByRole("timer").innerText();
  for(const [label,id] of names) {
   const button=nav.getByRole("button",{name:new RegExp("^"+label+"\\b")});
   const group=id==="World"?countries:countries.filter(c=>isInContinent(c,id));
   assert.ok((await button.innerText()).includes(group.filter(c=>found.has(c.id)).length+"/"+group.length),label);
   if(width<600) await button.tap(); else await button.click();
   assert.equal(await button.getAttribute("aria-pressed"),"true");
   assert.ok(await input.evaluate(e=>e===document.activeElement),"Fokus "+label);
   const expected=(width<600 && portraitBounds[id])||bounds[id];
   await page.waitForFunction(value=>document.querySelector("#quiz-review-map svg[role=img]")?.getAttribute("viewBox")===value,expected,{timeout:10000});
  }
  await nav.getByRole("button",{name:/^Verden/}).click();
  await input.pressSequentially("NigerNigeriaUKUkraineGuineaGuinea-Bissau");
  assert.match(await page.locator(".hud strong").first().innerText(),/^9$/);
  assert.equal(await input.inputValue(),"");
  assert.ok(await input.evaluate(e=>e===document.activeElement));
  await nav.getByRole("button",{name:/^Europa/}).click();
  if(width===1280) await page.waitForTimeout(250);
  await input.pressSequentially("Kenya");
  assert.match(await page.locator(".hud strong").first().innerText(),/^10$/,"Svar utenfor utsnittet");
  const seconds=s=>s.split(":").map(Number).reduce((n,v)=>n*60+v,0);
  assert.ok(seconds(await page.getByRole("timer").innerText())<=seconds(timer),"Klokken ble ikke nullstilt");
  const beforeZoom=await map.getAttribute("viewBox");
  await page.getByRole("button",{name:"Zoom inn på kartet"}).click();
  assert.notEqual(await map.getAttribute("viewBox"),beforeZoom);
  await nav.getByRole("button",{name:/^Verden/}).click();
  if(width===1280) await page.waitForTimeout(250);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Overløp "+width);
  if(width>=1280)await map.scrollIntoViewIfNeeded();
  const rect=await map.boundingBox();
  assert.ok(rect.width>width*.75,"Kartbredde "+width);
  if(width>=1280) assert.ok(rect.y>=-12&&rect.y+rect.height<=height+12,"Kartet passer i laptopvisningen "+width);
  if(width===1280||width===390) {
   // Same three synthetic answers as the før-bildene.
   await page.reload();
   await page.locator("#quiz-review-map svg[role=img]").waitFor();
   if(theme==="dark") await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
   await page.getByRole("button",{name:/Start quizzen/}).click();
   await page.locator(":is(#quiz-answer,#game-entry)").pressSequentially("NorgeJapanCanada");
   if(theme==="light") await page.screenshot({path:shots+"/after-"+width+".png"});
  }
  if(width===1280&&theme==="light") {
   const restartedTimer=await page.getByRole("timer").innerText();
   await page.waitForTimeout(1100);
   assert.notEqual(await page.getByRole("timer").innerText(),restartedTimer);
   for(const country of countries.filter(c=>isInContinent(c,"Oceania"))) await input.fill(country.english);
   const oceania=nav.getByRole("button",{name:/^Oseania/});
   assert.equal(await oceania.getAttribute("data-complete"),"true");
   assert.match(await oceania.innerText(),/14\/14/);
  }
  await context.close();
  console.log(width,height,theme,"bestått");
 }
 const context=await browser.newContext();
 await context.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
 const page=await context.newPage();
 await page.goto(origin+"/spill/land-for-land");
 await page.getByRole("link",{name:"Innstillinger for Land for land"}).click();
 await page.getByRole("switch",{name:"Husk resultatene mine"}).click();
 await (await setting(page,"Lagre nye geografirunder")).click();
 await page.evaluate(()=>{localStorage.setItem("william-world-quiz-best-v2-World","50");localStorage.setItem("william-min-okonomi-v1","syntetisk");});
 page.once("dialog",d=>d.accept());
 await (await setting(page,"Slett eldre rekorder og øvingsdata")).click();
 assert.equal(await page.evaluate(()=>localStorage.getItem("william-world-quiz-best-v2-World")),null);
 assert.ok(await page.evaluate(()=>localStorage.getItem("polymath-geography-history-v1")));
 assert.equal(await page.evaluate(()=>localStorage.getItem("william-min-okonomi-v1")),"syntetisk");
 page.once("dialog",d=>d.accept());
 await (await setting(page,"Slå av og slett detaljert historikk")).click();
 assert.equal(await page.evaluate(()=>localStorage.getItem("polymath-geography-history-v1")),null);
 assert.equal(await page.getByRole("switch",{name:"Husk resultatene mine"}).getAttribute("aria-checked"),"true");
 await context.close();
 console.log("Separate lagringsvalg og sletting bestått");
 const mapContext=await browser.newContext({viewport:{width:1366,height:768},reducedMotion:"reduce"});
 await mapContext.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
 const mapPage=await mapContext.newPage();
 await mapPage.goto(origin+"/spill/land-for-land");
 await mapPage.getByRole("button",{name:/Finn landet på kartet/}).click();
 await mapPage.getByRole("button",{name:/Start quizzen/}).click();
 const europe=mapPage.getByRole("navigation",{name:"Kartutsnitt"}).getByRole("button",{name:/^Europa/});
 await europe.click();
 const map=mapPage.locator("#quiz-review-map svg[role=img]");
 await mapPage.getByRole("button",{name:"Zoom inn på kartet"}).click();
 const zoomed=await map.getAttribute("viewBox"), box=await map.boundingBox();
 await mapPage.mouse.move(box.x+box.width*.5,box.y+box.height*.5);
 await mapPage.mouse.down();
 await mapPage.mouse.move(box.x+box.width*.5+40,box.y+box.height*.5+15,{steps:5});
 await mapPage.mouse.up();
 assert.notEqual(await map.getAttribute("viewBox"),zoomed,"Manuell panorering");
 await mapPage.getByRole("button",{name:"Hopp over"}).click();
 assert.equal(await europe.getAttribute("aria-pressed"),"true","Manuelt utsnitt beholdes");
 await mapContext.close();
} finally {await browser.close();}
