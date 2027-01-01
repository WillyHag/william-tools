import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { mapPoint } from "./map-pointer.mjs";
import {mobileGame,zoomMap,resetMap,endGame} from "./mobile-game-test-helpers.mjs";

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
const views = {
  desktop: { Africa: [330,135,440,220], Asia: [565,85,420,210], Europe: [420,32,270,135],
    "North America": [0,10,500,250], "South America": [120,184,460,230], Oceania: [750,210,400,200] },
  mobile: { Africa: [420,128,260,240], Asia: [570,80,410,245], Europe: [425,25,255,155],
    "North America": [30,4,380,286], "South America": [218,182,230,240], Oceania: [775,205,355,215] },
};
const continentLabels = { Africa: "AFRIKA", Asia: "ASIA", Europe: "EUROPA",
  "North America": "NORD-AMERIKA", "South America": "SØR-AMERIKA", Oceania: "OSEANIA" };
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
    const map = page.locator("#quiz-review-map svg[role=img]").first();
    await map.scrollIntoViewIfNeeded();
    if(mobile)await resetMap(page);
    const initial = await map.getAttribute("viewBox");
    const currentTarget = async () => {
      const name = await page.locator(".hud [aria-live=polite] strong").innerText();
      const country = countries.find(item => item.norwegian === name);
      assert.ok(country, name);
      return country;
    };
    const checkContinent = async country => {
      const label = await page.locator(".hud [aria-live=polite] span").innerText();
      assert.equal(label.toUpperCase(), continentLabels[country.continent]);
      const expected = views[mobile ? "mobile" : "desktop"][country.continent];
      const actual=(await map.getAttribute("viewBox")).split(" ").map(Number);
      if(mobile){
        const [x,y,w,h]=actual;
        assert.ok(x+w/2>=expected[0]&&x+w/2<=expected[0]+expected[2]&&
          y+h/2>=expected[1]&&y+h/2<=expected[1]+expected[3],"Continent center");
      }else assert.deepEqual(actual,expected);
    };
    const firstTarget = await currentTarget();
    await checkContinent(firstTarget);
    assert.equal(await map.locator("[tabindex], [role=button], [data-focus-ring], path title").count(), 0);
    assert.equal(await map.locator("circle[data-country-id]").count() > 0, true);
    for (const key of ["Home", "End", "ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"]) {
      await page.keyboard.press(key);
      assert.equal(await map.getAttribute("viewBox"), initial);
    }
    if(await mobileGame(page))await zoomMap(page);
    else {
      await page.getByRole("button", { name: /Zoom inn på kartet/ }).focus();
      await page.keyboard.press("Enter");
    }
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
    await resetMap(page);
    assert.equal(await map.getAttribute("viewBox"), initial);
    await map.scrollIntoViewIfNeeded();
    const target = firstTarget;
    // Find a visible point whose actual pointer hit belongs to the country.
    const point = (id, exclude = false) => mapPoint(map, id, exclude);
    const click = async p => mobile ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y);
    const wrong = await point(target.id, true);
    assert.ok(wrong, "visible wrong country");
    await click(wrong);
    await page.getByRole("status").filter({hasText:/−2 sek/}).waitFor();
    assert.equal(await page.locator(".hud strong").first().innerText(), "0");
    await map.scrollIntoViewIfNeeded();
    const correct = await point(target.id);
    assert.ok(correct, "visible target " + target.norwegian);
    await click(correct);
    assert.equal(await page.locator(".hud strong").first().innerText(), "1");
    let next = await currentTarget();
    await checkContinent(next);
    for (let i = 0; i < 20 && next.continent === firstTarget.continent; i++) {
      await page.getByRole("button", { name: "Hopp over" }).click();
      next = await currentTarget();
      await checkContinent(next);
    }
    assert.notEqual(next.continent, firstTarget.continent, "automatic continent transition");
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("button", { name: "Fortsett runden" }).click();
    assert.equal(await map.locator("[tabindex], [data-focus-ring]").count(), 0);
    await endGame(page);
    console.log((mobile ? "Touch" : "Mouse") + ": map controls, wrong/correct answers and pause passed");
    await context.close();
  }
} finally {
  await browser.close();
}
