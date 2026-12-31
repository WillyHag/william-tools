import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {mkdir} from "node:fs/promises";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||"playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
const before=process.env.BASELINE_ORIGIN;
for(const url of [origin,before].filter(Boolean))if(!["127.0.0.1","localhost"].includes(new URL(url).hostname))throw Error("Kun lokal testing");
const dir=process.env.CAPTURE_DIR;
if(dir)await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
async function setup(url,width,dark){
  const ctx=await browser.newContext({viewport:{width,height:width<500?844:800},reducedMotion:"reduce",hasTouch:width<500});
  await ctx.addInitScript(()=>{
    if(localStorage.getItem("game-platform:consent:v1")!=="yes"){
      const results=Array.from({length:30},(_,i)=>({id:"numerix:practice:v1:easy:"+i,game:"numerix",mode:"practice",
        difficulty:"easy",durationMs:12000+(i*7919)%40000,usedHint:false,completedAt:"2026-06-"+String(1+Math.floor(i/2)).padStart(2,"0")+"T12:00:00Z",xp:10}));
      localStorage.setItem("game-platform:profile:v1",JSON.stringify({version:1,name:"Testspiller",avatar:"orbit",results,assisted:[]}));
      localStorage.setItem("game-platform:consent:v1","yes");
    }
  });
  const p=await ctx.newPage();await p.goto(url+"/spill/min-profil");
  await p.getByRole("heading",{name:"Testspiller"}).waitFor();
  await p.addStyleTag({content:"nextjs-portal{display:none!important}"});
  if(dark)await p.getByRole("button",{name:"Bytt til mørk modus"}).click();
  return {ctx,p};
}
async function shot(locator,name){if(dir)await locator.screenshot({path:dir+"/"+name+".png",animations:"disabled"});}
try{
  for(const width of [1440,1280,390])for(const dark of [false,true]){
    if(before&&dir){
      const {ctx,p}=await setup(before,width,dark);
      await shot(p.locator(".gp-performance-panel"),"before-chart-"+width+"-"+(dark?"dark":"light"));
      await shot(p.locator("#innstillinger"),"before-settings-"+width+"-"+(dark?"dark":"light"));
      await ctx.close();
    }
    const {ctx,p}=await setup(origin,width,dark);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const settings=p.locator("#innstillinger");
    assert.equal(await settings.evaluate(e=>e.open),false);
    const tabs=p.getByRole("navigation",{name:"Profilfaner"});
    assert.equal(await tabs.getByRole("link").count(),4);
    assert.equal(await p.locator("#numerix-statistikk, #land-for-land-statistikk, #utvikling-over-tid").count(),0);
    await tabs.getByRole("link",{name:"Numerix",exact:true}).click();
    await p.getByRole("heading",{name:"Numerix-statistikk"}).waitFor();
    assert.equal(await p.locator("#land-for-land-statistikk, #utvikling-over-tid").count(),0);
    await tabs.getByRole("link",{name:"Land for land",exact:true}).click();
    await p.locator("#land-for-land-statistikk").waitFor();
    assert.equal(await p.locator("#numerix-statistikk, #utvikling-over-tid").count(),0);
    await p.goBack();
    await p.getByRole("heading",{name:"Numerix-statistikk"}).waitFor();
    await p.goForward();
    await p.locator("#land-for-land-statistikk").waitFor();
    await tabs.getByRole("link",{name:"Utvikling over tid"}).click();
    assert.equal(await p.locator("#numerix-statistikk, #land-for-land-statistikk").count(),0);
    await shot(p.locator(".gp-performance-panel"),"after-chart-"+width+"-"+(dark?"dark":"light"));
    await shot(settings,"after-settings-"+width+"-"+(dark?"dark":"light"));
    await p.getByRole("button",{name:"Vis større"}).click();
    await p.getByRole("button",{name:"Vis mindre"}).click();
    await settings.locator("summary").first().click();
    const legacy=p.getByRole("switch",{name:"Husk resultatene mine"});
    await legacy.click();assert.equal(await legacy.getAttribute("aria-checked"),"true");
    await legacy.click();
    const history=p.getByRole("switch",{name:"Lagre nye geografirunder"});
    await history.click();
    p.once("dialog",d=>d.accept());
    await p.getByRole("switch",{name:"Slå av og slett detaljert historikk"}).click();
    await p.goto(origin+"/spill/min-profil#innstillinger");
    await p.waitForFunction(()=>document.querySelector("#innstillinger")?.open);
    await p.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Land for land",exact:true}).click();
    await p.getByRole("link",{name:"Mestringskart →"}).click();
    await p.getByRole("heading",{name:"Mestring",exact:true}).waitFor();
    await ctx.close();console.log(width,dark?"dark":"light","OK");
  }
}finally{await browser.close();}
