import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const canonical = "https://tools.williamhagen.no";
const origin = process.env.TEST_ORIGIN || canonical;
const routes = [
  ["/min-okonomi", "Min økonomi."], ["/budget", "Budsjett."], ["/aarsplan", "Årsplan."],
  ["/min-okonomi/scenarioer", "Scenarioer."], ["/min-okonomi/sparemaal", "Sparemål."],
  ["/min-okonomi/historikk", "Historikk."],
];
const cents = text => Math.round(Number(text.replace(/[^\d,−-]/g,"").replace("−","-").replace(",","."))*100);
const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
    const context = await browser.newContext({viewport, serviceWorkers:"block"});
    await context.route("**/*", route => {
      const request=route.request();
      if (new URL(request.url()).origin!==origin || !["GET","HEAD"].includes(request.method())) return route.abort();
      return route.continue();
    });
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto(origin+"/min-okonomi");
    await page.getByRole("button",{name:"Utforsk et eksempel"}).click();
    for (const [path,heading] of routes) {
      const response=await page.goto(origin+path);
      assert.equal(response?.status(),200,path);
      await page.getByRole("heading",{name:heading,exact:true}).waitFor();
      assert.equal(await page.locator(".finance-nav a[aria-current=page]").count(),1,path);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),canonical+path,path);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Horisontal rulling: "+path);
    }
    await page.getByRole("button",{name:"Bytt til mørk modus"}).click();
    assert.equal(await page.locator(".finance-shell").getAttribute("data-theme"),"dark");
    await page.getByRole("button",{name:"Bytt til lys modus"}).click();
    await page.locator('.finance-nav a[href="/budget"]').click();
    const housing=page.getByLabel("Beløp for Bolig");
    await housing.fill("14000,50"); await housing.press("Tab");
    await page.locator('.finance-nav a[href="/aarsplan"]').click();
    const balance=page.getByLabel("Startsaldo (kr)");
    const previous=cents(await balance.inputValue());
    const finalBefore=cents(await page.locator("#balance-heading").innerText());
    await balance.fill("10000,50");
    await page.getByRole("button",{name:"Lagre startsaldo"}).click();
    await page.waitForFunction(expected=>{
      const text=document.querySelector("#balance-heading")?.textContent??"";
      return Math.round(Number(text.replace(/[^\d,−-]/g,"").replace("−","-").replace(",","."))*100)===expected;
    },finalBefore+1000050-previous);
    const finalAfter=cents(await page.locator("#balance-heading").innerText());
    assert.equal(finalAfter,finalBefore+1000050-previous,"Årsplanens sluttsaldo");
    await page.locator('.finance-nav a[href="/min-okonomi/scenarioer"]').click();
    await page.getByRole("heading",{name:"Lønnsøkning",exact:true}).waitFor();
    await page.getByText("Saldo ved periodens slutt",{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem("william-min-okonomi-v1")),null);
    assert.deepEqual(errors,[],"Nettleserfeil");
    await context.close();
  }
  const context=await browser.newContext({serviceWorkers:"block"});
  const page=await context.newPage();
  for (const path of ["/","/valgkompass","/verdensquiz"]) {
    assert.equal((await page.goto(origin+path))?.status(),200,path);
    await page.locator("h1").first().waitFor();
  }
  const sitemap=await context.request.get(origin+"/sitemap.xml");
  assert.equal(sitemap.status(),200);
  const xml=await sitemap.text();
  for (const path of ["/budget","/aarsplan"]) assert.ok(xml.includes("<loc>"+canonical+path+"</loc>"),path);
  assert.ok(!xml.includes("<loc>"+canonical+"/min-okonomi</loc>"), "Appoversikten skal ikke indekseres");
  await context.close();
  console.log("Produksjonskontroll bestått på mobil og skrivebord.");
} finally { await browser.close(); }
