/* eslint-disable @typescript-eslint/no-require-imports -- Isolated CI runner. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.TEST_ORIGIN;
assert.ok(["https://www.williamhagen.no", "https://tools.williamhagen.no"].includes(origin));
const local = "http://127.0.0.1:3100";
const id = "G-6EHBLB7KW4";
const marker = /SYNTHETIC|987654321|synthetic@example\.invalid/i;
function decode(s) {
  for (let i = 0; i < 3; i++) {
    try { const next = decodeURIComponent(s.replace(/\+/g, " ")); if (next === s) break; s = next; }
    catch { break; }
  }
  return s;
}
function hits(record) {
  const query = new URL(record.url).searchParams;
  const lines = record.body.split(/\r?\n/).filter(Boolean);
  const params = lines.length ? lines.map(line => {
    const p = new URLSearchParams(query); for (const [k, v] of new URLSearchParams(line)) p.set(k, v); return p;
  }) : [query];
  return params.filter(p => p.has("en")).map(p => ({
    event: p.get("en"), location: p.get("dl"), title: p.get("dt"), referrer: p.get("dr")
  }));
}
async function setup(browser) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const requests = [], commands = [], tags = [], unexpected = [];
  await context.exposeBinding("__recordAnalyticsCommand", (_, data) => commands.push(data));
  await context.addInitScript(() => {
    // Observe the application's gtag calls without changing their arguments or order.
    let tag;
    Object.defineProperty(window, "gtag", {
      configurable: true,
      get: () => tag,
      set: fn => {
        tag = typeof fn !== "function" ? fn : function (...args) {
          if (args[0] === "event" || (args[0] === "config" && args[2]?.send_page_view === true)) {
            void window.__recordAnalyticsCommand({
              event: args[0] === "config" ? "page_view" : args[1], location: args[2]?.page_location,
              frame: window === window.top ? "top" : "child",
              caller: (new Error().stack || "").includes("googletagmanager.com") ? "google" : "app"
            });
          }
          return fn.apply(this, args);
        };
      }
    });
  });
  await context.route("**/*", async route => {
    const req = route.request(), u = new URL(req.url());
    if (u.origin === origin) {
      const headers = await req.allHeaders();
      delete headers.host;
      headers["x-forwarded-host"] = new URL(origin).host;
      headers["x-forwarded-proto"] = "https";
      const response = await route.fetch({ url: local + u.pathname + u.search, headers, maxRedirects: 0 });
      return route.fulfill({ response });
    }
    const record = { url: req.url(), body: req.postData() || "", referer: (await req.allHeaders()).referer || "" };
    if (u.origin === "https://www.googletagmanager.com" && u.pathname === "/gtag/js" && u.searchParams.get("id") === id) {
      tags.push(record); return route.continue();
    }
    if (/(?:\/g\/|\/j\/|\/)collect(?:\/|$)/.test(u.pathname)) {
      requests.push(record); return route.fulfill({ status: 204, body: "" });
    }
    unexpected.push(u.origin + u.pathname);
    return route.abort();
  });
  return { context, requests, commands, tags, unexpected, page: await context.newPage() };
}
async function waitForViews(state, expected) {
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    if (state.requests.flatMap(hits).filter(h => h.event === "page_view").length >= expected) return;
    await state.page.waitForTimeout(150);
  }
  throw new Error("Timed out waiting for " + expected + " pageviews");
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const rejected = await setup(browser);
    await rejected.page.goto(origin + "/min-okonomi?note=SYNTHETIC_PRIVATE_TEXT");
    await rejected.page.getByRole("button", { name: "Avslå analyse" }).click();
    await rejected.page.reload();
    await rejected.page.waitForTimeout(1200);
    assert.equal(rejected.tags.length, 0, "tag loaded after rejection");
    assert.equal(rejected.requests.length, 0, "hits after rejection");
    await rejected.context.close();

    const state = await setup(browser);
    const { page, requests, commands, tags, unexpected } = state;
    await page.goto(origin + "/min-okonomi?email=synthetic%40example.invalid&amount=987654321&note=SYNTHETIC_PRIVATE_TEXT&gclid=SYNTHETIC_GCLID");
    await page.waitForTimeout(800);
    assert.equal(tags.length, 0, "tag loaded without consent");
    assert.equal(requests.length, 0, "hits without consent");
    await page.getByRole("button", { name: "Tillat analyse" }).click();
    await waitForViews(state, 1);
    // Exercise real financial inputs when present, with synthetic values only.
    const input = page.locator('input[type="number"]:visible').first();
    if (await input.count()) await input.fill("987654321");
    const text = page.locator('input[type="text"]:visible').first();
    if (await text.count()) await text.fill("SYNTHETIC_PRIVATE_TEXT");
    await page.locator('footer a[href="/personvern"]').first().click();
    await page.waitForURL("**/personvern");
    await waitForViews(state, 2);
    await page.goBack();
    await page.waitForURL("**/min-okonomi*");
    await waitForViews(state, 3);
    await page.goForward();
    await page.waitForURL("**/personvern");
    await waitForViews(state, 4);
    // Repeated navigation to the current route must not emit another view.
    await page.locator('footer a[href="/personvern"]').first().click();
    await page.waitForTimeout(800);
    await page.reload();
    await waitForViews(state, 5);
    await page.waitForTimeout(6500);
    const before = requests.flatMap(hits);
    const appViews = commands.filter(c => c.event === "page_view");
    const leaks = [...tags, ...requests].filter(r => marker.test(decode(r.url + " " + r.body + " " + r.referer)));
    console.log(JSON.stringify({
      expectedViews: 5, appViews, googleRequests: requests.length,
      networkViews: before.filter(h => h.event === "page_view"),
      otherEvents: before.filter(h => h.event !== "page_view").map(h => h.event),
      sensitiveRequests: leaks.length, unexpected
    }, null, 2));
    await page.getByRole("button", { name: "Endre analysevalg" }).click();
    await page.getByRole("button", { name: "Avslå analyse" }).click();
    await page.waitForLoadState("load");
    await page.waitForTimeout(1500);
    const withdrawn = requests.length;
    const withdrawnTags = tags.length;
    await page.goto(origin + "/min-okonomi?note=SYNTHETIC_AFTER_WITHDRAWAL");
    await page.waitForTimeout(1500);
    assert.equal(requests.length, withdrawn, "hits after withdrawal and navigation");
    assert.equal(tags.length, withdrawnTags, "tag loaded after withdrawal");
    assert.equal(leaks.length, 0, "sensitive synthetic data in requests");
    assert.equal(appViews.length, 5, "application pageview count");
    assert.equal(before.filter(h => h.event === "page_view").length, 5, "network pageview count");
    assert.deepEqual(unexpected, [], "unexpected external requests");
    await state.context.close();
    console.log("PASS: production build consent and navigation network checks");
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
