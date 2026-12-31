import {setting} from "./profile-settings-helper.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.TEST_ORIGIN || "http://localhost:3180";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) throw Error("Bare lokal testing er tillatt.");
const shots = process.env.CAPTURE_DIR;
if (shots) await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  headless: true, args: ["--no-sandbox"] });
const nav = p => p.getByRole("navigation", { name: "Spillnavigasjon" });
const errors = [];
const sentinels = { "william-min-okonomi-v1": "syntetisk økonomi", "budget-v2": "syntetisk budsjett",
  "william-world-quiz-best-v2-World": "syntetisk geografi" };
async function screenshot(p, name) {
  if (shots) await p.screenshot({ path: path.join(shots, name + ".png"), fullPage: !name.includes("i-dag") });
}
async function noOverflow(p, width) {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Bredde " + width);
}
function solve(values, target) {
  function search(ts, moves) {
    if (ts.length === 1) return ts[0].v === target ? moves : null;
    for (const a of ts) for (const b of ts) {
      if (a.i === b.i) continue;
      for (const op of ["+", "−", "×", "÷"]) {
        if (op === "÷" && (!b.v || a.v % b.v)) continue;
        const v = op === "+" ? a.v+b.v : op === "−" ? a.v-b.v : op === "×" ? a.v*b.v : a.v/b.v;
        const answer = search([...ts.filter(t => t.i !== a.i && t.i !== b.i), { i:a.i, v }],
          [...moves, { a:a.i, b:b.i, op }]);
        if (answer) return answer;
      }
    }
    return null;
  }
  return search(values.map((v,i) => ({v,i})), []);
}
async function tabTo(p, locator) {
  for (let i=0;i<35;i++) {
    if (await locator.evaluate(el => el === document.activeElement)) return;
    await p.keyboard.press("Tab");
  }
  throw Error("Fant ikke kontrollen med Tab");
}
async function start(p) {
  const button=p.getByRole("button",{name:/Start oppgaven/});
  await button.waitFor();
  assert.equal(await p.locator(".gp-tile,.gp-target").count(),0);
  await button.click();
  await p.locator(".gp-tile").first().waitFor();
}
async function play(p, keyboard = false) {
  const target = Number(await p.locator(".gp-target strong").innerText());
  const values = await p.locator(".gp-tile").allTextContents();
  const moves = solve(values.map(Number), target);
  assert.ok(moves);
  const ops = { "+":"Pluss", "−":"Minus", "×":"Gange", "÷":"Dele" };
  for (const m of moves) {
    if (keyboard) {
      const a = p.locator('[data-tile="' + m.a + '"]');
      if (m === moves[0]) await a.focus(); else await tabTo(p,a);
      await p.keyboard.press("Enter");
      await p.keyboard.press({"+":"Shift+Equal","−":"Minus","×":"x","÷":"Slash"}[m.op]);
      await tabTo(p,p.locator('[data-tile="' + m.b + '"]'));
      await p.keyboard.press("Enter");
    } else {
      await p.locator('[data-tile="' + m.a + '"]').click();
      await p.getByRole("button", { name: ops[m.op], exact:true }).click();
      await p.locator('[data-tile="' + m.b + '"]').click();
    }
  }
  await p.locator(".gp-win").waitFor();
}
try {
  const context = await browser.newContext({ viewport: { width:1440,height:900 }, reducedMotion:"reduce", locale:"nb-NO" });
  await context.route("**/api/**", route => route.fulfill({ json: { entries: [] } }));
  await context.addInitScript(values => {
    for (const [key,value] of Object.entries(values)) if (localStorage.getItem(key) === null) localStorage.setItem(key,value);
  }, sentinels);
  const p = await context.newPage();
  p.on("pageerror", e => errors.push(e.message));
  await p.goto(origin + "/spill");
  await p.getByRole("heading", { name:"Dagens utfordringer" }).waitFor();
  assert.match(await p.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
  await screenshot(p, "desktop-lys-i-dag");
  await p.getByRole("button", { name:"Bytt til mørk modus" }).click();
  await screenshot(p, "desktop-mork-i-dag");
  await nav(p).getByRole("link", { name:"Arkade" }).click();
  await p.getByRole("heading", { name:"Arkade" }).waitFor();
  await screenshot(p, "desktop-mork-arkade");
  await p.getByRole("link", { name:/Spill Numerix/ }).click();
  await start(p);
  const initialTiles=p.locator(".gp-tile");
  await initialTiles.first().waitFor();
  const initialValues=(await initialTiles.allTextContents()).map(Number);
  const invalidPair=initialValues.flatMap((a,i)=>initialValues.map((b,j)=>({a,b,i,j})))
    .find(({a,b,i,j})=>i!==j && b!==0 && a%b!==0);
  assert.ok(invalidPair);
  await initialTiles.nth(invalidPair.i).click();
  await p.getByRole("button",{name:"Dele",exact:true}).click();
  await initialTiles.nth(invalidPair.j).click();
  assert.match(await p.locator(".gp-feedback").innerText(),/helt tall/);
  assert.equal(await initialTiles.count(),4);
  await p.getByRole("button",{name:"Nullstill brett"}).click();
  await p.locator(".gp-tile").first().click();
  await nav(p).getByRole("link", { name:"Min profil" }).click();
  await p.getByRole("heading", { name:"Min profil" }).waitFor();
  await p.goBack();
  assert.equal(await p.locator('.gp-tile[aria-pressed="true"]').count(),1);
  await p.keyboard.press("ArrowRight");
  await p.getByRole("button", { name:"Strategitips", exact:true }).click();
  assert.match(await p.locator(".gp-feedback").innerText(),/Se etter/);
  await p.getByRole("button", { name:"Neste hint · 0 XP", exact:true }).click();
  assert.match(await p.locator(".gp-feedback").innerText(),/Se nærmere/);
  await p.getByRole("button", { name:"Konkret trekk · 0 XP", exact:true }).click();
  assert.match(await p.locator(".gp-feedback").innerText(),/Prøv/);
  await p.getByRole("button", { name:"Nullstill brett" }).click();
  await play(p);
  assert.match(await p.locator(".gp-win").innerText(), /0 XP/);
  await p.getByRole("button", { name:/Neste oppgave/ }).click();
  await p.locator(".gp-tile").first().waitFor();
  assert.equal(await p.getByRole("button",{name:/Start oppgaven/}).count(),0);
  await p.getByRole("button", { name:"Strategitips", exact:true }).click();
  await play(p, true);
  assert.match(await p.locator(".gp-win").innerText(), /10 XP/);
  const alternatives=p.getByText("Andre løsninger", { exact:true });
  if (await alternatives.count()) {
    await alternatives.click();
    await p.getByText("Din løsning", { exact:true }).click();
    assert.equal(await p.locator(".gp-win details").first().locator("li").count(),3);
  }
  await screenshot(p, "desktop-mork-numerix-fullfort");
  await p.locator(".gp-win").focus();
  await p.keyboard.down("Enter");
  await p.keyboard.down("Enter");
  await p.keyboard.up("Enter");
  assert.equal(await p.locator(".gp-win").count(),0);
  assert.equal(await p.locator('.gp-tile[aria-pressed="true"]').count(),0);
  await p.locator(".gp-tile").first().waitFor();
  assert.equal(await p.getByRole("button",{name:/Start oppgaven/}).count(),0);
  assert.ok(await p.locator(".gp-tile").first().evaluate(el => el === document.activeElement));
  await nav(p).getByRole("link", { name:"Min profil" }).click();
  await p.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Numerix",exact:true}).click();
  await p.getByRole("heading",{name:"Numerix-statistikk"}).waitFor();
  assert.deepEqual(await p.locator(".gp-numerix-stats > .gp-stat-totals strong").allTextContents(),["2","1","1","0","2","10","1","1"]);
  assert.equal(await p.evaluate(()=>localStorage.getItem("game-platform:profile:v1")),null);
  await (await setting(p,"Lagre fremdrift på denne enheten")).click();
  await p.getByRole("button", { name:"Rediger profil" }).click();
  await p.getByLabel("Visningsnavn (valgfritt)").fill("Testspiller");
  await p.getByRole("button", { name:"Prisme" }).click();
  await p.reload();
  await p.getByRole("heading", { name:"Testspiller" }).waitFor();
  await p.getByRole("button", { name:"Bytt til mørk modus" }).click();
  await screenshot(p, "desktop-mork-profil");
  await (await setting(p,"Slå av og slett lokal kopi")).click();
  p.once("dialog", dialog => dialog.accept());
  await (await setting(p,"Nullstill spillprofil")).click();
  const data = await p.evaluate(keys => Object.fromEntries(keys.map(k => [k,localStorage.getItem(k)])), Object.keys(sentinels));
  assert.deepEqual(data,sentinels);
  await p.getByRole("button", { name:"Bytt til lys modus" }).click();
  for (const width of [320,390,430,768,1024,1440]) {
    await p.setViewportSize({ width, height:844 });
    for (const route of ["/spill","/spill/arkade","/spill/min-profil","/spill/numerix","/spill/numerix?modus=dagens"]) {
      const response = await p.goto(origin + route);
      assert.equal(response.status(),200,route);
      await p.locator(".game-platform").waitFor();
      await noOverflow(p,width);
      if (route === "/spill/numerix") {
        await start(p);
        assert.equal(await p.getByRole("checkbox", { name:"Spill lyd" }).count(),0);
        const tiles = p.locator(".gp-tile"), values = (await tiles.allTextContents()).map(Number);
        await tiles.nth(0).click();
        await p.getByRole("button", { name:"Pluss", exact:true }).click();
        await tiles.nth(1).click();
        const history = p.getByRole("region", { name:"Utregning" });
        assert.equal(await history.locator("li").count(),1);
        assert.equal(await history.locator("li").innerText(),values[0] + " + " + values[1] + " = " + (values[0]+values[1]));
        await p.getByRole("button", { name:"Angre", exact:true }).click();
        assert.equal(await history.locator("li").count(),0);
        assert.ok(await tiles.first().evaluate(el => el === document.activeElement), "Fokus etter angre ved bredde " + width);
        const focused = async locator => assert.ok(await locator.evaluate(el => el === document.activeElement), "Fokus ved bredde " + width);
        const names = ["Dele", "Gange", "Minus", "Pluss"];
        await p.getByRole("button", { name:names[0], exact:true }).focus();
        for (const name of names.slice(1)) {
          await p.keyboard.press("ArrowLeft");
          await focused(p.getByRole("button", { name, exact:true }));
        }
        await p.keyboard.press("ArrowLeft");
        await focused(p.getByRole("button", { name:"Pluss", exact:true }));
        await p.keyboard.press("ArrowRight");
        await focused(p.getByRole("button", { name:"Minus", exact:true }));
      }
    }
    if (width === 390) {
      await p.goto(origin + "/spill"); await screenshot(p,"mobil-lys-i-dag");
      await p.getByRole("button",{name:"Bytt til mørk modus"}).click();
      await screenshot(p,"mobil-mork-i-dag");
      await nav(p).getByRole("link",{name:"Arkade"}).click(); await screenshot(p,"mobil-mork-arkade");
      await p.getByRole("link",{name:/Spill Numerix/}).click(); await screenshot(p,"mobil-mork-numerix");
    }
  }
  await p.goto(origin + "/rentes-rente");
  assert.equal(await p.locator(".game-platform").count(),0);
  await p.goto(origin + "/verdensquiz");
  assert.equal(await p.locator(".game-platform").count(),0);
  assert.equal(await p.getByRole("link", { name:/Til Arkade/ }).count(),0);
  assert.equal(await p.getByRole("button", { name:"Dagens utfordring" }).getAttribute("aria-pressed"),"false");
  await p.goto(origin + "/spill");
  await p.locator('a[href="/spill/land-for-land?modus=dagens"]').click();
  await p.getByRole("button", { name:"Dagens utfordring" }).waitFor();
  assert.equal(await p.getByRole("button", { name:"Dagens utfordring" }).getAttribute("aria-pressed"),"true");
  assert.equal(await p.getByRole("button", { name:/Start quizzen/ }).count(),1);
  await p.getByRole("link", { name:/← Arkade/ }).click();
  await p.getByRole("heading", { name:"Arkade", exact:true }).waitFor();
  await p.locator('a[href="/spill/land-for-land"]').click();
  await p.getByRole("link", { name:/← Arkade/ }).waitFor();
  assert.equal(await p.getByRole("button", { name:"Dagens utfordring" }).getAttribute("aria-pressed"),"false");
  assert.deepEqual(errors,[]);
  await p.goto(origin + "/numerix-feiring");
  await p.getByRole("heading",{name:"Feiringer"}).waitFor();
  for (const name of ["Vanlig fullføring","Med hint","Personlig rekord","Tre på rad","Fem på rad","Ti på rad","Nivåøkning"]) {
    await p.getByRole("button",{name,exact:true}).click();
    assert.ok(await p.locator(".gp-reward").isVisible());
  }
  assert.match(await p.locator(".gp-reward").innerText(),/nivå 2/);
  assert.equal(await p.locator(".gp-reward-icon .gp-burst").evaluate(el=>getComputedStyle(el).display),"none");
  await p.emulateMedia({ reducedMotion:"no-preference" });
  await p.getByRole("button",{name:"Nivåøkning",exact:true}).click();
  await p.getByText("Nytt spillernivå",{exact:true}).waitFor();
  await p.getByRole("button",{name:"Fortsett"}).click();
  assert.equal(await p.locator(".gp-progression-celebration").count(),0);
  assert.deepEqual(await p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(sentinels)),sentinels);
  await context.close();
  const touch = await browser.newContext({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
  const m = await touch.newPage();
  await m.goto(origin + "/spill/numerix?modus=dagens");
  await m.getByRole("button",{name:/Start oppgaven/}).tap();
  await m.locator(".gp-tile").first().tap();
  assert.equal(await m.locator('.gp-tile[aria-pressed="true"]').count(),1);
  await m.getByRole("button",{name:"Nullstill brett"}).tap();
  assert.equal(await m.locator('.gp-tile[aria-pressed="true"]').count(),0);
  await touch.close();
  const broken = await browser.newContext();
  await broken.addInitScript(() => {
    localStorage.setItem("game-platform:consent:v1","yes");
    localStorage.setItem("game-platform:profile:v1","{broken");
  });
  const q = await broken.newPage();
  await q.goto(origin + "/spill/min-profil");
  await q.locator("#innstillinger > summary").click();
  await q.getByText(/Lagret spillprofil kunne ikke leses/).waitFor();
  assert.equal(await q.evaluate(() => localStorage.getItem("game-platform:profile:v1")),"{broken");
  await broken.close();
  const resumed=await browser.newContext();
  const r=await resumed.newPage();
  await r.goto(origin + "/spill/min-profil");
  await (await setting(r,"Lagre fremdrift på denne enheten")).click();
  await nav(r).getByRole("link",{name:"Arkade"}).click();
  await r.getByRole("heading",{name:"Arkade",exact:true}).waitFor();
  await r.getByRole("link",{name:/Spill Numerix/}).click();
  await start(r);
  await r.getByRole("button",{name:"Strategitips",exact:true}).click();
  await r.getByRole("button",{name:"Nullstill brett"}).click();
  const beforeReload=await r.locator(".gp-tile").allTextContents();
  await r.reload();
  await start(r);
  await r.getByText("Dette avbrutte forsøket kan ikke gi tidsrekord.").waitFor();
  assert.deepEqual(await r.locator(".gp-tile").allTextContents(),beforeReload);
  await play(r);
  assert.match(await r.locator(".gp-win").innerText(),/10 XP/);
  await nav(r).getByRole("link",{name:"Min profil"}).click();
  await r.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Numerix",exact:true}).click();
  await r.getByRole("heading",{name:"Numerix-statistikk"}).waitFor();
  await r.getByRole("navigation",{name:"Profilfaner"}).getByRole("link",{name:"Utvikling over tid"}).click();
  await r.getByRole("heading",{name:"Utvikling over tid"}).waitFor();
  assert.equal(await r.getByText("Ingen tid ennå").count(),2);
  await resumed.close();
  console.log("Godkjent lokal nettleserkontroll av ruter, historikk, hint/XP, lagring og seks bredder.");
} finally { await browser.close(); }
