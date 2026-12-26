import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const filename = fileURLToPath(new URL("../app/lib/seo.ts", import.meta.url));
const compiled = new Module(filename);
compiled.filename = filename;
compiled._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { canonical, pageMetadata, jsonLd, breadcrumbs, person } = compiled.exports;

test("canonical and social metadata use the production domain", () => {
  const metadata = pageMetadata("Eksempel", "En beskrivelse", "/journal");
  assert.equal(canonical(), "https://tools.williamhagen.no/");
  assert.equal(metadata.alternates.canonical, "https://tools.williamhagen.no/journal");
  assert.equal(metadata.openGraph.url, "https://tools.williamhagen.no/journal");
  assert.equal(metadata.openGraph.images[0].url, "https://tools.williamhagen.no/journal/opengraph-image");
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.equal(metadata.openGraph.locale, "nb_NO");
});

test("structured data safely escapes script delimiters", () => {
  const result = jsonLd({ name: "</script><script>" });
  assert.ok(!result.includes("<"));
  assert.equal(JSON.parse(result).name, "</script><script>");
  assert.equal(person()["@id"], "https://www.williamhagen.no/#person");
  assert.equal(breadcrumbs([{ name: "Hjem", path: "/" }]).itemListElement[0].position, 1);
});

test("preview and production indexing policies use the production canonical", () => {
  const previous = process.env.VERCEL_ENV;
  try {
    for (const environment of ["preview", "production"]) {
      process.env.VERCEL_ENV = environment;
      const environmentModule = new Module(filename);
      environmentModule._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
      }).outputText, filename);
      const metadata = environmentModule.exports.pageMetadata("Eksempel", "Beskrivelse", "/journal");
      assert.equal(metadata.robots.index, environment === "production");
      assert.ok(!metadata.alternates.canonical.includes("vercel.app"));
    }
  } finally {
    if (previous === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previous;
  }
});
