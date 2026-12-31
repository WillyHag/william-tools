import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdirSync} from "node:fs";
import {mapPoint} from "./map-pointer.mjs";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const {countries,isInContinent}=require("../app/lib/countries.ts");
const {demoMastery}=require("../features/games/geography/demo.ts");
const {masteryStats}=require("../features/games/geography/mastery.ts");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
assert.ok(["localhost","127.0.0.1"].includes(new URL(origin).hostname),"Kun lokal testing");
const shots=process.env.SCREENSHOT_DIR;
if(shots)mkdirSync(shots,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
const filters=[["Alle",[0,1,2,3,4]],["Ikke utforsket",[0]],["Under utvikling",[1,2,3]],
  ["Under læring",[1]],["På vei",[2]],["God kontroll",[3]],["Mestret",[4]]];
const label=(page,name)=>page.getByRole("group",{name:"Filtrer etter mestring"}).getByRole("button",{name:new RegExp("^"+name+"(?: |$)")});
const map=page=>page.locator("svg[role=img]").first();
const box=async page=>(await map(page).getAttribute("viewBox")).split(" ").map(Number);
async function settle(page){
 await map(page).evaluate(svg=>new Promise(resolve=>{
  let last="",stable=0;
  function frame(){const current=svg.getAttribute("viewBox");stable=current===last?stable+1:0;last=current;
   if(stable>=16)resolve();else requestAnimationFrame(frame);}
  requestAnimationFrame(frame);
 }));
}
async function screenshot(page,name,keepFocus=false){
 if(!shots)return;
 await page.evaluate(keep=>{if(!keep)document.activeElement?.blur();window.scrollTo(0,0);},keepFocus);
 await page.screenshot({path:shots+"/"+name+".png",fullPage:true,animations:"disabled"});
}
try{
 if(!process.env.MAP_ONLY){
 if(!process.env.NAV_ONLY){
 for(const demo of ["ny","underveis","erfaren"]){
  const model=demoMastery(demo);
  for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
   for(const theme of ["light","dark"]){
    const context=await browser.newContext({viewport,hasTouch:viewport.width<600,isMobile:viewport.width<600,
      reducedMotion:theme==="dark"?"reduce":"no-preference"});
    const page=await context.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(origin+"/spill/land-for-land/mestring?demo="+demo);
    await page.locator('svg[role=img] path[data-country-id]').first().waitFor({timeout:60000});
    if(theme==="dark")await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
    const search=page.getByRole("combobox",{name:"Søk etter land"});
    assert.equal(await search.getAttribute("aria-expanded"),"false");
    assert.equal(await page.getByRole("listbox",{name:"Land fra listen"}).count(),0);
    const thorough=viewport.width===1280&&theme==="light";
    for(const skill of thorough?["recall","name","locate"]:["recall","locate"]){
     await page.getByLabel("Ferdighet",{exact:true}).selectOption(skill);
     for(const scope of thorough?["World","Europe","Oceania"]:["World","Oceania"]){
      await page.getByLabel("Område",{exact:true}).selectOption(scope);
      const group=countries.filter(c=>scope==="World"||isInContinent(c,scope));
      for(const [name,levels] of thorough?filters:filters.filter(([name])=>["Alle","Ikke utforsket","Under utvikling","Mestret"].includes(name))){
       const button=label(page,name);await button.click();
       assert.equal(await search.getAttribute("aria-expanded"),"false");
       await search.click();
       const expected=group.filter(c=>levels.includes(masteryStats(model.countries[c.id]?.[skill]).level));
       assert.equal(await button.getAttribute("aria-pressed"),"true",demo+" "+scope+" "+name);
       assert.match(await button.innerText(),new RegExp(String(expected.length)+"$"));
       assert.equal(await page.getByRole("listbox",{name:"Land fra listen"}).getByRole("option").count(),expected.length);
       if(expected.length){
        const id=expected[0].id;
        const path=page.locator('g > path[data-country-id="'+id+'"][opacity]').first();
        // Scope may frame a country outside the current viewport, but the atlas path remains present.
        assert.equal(await path.getAttribute("opacity"),"1");
       }
       const outside=countries.find(c=>!expected.some(x=>x.id===c.id));
       if(outside)assert.equal(await page.locator('g > path[data-country-id="'+outside.id+'"][opacity]').first().getAttribute("opacity"),"0.2");
       if(name!=="Alle"){
        await button.click();assert.equal(await label(page,"Alle").getAttribute("aria-pressed"),"true");
       }
      }
     }
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(demo,viewport.width,theme,"filtre bestått");
   }
  }
 }
 }
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  for(const theme of ["light","dark"]){
   const context=await browser.newContext({viewport,hasTouch:viewport.width<600,isMobile:viewport.width<600,
     reducedMotion:theme==="dark"?"reduce":"no-preference"});
   const page=await context.newPage();
   await page.goto(origin+"/spill/land-for-land/mestring?demo=underveis");
   await page.locator('svg[role=img] path[data-country-id]').first().waitFor({timeout:60000});
   if(theme==="dark")await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
   const search=page.getByRole("combobox",{name:"Søk etter land"});
   if(shots&&theme==="light")await screenshot(page,viewport.width===1280?"laptop-collapsed":"mobile-collapsed");
   await label(page,"Under utvikling").click();await label(page,"Under utvikling").click();
   await settle(page);const world=await box(page);
   await label(page,"Ikke utforsket").click();
   await search.click();
   const first=page.getByRole("listbox",{name:"Land fra listen"}).getByRole("option").first();
   const firstName=await first.locator("span").innerText();
   if(viewport.width<600)await first.tap();else await first.click();
   await page.getByRole("heading",{name:firstName,exact:true}).waitFor();await settle(page);
   assert.equal(await search.getAttribute("aria-expanded"),"false");
   assert.equal(await page.getByRole("listbox",{name:"Land fra listen"}).count(),0);
   if(viewport.width<600){
    assert.ok(await page.locator(".geo-detail-panel").evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.top<innerHeight;}),"Fremgang vises etter valg");
   }
   if(shots&&theme==="light")await screenshot(page,viewport.width===1280?"laptop-progress":"mobile-progress");
   assert.notDeepEqual(await box(page),world);
   await page.getByRole("button",{name:"← Forrige utsnitt"}).click();await settle(page);
   assert.deepEqual(await box(page),world);
   assert.equal(await label(page,"Ikke utforsket").getAttribute("aria-pressed"),"true");
   await label(page,"Ikke utforsket").click();
   await search.fill("UK");
   assert.ok(await page.getByRole("option",{name:/Storbritannia/}).isVisible());
   await settle(page);assert.deepEqual(await box(page),world,"Søk flytter ikke kartet");
   if(shots&&viewport.width===1280&&theme==="light")await screenshot(page,"search",true);
   await search.press("Escape");assert.equal(await search.getAttribute("aria-expanded"),"false");
   assert.equal(await page.getByRole("listbox",{name:"Land fra listen"}).getByRole("option").count(),0);
   await page.getByRole("button",{name:"Tøm søk"}).click();
   await search.fill("ingen-slikt-land");
   assert.ok(await page.getByText("Ingen land samsvarer.",{exact:false}).isVisible());
   await page.getByRole("button",{name:"Tøm søk"}).click();
   for(const [name,id,small] of [["Monaco","monaco",true],["Singapore","singapore",true],
      ["Fiji","fiji",false],["Kiribati","kiribati",false],["Russland","russia",false]]){
    const before=await box(page);
    await search.fill(name);await settle(page);assert.deepEqual(await box(page),before,"Ingen zoom ved skriving");
    await search.press("ArrowDown");
    assert.ok((await search.getAttribute("aria-activedescendant"))?.includes(id));
    await search.press("Enter");
    await page.getByRole("heading",{name,exact:true}).waitFor();
    await settle(page);
    const after=await box(page);
    assert.ok(after[2]<1000&&after[2]>=48,name+" passende zoom "+after);
    if(small)assert.ok(after[2]<=100,name+" liten stat "+after);
    assert.equal(await page.locator('g > path[data-country-id="'+id+'"][fill="#e9a15c"]').count(),1);
    if(name==="Fiji"||name==="Kiribati")assert.ok(after[0]>=500,name+" datolinje "+after);
    if(shots&&viewport.width===1280&&theme==="light"&&(id==="monaco"||id==="russia"))await screenshot(page,id);
    if(shots&&viewport.width===1280&&theme==="light"&&name==="Kiribati")await screenshot(page,"kiribati");
    await page.getByRole("button",{name:"Finn et annet land"}).click();
   }
   await page.getByRole("button",{name:"Tøm søk"}).click();
   await page.getByRole("button",{name:"← Forrige utsnitt"}).click();await settle(page);
   await page.getByRole("heading",{name:"Kiribati",exact:true}).waitFor();
   await page.getByLabel("Område",{exact:true}).selectOption("Europe");await settle(page);
   await label(page,"Ikke utforsket").click();
   assert.equal(await label(page,"Ikke utforsket").getAttribute("aria-pressed"),"true");
   await page.getByRole("button",{name:"Til valgt område"}).click();await settle(page);
   const europe=await box(page);assert.ok(europe[2]<1000);
   await page.getByRole("button",{name:"Til verdenskartet"}).click();await settle(page);
   assert.deepEqual(await box(page),world);
   assert.equal(await page.getByLabel("Område",{exact:true}).inputValue(),"Europe");
   assert.equal(await label(page,"Ikke utforsket").getAttribute("aria-pressed"),"true");
   await page.getByRole("button",{name:"Til valgt område"}).click();await settle(page);
   assert.deepEqual(await box(page),europe);
   if(shots&&theme==="light")await screenshot(page,viewport.width===1280?"laptop-filter":"mobile-filter");
   await context.close();
   console.log(viewport.width,theme,"søk, tastatur og kartkamera bestått");
  }
 }
 }
 const context=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:"reduce"});
 const page=await context.newPage();
 await page.goto(origin+"/spill/land-for-land/mestring?demo=erfaren");
 await page.locator('svg[role=img] path[data-country-id]').first().waitFor({timeout:60000});
 await page.getByLabel("Område",{exact:true}).selectOption("Europe");await settle(page);
 const europe=await box(page);
 await map(page).scrollIntoViewIfNeeded();
 const point=await mapPoint(map(page),"norway");assert.ok(point,"Norge kan velges på kartet");
 await page.mouse.click(point.x,point.y);
 await page.getByRole("heading",{name:"Norge",exact:true}).waitFor();await settle(page);
 assert.notDeepEqual(await box(page),europe);
 const focused=await box(page);
 await page.getByRole("button",{name:"Zoom inn på kartet"}).click();await settle(page);
 const zoomed=await box(page);assert.ok(zoomed[2]<focused[2]);
 const rect=await map(page).boundingBox();
 await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);
 await page.mouse.down();await page.mouse.move(rect.x+rect.width*.6,rect.y+rect.height*.5,{steps:5});await page.mouse.up();
 await settle(page);assert.notDeepEqual(await box(page),focused);
 await page.getByRole("button",{name:"← Forrige utsnitt"}).click();await settle(page);
 assert.deepEqual(await box(page),zoomed);
 await page.getByRole("button",{name:"← Forrige utsnitt"}).click();await settle(page);
 assert.deepEqual(await box(page),focused);
 await page.getByRole("button",{name:"← Forrige utsnitt"}).click();await settle(page);
 assert.deepEqual(await box(page),europe);
 const search=page.getByRole("combobox",{name:"Søk etter land"});
 await search.click();await search.fill("Norway");
 await page.getByLabel("Landnavn",{exact:true}).selectOption("en");
 await search.click();
 assert.ok(await page.getByRole("listbox",{name:"Land fra listen"}).getByRole("option",{name:/^Norway/}).isVisible());
 await page.getByLabel("Landnavn",{exact:true}).selectOption("both");
 await search.click();
 assert.ok(await page.getByRole("listbox",{name:"Land fra listen"}).getByRole("option",{name:/Norge · Norway/}).isVisible());
 await search.press("Enter");
 await page.getByRole("heading",{name:"Norge · Norway",exact:true}).waitFor();
 assert.equal(await search.getAttribute("aria-expanded"),"false");
 await page.getByLabel("Landnavn",{exact:true}).selectOption("no");
 await page.getByRole("heading",{name:"Norge",exact:true}).waitFor();
 await context.close();
 console.log("Kartvalg, manuell zoom, panorering og landnavn bestått");
}finally{await browser.close();}
