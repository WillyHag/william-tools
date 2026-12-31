import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
const { chromium }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const origin=process.env.TEST_ORIGIN || "http://localhost:3180";
if(!["localhost","127.0.0.1"].includes(new URL(origin).hostname)) throw Error("Bare lokal testing er tillatt.");
const shots=process.env.CAPTURE_DIR;
if(shots) await mkdir(shots,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || "/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
try {
  const context=await browser.newContext({viewport:{width:1440,height:900},locale:"nb-NO",reducedMotion:"reduce"});
  const p=await context.newPage(), errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  const shot=async (name,locator)=>{if(shots) await (locator || p).screenshot({path:path.join(shots,name+".png")});};
  await p.goto(origin+"/spill/min-profil?fane=numerix");
  await p.getByRole("heading",{name:"Numerix-statistikk"}).waitFor();
  await p.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Utvikling over tid"}).click();
  assert.ok(await p.getByText(/Ingen kvalifiserte tider/).isVisible());
  assert.equal(await p.locator(".gp-chart svg").count(),0);
  await p.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Numerix",exact:true}).click();
  await p.getByRole("link",{name:/Spill Numerix/}).first().click();
  const start=p.getByRole("button",{name:/Start oppgaven/});
  await start.waitFor();
  assert.equal(await p.locator(".gp-tile,.gp-target").count(),0);
  await p.waitForTimeout(400);
  assert.ok(await p.getByText("Ikke startet").isVisible());
  await start.click();
  await p.locator(".gp-tile").first().waitFor();
  await p.getByRole("button",{name:"Skjul tid"}).click();
  assert.equal(await p.getByRole("button",{name:"Vis tid"}).getAttribute("aria-pressed"),"true");
  await p.getByRole("button",{name:"Vis tid"}).click();
  await shot("desktop-numerix");
  await p.setViewportSize({width:390,height:844});
  await shot("mobil-numerix");
  for(const width of [320,390,430,768,1440]) {
    await p.setViewportSize({width,height:900});
    // Vent til media queries og layout er oppdatert etter størrelsesendringen.
    const layout=await p.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth};
    });
    assert.ok(layout.scrollWidth<=layout.viewport,"Bredde "+width+" "+JSON.stringify(layout));
  }
  await p.goto(origin+"/numerix-statistikk-demo");
  await p.getByRole("heading",{name:"Eksempel på spillerhistorikk"}).waitFor();
  assert.equal(await p.evaluate(()=>localStorage.getItem("game-platform:profile:v1")),null);
  const chart=p.locator(".gp-performance-panel");
  await chart.locator("svg").waitFor();
  const slider=chart.getByRole("slider",{name:"Utforsk oppgaver"});
  await slider.focus(); await p.keyboard.press("End");
  assert.match(await chart.locator(".gp-chart-detail").innerText(),/Oppgave 10/);
  await chart.getByRole("button",{name:"Vis tekstoversikt"}).click();
  assert.equal(await chart.locator("li").count(),10);
  await chart.getByLabel("Vis historikk").selectOption("all");
  await chart.getByLabel("Vanskelighetsgrad").selectOption("medium");
  assert.match(await chart.getByText(/Snittet for de siste 10/).innerText(),/sekunder/);
  await shot("graf-fylt",chart);
  await chart.getByLabel("Spillmodus").selectOption("daily");
  assert.ok(await chart.locator("svg").isVisible());
  assert.match(await chart.locator(".gp-chart-detail").innerText(),/Oppgave/);
  await p.setViewportSize({width:390,height:844});
  await p.goto(origin+"/spill/min-profil?fane=numerix");
  await p.getByRole("heading",{name:"Numerix-statistikk"}).waitFor();
  await shot("mobil-profil");
  assert.equal(await p.evaluate(()=>localStorage.getItem("game-platform:profile:v1")),null);
  const geo=await browser.newContext();
  await geo.addInitScript(()=>{
    localStorage.setItem("william-quiz-history-enabled-v1","yes");
    localStorage.setItem("william-world-quiz-best-v2-World","75");
    localStorage.setItem("william-world-quiz-best-v2-World-count","150");
    localStorage.setItem("william-min-okonomi-v1","syntetisk økonomi");
  });
  const gp=await geo.newPage();
  await gp.goto(origin+"/spill/min-profil?fane=land-for-land");
  await gp.getByText("75 % · 150 land",{exact:true}).waitFor();
  assert.equal(await gp.evaluate(()=>localStorage.getItem("william-min-okonomi-v1")),"syntetisk økonomi");
  await gp.evaluate(()=>{
    localStorage.setItem("william-quiz-history-enabled-v1","no");
    window.dispatchEvent(new Event("william-tools-storage-change"));
  });
  await gp.getByText(/Aktiver «Husk resultatene mine»/).waitFor();
  assert.equal(await gp.getByText("75 % · 150 land",{exact:true}).count(),0);
  await geo.close();
  assert.deepEqual(errors,[]);
  await context.close();
  console.log("Godkjent statistikk, isolert demonstrasjon, filtre, tastatur og responsive flater.");
} finally { await browser.close(); }
