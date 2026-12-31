import {setting} from "./profile-settings-helper.mjs";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdirSync} from "node:fs";
import {mapPoint} from "./map-pointer.mjs";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {countries}=require("../app/lib/countries.ts");
const {demoMastery}=require("../features/games/geography/demo.ts");
const {MASTERY_KEY}=require("../features/games/geography/mastery.ts");
const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
assert.ok(["localhost","127.0.0.1"].includes(new URL(origin).hostname),"Kun lokal test");
const shots=process.env.SCREENSHOT_DIR;
if(shots)mkdirSync(shots,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
const shot=async(page,name)=>{
 if(!shots)return;
 if(name==="profile")await page.getByRole("heading",{name:"Mestring",exact:true}).scrollIntoViewIfNeeded();
 else await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();window.scrollTo(0,0);});
 await page.screenshot({path:shots+"/"+name+".png",animations:"disabled",fullPage:!["profile","completion"].includes(name)});
};
const base=origin+"/spill/land-for-land";
try{
 // Zoom first so that reset and zoom out are active, not dimmed disabled controls.
 for(const route of ["mestring","oving"]){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"reduce"});
  const page=await context.newPage();
  await page.goto(base+"/"+route);
  await page.getByRole("button",{name:"Bytt til mørk modus"}).tap();
  await page.locator('.game-platform[data-theme="dark"]').waitFor();
  if(route==="oving")await page.getByRole("button",{name:/Start øvingsøkt/}).tap();
  await page.getByRole("button",{name:"Zoom inn på kartet"}).tap();
  await page.locator(".map-toolbar button:enabled").nth(2).waitFor();
  const ratios=await page.locator(".map-toolbar button:enabled").evaluateAll(buttons=>{
   function luminance(color){
    const [r,g,b]=color.match(/\d+/g).map(n=>Number(n)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
   }
   return buttons.map(button=>{
    let panel=button;
    while(getComputedStyle(panel).backgroundColor==="rgba(0, 0, 0, 0)")panel=panel.parentElement;
    const a=luminance(getComputedStyle(button).color),b=luminance(getComputedStyle(panel).backgroundColor);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   });
  });
  assert.equal(ratios.length,3);
  assert.ok(ratios.every(r=>r>=4.5),route+" kontrast i mørk modus "+ratios.join(", "));
  await context.close();
 }
 for(const viewport of [{width:320,height:740},{width:390,height:844},{width:1280,height:800},{width:1440,height:900}]){
  for(const theme of ["light","dark"]){
   const context=await browser.newContext({viewport,hasTouch:viewport.width<500,isMobile:viewport.width<500,reducedMotion:"reduce"});
   let requests=0;
   await context.route("**/api/leaderboard**",r=>{requests++;return r.fulfill({json:{entries:[]}});});
   const page=await context.newPage(),errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/mestring?demo=underveis");
   await page.getByRole("heading",{name:"Mestringskart"}).waitFor();
   await page.locator("svg[role=img]").first().waitFor({timeout:60000});
   if(theme==="dark")await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),viewport.width+" "+theme);
   if(viewport.width===1280&&theme==="light"){
    const skill=page.getByLabel("Ferdighet",{exact:true});
    await skill.focus();await skill.press("ArrowDown");
    assert.equal(await skill.inputValue(),"name");
   }
   await page.getByLabel("Ferdighet",{exact:true}).selectOption("locate");
   await page.getByLabel("Område",{exact:true}).selectOption("Oceania");
   await page.getByLabel("Søk etter land").fill("Fiji");
   await page.getByLabel("Søk etter land").press("Enter");
   await page.getByRole("heading",{name:"Fiji"}).waitFor();
   assert.ok((await page.locator(".geo-detail").innerText()).includes("Tellende dager"));
   await page.getByLabel("Søk etter land").fill("");
   await page.getByRole("button",{name:"Til verdenskartet"}).click();
   await page.getByLabel("Område",{exact:true}).selectOption("World");
   await page.getByLabel("Ferdighet",{exact:true}).selectOption("recall");
   if(viewport.width===1440&&theme==="light"){
    await shot(page,"world");
    await page.getByLabel("Område",{exact:true}).selectOption("Europe");
    await shot(page,"continent");
    await page.getByLabel("Søk etter land").fill("Norge");
    await page.getByLabel("Søk etter land").press("Enter");
    await shot(page,"country");
   }
   if(viewport.width===390&&theme==="light")await shot(page,"mobile");
   if(viewport.width===1440&&theme==="dark")await shot(page,"dark");
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),MASTERY_KEY),null);
   assert.equal(requests,0);
   assert.deepEqual(errors,[]);
   await context.close();
   console.log(viewport.width,theme,"kart bestått");
  }
 }
 const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:"reduce"});
 let requests=0;
 await context.route("**/api/leaderboard**",r=>{requests++;return r.fulfill({json:{entries:[]}});});
 const page=await context.newPage();
 await page.goto(base+"/oving?demo=underveis&skill=name&country=norway");
 await page.getByRole("button",{name:/Start øvingsøkt/}).click();
 await page.locator('path[fill="#e9a15c"]').first().waitFor({timeout:60000});
 await shot(page,"practice");
 for(let i=0;i<6;i++){
  const id=await page.locator('path[fill="#e9a15c"]').first().getAttribute("data-country-id");
  const country=countries.find(c=>c.id===id);assert.ok(country);
  await page.getByRole("searchbox",{name:"Landnavn"}).fill(country.norwegian);
  if(!(await page.getByRole("button",{name:/Neste land|Se resultat/}).count()))await page.getByRole("searchbox",{name:"Landnavn"}).press("Enter");
  await page.getByRole("button",{name:i===5?/Se resultat/:/Neste land/}).click();
 }
 await page.getByRole("heading",{name:/6 av 6 riktige/}).waitFor();
 assert.ok((await page.locator(".geo-practice-result").innerText()).includes("Nylig mestret · Norge"));
 await shot(page,"completion");
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),MASTERY_KEY),null);
 await page.getByRole("button",{name:/Fortsett å øve/}).click();
 await page.getByRole("button",{name:/Vis svar/}).click();
 await page.goto(base+"/oving?demo=ny&skill=locate&country=norway");
 await page.getByRole("button",{name:/Start øvingsøkt/}).click();
 const map=page.locator("svg[role=img]").first();
 await map.waitFor({timeout:60000});await page.locator('svg[role=img] path[data-country-id]').first().waitFor();
 await map.scrollIntoViewIfNeeded();
 const point=await mapPoint(map,"norway");assert.ok(point,"Norge synlig på kartet");
 await page.mouse.click(point.x,point.y);
 await page.getByRole("button",{name:/Neste land/}).waitFor();
 await page.getByRole("button",{name:/Neste land/}).click();
 await page.getByText("Bruk landliste med hjelp").click();
 const targetName=await page.locator(".geo-practice-panel h2").innerText();
 const target=countries.find(c=>c.norwegian===targetName);assert.ok(target);
 await page.getByLabel("Landliste",{exact:true}).selectOption(target.id);
 await page.getByRole("button",{name:/Neste land/}).waitFor();
 assert.equal(requests,0);
 await context.close();
 const touch=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const touchPage=await touch.newPage();
 await touchPage.goto(base+"/oving?demo=ny&skill=locate&country=norway");
 await touchPage.getByRole("button",{name:/Start øvingsøkt/}).tap();
 const touchMap=touchPage.locator("svg[role=img]").first();
 await touchPage.locator("svg[role=img] path[data-country-id]").first().waitFor();
 await touchMap.scrollIntoViewIfNeeded();
 const touchPoint=await mapPoint(touchMap,"norway");assert.ok(touchPoint);
 await touchPage.touchscreen.tap(touchPoint.x,touchPoint.y);
 await touchPage.getByRole("button",{name:/Neste land/}).waitFor();
 await touch.close();

 // Separate synthetic browser profile exercises real consent and deletion.
 const local=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"reduce"});
 await local.addInitScript(({key,data})=>{
  if(!localStorage.getItem("synthetic-initialized")){
   localStorage.setItem(key,JSON.stringify(data));
   localStorage.setItem("unrelated-test-sentinel","keep");
   localStorage.setItem("synthetic-initialized","yes");
  }
 },{key:MASTERY_KEY,data:demoMastery("underveis")});
 await local.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
 const p=await local.newPage();
 await p.goto(origin+"/spill/min-profil");
 await p.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Land for land",exact:true}).click();
 await p.getByRole("heading",{name:"Mestring",exact:true}).waitFor();
 await shot(p,"profile");
 await p.goto(origin+"/spill/min-profil#innstillinger");
 p.once("dialog",d=>d.accept());
 await (await setting(p,"Slå av og slett mestring")).click();
 await (await setting(p,"Lagre geografimestring")).waitFor();
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),MASTERY_KEY),null);
 assert.equal(await p.evaluate(()=>localStorage.getItem("unrelated-test-sentinel")),"keep");
 await p.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Land for land",exact:true}).click();
 await p.getByRole("link",{name:/Spill Land for land/}).click();
 await p.getByRole("button",{name:/Start quizzen/}).click();
 await p.getByRole("searchbox").pressSequentially("Norge");
 await p.getByRole("button",{name:"Avslutt runden"}).click();
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),MASTERY_KEY),null);
 await p.getByRole("link",{name:"Se statistikk"}).click();
 await p.getByRole("heading",{name:"Mestring",exact:true}).waitFor();
 await (await setting(p,"Lagre geografimestring")).click();
 await p.waitForFunction(key=>!!localStorage.getItem(key),MASTERY_KEY);
 assert.ok(await p.evaluate(key=>localStorage.getItem(key),MASTERY_KEY));
 // Explicit import uses only the separately enabled, validated history.
 p.once("dialog",d=>d.accept());
 await (await setting(p,"Slå av og slett mestring")).click();
 const round={version:1,rules:"land-for-land-v1",id:"geo:synthetic",mode:"text",scope:"World",
   startedAt:"2026-01-01T10:00:00Z",completedAt:"2026-01-01T10:01:00Z",durationMs:60000,activeMs:60000,
   available:197,correct:1,incorrect:0,state:"ended",assistance:"none",recordEligible:true,xpEligible:false,
   observations:[{countryId:"norway",kind:"recalled",utcDate:"2026-01-01"}]};
 await p.evaluate(r=>localStorage.setItem("polymath-geography-history-v1",JSON.stringify({version:1,enabled:true,rounds:[r]})),round);
 await p.reload();
 await p.locator("#innstillinger > summary").click();
 await p.getByLabel("Importer validerte observasjoner fra lagret historikk").check();
 await (await setting(p,"Lagre geografimestring")).click();
 await p.waitForFunction(key=>!!localStorage.getItem(key),MASTERY_KEY);
 assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).countries.norway.recall.n,MASTERY_KEY),1);
 p.once("dialog",d=>d.accept());
 await (await setting(p,"Slå av og slett detaljert historikk")).click();
 await p.waitForFunction(key=>localStorage.getItem(key)===null,MASTERY_KEY);
 assert.equal(await p.evaluate(()=>localStorage.getItem("unrelated-test-sentinel")),"keep");
 await p.getByRole("link",{name:/Spill Land for land/}).click();
 await p.getByRole("button",{name:/Start quizzen/}).click();
 await p.getByRole("searchbox").pressSequentially("Norge");
 await p.getByRole("button",{name:"Avslutt runden"}).click();
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),MASTERY_KEY),null);
 await p.getByRole("link",{name:"Se statistikk"}).click();
 await p.getByRole("heading",{name:"Mestring",exact:true}).waitFor();
 await (await setting(p,"Lagre geografimestring")).click();
 // Web Locks can defer the write until after the click has returned.
 await p.waitForFunction(key=>!!localStorage.getItem(key),MASTERY_KEY);
 await p.goto(base);
 await p.getByRole("button",{name:/Start quizzen/}).click();
 await p.getByRole("searchbox").pressSequentially("Norge");
 await p.waitForFunction(()=>document.querySelector(".hud strong")?.textContent?.trim()==="1");
 await p.getByRole("button",{name:"Avslutt runden"}).click();
 await p.waitForFunction(key=>JSON.parse(localStorage.getItem(key)||"{}").countries?.norway?.recall?.n===1,MASTERY_KEY);
 await local.close();
 console.log("Øving, kartplassering, profil og separat lagring bestått");
}finally{await browser.close();}
