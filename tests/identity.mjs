import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { mapPoint } from "./map-pointer.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sharp = require("sharp");
const origin = process.env.TEST_ORIGIN || "http://localhost:3101";
assert.equal(new URL(origin).hostname, "localhost");
const folder = process.env.SCREENSHOT_DIR || "/tmp/checks";
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome" });
const sizes = [[320,568],[375,812],[390,844],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080]];
const errors = [];
const entries = ["Fjord", "Kompass", "Sol", "Måne", "Testspiller med langt navn", "Nord", "Vest"].map((name, i) => ({
  name, mode: "Daily", found: i < 2 ? 30 : 31 - i, total: 30,
  percent: i < 2 ? 100 : Math.round((31 - i) * 100 / 30), seconds: 52 + 8 * i, createdAt: "2026-01-02",
}));

async function fresh(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce", locale: "nb-NO" });
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/leaderboard**", route => {
    if (route.request().method() === "POST") {
      assert.equal(route.request().postDataJSON().action, "daily-start");
      return route.fulfill({ json: { eligible: true, attemptToken: "synthetic" } });
    }
    return route.fulfill({ json: { entries } });
  });
  await page.route("**/countries-50m.json", route => route.fulfill({
    path: require.resolve("world-atlas/countries-50m.json"),
    contentType: "application/json", headers: { "access-control-allow-origin": "*" },
  }));
  return page;
}
async function scan(page, id) {
  if (!await page.evaluate(() => Boolean(window.axe))) await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const findings = await page.evaluate(async () => (await window.axe.run()).violations.map(v =>
    [v.id, v.nodes.length, v.nodes[0].target, v.nodes[0].failureSummary]));
  console.log("axe", id, JSON.stringify(findings));
  if (findings.length) errors.push({ id, findings });
}

async function capture(page, index) {
  const width = page.viewportSize().width;
  const id = index + "-" + width;
  await page.evaluate(async duringRound => {
    await document.fonts.ready;
    if (duringRound) document.querySelector(".board").scrollIntoView();
    else window.scrollTo(0, 0);
  }, index === 7 || index === 8);
  const layout = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    h1: document.querySelectorAll("h1").length,
    main: document.querySelectorAll("main").length,
    outside: Array.from(document.querySelectorAll("button, input, select, a")).filter(el =>
      el.getBoundingClientRect().right > innerWidth + 1).map(el => el.outerHTML.slice(0,110)),
  }));
  if (layout.overflow > 0 || layout.h1 !== 1 || layout.main !== 1 || layout.outside.length) {
    errors.push({ id, layout });
    console.log("Layout failure", id, JSON.stringify(layout));
  }
  const image = await page.screenshot({ animations: "disabled" });
  await sharp(image).webp({ quality: 83 }).toFile(folder + "/" + id + ".webp");
  if ([390,1440].includes(width)) await scan(page, id);
}

const button = (page, name) => page.getByRole("button", { name });
const tab = (page, name) => page.getByRole("tab", { name });
async function views(width, height) {
  const page = await fresh(width, height);
  await page.goto(origin);
  await capture(page, 0);
  await page.goto(origin + "/budget");
  await button(page, "Prøv eksempel").click();
  await tab(page, "Oversikt").waitFor();
  await capture(page, 1);
  await tab(page, "Budsjett").click();
  await capture(page, 2);
  await tab(page, "Mål").click();
  await capture(page, 3);
  await tab(page, "Scenario").click();
  await page.getByLabel("Kutt i utgifter i prosent").press("ArrowRight");
  await page.getByLabel("Lønnsøkning i prosent").press("ArrowRight");
  await capture(page, 4);

  await page.goto(origin + "/valgkompass");
  await page.getByLabel("Alternativ A", { exact: true }).fill("Sykkel");
  await page.getByLabel("Alternativ B", { exact: true }).fill("Buss");
  const rows = page.locator(".criterion");
  for (const [i, name] of ["Pris", "Reisetid", "Fleksibilitet"].entries()) {
    await rows.nth(i).locator("input").fill(name);
  }
  await rows.first().locator("select").nth(1).selectOption("5");
  await rows.nth(1).locator("select").nth(2).selectOption("5");
  await rows.last().locator("select").nth(1).selectOption("4");
  await capture(page, 5);
  await page.goto(origin + "/verdensquiz");
  await page.locator("path[data-country-id]").first().waitFor({state:"attached"});
  await capture(page, 6);
  await button(page, /Start quizzen/).click();
  const answer = page.getByRole("searchbox");
  for (const country of ["Japan", "Norge", "Canada", "Brasil", "Australia"]) await answer.fill(country);
  await page.locator(".hud strong").first().filter({ hasText: /^5$/ }).waitFor();
  await capture(page, 7);
  await button(page, "Avslutt runden").click();
  await page.locator(".round-summary").waitFor();
  const missed = button(page, /vis på kartet/).filter({ hasText: "Sverige" }).first();
  const colors = await missed.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.color, style.backgroundColor];
  });
  assert.notEqual(colors[0], colors[1]);
  await capture(page, 8);
  assert.equal(await page.evaluate(() => localStorage.getItem("william-world-quiz-best-v2-World-count")), "5");
  await page.goto(origin + "/verdensquiz/toppliste");
  await page.locator("tbody tr").first().waitFor();
  assert.equal(await page.locator("tbody tr").nth(1).locator("td").last().innerText(), "01:00");
  await capture(page, 9);
  await page.close();
  console.log("Verified ten views", width);
}

