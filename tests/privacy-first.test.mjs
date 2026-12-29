import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
test("privacy page and contact are linked without analytics scripts", () => {
  const privacy = read("app/components/privacy-information.tsx");
  assert.match(privacy, /William H\. Breivik/);
  assert.match(privacy, /kontakt@williamhagen\.no/);
  assert.doesNotMatch(read("app/layout.tsx"), /gtag\(|googletagmanager|@next\/third-parties\/google|@vercel\/analytics/);
  assert.match(read("app/personvern/page.tsx"), /PrivacyInformation/);
});
test("Vercel deployments are not blocked by the draft configuration", () => {
  const configPath = new URL("../vercel.json", import.meta.url);
  if (!existsSync(configPath)) return;
  const config = JSON.parse(readFileSync(configPath, "utf8"));
  assert.notEqual(config.git?.deploymentEnabled, false);
  assert.notEqual(config.git?.deploymentEnabled?.["feat/privacy-first-analytics"], false);
  assert.notEqual(config.git?.deploymentEnabled?.main, false);
});
