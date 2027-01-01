import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { mapPoint } from "./map-pointer.mjs";
import {zoomMap,resetMap} from "./mobile-game-test-helpers.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const ts = require("typescript");
const compiled = { exports: {} };
new Function("module", "exports", ts.transpileModule(
  readFileSync(new URL("../app/lib/countries.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } }
).outputText)(compiled, compiled.exports);
const oceanian = compiled.exports.countries.filter(country => country.continent === "Oceania");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/opt/google/chrome/google-chrome",
  headless: true, args: ["--no-sandbox"],
});

try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext(mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1280, height: 900 } });
    await context.route("**/api/leaderboard**", route => route.fulfill({ json: { entries: [] } }));
    const page = await context.newPage();
    await page.goto((process.env.TEST_ORIGIN || "http://localhost:3100") + "/verdensquiz");
    await page.getByRole("button", { name: /Finn landet på kartet/ }).click();
    await page.evaluate(() => {
      let seed = 16;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    });
    await page.getByRole("button", { name: /Start quizzen/ }).click();
    const label = page.locator(".hud [aria-live] span");
    assert.notEqual((await label.innerText()).toUpperCase(), "OSEANIA");
    let skips = 0;
    while ((await label.innerText()).toUpperCase() !== "OSEANIA" && skips++ < 197) {
      await page.getByRole("button", { name: "Hopp over" }).click();
    }
    assert.ok(skips < 197, "Oceania target reached");
    const map = page.locator("#quiz-review-map svg[role=img]").first();
    if(mobile)await resetMap(page);
    const initial = await map.getAttribute("viewBox");
    assert.equal(initial, mobile ? "775 205 355 215" : "750 210 400 200");
    await page.locator("#quiz-review-map").scrollIntoViewIfNeeded();
    if (process.env.SCREENSHOT_DIR) {
      await page.locator("#quiz-review-map").screenshot({
        path: process.env.SCREENSHOT_DIR + "/oceania-" + (mobile ? "mobile" : "desktop") + ".png",
      });
    }
    for (const country of oceanian) {
      await map.scrollIntoViewIfNeeded();
      assert.ok(await mapPoint(map, country.id), country.english + " must be visible and selectable");
    }
    await zoomMap(page);
    const zoomed = await map.getAttribute("viewBox");
    assert.notEqual(zoomed, initial);
    await map.scrollIntoViewIfNeeded();
    const box = await map.boundingBox();
    const x = box.x + box.width * .6, y = box.y + box.height * .5;
    if (mobile) {
      const cdp = await context.newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 30, y }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 30, y, { steps: 5 });
      await page.mouse.up();
    }
    assert.notEqual(await map.getAttribute("viewBox"), zoomed, "manual pan");
    await resetMap(page);
    assert.equal(await map.getAttribute("viewBox"), initial);
    const target = await page.locator(".hud [aria-live] strong").innerText();
    const id = oceanian.find(country => country.norwegian === target)?.id;
    assert.ok(id);
    await map.scrollIntoViewIfNeeded();
    const point = await mapPoint(map, id);
    assert.ok(point, "target remains selectable");
    if (mobile) await page.touchscreen.tap(point.x, point.y);
    else await page.mouse.click(point.x, point.y);
    assert.equal(await page.locator(".hud strong").first().innerText(), "1");
    let transitions = 0;
    while ((await label.innerText()).toUpperCase() === "OSEANIA" && transitions++ < 197) {
      await page.getByRole("button", { name: "Hopp over" }).click();
    }
    assert.ok(transitions < 197, "transition away from Oceania");
    assert.ok(!(await map.getAttribute("viewBox")).endsWith(" 200"), "different continent viewport");
    console.log((mobile ? "Mobile" : "Desktop") + ": " + oceanian.length + " Oceanian countries, zoom, pan and transitions passed");
    await context.close();
  }
} finally {
  await browser.close();
}