async function modal(page, opener) {
  await opener.click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  const trapped = () => page.evaluate(() => document.activeElement?.closest("dialog:modal") !== null);
  assert.ok(await trapped());
  await page.evaluate(() => document.querySelector(".logo").focus());
  assert.ok(await trapped(), "background must be inert");
  for (const key of ["Tab","Shift+Tab"]) {
    for (let i = 0; i < 19; i++) {
      await page.keyboard.press(key);
      assert.ok(await trapped(), key);
    }
  }
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await opener.evaluate(el => document.activeElement === el));
  await opener.click();
  return dialog;
}

async function budget() {
  const page = await fresh(390,844);
  await page.goto(origin + "/budget");
  await tab(page, "Oversikt").press("ArrowRight");
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("budget-v2")));
  const dialog = await modal(page, button(page,/Legg til/));
  await scan(page, "expense-dialog");
  await page.locator("#expense-name").fill("Prøvepost");
  await page.locator("#expense-amount").fill("723");
  await button(dialog,"Legg til").click();
  assert.equal((await stored()).expenses.find(e => e.name === "Prøvepost").amount, 723);
  await page.reload();
  await button(page,/Inntekt/).click();
  await page.getByPlaceholder("Månedsinntekt").fill("ugyldig");
  await button(page,"OK").click();
  await page.getByRole("alert").filter({hasText:"gyldig beløp"}).waitFor();
  await button(page,"Avbryt").click();
  await tab(page, "Budsjett").click();
  await button(page,"Rediger Prøvepost").click();
  await page.locator("#expense-amount").fill("800");
  await button(dialog,"Lagre endringer").click();
  assert.equal((await stored()).expenses.find(e => e.name === "Prøvepost").amount, 800);
  await modal(page, button(page,"Slett Prøvepost"));
  await button(dialog,"Slett").click();
  assert.ok(!(await stored()).expenses.some(e => e.name === "Prøvepost"));
  await tab(page, "Mål").click();
  await modal(page, button(page,/Nytt mål/));
  await scan(page, "goal-dialog");
  await page.locator("#goal-name").fill("Testmål");
  await page.locator("#goal-target").fill("10000");
  await page.locator("#goal-saved").fill("2500");
  await page.locator("#goal-deadline").fill("2030-12-20");
  await button(dialog,"Opprett mål").click();
  await page.getByText("25,0% fullført").first().waitFor();
  await button(page,"Slett målet Testmål").click();
  await button(dialog,"Slett").click();
  const original = await stored();
  assert.ok(!original.savingsGoals.some(g => g.name === "Testmål"));
  await tab(page, "Scenario").click();
  await page.getByLabel("Kutt i utgifter i prosent").press("ArrowRight");
  const balance = original.monthlyIncome - original.expenses.reduce((sum, e) => sum + e.amount, 0) * .95;
  assert.equal(Number((await page.locator(".projection .font-bold").last().innerText()).replace(/[^0-9-]/g,"")), Math.round(balance));
  assert.deepEqual(await stored(), original);
  await page.close();
  console.log("Verified expense CRUD, goals, persistence, modal isolation and scenario");
}

