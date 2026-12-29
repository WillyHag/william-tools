/* eslint-disable @typescript-eslint/no-require-imports -- Isolated CommonJS runner uses NODE_PATH. */
// Isolated browser fixture. All requests are intercepted. Only the Google tag
// JavaScript is allowed to leave the runner. Collection requests are aborted.
const { chromium } = require("playwright");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const id = "G-6EHBLB7KW4"; // Public measurement ID. No hits are delivered.
const origin = process.env.TEST_ORIGIN;
assert.ok(["https://www.williamhagen.no", "https://tools.williamhagen.no"].includes(origin));
const names = ["analytics-core", "analytics-routes", "analytics-client"];
const modules = Object.fromEntries(names.map(name => [name,
  ts.transpileModule(fs.readFileSync(path.join("app/lib", name + ".ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS }
  }).outputText
]));
const fixture = '<!doctype html><html><head><link rel="icon" href="data:,"><title>SYNTHETIC_PRIVATE_TITLE</title></head><body>' +
  '<form><input name="private" value="SYNTHETIC_PRIVATE_TEXT"><button>Submit</button></form>' +
  '<script>window.process={env:{NEXT_PUBLIC_ANALYTICS_ENABLED:"true",NEXT_PUBLIC_GA_MEASUREMENT_ID:"' + id + '"}};' +
  'const sources=' + JSON.stringify(modules).replace(/</g, "\\u003c") + ';const cache={};' +
  'function load(n){n=n.replace("./","");if(cache[n])return cache[n].exports;const m={exports:{}};' +
  'cache[n]=m;new Function("module","exports","require",sources[n])(m,m.exports,load);return m.exports;}' +
  'window.__api=load("analytics-client");document.querySelector("form").onsubmit=e=>e.preventDefault();</script></body></html>';

function decoded(s) {
  for (let i = 0; i < 3; i++) {
    try { const next = decodeURIComponent(s.replace(/\+/g, " ")); if (next === s) break; s = next; }
    catch { break; }
  }
  return s;
}
const marker = /SYNTHETIC|987654321|synthetic@example\.invalid/i;
function eventNames(record) {
  const common = new URL(record.url).searchParams;
  const lines = record.body ? record.body.split(/\r?\n/).filter(Boolean) : [""];
  const fromBody = lines.map(line => new URLSearchParams(line).get("en")).filter(Boolean);
  return fromBody.length ? fromBody : [common.get("en")].filter(Boolean);
}
async function until(predicate, label, ms = 25000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (predicate()) return;
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error("Timed out: " + label);
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    const collects = [], unexpected = [], tagResponses = [], tagHeaders = [];
    context.on("response", response => {
      const u = new URL(response.url());
      if (u.origin === "https://www.googletagmanager.com" && u.pathname === "/gtag/js")
        tagResponses.push(response.status());
    });
    await context.route("**/*", async route => {
      const req = route.request(), u = new URL(req.url());
      if (req.isNavigationRequest() && u.origin === origin)
        return route.fulfill({ contentType: "text/html", body: fixture });
      const body = req.postData() || "";
      const headers = await req.allHeaders();
      const record = { url: req.url(), body, referer: headers.referer || "", type: req.resourceType() };
      if (u.origin === "https://www.googletagmanager.com" && u.pathname === "/gtag/js" &&
          u.searchParams.get("id") === id && req.resourceType() === "script") {
        tagHeaders.push(record.referer);
        if (marker.test(decoded(record.url + " " + record.referer))) {
          unexpected.push("Sensitive marker in tag request");
          return route.abort();
        }
        return route.continue();
      }
      if (/\/(?:g\/|j\/)?collect(?:\/|$)/.test(u.pathname)) {
        collects.push(record);
        return route.fulfill({ status: 204, body: "" }); // Simulate success without delivery or retries.
      }
      unexpected.push(u.origin + u.pathname + " (" + req.resourceType() + ")");
      return route.abort();
    });
    const page = await context.newPage();
    const start = origin + "/min-okonomi?email=synthetic%40example.invalid&amount=987654321&note=SYNTHETIC_PRIVATE_TEXT&gclid=SYNTHETIC_GCLID";
    await page.goto(start);
    await page.evaluate(() => { window.__api.activate(); window.__api.track("product_cta_clicked"); });
    await page.waitForTimeout(1000);
    assert.equal(collects.length, 0, "collection before consent");
    assert.equal(tagResponses.length, 0, "Google tag loaded before consent");
    assert.equal(unexpected.length, 0, "external request before consent");
    await page.evaluate(() => { window.__api.setConsent("no"); window.__api.activate(); });
    await page.waitForTimeout(1000);
    assert.equal(collects.length, 0, "collection after rejection");
    assert.equal(tagResponses.length, 0, "Google tag loaded after rejection");
    assert.equal(unexpected.length, 0, "external request after rejection");
    await page.evaluate(() => {
      window.__api.setConsent("yes"); window.__api.activate(); window.__api.pageView("/min-okonomi");
    });
    await until(() => tagResponses.includes(200) && collects.length > 0, "live Google tag and collection");
    await page.locator("input").fill("SYNTHETIC_PRIVATE_TEXT_987654321");
    await page.locator("form").evaluate(form => form.requestSubmit());
    await page.evaluate(() => {
      window.__api.track("product_cta_clicked");
      history.pushState({}, "", "/personvern?note=SYNTHETIC_PRIVATE_TEXT");
      window.__api.pageView("/personvern");
      window.__api.pageView("/personvern"); // duplicate call must be ignored
    });
    await until(() => {
      const events = collects.flatMap(eventNames);
      return events.filter(e => e === "page_view").length >= 2 && events.includes("product_cta_clicked");
    }, "expected events");
    await page.waitForTimeout(2000);
    const before = collects.slice();
    const events = before.flatMap(eventNames);
    const leaks = before.filter(r => marker.test(decoded(r.url + " " + r.body + " " + r.referer)));
    const unknown = events.filter(e => !["page_view","product_cta_clicked","session_start","first_visit","user_engagement"].includes(e));
    console.log(JSON.stringify({
      tagHttpStatuses: tagResponses, collectionRequests: before.length, events,
      requestFields: before.map(r => ({ endpoint: new URL(r.url).origin + new URL(r.url).pathname,
        queryKeys: [...new URL(r.url).searchParams.keys()].sort(),
        bodyKeys: [...new URLSearchParams(r.body).keys()].sort(),
        pageLocation: new URL(r.url).searchParams.get("dl"),
        pageReferrer: new URL(r.url).searchParams.get("dr") })),
      sensitiveMarkerRequests: leaks.length,
      leakedFields: leaks.map(r => ({ query: [...new URL(r.url).searchParams].filter(([k,v]) => marker.test(decoded(v))),
        body: [...new URLSearchParams(r.body)].filter(([k,v]) => marker.test(decoded(v))),
        refererContainsMarker: marker.test(decoded(r.referer)) })), unexpected
    }, null, 2));
    assert.equal(leaks.length, 0, "synthetic sensitive data in Google request");
    assert.equal(unknown.length, 0, "unexpected automatic events: " + unknown.join(","));
    assert.equal(events.filter(e => e === "page_view").length, 2, "duplicate page views");
    assert.equal(events.filter(e => e === "product_cta_clicked").length, 1, "duplicate custom events");
    assert.equal(unexpected.length, 0, "unexpected outbound requests");
    const withdrawalIndex = collects.length;
    await page.evaluate(() => window.__api.setConsent("no")).catch(() => {});
    await page.waitForLoadState("load");
    await page.waitForTimeout(2500);
    console.log("Withdrawal requests:", JSON.stringify(collects.slice(withdrawalIndex).map(r => ({ events: eventNames(r), query: [...new URL(r.url).searchParams].filter(([k]) => ["en","dl","dt","dr"].includes(k)), body: r.body }))));
    assert.equal(collects.length, withdrawalIndex, "collection after withdrawal");
    assert.equal(await page.evaluate(() => window.__api.consent()), "no", "withdrawal not remembered");
    console.log("PASS: isolated consent, rejection, withdrawal, payload and duplicate checks.");
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
