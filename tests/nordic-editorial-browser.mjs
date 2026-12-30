import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.TEST_ORIGIN || "http://localhost:3180";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(origin).hostname), "Bare lokal testing er tillatt.");
const capture = process.env.CAPTURE_DIR;
if (capture) await mkdir(capture, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  headless: true, args: ["--no-sandbox"],
});
const routes = [
  ["today", "/spill"], ["arcade", "/spill/arkade"],
  ["numerix", "/spill/numerix"], ["profile", "/spill/min-profil"],
];
// Syntetisk profil brukes bare i denne isolerte nettleserkonteksten.
const counts = { easy:12, medium:11, hard:6, expert:3 };
const xp = { easy:10, medium:20, hard:35, expert:50 };
const results = Object.entries(counts).flatMap(([difficulty, count]) =>
  Array.from({ length:count }, (_, i) => ({
    id:"numerix:practice:v1:" + difficulty + ":" + i, game:"numerix", mode:"practice",
    difficulty, durationMs:21000 + (count-i)*440, usedHint:false,
    completedAt:new Date(Date.UTC(2026, 0, i+1)).toISOString(), xp:xp[difficulty],
  })));
const profile = { version:1, name:"Ingrid Solheim", avatar:"wave", results, assisted:[], seen:[], active:[] };
async function ready(page, route, theme) {
  await page.goto(origin + route, { waitUntil:"networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const toggle = page.getByRole("button", { name:"Bytt til mørk modus" });
  await toggle.waitFor();
  if (theme === "dark") await toggle.click();
  await page.locator('.game-platform[data-theme="' + theme + '"]').waitFor();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function activeNumerix(page) {
  const start = page.getByRole("button", { name:/Start oppgaven/ });
  await start.waitFor();
  assert.equal(await page.locator(".gp-target,.gp-tile").count(), 0);
  await start.click();
  await page.locator(".gp-tile").first().click();
  await page.getByRole("button", { name:"Pluss", exact:true }).click();
  await page.locator(".gp-tile").nth(1).click();
  await page.locator(".gp-merged").waitFor();
}
try {
  const mascotContext = await browser.newContext({ reducedMotion:"no-preference" });
  const mascotPage = await mascotContext.newPage();
  await mascotPage.goto(origin + "/spill", { waitUntil:"networkidle" });
  const mascot = mascotPage.getByRole("button", { name:"La papirfuglen lande" });
  await mascot.click();
  await mascotPage.locator(".gp-mascot-flight").waitFor();
  assert.equal(await mascotPage.getByRole("button", { name:"Papirfuglen flyr inn" }).getAttribute("aria-disabled"), "true");
  const resting = mascotPage.getByRole("button", { name:"Beveg elefantens øre" });
  await resting.waitFor();
  await resting.focus();
  await mascotPage.keyboard.press("Enter");
  assert.equal(await mascotPage.locator(".gp-mascot-flight").count(), 0);
  assert.equal(await mascotPage.locator(".gp-mascot-ear").count(), 1);
  await resting.click();
  assert.equal(await mascotPage.locator(".gp-mascot-flight").count(), 0);
  await mascotPage.getByRole("link", { name:"Min profil", exact:true }).click();
  await mascotPage.getByRole("link", { name:"I dag", exact:true }).click();
  await mascotPage.getByRole("button", { name:"Beveg elefantens øre" }).waitFor();
  assert.equal(await mascotPage.locator(".gp-mascot-flight").count(), 0);
  await mascotContext.close();

  const context = await browser.newContext({ locale:"nb-NO", reducedMotion:"reduce" });
  await context.route("**/api/**", route => route.fulfill({ json:{ entries:[] } }));
  await context.addInitScript(p => {
    localStorage.setItem("game-platform:consent:v1", "yes");
    localStorage.setItem("game-platform:profile:v1", JSON.stringify(p));
  }, profile);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(origin + "/spill", { waitUntil:"networkidle" });
  await page.getByRole("button", { name:"La papirfuglen lande" }).click();
  await page.getByRole("button", { name:"Beveg elefantens øre" }).waitFor();
  assert.equal(await page.locator(".gp-mascot-flight").count(), 0);
  if (capture) {
    // Prototypens skjermbilder har 1425/1440 × 900 og 375 × 844 synlige piksler.
    for (const device of ["desktop","mobile"]) for (const theme of ["light","dark"]) {
      for (const [name, route] of routes) {
        const width = device === "mobile" ? 375 : name === "arcade" ? 1440 : 1425;
        await page.setViewportSize({ width, height:device === "mobile" ? 844 : 900 });
        await ready(page, route, theme);
        if (name === "today") {
          await page.getByRole("button", { name:"La papirfuglen lande" }).click();
          await page.getByRole("button", { name:"Beveg elefantens øre" }).waitFor();
        }
        if (name === "numerix") await activeNumerix(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path:path.join(capture, [name,theme,device].join("-") + ".png") });
      }
    }
  }
  for (const width of [320,390,430,768,1024,1440]) {
    await page.setViewportSize({ width, height:900 });
    for (const theme of ["light","dark"]) {
      for (const [name, route] of routes) {
        await ready(page, route, theme);
        if (name === "numerix") await activeNumerix(page);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          "Horisontal rulling ved " + [width,theme,name].join(" "));
      }
    }
  }
  if (process.env.AXE_PATH) {
    await page.setViewportSize({ width:390, height:844 });
    for (const theme of ["light","dark"]) for (const [name,route] of routes) {
      await ready(page, route, theme);
      await page.addScriptTag({ path:process.env.AXE_PATH });
      const violations = await page.evaluate(async () => {
        const result = await window.axe.run(document, {
          runOnly:{ type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa"] },
        });
        return result.violations.map(v => ({ id:v.id, targets:v.nodes.map(n=>n.target),
          details:v.nodes.map(n=>n.failureSummary) }));
      });
      assert.deepEqual(violations, [], "Tilgjengelighet " + name + " " + theme);
    }
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log("Nordic Editorial kontrollert ved seks bredder i begge temaer.");
} finally {
  await browser.close();
}
