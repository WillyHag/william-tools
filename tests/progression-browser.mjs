import {setting} from "./profile-settings-helper.mjs";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdir} from "node:fs/promises";
import path from "node:path";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||"playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
if(!["127.0.0.1","localhost"].includes(new URL(origin).hostname))throw Error("Kun lokal nettlesertest.");
const shots=process.env.CAPTURE_DIR;
if(shots)await mkdir(shots,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
const errors=[];
const shot=async(p,name)=>{if(shots)await p.screenshot({path:path.join(shots,name+".png"),animations:"disabled"});};
const noOverflow=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Horisontal rulling");
function solve(values,target){
  function search(ts,moves){
    if(ts.length===1)return ts[0].v===target?moves:null;
    for(const a of ts)for(const b of ts){
      if(a.i===b.i)continue;
      for(const op of ["+","−","×","÷"]){
        if(op==="÷"&&(!b.v||a.v%b.v))continue;
        const v=op==="+"?a.v+b.v:op==="−"?a.v-b.v:op==="×"?a.v*b.v:a.v/b.v;
        const result=search([...ts.filter(t=>t.i!==a.i&&t.i!==b.i),{i:a.i,v}],[...moves,{a:a.i,b:b.i,op}]);
        if(result)return result;
      }
    }
    return null;
  }
  return search(values.map((v,i)=>({v,i})),[]);
}
async function playNumerix(p){
  await p.getByRole("button",{name:/Start oppgaven/}).click();
  const target=Number(await p.locator(".gp-target strong").innerText());
  const values=(await p.locator(".gp-tile").allTextContents()).map(Number);
  const moves=solve(values,target);assert.ok(moves);
  const opNames={"+":"Pluss","−":"Minus","×":"Gange","÷":"Dele"};
  for(const m of moves){
    await p.locator('[data-tile="'+m.a+'"]').click();
    await p.getByRole("button",{name:opNames[m.op],exact:true}).click();
    await p.locator('[data-tile="'+m.b+'"]').click();
  }
  await p.locator(".gp-win").waitFor();
}
try{
  const ctx=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:"reduce"});
  const p=await ctx.newPage();p.setDefaultTimeout(15000);p.on("pageerror",e=>errors.push(String(e)));
  await p.goto(origin+"/spill");await p.getByRole("heading",{name:/Dagens utfordringer/}).waitFor();
  await noOverflow(p);await shot(p,"01-i-dag-laptop");console.log("I dag");
  await p.getByRole("link",{name:"Min profil",exact:true}).first().click();
  await (await setting(p,"Lagre fremdrift på denne enheten")).click();
  await p.goto(origin+"/spill/numerix");
  await playNumerix(p);
  await p.locator(".gp-progression-celebration").waitFor();
  await shot(p,"02-numerix-prestasjon-laptop");
  await p.waitForTimeout(2200);
  assert.ok(await p.locator(".gp-progression-celebration").isVisible(),"Feiring skal ikke lukkes automatisk");
  await p.keyboard.press("Escape");assert.equal(await p.locator(".gp-progression-celebration").count(),0);
  await p.getByRole("button",{name:/Neste oppgave/}).click();
  await p.goto(origin+"/spill/min-profil");
  await p.getByRole("heading",{name:"Spillnivåer"}).waitFor();
  await shot(p,"03-profil-laptop");
  await p.getByRole("link",{name:/Hele samlingen/}).click();
  await p.getByRole("heading",{name:"Prestasjoner",exact:true}).waitFor();
  assert.equal(await p.locator(".gp-medal-card").count(),8);
  await shot(p,"04-samling-laptop");console.log("Spill og profil");
  // A remote edit must settle without the other tab writing stale preferences back.
  const peer=await ctx.newPage();
  await peer.goto(origin+"/spill/min-profil");
  await peer.getByRole("button",{name:"Rediger profil"}).click();
  await peer.locator("#gp-name").fill("Testspiller");
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem("game-platform:profile:v1")).name==="Testspiller");
  await p.goto(origin+"/spill/min-profil");
  await p.getByRole("heading",{name:"Testspiller"}).waitFor();
  await p.evaluate(()=>{window.profileWrites=0;window.addEventListener("storage",e=>{
    if(e.key==="game-platform:profile:v1")window.profileWrites++;
  });});
  await peer.locator("#gp-name").fill("Testspiller 2");
  await p.getByRole("heading",{name:"Testspiller 2"}).waitFor();
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>window.profileWrites),1);
  assert.equal(await peer.evaluate(()=>JSON.parse(localStorage.getItem("game-platform:profile:v1")).name),"Testspiller 2");
  await peer.close();
  // Two tabs finish the same country on the same UTC day.
  const a=await ctx.newPage(),c=await ctx.newPage();
  for(const tab of [a,c]){
    await tab.goto(origin+"/spill/land-for-land");
    await tab.getByRole("button",{name:/Start quizzen/}).click();
    await tab.getByRole("searchbox").pressSequentially("Norge");
  }
  await a.getByRole("button",{name:"Avslutt runden"}).click();
  await a.waitForFunction(()=>JSON.parse(localStorage.getItem("polymath:progression:v2")||"{}").xp?.["land-for-land"]===1);
  await c.getByRole("button",{name:"Avslutt runden"}).click();
  await c.waitForTimeout(500);
  const ledger=await c.evaluate(()=>JSON.parse(localStorage.getItem("polymath:progression:v2")));
  assert.equal(ledger.xp["land-for-land"],1);
  await c.reload();await c.getByRole("button",{name:/Start quizzen/}).waitFor();
  assert.equal(await c.evaluate(()=>JSON.parse(localStorage.getItem("polymath:progression:v2")).xp["land-for-land"]),1);
  await p.goto(origin+"/spill/feiring-demo");
  await p.getByRole("heading",{name:"Feiringer",exact:true}).waitFor();
  await p.getByRole("button",{name:/Utløs eksempel/}).click();
  await p.locator(".gp-progression-celebration").waitFor();
  await p.getByRole("button",{name:"Fortsett"}).click();
  await p.getByRole("button",{name:"Spill av igjen"}).click();
  await p.keyboard.press("Escape");
  await ctx.close();console.log("Faner og feiring");
  const isolated=await browser.newContext();
  const q=await isolated.newPage();
  await q.goto(origin+"/spill/min-profil");
  await q.evaluate(()=>{
    localStorage.setItem("game-platform:consent:v1","yes");
    localStorage.setItem("game-platform:profile:v1",JSON.stringify({version:1,name:"",avatar:"orbit",results:[],assisted:[]}));
    localStorage.setItem("polymath:progression:v2","{broken");
    localStorage.setItem("finance:synthetic","keep");
  });
  await q.reload();
  await q.getByText(/Ukjent progresjonsdata er bevart/).waitFor();
  assert.equal(await q.evaluate(()=>localStorage.getItem("polymath:progression:v2")),"{broken");
  q.once("dialog",d=>d.accept());
  await (await setting(q,"Nullstill spillprofil")).click();
  assert.equal(await q.evaluate(()=>localStorage.getItem("polymath:progression:v2")),null);
  assert.equal(await q.evaluate(()=>localStorage.getItem("finance:synthetic")),"keep");
  await q.goto(origin+"/spill/numerix");await playNumerix(q);
  assert.equal(await q.evaluate(()=>localStorage.getItem("polymath:progression:v2")),null);
  await q.goto(origin+"/spill/min-profil");
  await (await setting(q,"Lagre fremdrift på denne enheten")).click();
  await q.goto(origin+"/spill/numerix?modus=dagens");
  await playNumerix(q);
  await q.waitForFunction(()=>JSON.parse(localStorage.getItem("polymath:progression:v2")||"{}").xp?.numerix===15);
  await q.reload();await q.getByRole("button",{name:/Start oppgaven/}).waitFor();
  await playNumerix(q);
  await q.waitForTimeout(300);
  assert.equal(await q.evaluate(()=>JSON.parse(localStorage.getItem("polymath:progression:v2")).xp.numerix),15);
  await isolated.close();console.log("Korrupt lagring, øktmodus og daglig omspill");
  for(const width of [390,320,1920]){
    const mobile=width<500;
    const context=await browser.newContext({viewport:{width,height:mobile?844:1080},isMobile:mobile,hasTouch:mobile,
      colorScheme:"dark",reducedMotion:"reduce"});
    const page=await context.newPage();page.on("pageerror",e=>errors.push(String(e)));
    await page.goto(origin+"/spill/prestasjoner");
    await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
    await noOverflow(page);
    assert.equal(await page.locator(".gp-medal-card").count(),8);
    if(width===390)await shot(page,"05-samling-mobil-mork");
    await page.goto(origin+"/spill/progresjon-demo");
    await page.getByLabel("Scenario").selectOption("6");
    await page.getByRole("button",{name:/Utløs eksempel/}).click();
    await page.locator(".gp-progression-celebration").waitFor();
    await noOverflow(page);
    if(width===390)await shot(page,"06-feiring-mobil");
    const button=page.getByRole("button",{name:"Fortsett"});
    if(mobile)await button.tap();else await button.click();
    assert.equal(await page.locator(".gp-progression-celebration").count(),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem("polymath:progression:v2")),null);
    await context.close();console.log("Bredde "+width);
  }
  assert.deepEqual(errors,[]);
  console.log("Progresjon: spill, flersidig deduplisering, samling, demo, tema, berøring og skjermbredder bestått.");
}finally{await browser.close();}
