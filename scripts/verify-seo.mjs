import assert from "node:assert/strict";

const production = "https://tools.williamhagen.no";
const origin = process.env.TEST_ORIGIN ?? "http://localhost:3100";
const routes = ["/", "/min-okonomi", "/budget", "/rentes-rente", "/valgkompass", "/verdensquiz", "/verdensquiz/toppliste"];
const noindex = new Set(["/min-okonomi", "/verdensquiz/toppliste"]);

for (const path of routes) {
  const response = await fetch(origin + path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  const robotsMeta = html.match(/<meta[^>]*name="robots"[^>]*content="([^"]+)"/)?.[1] ?? "";
  const expectNoindex = process.env.EXPECT_NOINDEX === "true" || noindex.has(path);
  assert.equal(robotsMeta.includes("noindex"), expectNoindex, path + " indexing policy");
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  assert.ok(title && !title.includes(" | William Hagen | "), path + " title");
  assert.ok(!/<link[^>]*rel="canonical"[^>]*vercel\.app/.test(html), path + " preview canonical");

  const url = production + path;
  const canonical = html.match(/<link[^>]*rel="canonical"[^>]*>/)?.[0];
  const href = canonical?.match(/href="([^"]+)"/)?.[1];
  assert.ok(href, path + " canonical missing");
  assert.equal(new URL(href).href, new URL(url).href, path + " canonical");
  for (const tag of ["og:title", "og:description", "og:url", "og:image", "og:locale", "twitter:card"]) {
    assert.ok(html.includes(tag), path + " missing " + tag);
  }
  const scripts = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
  if (!noindex.has(path)) {
    assert.ok(scripts.length, path + " missing JSON-LD");
    for (const script of scripts) assert.equal(JSON.parse(script[1])["@context"], "https://schema.org");
  } else {
    assert.match(html, /<meta[^>]*name="robots"[^>]*content="[^"]*noindex/);
  }
  const image = await fetch(origin + (path === "/" ? "" : path) + "/opengraph-image");
  assert.equal(image.status, 200, path + " image");
  const bytes = Buffer.from(await image.arrayBuffer());
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", path + " PNG");
  assert.equal(bytes.readUInt32BE(16), 1200, path + " image width");
  assert.equal(bytes.readUInt32BE(20), 630, path + " image height");
  console.log("Verified", path);
}

const sitemap = await (await fetch(origin + "/sitemap.xml")).text();
for (const path of routes.filter(p => !noindex.has(p))) assert.ok(sitemap.includes(production + path), path + " sitemap");
for (const path of noindex) assert.ok(!sitemap.includes(production + path), path + " excluded");
const robots = await (await fetch(origin + "/robots.txt")).text();
assert.ok(robots.includes(production + "/sitemap.xml"));
console.log("Verified sitemap and robots");

for (const path of ["/ukjent-artikkel-a", "/ukjent/side"]) {
  const response = await fetch(origin + path, { redirect: "manual" });
  assert.equal(response.status, 404);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  assert.match(html, /<h1[^>]*>Siden finnes ikke/);
  assert.match(html, /href="\/"[^>]*>Til alle verktøy/);
  assert.match(html, /name="robots" content="noindex/);
  assert.doesNotMatch(html, /name="robots" content="index|rel="canonical"/);
  console.log("Verified readable 404", path);
}

await import("./verify-organic-recovery.mjs");
