import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox"],
});
const origin = process.env.TEST_ORIGIN || "http://localhost:3100";
const budget = {
  monthlyIncome: 15000,
  expenses: [{ id: "e1", name: "Testleie", amount: 18000, category: "Bolig", date: "2026-12-01", recurring: true }],
  savingsGoals: [{ id: "g1", name: "Testmål", target: 12000, saved: 2000, deadline: "2027-01-26", icon: "✈️" }],
};
const context = await browser.newContext();
const page = await context.newPage();
const visible = async locator => { await locator.waitFor({ state: "visible" }); };
const button = name => page.getByRole("button", { name });
const storage = () => page.evaluate(() => localStorage.getItem("budget-v2"));

try {
  await context.addInitScript(value => {
    if (!sessionStorage.getItem("qa-seeded")) {
      localStorage.setItem("budget-v2", JSON.stringify(value));
      sessionStorage.setItem("qa-seeded", "1");
    }
  }, budget);
  // All in-page leaderboard traffic is intercepted. No test scores leave the browser.
  await context.route("**/api/leaderboard**", async route => {
    const request = route.request();
    const body = request.method() === "POST" ? request.postDataJSON() : null;
    await route.fulfill({ json: body?.action === "daily-start"
      ? { eligible: true, attemptToken: "synthetic-token" }
      : { entries: [] } });
  });
  await context.route("**/countries-50m.json", route => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    path: fileURLToPath(new URL("../public/atlas/countries-50m.json", import.meta.url)), contentType: "application/json",
  }));

  for (const width of [375, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/budget", "/valgkompass", "/verdensquiz", "/verdensquiz/toppliste"]) {
      await page.goto(origin + path);
      await visible(page.locator("h1"));
      if (path === "/budget") await visible(button("Bruk tidligere budsjett"));
      const layout = await page.evaluate(() => ({
        width: innerWidth, scroll: document.documentElement.scrollWidth,
        overflow: [...document.querySelectorAll("body *")].map(el => ({tag:el.tagName, cls:el.getAttribute("class"), right:Math.round(el.getBoundingClientRect().right)}))
          .filter(el => el.right > innerWidth + 1).slice(0, 12),
      }));
      assert.ok(layout.scroll <= layout.width, path + " horizontal overflow " + JSON.stringify(layout));
    }
  }
  await page.goto(origin + "/budget");
  await button("Bruk tidligere budsjett").click();
  const finance = () => page.evaluate(() => JSON.parse(localStorage.getItem("william-min-okonomi-v1")));
  assert.equal((await finance()).plan.entries.find(e => e.id === "e1").amount, 1800000);
  assert.deepEqual(JSON.parse(await storage()), budget);
  const amount = page.getByLabel("Beløp for Nettolønn");
  await amount.fill("12 345,50");
  await amount.press("Tab");
  await page.reload();
  await visible(amount);
  assert.equal((await finance()).plan.entries.find(e => e.kind === "income").amount, 1234550);
  assert.deepEqual(JSON.parse(await storage()), budget, "Legacy data must remain untouched");
  await page.getByText("Lagring og sikkerhetskopi").click();
  const downloadPromise = page.waitForEvent("download");
  await button("Eksporter JSON").click();
  assert.equal((await downloadPromise).suggestedFilename(), "min-okonomi-sikkerhetskopi.json");
  const before = await finance();
  const file = page.locator('input[type="file"]');
  await file.setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{broken") });
  await visible(page.getByRole("status").filter({ hasText: /ikke en gyldig sikkerhetskopi/ }));
  assert.deepEqual(await finance(), before);
  const confirm = page.waitForEvent("dialog").then(d => d.dismiss());
  await file.setInputFiles({ name: "legacy.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(budget)) });
  await confirm;
  assert.deepEqual(await finance(), before);
  await page.goto(origin + "/min-okonomi/sparemaal");
  await visible(page.getByRole("heading", {name: "Testmål"}));
  await page.goto(origin + "/min-okonomi/scenarioer");
  await visible(button("Eie til leie"));
  console.log("Migrering, redigering, sikkerhetskopi, validering og avbrutt import bestod");

  await page.goto(origin + "/verdensquiz");
  await visible(button(/Start quizzen/));
  await page.getByRole("switch", { name: "Husk resultatene mine" }).click();
  await button("English").click();
  assert.equal(await button("English").getAttribute("aria-pressed"), "true");
  await button(/Bytt til mørk modus/).click();
  await button(/Bytt til lys modus/).click();
  await button(/Start quizzen/).click();
  const field = page.getByRole("searchbox");
  const hits = async n => assert.equal(await page.locator(".hud strong").first().innerText(), String(n));
  await field.pressSequentially("UK");
  assert.equal(await field.inputValue(), "");
  await hits(1);
  await field.pressSequentially("Ukraine");
  await hits(2);
  await field.pressSequentially("Niger");
  await hits(3);
  await field.pressSequentially("Nigeria");
  await hits(4);
  await field.pressSequentially("Guinea");
  await hits(5);
  await field.pressSequentially("Guinea-Bissau");
  await hits(6);
  await field.pressSequentially("Dominica");
  await hits(7);
  await field.pressSequentially("Dominican Republic");
  await hits(8);
  await field.pressSequentially("NorgeJapan");
  await hits(10);
  await field.pressSequentially("Niger");
  assert.equal(await field.inputValue(), "Niger");
  await hits(10);
  await field.press("Enter");
  await visible(page.getByText(/Niger is already in/));
  await hits(10);
  assert.equal(await field.inputValue(), "");
  assert.equal(await field.evaluate(el => el === document.activeElement), true);
  await field.pressSequentially("Japan");
  await field.press("Enter");
  await hits(10);
  await button("Avslutt runden").click();
  console.log("Q1: instant recognition, overlapping names, duplicates and focus passed");
  await button("Asia").click();
  await button(/Start quizzen/).click();
  const answer = page.getByRole("searchbox", { name: "Skriv et land" });
  await answer.fill("Japan");
  await answer.fill("Japan");
  await answer.press("Enter");
  await visible(page.getByText(/already in|allerede med/));
  await button("Pause").click();
  await visible(button("Fortsett runden"));
  await button("Fortsett runden").click();
  await button("Avslutt runden").click();
  await visible(button(/du manglet/));
  assert.equal(await page.locator('a[href*="#sletting"]').count(), 0);
  await button(/du manglet/).click();
  await visible(page.getByText("Se landene før du starter"));
  await button(/Start quizzen/).click();
  await button("Avslutt runden").click();
  await button(/Finn landet på kartet/).click();
  await button(/Start quizzen/).click();
  await visible(button("Pause"));
  await button("Pause").click();
  await button("Fortsett runden").click();
  await button("Avslutt runden").click();
  await button(/Skriv land/).click();
  await button("Dagens utfordring").click();
  await button(/Start quizzen/).click();
  await visible(page.getByText(/Første forsøk|Øvingsforsøk/));
  await button("Avslutt runden").click();
  await button(/Én runde til/).click();
  await visible(button("Pause"));
  await button("Avslutt runden").click();
  await page.goto(origin + "/verdensquiz/toppliste");
  await visible(page.getByText(/Ingen resultater på denne lista/));
  assert.equal(await page.locator('#sletting, form, a[href*="#sletting"]').count(), 0);
  await visible(page.getByText(/Bare eieren av nettstedet kan fjerne resultater/));
  // This method check bypasses the page mock and must stay on the isolated build.
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
  const unsupported = await page.request.delete(origin + "/api/leaderboard", { maxRedirects: 0 });
  assert.equal(unsupported.status(), 405);
  console.log("D1: no removal form or link on leaderboard, DELETE not supported");
  await button("Verden").click();
  await visible(page.getByRole("heading", { name: "Hele verden" }));
  const outage = await context.newPage();
  let respond;
  let attempts = 0;
  await outage.route("**/countries-50m.json", async route => {
    attempts++;
    if (attempts === 1) await new Promise(resolve => { respond = resolve; });
    if (attempts === 1) return route.abort();
    if (attempts === 2) return route.fulfill({ json: { objects: {}, arcs: [] } });
    if (attempts === 3) return route.fulfill({ status: 503 });
    return route.fulfill({path: fileURLToPath(new URL("../public/atlas/countries-50m.json", import.meta.url)), contentType: "application/json"});
  });
  await outage.goto(origin + "/verdensquiz");
  const control = name => outage.getByRole("button", { name });
  await control(/Finn landet på kartet/).click();
  await visible(outage.getByText(/Klokken venter/));
  assert.ok(await control(/Start quizzen/).isDisabled());
  assert.equal(await outage.getByRole("timer").count(), 0);
  respond();
  for (let i = 0; i < 3; i++) {
    await visible(control("Prøv igjen"));
    assert.ok(await control(/Start quizzen/).isDisabled());
    assert.equal(await outage.getByRole("timer").count(), 0);
    await control("Prøv igjen").click();
  }
  await control(/Start quizzen/).click();
  await visible(outage.getByRole("timer"));
  assert.equal(attempts, 4);
  const map = outage.locator("#quiz-review-map svg[role=img]").first();
  const region = (await outage.locator(".hud [aria-live] span").textContent()).trim().toLowerCase();
  const portraitFrames = { europa:[425,25,255,155], europe:[425,25,255,155],
    afrika:[420,128,260,240], africa:[420,128,260,240], asia:[570,80,410,245],
    "nord-amerika":[30,4,380,286], "north america":[30,4,380,286],
    "sør-amerika":[218,182,230,240], "south america":[218,182,230,240],
    oseania:[775,205,355,215], oceania:[775,205,355,215] };
  await outage.setViewportSize({width:390, height:844});
  assert.equal(await map.locator("[data-focus-ring], [tabindex], [role=button]").count(), 0);
  assert.equal(await map.locator("path title").count(), 0);
  const viewBox = await map.getAttribute("viewBox");
  for (const key of ["End","ArrowRight","ArrowDown","ArrowLeft","ArrowUp","Home"]) {
    await outage.keyboard.press(key);
    assert.equal(await map.getAttribute("viewBox"), viewBox);
  }
  await control("Pause").click();
  await outage.getByText("Innstillinger og tilgjengelighet", { exact: true }).click();
  await control("Zoom inn").focus();
  await outage.keyboard.press("Enter");
  await outage.waitForFunction(previous=>document.querySelector("#quiz-review-map svg[role=img]")?.getAttribute("viewBox")!==previous,viewBox);
  assert.notEqual(await map.getAttribute("viewBox"), viewBox);
  const zoomedView = await map.getAttribute("viewBox");
  await control(/Nullstill kart til/).click();
  await outage.waitForFunction(zoomed=>{
    const value=document.querySelector("#quiz-review-map svg[role=img]")?.getAttribute("viewBox");
    return value&&Number(value.split(" ")[2])>Number(zoomed.split(" ")[2]);
  },zoomedView);
  assert.deepEqual((await map.getAttribute("viewBox")).split(" ").map(Number),portraitFrames[region],
    "Nullstilling viser hele den valgte verdensdelen");
  await outage.keyboard.press("Escape");
  await visible(control("Fortsett runden"));
  await outage.keyboard.press("Escape");
  await visible(outage.getByRole("timer"));
  assert.equal(await map.locator("[data-focus-ring], [tabindex], [role=button]").count(), 0);
  console.log("A1: no country keyboard navigation, standard zoom controls and pause passed");
  await outage.close();
  console.log("Q2: delayed, failed, invalid, HTTP 503 and retry passed");
  const daily = await context.newPage();
  const requests = [];
  daily.on("request", r => {
    if (r.url().includes("/api/leaderboard") && r.method() === "POST") requests.push(r.postDataJSON().mode);
  });
  await daily.clock.install({ time: new Date("2026-12-27T23:59:30Z") });
  await daily.goto(origin + "/verdensquiz");
  const dailyHistory = daily.getByRole("switch", { name: "Husk resultatene mine" });
  // The switch can initially show its server-rendered value before storage is read.
  if (await daily.evaluate(() => localStorage.getItem("william-quiz-history-enabled-v1")) !== "yes") await dailyHistory.click();
  await daily.getByRole("switch", { name:"Husk resultatene mine", checked:true }).waitFor();
  const dailyButton = name => daily.getByRole("button", { name });
  await dailyButton("Dagens utfordring").click();
  await dailyButton(/Start quizzen/).click();
  await visible(daily.getByText(/Første forsøk/));
  await dailyButton("Avslutt runden").click();
  const dayOne = await dailyButton(/vis på kartet/).allTextContents();
  assert.equal(dayOne.length, 30);
  await dailyButton(/Én runde til/).click();
  await daily.getByRole("searchbox").fill(dayOne[0]);
  await daily.getByRole("searchbox").press("Enter");
  await dailyButton("Pause").click();
  await daily.clock.fastForward(61000);
  await dailyButton("Fortsett runden").click();
  await visible(daily.getByText(/bare lokalt for 2026-12-27/));
  await dailyButton("Avslutt runden").click();
  assert.deepEqual(await dailyButton(/vis på kartet/).allTextContents(), dayOne);
  assert.equal(await daily.locator("#resultat").count(), 0);
  assert.equal(await daily.evaluate(() => localStorage.getItem("william-world-quiz-best-v2-Daily-2026-12-27-count")), "1");
  await dailyButton(/Én runde til/).click();
  await visible(daily.getByText(/Første forsøk/));
  await dailyButton("Avslutt runden").click();
  assert.notDeepEqual(await dailyButton(/vis på kartet/).allTextContents(), dayOne);
  assert.deepEqual(requests, ["Daily-2026-12-27","Daily-2026-12-27","Daily-2026-12-28"]);
  await daily.close();
  console.log("Q3: 30/30 countries retained, pause across UTC midnight, correct record and next start");
  const timed = await context.newPage();
  await timed.clock.install();
  await timed.goto(origin + "/verdensquiz");
  await timed.getByRole("button", { name: /Start quizzen/ }).click();
  await timed.getByRole("searchbox", { name: "Skriv et land" }).fill("Norge");
  await timed.clock.fastForward(901000);
  await visible(timed.getByRole("button", { name: /Én runde til/ }));
  await timed.close();
  console.log("Browser QA passed with isolated storage and mocked leaderboard");
} finally {
  await context.close();
  await browser.close();
}

