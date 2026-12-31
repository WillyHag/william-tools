import {endGame} from "./mobile-game-test-helpers.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.TEST_ORIGIN || "http://localhost:3100";
const browser = await chromium.launch({
  headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ["--no-sandbox"],
});
try {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, serviceWorkers: "block" });
    const external = [], submissions = [];
    await context.route("**/*", async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== new URL(origin).origin) { external.push(url.href); return route.abort(); }
      if (url.pathname === "/api/leaderboard") {
        const body = request.method() === "POST" ? request.postDataJSON() : null;
        if (body) submissions.push(body);
        return route.fulfill({ json: body?.action === "daily-start"
          ? { eligible: true, attemptToken: "123e4567-e89b-42d3-a456-426614174000" }
          : { entries: [] } });
      }
      return route.continue();
    });
    await context.addInitScript(() => {
      const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
      window.__quizAccess = [];
      Storage.prototype.getItem = function(key) { window.__quizAccess.push(["read", key]); return get.call(this, key); };
      Storage.prototype.setItem = function(key, value) { window.__quizAccess.push(["write", key]); return set.call(this, key, value); };
    });
    const page = await context.newPage();
    const toggle = () => page.getByRole("switch", { name: "Husk resultatene mine" });
    const isHistory = key => key === "william-quiz-misses-v1" || key === "william-world-quiz-daily-streak-v1" ||
      key.startsWith("william-world-quiz-best-") || key.startsWith("william-world-quiz-practice-");
    await page.goto(origin + "/verdensquiz");
    await toggle().waitFor();
    assert.equal(await toggle().getAttribute("aria-checked"), "false");
    assert.equal(await context.cookies().then(c => c.filter(x => x.name === "quiz-browser").length), 0);
    await page.evaluate(() => {
      localStorage.setItem("william-world-quiz-best-v2-World-count", "42");
      localStorage.setItem("william-quiz-misses-v1", '{"NO":{"misses":1,"rounds":1}}');
      localStorage.setItem("william-min-okonomi-v1", "synthetic-finance-sentinel");
    });
    await page.reload();
    await toggle().waitFor();
    assert.equal(await toggle().getAttribute("aria-checked"), "false");
    await page.getByRole("button", { name: "Bytt til mørk modus" }).click();
    assert.equal(await page.locator(".atlas").getAttribute("data-theme"), "dark");
    await page.getByRole("button", { name: "Bytt til lys modus" }).click();
    async function play() {
      await page.getByRole("button", { name: /Start quizzen|Én runde til/ }).click();
      await page.locator(":is(#quiz-answer,#game-entry)").pressSequentially("Norge");
      await endGame(page);
      await page.getByText("Sett navnet ditt på kartet.").waitFor();
    }
    await play();
    const access = await page.evaluate(() => window.__quizAccess);
    assert.deepEqual(access.filter(([, key]) => key && (key === "william-quiz-misses-v1" ||
      key === "william-world-quiz-daily-streak-v1" || key.startsWith("william-world-quiz-best-") ||
      key.startsWith("william-world-quiz-practice-"))), []);
    await page.getByLabel("Navn på topplisten").fill("SyntheticPlayer");
    await page.getByRole("button", { name: "Legg til resultat" }).click();
    await page.getByRole("button", { name: /Resultat lagt til/ }).waitFor();
    assert.equal(submissions.at(-1).name, "SyntheticPlayer");
    await toggle().click();
    assert.equal(await toggle().getAttribute("aria-checked"), "true");
    assert.match(await page.locator(".challenge").innerText(), /42 land/);
    await play();
    const keys = await page.evaluate(() => Object.keys(localStorage));
    assert.ok(keys.some(isHistory));
    await toggle().click();
    assert.equal(await toggle().getAttribute("aria-checked"), "false");
    await page.reload();
    await toggle().waitFor();
    assert.equal(await toggle().getAttribute("aria-checked"), "false");
    assert.equal(await page.evaluate(() => localStorage.getItem("william-world-quiz-best-v2-World-count")), "42");
    await page.getByRole("button", { name: "Slett lagret spillhistorikk" }).click();
    await page.getByRole("button", { name: "Avbryt" }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem("william-world-quiz-best-v2-World-count")), "42");
    await page.getByRole("button", { name: "Slett lagret spillhistorikk" }).click();
    await page.getByRole("button", { name: "Ja, slett spillhistorikk" }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem("william-world-quiz-best-v2-World-count")), null);
    assert.equal(await page.evaluate(() => localStorage.getItem("william-min-okonomi-v1")), "synthetic-finance-sentinel");
    await page.getByRole("button", { name: "Dagens utfordring" }).click();
    await page.getByRole("button", { name: "Start quizzen" }).click();
    await page.locator(":is(#quiz-answer,#game-entry)").waitFor();
    assert.ok(submissions.some(x => x.action === "daily-start"));
    assert.deepEqual(external, []);
    await context.close();
  }
} finally { await browser.close(); }
