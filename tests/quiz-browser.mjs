import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/opt/google/chrome/google-chrome",
  headless: true,
  args: ["--no-sandbox"],
});
const origin = process.env.TEST_ORIGIN || "http://localhost:3100";

try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext(mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1280, height: 800 } });
    await context.route("**/api/leaderboard**", route => route.fulfill({ json: { entries: [] } }));
    const page = await context.newPage();
    await page.goto(origin + "/verdensquiz");
    if (mobile) await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("button", { name: /Start quizzen/ }).click();
    const field = page.getByRole("searchbox");
    const count = async () => Number(await page.locator(".hud strong").first().innerText());
    const type = async value => {
      if (mobile) {
        await field.focus();
        for (const char of value) await page.keyboard.insertText(char);
      } else {
        await field.pressSequentially(value);
      }
    };
    for (const [value, expected] of [
      ["UK", 1], ["Ukraine", 2], ["Niger", 3], ["Nigeria", 4],
      ["Guinea", 5], ["Guinea-Bissau", 6], ["Dominica", 7],
      ["Dominican Republic", 8], ["Norge", 9], ["Japan", 10],
      ["Congo", 11], ["Congo-Kinshasa", 12],
    ]) {
      await type(value);
      assert.equal(await count(), expected, value);
      assert.equal(await field.inputValue(), "", value);
      assert.equal(await field.evaluate(el => el === document.activeElement), true);
    }
    await type("UK");
    assert.equal(await field.inputValue(), "UK"); // Keep the prefix for Ukraine.
    await field.press("Enter");
    assert.equal(await field.inputValue(), "");
    assert.match(await page.getByRole("status").last().innerText(), /allerede|already/);
    await type("Nigeria");
    assert.equal(await count(), 12);
    assert.equal(await field.inputValue(), "");
    assert.match(await page.getByRole("status").last().innerText(), /allerede|already/);
    await field.press("Enter");
    assert.equal(await count(), 12);
    assert.equal(await field.inputValue(), "");
    await type("unknown");
    await field.press("Enter");
    assert.match(await page.getByRole("status").last().innerText(), /fant jeg ikke/);
    await field.press("ControlOrMeta+A");
    await type("Canada");
    assert.equal(await count(), 13);
    await page.getByRole("button", { name: "Start på nytt" }).click();
    await type("UK");
    assert.equal(await count(), 1);
    await type("UK");
    assert.equal(await field.inputValue(), "UK");
    await type("raine");
    assert.equal(await count(), 2);
    assert.equal(await field.inputValue(), "");
    await type("Guinea");
    assert.equal(await count(), 3);
    await type("Guinea");
    assert.equal(await field.inputValue(), "Guinea");
    await type("-Bissau");
    assert.equal(await count(), 4);
    assert.equal(await field.inputValue(), "");
    await type("Guinea");
    assert.equal(await field.inputValue(), "Guinea");
    await field.press("Enter");
    assert.equal(await field.inputValue(), "");
    assert.match(await page.getByRole("status").last().innerText(), /allerede|already/);
    await page.getByRole("button", { name: "Start på nytt" }).click();
    await type("Niger");
    assert.equal(await count(), 1);
    console.log((mobile ? "Mobile" : "Desktop") + ": instant, overlapping, duplicate and sequential input passed");
    await context.close();
  }
} finally {
  await browser.close();
}
