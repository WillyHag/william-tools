import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
      if (path === "/budget") await visible(button(/Inntekt/));
      const layout = await page.evaluate(() => ({
        width: innerWidth, scroll: document.documentElement.scrollWidth,
        overflow: [...document.querySelectorAll("body *")].map(el => ({tag:el.tagName, cls:el.getAttribute("class"), right:Math.round(el.getBoundingClientRect().right)}))
          .filter(el => el.right > innerWidth + 1).slice(0, 12),
      }));
      assert.ok(layout.scroll <= layout.width, path + " horizontal overflow " + JSON.stringify(layout));
    }
  }
  await page.goto(origin + "/budget");
  await visible(button(/Inntekt/));
  assert.equal(JSON.parse(await storage()).monthlyIncome, 15000);
  await visible(page.getByText(/høyere enn inntekten per måned/i));
  await button(/Inntekt/).click();
  await page.getByPlaceholder("Månedsinntekt").fill("0");
  await button("OK").click();
  assert.equal(JSON.parse(await storage()).monthlyIncome, 0);
  await page.reload();
  await visible(button(/Inntekt/));
  assert.equal(JSON.parse(await storage()).monthlyIncome, 0);

  const downloadPromise = page.waitForEvent("download");
  await button("Eksporter budsjett (JSON)").click();
  const download = await downloadPromise;
  const backup = await readFile(await download.path(), "utf8");
  assert.equal(JSON.parse(backup).monthlyIncome, 0);
  const file = page.locator('input[type="file"]');
  const upload = text => file.setInputFiles({ name: "test.json", mimeType: "application/json", buffer: Buffer.from(text) });
  const before = await storage();
  const confirmUpload = async (content, accept) => {
    const dialog = page.waitForEvent("dialog").then(d => accept ? d.accept() : d.dismiss());
    await upload(content);
    await dialog;
  };
  await confirmUpload(JSON.stringify(budget), false);
  assert.equal(await storage(), before, "cancelled import must not overwrite");
  await upload("{broken");
  await visible(page.getByRole("alert").filter({ hasText: /Filen har ugyldig/ }));
  assert.equal(await storage(), before, "invalid import must not overwrite");
  await confirmUpload(backup, true);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("budget-v2")).monthlyIncome === 0);
  await confirmUpload(JSON.stringify(budget), true);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("budget-v2")).monthlyIncome === 15000);
  await page.getByRole("tab", { name: /Mål/ }).click();
  await visible(page.getByText("Testmål").first());
  await page.getByRole("tab", { name: /Scenario/ }).click();
  await page.getByLabel("Kutt i utgifter i prosent").press("ArrowRight");
  await visible(page.getByText("Scenarioanalyse"));

  const collision = {
    ...budget,
    expenses: [{ ...budget.expenses[0], id: "goal-1" }, { ...budget.expenses[0], name: "Mat", id: "1" }],
    savingsGoals: [{ ...budget.savingsGoals[0], id: "1" }],
  };
  const storedBudget = async () => JSON.parse(await storage());
  const selectTab = name => page.getByRole("tab", { name, exact: true }).click();
  const modal = page.getByRole("dialog");
  await confirmUpload(JSON.stringify(collision), true);
  await selectTab("Budsjett");
  await button("Slett Testleie").click();
  await visible(modal.getByText(/Testleie/));
  await modal.getByRole("button", { name: "Avbryt" }).click();
  assert.deepEqual(await storedBudget(), collision);
  await button("Slett Testleie").click();
  await modal.getByRole("button", { name: "Slett" }).click();
  await page.reload();
  await selectTab("Mål");
  const remaining = { ...collision, expenses: collision.expenses.slice(1) };
  assert.deepEqual(await storedBudget(), remaining);
  await button("Slett målet Testmål").click();
  await modal.getByRole("button", { name: "Slett" }).click();
  await page.reload();
  await visible(button(/Inntekt/));
  assert.deepEqual(await storedBudget(), { ...remaining, savingsGoals: [] });
  console.log("B1: imported goal-1, cross-type id 1, cancel, expense and goal deletion, reload passed");

  const precise = {
    monthlyIncome: 12.345,
    expenses: [{ id: "e1", name: " Testleie ", amount: 12.345, category: "Bolig", date: "", note: "legacy" }],
    savingsGoals: [{ ...budget.savingsGoals[0], name: " Testmål ", target: 98.765, saved: 12.345, note: "legacy" }],
  };
  await confirmUpload(JSON.stringify(precise), true);
  await button(/Inntekt/).click();
  await page.getByPlaceholder("Månedsinntekt").fill("12.345");
  await button("OK").click();
  await visible(page.getByRole("alert").filter({ hasText: "Maks to desimaler" }));
  await button("Avbryt").click();
  for (let cycle = 0; cycle < 2; cycle++) {
    await button(/Inntekt/).click();
    await page.getByPlaceholder("Månedsinntekt").press("Enter");
    await selectTab("Budsjett");
    await button("Rediger Testleie").click();
    await modal.getByRole("button", { name: "Lagre endringer" }).click();
    await selectTab("Mål");
    await button("Rediger målet Testmål").click();
    await modal.getByRole("button", { name: "Lagre endringer" }).click();
    await page.reload();
    await visible(button(/Inntekt/));
    assert.deepEqual(await storedBudget(), precise);
    const exported = page.waitForEvent("download");
    await button("Eksporter budsjett (JSON)").click();
    assert.deepEqual(JSON.parse(await readFile(await (await exported).path(), "utf8")), precise);
  }
  await button(/Inntekt/).click();
  await page.getByPlaceholder("Månedsinntekt").fill("12 345,50");
  await button("OK").click();
  assert.equal((await storedBudget()).monthlyIncome, 12345.5);
  await button(/Inntekt/).click();
  await page.getByPlaceholder("Månedsinntekt").fill("12,345");
  await button("OK").click();
  await visible(page.getByRole("alert").filter({ hasText: "Maks to desimaler" }));
  assert.equal((await storedBudget()).monthlyIncome, 12345.5);
  console.log("B2: income, expense, goal, saved, two reloads and exports retained precision");

  // Corruption is preserved until the user explicitly replaces it.
  await page.evaluate(() => localStorage.setItem("budget-v2", "{broken"));
  await page.reload();
  await visible(page.getByRole("alert").filter({ hasText: /Det lagrede budsjettet kunne ikke leses/ }));
  assert.equal(await storage(), "{broken");
  const fresh = await browser.newPage();
  await fresh.goto(origin + "/budget");
  await fresh.getByRole("button", { name: "Prøv eksempel" }).click();
  await visible(fresh.getByText(/Eksempelbudsjett/));
  const readFresh = () => fresh.evaluate(() => JSON.parse(localStorage.getItem("budget-v2")));
  assert.equal(await readFresh(), null);
  await fresh.reload();
  await fresh.getByRole("button", { name: "Start tomt" }).click();
  await fresh.getByRole("button", { name: /Inntekt/ }).click();
  await fresh.getByPlaceholder("Månedsinntekt").fill("40000");
  await fresh.getByPlaceholder("Månedsinntekt").press("Enter");
  await fresh.reload();
  await visible(fresh.getByRole("button", { name: /Inntekt/ }));
  assert.deepEqual(await readFresh(), { monthlyIncome: 40000, expenses: [], savingsGoals: [] });
  assert.equal(await fresh.getByText("Prøv eksempel").count(), 0);
  await fresh.close();
  console.log("B3: read-only first load, example, blank start and return passed");
  const blocked = await browser.newContext();
  await blocked.addInitScript(value => {
    localStorage.setItem("budget-v2", JSON.stringify(value));
    Storage.prototype.setItem = () => { throw new Error("quota"); };
  }, budget);
  const blockedPage = await blocked.newPage();
  await blockedPage.goto(origin + "/budget");
  await blockedPage.getByRole("button", { name: /Inntekt/ }).click();
  await blockedPage.getByPlaceholder("Månedsinntekt").fill("20000");
  await blockedPage.getByRole("button", { name: "OK" }).click();
  await visible(blockedPage.getByRole("alert").filter({ hasText: /Kunne ikke lagre budsjettet/ }));
  assert.equal(await blockedPage.evaluate(() => JSON.parse(localStorage.getItem("budget-v2")).monthlyIncome), 15000);
  blockedPage.once("dialog", d => d.accept());
  await blockedPage.locator("input[type=file]").setInputFiles({
    name: "synthetic.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(precise)),
  });
  await visible(blockedPage.getByRole("alert").filter({hasText:"Kunne ikke erstatte"}));
  assert.deepEqual(await blockedPage.evaluate(() => JSON.parse(localStorage.getItem("budget-v2"))), budget);
  await visible(blockedPage.getByRole("button", { name: /20.000/ }));
  await blocked.close();

  await page.goto(origin + "/verdensquiz");
  await visible(button(/Start quizzen/));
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
  const map = outage.locator("#quiz-review-map svg").first();
  const checkRing = async () => {
    await outage.waitForFunction(() => {
      const svg = document.querySelector("#quiz-review-map svg");
      const ring = svg.querySelector("[data-focus-ring]");
      if (!ring || ring.dataset.focusRing !== document.activeElement.dataset.countryId) return false;
      const r = ring.getBoundingClientRect(), b = svg.getBoundingClientRect();
      return r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom &&
        r.top >= document.querySelector(".hud").getBoundingClientRect().bottom && r.bottom <= innerHeight;
    }, null, {timeout: 3000});
  };
  await outage.setViewportSize({width:390, height:844});
  await checkRing();
  assert.equal(await map.locator('[tabindex="0"]').count(), 1);
  assert.equal(await map.getByRole("button").count(), 197);
  for (const key of ["End","ArrowRight","ArrowDown","ArrowLeft","ArrowUp","Home"]) {
    await outage.keyboard.press(key);
    await checkRing();
  }
  // Include displaced island markers near the viewport edge. The order
  // varies with the first target, so traverse the complete keyboard cycle.
  const reached = new Set();
  for (let i = 0; i < 197; i++) {
    await outage.keyboard.press(i === 0 ? "Home" : "ArrowRight");
    await checkRing();
    reached.add(await map.locator(":focus").getAttribute("data-country-id"));
  }
  assert.equal(reached.size, 197);
  console.log("A1: 197 distinct keyboard targets with visible focus rings");
  await outage.setViewportSize({width:844, height:390});
  await outage.keyboard.press("End");
  await checkRing();
  await outage.setViewportSize({width:390, height:844});
  await control(/Zoom in on map/).click();
  await control(/Reset to/).focus();
  await outage.keyboard.press("Tab");
  await checkRing();
  await outage.keyboard.press("Escape");
  await visible(control("Fortsett runden"));
  await outage.keyboard.press("Escape");
  await checkRing();
  await outage.keyboard.press("Shift+Tab");
  assert.equal(await map.locator(":focus").count(), 0);
  console.log("A1: single map tab stop, keyboard focus, rotation, zoom and pause passed");
  await outage.close();
  console.log("Q2: delayed, failed, invalid, HTTP 503 and retry passed");
  const daily = await context.newPage();
  const requests = [];
  daily.on("request", r => {
    if (r.url().includes("/api/leaderboard") && r.method() === "POST") requests.push(r.postDataJSON().mode);
  });
  await daily.clock.install({ time: new Date("2026-12-27T23:59:30Z") });
  await daily.goto(origin + "/verdensquiz");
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
