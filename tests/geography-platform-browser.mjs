import {setting} from "./profile-settings-helper.mjs";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdirSync} from "node:fs";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3100";
const screenshots=process.env.SCREENSHOT_DIR||"docs/polymath-phase-2/screenshots/geography";
mkdirSync(screenshots,{recursive:true});
try {
 for(const width of [320,390,430,768,1024,1440]) for(const theme of ["light","dark"]) {
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
  const posts=[];
  await context.route("**/api/leaderboard**",async route=>{
   if(route.request().method()==="POST") posts.push(route.request().postDataJSON());
   await route.fulfill({json:{entries:[],eligible:true,attemptToken:"test-only"}});
  });
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+"/spill/land-for-land");
  await page.getByRole("button",{name:/Start quizzen/}).waitFor();
  await page.locator("#quiz-review-map svg[role=img]").first().waitFor({timeout:60000});
  await page.addStyleTag({content:"nextjs-portal { display:none !important }"});
  if(theme==="dark") await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+" "+theme+" overflow");
  if(width===390||width===1440) await page.screenshot({path:`${screenshots}/entry-${theme}-${width}.png`,fullPage:true});
  if(width===1440&&theme==="light") {
   await page.getByRole("link",{name:"Innstillinger for Land for land"}).click();
   await (await setting(page,"Lagre nye geografirunder")).click();
   await page.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Land for land",exact:true}).click();
   await page.getByRole("link",{name:"Spill Land for land"}).click();
   await page.getByRole("button",{name:/Start quizzen/}).click();
   const input=page.getByRole("searchbox");
   const count=async()=>Number(await page.locator(".hud strong").first().innerText());
   const type=async s=>input.pressSequentially(s);
   for(const [name,n] of [["UK",1],["Ukraine",2],["Niger",3],["Nigeria",4],["Guinea",5],["Guinea-Bissau",6],["Norge",7],["Japan",8]]) {
    await type(name);assert.equal(await count(),n,name);
    assert.equal(await input.inputValue(),"",name);
    assert.ok(await input.evaluate(e=>e===document.activeElement));
   }
   await type("UK");assert.equal(await input.inputValue(),"");
   assert.match(await page.locator(".hud [role=status]").last().innerText(),/allerede/);
   await input.press("Enter");assert.equal(await count(),8);
   await page.getByRole("button",{name:"Avslutt runden"}).click();
   await page.getByText("Avsluttet runde",{exact:false}).first().waitFor();
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("polymath-geography-history-v1")).rounds.length),1);
   await page.getByRole("link",{name:"Se statistikk"}).click();
   await page.getByText("Nylige runder",{exact:true}).waitFor();
   assert.ok((await page.locator("#land-for-land-statistikk").innerText()).includes("8/197"));
   await page.screenshot({path:`${screenshots}/profile-light-1440.png`,fullPage:true});
   await page.getByRole("link",{name:"Spill Land for land"}).click();
   await page.getByRole("button",{name:/Finn landet på kartet/}).click();
   await page.getByRole("button",{name:/Start quizzen/}).click();
   await page.locator("#quiz-review-map svg").first().waitFor();
   await page.screenshot({path:`${screenshots}/map-light-1440.png`,fullPage:true});
   await page.getByRole("button",{name:/Zoom inn på kartet/}).click();
   await page.getByRole("button",{name:"Hopp over"}).click();
   await page.getByRole("button",{name:"Avslutt runden"}).click();
   await page.getByRole("button",{name:/Øv på land du bommet på eller hoppet over/}).click();
   await page.getByRole("button",{name:/Start quizzen/}).click();
   await page.getByRole("searchbox").waitFor();
   await page.getByRole("button",{name:"Avslutt runden"}).click();
   await page.getByRole("link",{name:"← Arkade"}).click();
   await page.waitForURL("**/spill/arkade");
   await page.locator('a[href="/spill/land-for-land?modus=dagens"]').click();
   await page.waitForURL("**/spill/land-for-land?modus=dagens");
   await page.getByRole("button",{name:/Start quizzen/}).waitFor();
   assert.ok((await page.locator(".challenge").innerText()).includes("Dagens utfordring"));
   assert.equal(posts.length,0,"No leaderboard submission or daily start was made");
   const dailyStart=page.waitForResponse(r=>r.url().includes("/api/leaderboard") && r.request().method()==="POST");
   await page.getByRole("button",{name:/Start quizzen/}).click();
   await dailyStart;
   await page.getByRole("button",{name:"Avslutt runden"}).click();
   assert.equal(posts.length,1);
   assert.equal(posts[0].action,"daily-start","Bare eksisterende kontroll for dagens forsøk");
   await page.getByRole("link",{name:"Min statistikk"}).click();
   page.once("dialog",d=>d.accept());
   await (await setting(page,"Slå av og slett detaljert historikk")).click();
   assert.equal(await page.evaluate(()=>localStorage.getItem("polymath-geography-history-v1")),null);
  }
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(width,theme,"bestått");
 }
 for(const viewport of [{width:390,height:844},{width:844,height:390}]) {
  const touch=await browser.newContext({viewport,isMobile:true,hasTouch:true});
  await touch.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
  const page=await touch.newPage();
  await page.goto(origin+"/spill/land-for-land");
  await page.getByRole("button",{name:/Start quizzen/}).click();
  const input=page.getByRole("searchbox");
  await input.pressSequentially("Norge");
  assert.ok(await input.evaluate(e=>e===document.activeElement));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole("button",{name:"Avslutt runden"}).click();
  await touch.close();
 }
 const privateContext=await browser.newContext({viewport:{width:390,height:844}});
 await privateContext.route("**/api/leaderboard**",route=>route.fulfill({json:{entries:[],eligible:true,attemptToken:"test-only"}}));
 await privateContext.addInitScript(()=>{
  const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
  window.__geoStorage=[];
  Storage.prototype.getItem=function(key){window.__geoStorage.push(["read",key]);return read.call(this,key);};
  Storage.prototype.setItem=function(key,value){window.__geoStorage.push(["write",key]);return write.call(this,key,value);};
 });
 const privatePage=await privateContext.newPage();
 await privatePage.goto(origin+"/spill/land-for-land");
 await privatePage.getByRole("link",{name:"Innstillinger for Land for land"}).waitFor();
 await privatePage.getByRole("button",{name:/Start quizzen/}).click();
 await privatePage.getByRole("searchbox").pressSequentially("Norge");
 await privatePage.getByRole("button",{name:"Avslutt runden"}).click();
 assert.equal(await privatePage.evaluate(()=>localStorage.getItem("polymath-geography-history-v1")),null);
 await privatePage.getByRole("link",{name:"Se statistikk"}).click();
 assert.ok((await privatePage.locator("#land-for-land-statistikk").innerText()).includes("1/197"));
 const access=await privatePage.evaluate(()=>window.__geoStorage);
 assert.ok(!access.some(([,key])=>key==="william-min-okonomi-v1"));
 assert.ok(!access.some(([op,key])=>op==="write" && key.startsWith("game-platform:")));
 await privatePage.evaluate(()=>localStorage.setItem("polymath-geography-history-v1","{"));
 await privatePage.reload();
 await (await setting(privatePage,"Lagre nye geografirunder")).click();

 await (await setting(privatePage,"Slett eventuell geografihistorikk")).waitFor();
 privatePage.once("dialog",d=>d.accept());
 await (await setting(privatePage,"Slett eventuell geografihistorikk")).click();
 assert.equal(await privatePage.evaluate(()=>localStorage.getItem("polymath-geography-history-v1")),null);
 await (await setting(privatePage,"Lagre nye geografirunder")).click();
 const second=await privateContext.newPage();
 await second.goto(origin+"/spill/min-profil#innstillinger");
 await (await setting(second,"Slå av og slett detaljert historikk")).waitFor();
 privatePage.once("dialog",d=>d.accept());
 await (await setting(privatePage,"Slå av og slett detaljert historikk")).click();
 await (await setting(second,"Lagre nye geografirunder")).waitFor();
 await privateContext.close();
 console.log("Personvern, korrupte data og sletting på tvers av faner bestått");
} finally { await browser.close(); }
