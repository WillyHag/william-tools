import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH ?? "playwright");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
});
const origin = process.env.TEST_ORIGIN || "http://localhost:3100";
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
  ]) {
    const mobile = width < 600;
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: "reduce",
      locale: "nb-NO",
    });
    p.setDefaultTimeout(8000);
    const problems = [];
    p.on("pageerror", (e) => problems.push(e.message));
    const calc = p.locator(".simple");
    const field = (key, scope = calc) =>
      scope.locator('[data-kind="' + key + '"] input[type="text"]').first();
    const amount = async () => Number(await calc.locator("[data-result]").getAttribute("data-result"));
    const btn = (name, scope = p) => scope.getByRole("button", { name, exact: true });
    const dialog = p.locator("dialog");
    const close = () => btn("Lukk", dialog).click();
    const overview = async () =>
      assert.ok(
        await p.evaluate(() => {
          const el = document.querySelector("dialog");
          return (
            document.documentElement.scrollWidth <= innerWidth &&
            (!el || el.scrollWidth <= el.clientWidth + 1)
          );
        }),
        "Sidebredde ved " + width,
      );
    const response = await p.goto(origin + "/rentes-rente");
    assert.equal(response.status(), 200);
    await p.waitForLoadState("networkidle");
    await overview();
    const unitsFit = await calc.locator(".inputs .box > span").evaluateAll((spans) =>
      spans.every((span) => span.clientHeight <= Math.ceil(parseFloat(getComputedStyle(span).lineHeight))),
    );
    assert.ok(unitsFit, "Enheten skal stå på én linje ved " + width);
    const start = await amount();
    assert.ok(Math.abs(start - 6608488.520699204) < 0.001);
    assert.match(await calc.locator(".mile").innerText(), /9 år og 8 md/);
    await btn("Bytt til mørk modus").click();
    await p.locator('.compound[data-theme="dark"]').waitFor();
    await p.reload();
    await p.locator('.compound[data-theme="dark"]').waitFor();
    await btn("Bytt til lys modus").click();
    const requests = [];
    p.on("request", (r) => {
      if (r.method() !== "GET" || !r.url().startsWith(origin + "/") || r.url().includes("13500"))
        requests.push(r.url());
    });
    const plot = calc.locator(".plot");
    await plot.focus();
    await plot.press("Home");
    await plot.press("PageUp");
    assert.equal(await plot.getAttribute("aria-valuenow"), "12");
    if (mobile) await plot.tap({ position: { x: 125, y: 100 } });
    else await plot.hover({ position: { x: 290, y: 90 } });
    assert.ok(await plot.locator(".tip").isVisible());
    await btn("Dagens kroner", calc).click();
    assert.equal(await plot.locator("polyline").count(), 3);
    await btn("Tabell", calc).click();
    assert.equal(await calc.locator("tbody tr").count(), 31);
    const readableTable = await calc.locator(".scroll").evaluate((region) => {
      const heading = region.querySelector("thead th");
      const left = heading.getBoundingClientRect().left;
      region.scrollLeft = region.scrollWidth;
      if (Math.abs(heading.getBoundingClientRect().left - left) > 1) return false;
      const range = document.createRange();
      for (const cell of region.querySelectorAll("thead th")) {
        for (const word of cell.textContent.matchAll(/\S+/g)) {
          range.setStart(cell.firstChild, word.index);
          range.setEnd(cell.firstChild, word.index + word[0].length);
          if (range.getClientRects().length > 1) return false;
        }
      }
      return true;
    });
    assert.ok(readableTable, "Hele ord og synlig årskolonne ved " + width);
    await btn("Graf", calc).click();
    await calc.locator(".mile select").selectOption("-1");
    await field("goal").fill("99999999");
    assert.match(await calc.locator(".mile").innerText(), /Ikke nådd/);
    await field("start").fill("1.234");
    await field("start").blur();
    assert.ok(await calc.getByRole("alert").isVisible());
    assert.equal(await amount(), start);
    await field("start").fill("13 500,50");
    await field("monthly").fill("3400");
    await calc.locator('[data-kind="monthly"] input[type="range"]').press("ArrowRight");
    await field("years").fill("12");
    await field("rate").fill("-1,75");
    await calc.locator("summary").first().click();
    await field("fee").fill("2,1");
    await field("increase").fill("3");
    await field("inflation").fill("6");
    await calc.locator(".timing select").selectOption("start");
    await btn("Legg til innskudd").click();
    assert.ok(
      await field("amount").evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "Hele ekstra innskuddet skal være synlig",
    );
    await field("month").fill("22");
    await btn("Legg til pause").click();
    assert.ok(Math.abs((await amount()) - 490635.040210133) < 0.001);
    await btn("Nullstill årlig fondsgebyr").click();
    assert.equal(await field("fee").inputValue(), "0");
    await overview();
    await btn("Nullstill").click();
    await btn("Nullstill alt", dialog).click();
    assert.equal(await amount(), start);
    const open = async (name) => {
      await btn(name, p.locator(".links")).click();
      await dialog.waitFor();
      await overview();
    };
    const output = async () => (await dialog.locator(".answer>strong").textContent()).replace(/\s/g, "");
    await open("Hva om jeg sparer litt mer?");
    assert.equal(await output(), "+584726kr");
    await field("more", dialog).fill("0");
    assert.equal(await output(), "0kr");
    await close();
    await open("Hva koster det å vente?");
    assert.match(await dialog.locator(".ledger").innerText(), /300.000 kr/);
    await close();
    await open("Hva koster fondsgebyrene?");
    assert.equal(await output(), "+1549015kr");
    await field("fee", dialog.locator(".question")).fill("1,5");
    assert.equal(await output(), "0kr");
    await close();
    await open("Hvor mye må jeg spare?");
    assert.equal(await output(), "204,18kr");
    await close();
    await open("Når jobber pengene mer enn deg?");
    assert.equal(await output(), "År10");
    await close();
    await open("Sammenlign scenarioer");
    await btn("Dupliser", dialog).click();
    await dialog.locator(".rename input").fill("Kort plan");
    await field("years", dialog).fill("14");
    assert.equal(await dialog.locator(".totals b").count(), 3);
    assert.ok(await dialog.locator(".warning").isVisible());
    await overview();
    await btn("Dagens kroner", dialog).click();
    await btn("Nullstill", dialog).click();
    await btn("Fjern", dialog).click();
    assert.equal(await dialog.locator(".totals b").count(), 2);
    await close();
    assert.equal(await amount(), start);
    await field("start").fill("0");
    await field("monthly").fill("0");
    await field("rate").fill("0");
    await open("Når jobber pengene mer enn deg?");
    assert.equal(await output(), "Ikkeiperioden");
    await close();
    await field("years").fill("100");
    await field("start").fill("1000000000000");
    await field("rate").fill("100");
    assert.ok(Number.isFinite(await amount()));
    await overview();
    assert.equal(new URL(p.url()).search, "");
    assert.deepEqual(requests, []);
    assert.deepEqual(
      await p.evaluate(() => Object.keys(localStorage).filter((k) => k !== "william-world-quiz-theme")),
      [],
    );
    assert.deepEqual(problems, []);
    console.log("Rentes rente", width, height, "OK");
    await p.close();
  }
} finally {
  await browser.close();
}
