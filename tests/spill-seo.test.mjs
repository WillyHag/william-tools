import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const modules = new Map();
function load(relative) {
  if (modules.has(relative)) return modules.get(relative);
  const filename = fileURLToPath(new URL("../" + relative + ".ts", import.meta.url));
  const mod = new Module(filename);
  mod.filename = filename;
  mod.require = name => {
    if (name.startsWith("@/")) return load(name.slice(2));
    if (name.startsWith(".")) return load(path.posix.normalize(path.posix.join(path.posix.dirname(relative), name)));
    return require(name);
  };
  mod._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, filename);
  modules.set(relative, mod.exports);
  return mod.exports;
}
const { gameMetadata, publicGamePages } = load("features/games/config/seo");
const sitemap = load("app/sitemap").default;

test("only public game landing pages have distinct canonical and sharing metadata", () => {
  const paths = Object.keys(publicGamePages);
  assert.deepEqual(paths, ["/spill", "/spill/arkade", "/spill/numerix", "/spill/land-for-land"]);
  const titles = new Set();
  for (const path of paths) {
    const metadata = gameMetadata(path);
    assert.equal(metadata.alternates.canonical, "https://tools.williamhagen.no" + path);
    assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
    assert.equal(metadata.robots.index, process.env.VERCEL_ENV !== "preview");
    assert.ok(metadata.openGraph.images[0].url.endsWith(".png"));
    titles.add(metadata.title.absolute);
  }
  assert.equal(titles.size, paths.length);
});

test("sitemap advertises games only when the public production gate is open", () => {
  const old = { VERCEL_ENV: process.env.VERCEL_ENV, SPILL_PUBLIC_BETA: process.env.SPILL_PUBLIC_BETA };
  try {
    for (const [environment, flag, expected] of [["production", "1", true], ["production", "0", false], ["preview", "1", false]]) {
      process.env.VERCEL_ENV = environment;
      process.env.SPILL_PUBLIC_BETA = flag;
      const urls = sitemap().map(entry => entry.url);
      assert.equal(urls.includes("https://tools.williamhagen.no/spill"), expected);
      assert.ok(urls.includes("https://tools.williamhagen.no/verdensquiz"));
      assert.ok(!urls.some(url => /min-profil|prestasjoner|mestring|oving|demo|\?/.test(url)));
    }
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
