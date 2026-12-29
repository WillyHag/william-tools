import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.TEST_ORIGIN || "http://localhost:3100";
const output = process.env.SCREENSHOT_DIR || "/tmp/finance-screenshots";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ["--no-sandbox"],
});
const routes = [
  ["/min-okonomi", "Min økonomi"], ["/budget", "Budsjett"], ["/aarsplan", "Årsplan"],
  ["/min-okonomi/scenarioer", "Scenarioer"], ["/min-okonomi/sparemaal", "Sparemål"],
  ["/min-okonomi/historikk", "Historikk"],
];
async function centeredDialog(page) {
  const dialog=page.getByRole("dialog");
  await dialog.waitFor();
  const box=await dialog.boundingBox(), viewport=page.viewportSize();
  assert.ok(Math.abs(box.x+box.width/2-viewport.width/2)<3, "Dialogen skal være vannrett sentrert");
  assert.ok(Math.abs(box.y+box.height/2-viewport.height/2)<3, "Dialogen skal være loddrett sentrert");
  assert.ok(await dialog.evaluate(el=>el.scrollHeight<=el.clientHeight+1), "Standarddialogen skal få plass uten rulling");
}
await mkdir(output, { recursive: true });
try {
  for (const [device, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobil", { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: "reduce" });
    const page = await context.newPage(), errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin);
    const guide = page.getByRole("link", { name: "Les om Min økonomi" });
    await guide.waitFor();
    const arrow = await guide.locator("svg").boundingBox();
    assert.ok(arrow && arrow.width <= 20 && arrow.height <= 20, "Lenkepilen skal ha vanlig størrelse");
    await page.goto(origin + "/min-okonomi");
    await page.getByRole("button", { name: "Utforsk et eksempel" }).click();
    await page.getByRole("heading", { name: "Min økonomi." }).waitFor();
    for (const [route, heading] of routes) {
      await page.goto(origin + route);
      await page.getByRole("heading", { name: heading + ".", exact: true }).waitFor();
      assert.equal(await page.locator(".finance-nav a[aria-current=page]").count(), 1, route);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "Horisontal rulling: " + route);
      await page.screenshot({ path: path.join(output, device + "-" + route.split("/").filter(Boolean).join("-") + ".png"), fullPage: true, animations: "disabled" });
    }
    await page.getByRole("button", { name: "Bytt til mørk modus" }).click();
    assert.equal(await page.locator(".finance-shell").getAttribute("data-theme"), "dark");
    await page.getByRole("button", { name: "Bytt til lys modus" }).click();

    await page.goto(origin + "/min-okonomi/sparemaal");
    await page.getByRole("button", { name: "+ Sparemål" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Navn", { exact: true }).fill("Testmål");
    await dialog.getByLabel("Målbeløp (kr)").fill("12000");
    await dialog.getByLabel("Registrert spart (kr)").fill("2000");
    await dialog.getByLabel("Planlagt per måned (kun for målet)").fill("1000");
    await dialog.getByLabel("Frist (valgfritt)").fill("2028-06-30");
    await dialog.getByRole("button",{name:"Reise"}).click();
    await dialog.getByRole("button", { name: "Lagre" }).click();
    await page.getByRole("heading", { name: "Testmål" }).waitFor();
    await page.reload();
    await page.getByRole("heading", { name: "Testmål" }).waitFor();
    await page.getByText("30. juni 2028").waitFor();
    assert.equal(await page.locator(".finance-goal-icon").count()>0,true);

    await page.goto(origin + "/budget");
    await page.getByRole("button", {name:"+ Kategori"}).click();
    await centeredDialog(page);
    await page.getByRole("button",{name:"Avbryt"}).click();
    await page.getByRole("button", { name: "+ Legg til inntekter" }).click();
    await centeredDialog(page);
    await page.getByRole("dialog").getByLabel("Navn", { exact: true }).fill("Testlønn");
    await page.getByRole("dialog").getByLabel("Beløp per betaling (kr)").fill("30000");
    await page.getByRole("dialog").getByRole("button", { name: "Lagre" }).click();
    await page.getByLabel("Beløp for Testlønn").waitFor();
    await page.getByLabel("Beløp for Testlønn").fill("31000");
    await page.getByLabel("Beløp for Testlønn").press("Tab");
    await page.getByLabel("Beløp for Testlønn").fill("99999");
    await page.getByLabel("Beløp for Testlønn").press("Escape");
    await page.reload();
    assert.equal(await page.getByLabel("Beløp for Testlønn").inputValue(), "31000");
    await page.getByLabel("Beløp for Bolig").fill("1000000");
    await page.getByLabel("Beløp for Bolig").press("Tab");
    await page.locator(".finance-metrics .finance-negative").waitFor();
    await page.getByLabel("Beløp for Bolig").fill("13500");
    await page.getByLabel("Beløp for Bolig").press("Tab");
    await page.goto(origin + "/aarsplan");
    await page.getByLabel("Startsaldo (kr)").fill("12500,50");
    await page.getByRole("button",{name:"Lagre startsaldo"}).click();
    await page.reload();
    assert.equal(await page.getByLabel("Startsaldo (kr)").inputValue(),"12500,5");
    await page.getByRole("button", { name: "Neste måned" }).click();
    await page.getByRole("button", { name: "Legg til utgift" }).click();
    await centeredDialog(page);
    await page.getByRole("dialog").getByLabel("Navn").fill("Testutgift");
    await page.getByRole("dialog").getByLabel("Beløp (kr)").fill("500");
    await page.getByRole("dialog").getByRole("button", { name: "Lagre" }).click();

    await page.goto(origin + "/min-okonomi/scenarioer");
    await page.getByRole("button", { name: "Eie til leie" }).click();
    await page.getByLabel("Scenarionavn").fill("Testscenario");
    assert.ok(await page.getByText("Grunnbeløp", {exact:false}).count()>0);
    await page.getByLabel("Beløp (kr)",{exact:true}).fill("12000");
    await page.getByRole("button", { name: "Lagre scenario" }).click();
    await page.getByRole("heading", { name: "Testscenario" }).waitFor();
    await page.reload();
    await page.getByRole("button",{name:/Testscenario/}).click();
    await page.getByText("Fjernes fra scenarioet").first().waitFor();
    await page.goto(origin + "/min-okonomi/historikk");
    await page.getByRole("button", { name: "+ Registrer kostnad" }).click();
    await page.getByRole("dialog").getByLabel("Navn", { exact: true }).fill("Testregning");
    await page.getByRole("dialog").getByLabel("Beløp (kr)").fill("500");
    await page.getByRole("dialog").getByRole("button", { name: "Lagre" }).click();
    await page.getByRole("button", { name: /Testregning/ }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("william-min-okonomi-v1")), null, "Eksempel skal ikke endre ekte data");
    await page.getByRole("button", { name: "Avslutt eksempel" }).click();
    await page.getByRole("button", { name: "Opprett mitt budsjett" }).waitFor();
    assert.deepEqual(errors, [], "Ubehandlede nettleserfeil");
    await context.close();
  }
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(origin + "/min-okonomi");
  const legacy = JSON.stringify({ monthlyIncome: 35000.25, expenses: [
    { id: "rent", name: "Leie", amount: 10000.5, category: "Bolig", date: "", recurring: true }
  ], savingsGoals: [] });
  await page.evaluate(raw => localStorage.setItem("budget-v2", raw), legacy);
  await page.reload();
  await page.getByRole("button", { name: "Bruk tidligere budsjett" }).click();
  await page.getByRole("heading", { name: "Min økonomi." }).waitFor();
  const saved = await page.evaluate(() => ({
    legacy: localStorage.getItem("budget-v2"),
    backup: localStorage.getItem("william-min-okonomi-legacy-backup-v1"),
    finance: localStorage.getItem("william-min-okonomi-v1"),
  }));
  assert.equal(saved.legacy, legacy);
  assert.equal(JSON.parse(saved.backup).budget, legacy);
  const restored = JSON.parse(saved.finance);
  assert.equal(restored.plan.entries.find(e => e.id === "rent").amount, 1000050);
  restored.plan.balance = 12345;
  page.once("dialog", d => d.accept());
  await page.locator('input[type="file"]').setInputFiles({
    name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(restored)),
  });
  await page.getByText("Data er gjenopprettet. Tidligere data er sikkerhetskopiert lokalt.").waitFor();
  const after = await page.evaluate(() => ({
    current: localStorage.getItem("william-min-okonomi-v1"),
    backup: localStorage.getItem("william-min-okonomi-for-gjenoppretting-v1"),
  }));
  assert.equal(JSON.parse(after.current).plan.balance, 12345);
  assert.equal(after.backup, saved.finance);
  await page.reload();
  await page.getByRole("heading", { name: "Min økonomi." }).waitFor();

  await page.goto(origin);
  await page.locator('main a[href="/min-okonomi"]').click();
  await page.getByRole("link", {name:"Scenarioer", exact:true}).click();
  const draft = page.getByLabel("Scenarionavn");
  await page.getByRole("button", { name: "Eie til leie" }).click();
  await draft.fill("Kun eget utkast");
  await page.locator(".finance-backup summary").click();
  await page.getByRole("button", { name: "Utforsk eksempel" }).click();
  await page.locator(".finance-banner").waitFor();
  assert.equal(await draft.count(), 0, "Eget utkast må lukkes");
  await page.getByRole("button", {name:"Eie til leie"}).click();
  await draft.fill("Kun eksempel");
  await page.getByRole("button", {name:"Avslutt eksempel"}).click();
  await page.locator(".finance-banner").waitFor({state:"detached"});
  assert.equal(await draft.count(), 0, "Eksempelutkast må lukkes");
  assert.equal(await page.evaluate(()=>localStorage.getItem("william-min-okonomi-v1")), after.current);
  await context.close();
} finally { await browser.close(); }
