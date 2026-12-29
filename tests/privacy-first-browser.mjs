import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.TEST_ORIGIN || "http://localhost:3100";
const toolsSite = process.env.PRIVACY_TOOLS === "1";
const marker = "PRIVATE_SYNTH_3324";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ["--no-sandbox"],
});
try {
  const context = await browser.newContext();
  const unexpected = [], leaks = [];
  await context.route("**/*", async route => {
    const request = route.request();
    const url = request.url();
    if ((url + (request.postData() || "")).includes(marker)) leaks.push(url);
    if (new URL(url).origin !== new URL(origin).origin) {
      unexpected.push(url);
      await route.abort();
    } else await route.continue();
  });
  const page = await context.newPage();
  for (const path of ["/", "/personvern", ...(toolsSite ? ["/budget", "/aarsplan", "/verdensquiz"] : ["/verktoy"])]) {
    const response = await page.goto(origin + path);
    assert.equal(response?.status(), 200, path);
    await page.waitForLoadState("networkidle");
    assert.equal(await page.getByRole("button", { name: /^(Godta alle|Avvis alle|Accept all|Reject all)$/i }).count(), 0, path);
  }
  await page.goto(origin + "/personvern");
  await page.getByRole("heading", { name: "Personvern", exact: true }).waitFor();
  await page.getByRole("link", { name: "kontakt@williamhagen.no" }).waitFor();
  if (toolsSite) {
    await page.goto(origin + "/min-okonomi");
    await page.getByRole("button", { name: "Utforsk et eksempel" }).click();
    await page.goto(origin + "/budget");
    await page.getByRole("button", { name: "+ Legg til inntekter" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Navn", { exact: true }).fill(marker);
    await dialog.getByLabel("Beløp per betaling (kr)").fill("30000");
    await dialog.getByRole("button", { name: "Lagre" }).click();
    await page.getByLabel("Beløp for " + marker).waitFor();
    await page.waitForLoadState("networkidle");
  }
  const cookies = await context.cookies();
  assert.ok(!cookies.some(c => /(^_ga|^_gid|analytics|gtag)/i.test(c.name)), JSON.stringify(cookies.map(c => c.name)));
  const storage = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  assert.ok(!storage.some(key => /analytics|google.?tag|(^|_)_ga/i.test(key)), JSON.stringify(storage));
  assert.deepEqual(leaks, [], "Synthetic financial text must remain in the browser");
  assert.deepEqual(unexpected, [], "No external requests should be made on tested routes");
  await context.close();
} finally {
  await browser.close();
}
