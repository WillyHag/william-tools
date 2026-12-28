import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const ts = require("typescript");
function loadTypeScript(path) {
  const compiled = { exports: {} };
  const js = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function("module", "exports", js)(compiled, compiled.exports);
  return compiled.exports;
}
const { countries } = loadTypeScript("../app/lib/countries.ts");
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
    const start = page.getByRole("button", { name: /Start quizzen/ });
    await page.evaluate(() => {
      let seed = 4;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    });
    await start.click();
    const map = page.locator("#quiz-review-map svg").first();
    await map.scrollIntoViewIfNeeded();
    const initial = await map.getAttribute("viewBox");
    assert.equal(await map.locator("[tabindex], [role=button], [data-focus-ring], path title").count(), 0);
    assert.equal(await map.locator("circle[data-country-id]").count() > 0, true);
    for (const key of ["Home", "End", "ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"]) {
      await page.keyboard.press(key);
      assert.equal(await map.getAttribute("viewBox"), initial);
    }
    await page.getByRole("button", { name: /Zoom inn på kartet/ }).focus();
    await page.keyboard.press("Enter");
    assert.notEqual(await map.getAttribute("viewBox"), initial);
    await map.scrollIntoViewIfNeeded();
    const zoomed = await map.getAttribute("viewBox");
    const drag = await map.evaluate(svg => {
      const rect = svg.getBoundingClientRect();
      return { x: rect.left + rect.width * .6, y: Math.max(rect.top + rect.height * .5, document.querySelector(".hud").getBoundingClientRect().bottom + 5) };
    });
    if (mobile) {
      const session = await context.newCDPSession(page);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...drag }] });
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: drag.x - 35, y: drag.y }] });
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    } else {
      await page.mouse.move(drag.x, drag.y);
      await page.mouse.down();
      await page.mouse.move(drag.x - 35, drag.y, { steps: 5 });
      await page.mouse.up();
    }
    assert.notEqual(await map.getAttribute("viewBox"), zoomed);
    await page.getByRole("button", { name: /Nullstill til/ }).click();
    assert.equal(await map.getAttribute("viewBox"), initial);
    await map.scrollIntoViewIfNeeded();
    const targetName = await page.locator(".hud [aria-live=polite] strong").innerText();
    const target = countries.find(country => country.norwegian === targetName);
    assert.ok(target, targetName);
    // Find a visible point whose actual pointer hit belongs to the country.
    const point = async (id, exclude = false) => map.evaluate((svg, { id, exclude }) => {
      const bounds = svg.getBoundingClientRect();
      const left = Math.max(0, bounds.left), right = Math.min(innerWidth, bounds.right);
      const top = Math.max(0, bounds.top, document.querySelector(".hud").getBoundingClientRect().bottom);
      const bottom = Math.min(innerHeight, bounds.bottom);
      for (let y = top + 2; y < bottom; y += 3) {
        for (let x = left + 2; x < right; x += 3) {
          const hit = document.elementFromPoint(x, y)?.closest("[data-country-id]")?.getAttribute("data-country-id");
          if (hit && (exclude ? hit !== id : hit === id)) return { x, y };
        }
      }
      return null;
    }, { id, exclude });
    const click = async p => mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y);
    const wrong = await point(target.id, true);
    assert.ok(wrong, "visible wrong country");
    await click(wrong);
    await page.getByText(/−2 sek/).waitFor();
    assert.equal(await page.locator(".hud strong").first().innerText(), "0");
    await map.scrollIntoViewIfNeeded();
    const correct = await point(target.id);
    assert.ok(correct, "visible target " + targetName);
    await click(correct);
    assert.equal(await page.locator(".hud strong").first().innerText(), "1");
    assert.equal(await map.getAttribute("viewBox"), initial);
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("button", { name: "Fortsett runden" }).click();
    assert.equal(await map.locator("[tabindex], [data-focus-ring]").count(), 0);
    await page.getByRole("button", { name: "Avslutt runden" }).click();
    console.log((mobile ? "Touch" : "Mouse") + ": map controls, wrong/correct answers and pause passed");
    await context.close();
  }
} finally {
  await browser.close();
}