async function interactions() {
  const page = await fresh(375,812);
  await page.goto(origin + "/valgkompass");
  await page.locator(".menu summary").click();
  await page.locator(".menu a").first().focus();
  await page.keyboard.press("Escape");
  assert.ok(await page.locator(".menu summary").evaluate(el => document.activeElement === el && !el.parentElement.open));
  const result = page.getByRole("status");
  await result.filter({hasText:"Det står likt"}).waitFor();
  await page.locator(".criterion select").nth(1).selectOption("5");
  assert.match(await result.textContent(), /3,75/);
  await page.locator(".criterion select").first().selectOption("5");
  assert.match(await result.textContent(), /4,0/);
  for (let i=0; i<3; i++) await button(page,/Fjern kriterium/).first().click();
  assert.match(await result.innerText(), /Legg til/);
  await button(page,/Legg til kriterium/).click();
  assert.match(await result.innerText(), /Det står likt/);
  while (await page.locator(".criterion").count()) await button(page,/Fjern kriterium/).first().click();
  for (let i = 0; i < 21; i++) {
    await button(page,/Legg til kriterium/).click();
    await page.locator(".criterion").last().locator("select").first().selectOption(i === 20 ? "1" : "5");
  }
  await page.locator(".criterion").last().locator("select").nth(1).selectOption("4");
  assert.match(await result.innerText(), /leder.*0,01/s);
  console.log("V1: 304/101 vs 303/101 displays a 0.01 lead");
  await page.goto(origin + "/verdensquiz");
  await button(page,/Bytt til mørk/).click();
  await scan(page, "dark-game");
  await page.reload();
  await button(page,/Bytt til lys/).waitFor();
  const map = page.locator("#quiz-review-map svg").first();
  const view = () => map.getAttribute("viewBox");
  await page.locator("path[data-country-id]").first().waitFor({ state: "attached" });
  const initial = await view();
  await button(page,/Zoom inn/).click();
  const zoom = await view();
  assert.notEqual(initial, zoom);
  await map.scrollIntoViewIfNeeded();
  const box = await map.boundingBox();
  await page.mouse.move(box.x+100,box.y+70);
  await page.mouse.down();
  await page.mouse.move(box.x+143,box.y+79,{steps:6});
  await page.mouse.up();
  assert.notEqual(await view(), zoom);
  await button(page,/Nullstill/).click();
  assert.equal(await view(), initial);
  await button(page,/Start quizzen/).click();
  await button(page,"Pause").click();
  const paused = page.getByText(/Runden er pauset/);
  const time = await paused.innerText();
  await page.waitForTimeout(1200);
  assert.equal(await paused.innerText(), time);
  await button(page,"Fortsett runden").click();
  await page.getByRole("timer").waitFor();
  await button(page,"Avslutt runden").click();

  await button(page, /Finn landet på kartet/).click();
  await button(page, /Start quizzen/).click();
  const target = await page.locator(".hud [aria-live] strong").innerText();
  const continent = (await page.locator(".hud [aria-live] span").innerText()).toUpperCase();
  const candidates = {
    AFRIKA: ["Egypt", "egypt", "south-africa"], ASIA: ["Japan", "japan", "china"],
    EUROPA: ["Frankrike", "france", "germany"], "NORD-AMERIKA": ["Canada", "canada", "united-states"],
    "SØR-AMERIKA": ["Brasil", "brazil", "argentina"], OSEANIA: ["Australia", "australia", "new-zealand"],
  }[continent];
  const wrong = target === candidates[0] ? candidates[2] : candidates[1];
  await map.scrollIntoViewIfNeeded();
  const position = await mapPoint(map, wrong);
  assert.ok(position, "wrong country is visible");
  await page.mouse.click(position.x, position.y);
  await page.getByText(/−2 sek · du valgte/).waitFor();
  await button(page, "Hopp over").click();
  await button(page, "Avslutt runden").click();

  // Discover today's countries from the same isolated game's review, without
  // duplicating the selection algorithm or submitting a leaderboard result.
  await button(page, /Skriv land/).click();
  await button(page, "Dagens utfordring").click();
  await button(page, /Start quizzen/).click();
  await page.getByText(/Første forsøk/).waitFor();
  await button(page, "Avslutt runden").click();
  const daily = button(page, /vis på kartet/);
  assert.equal(await daily.count(), 30);
  const country = await daily.first().innerText();
  await button(page, /Én runde til/).click();
  await page.getByText(/Første forsøk/).waitFor();
  await page.getByRole("searchbox").fill(country);
  if (await page.getByRole("searchbox").inputValue()) await page.getByRole("searchbox").press("Enter");
  await page.locator(".hud strong").first().filter({hasText:/^1$/}).waitFor();
  await button(page, "Avslutt runden").click();
  await page.locator(".challenge").filter({hasText:"1 dag på rad"}).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("william-world-quiz-daily-streak-v1")).streak), 1);
  await page.goto(origin + "/verdensquiz/toppliste");
  await page.locator("tbody").waitFor();
  await scan(page,"dark-rankings");
  await page.route("**/api/leaderboard**", route => route.fulfill({status:503, json:{error:"Testfeil"}}));
  await button(page,"Verden").click();
  await page.getByRole("alert").filter({hasText:"Testfeil"}).waitFor();
  await page.close();
  console.log("Verified weighting, tie, empty state, theme, pan, zoom, pause, map penalties, daily streak and leaderboard failure");
}
try {
  for (const [width,height] of sizes) await views(width,height);
  await budget();
  await interactions();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
