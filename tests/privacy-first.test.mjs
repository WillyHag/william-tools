import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
test("privacy page and contact are linked without analytics scripts", () => {
  const privacy = read("app/components/privacy-information.tsx");
  assert.match(privacy, /William H\. Breivik/);
  assert.match(privacy, /kontakt@williamhagen\.no/);
  assert.doesNotMatch(read("app/layout.tsx"), /gtag\(|googletagmanager|@next\/third-parties\/google|@vercel\/analytics/);
  assert.match(read("app/personvern/page.tsx"), /PrivacyInformation/);
});
test("automatic deployments are disabled for the draft branch", () => {
  const config = JSON.parse(read("vercel.json"));
  assert.equal(config.git.deploymentEnabled["feat/privacy-first-analytics"], false);
});
