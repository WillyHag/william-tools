import assert from "node:assert/strict";

const origin = process.env.TEST_ORIGIN ?? "http://localhost:3100";
const production = "https://tools.williamhagen.no";

const calculator = await fetch(origin + "/rentes-rente", { redirect: "manual" });
assert.equal(calculator.status, 200);
const content = await calculator.text();
assert.ok(content.includes('rel="canonical" href="https://tools.williamhagen.no/rentes-rente"'));
assert.match(content, /Hva er rentes rente/);
assert.match(content, /WebApplication/);
const calculatorSlash = await fetch(origin + "/rentes-rente/", { redirect: "manual" });
assert.equal(calculatorSlash.status, 308);
assert.equal(new URL(calculatorSlash.headers.get("location"), origin).pathname, "/rentes-rente");

// The old portfolio contained a removed personal snapshot. It has no equivalent tool.
const removed = await fetch(origin + "/portfolio", { redirect: "manual" });
assert.equal(removed.status, 404, "/portfolio");
const missingHtml = await removed.text();
assert.match(missingHtml, /name="robots" content="noindex/);
assert.equal(removed.headers.get("location"), null);

const slash = await fetch(origin + "/portfolio/", { redirect: "manual" });
assert.equal(slash.status, 308);
assert.equal(new URL(slash.headers.get("location"), origin).pathname, "/portfolio");

for (const path of ["/budget", "/aarsplan"]) {
  const response = await fetch(origin + path, { redirect: "manual" });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  assert.ok(html.includes(`rel="canonical" href="${production + path}"`), path);
}

const sitemap = await (await fetch(origin + "/sitemap.xml")).text();
assert.ok(!sitemap.includes(production + "/portfolio<"));
assert.ok(sitemap.includes(production + "/budget"));
assert.ok(sitemap.includes(production + "/aarsplan"));
console.log("Verified removed portfolio, valid tools and sitemap");
