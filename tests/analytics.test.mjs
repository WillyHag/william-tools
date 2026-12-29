import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

function harness({ enabled = "true", host = "tools.williamhagen.no", stored = null } = {}) {
  const values = new Map(stored ? [["william-analytics-consent-v1", stored]] : []);
  const scripts = [], dispatched = [];
  const location = { origin: "https://" + host, hostname: host, pathname: "/min-okonomi", reload() { this.reloaded = true; } };
  const window = { location, dispatchEvent(e) { dispatched.push(e.type); } };
  const document = { referrer: "https://www.google.com/search?q=private", cookie: "_ga=x; other=y",
    createElement() { return {}; }, head: { appendChild(s) { scripts.push(s); } } };
  const localStorage = { getItem(k) { return values.get(k) ?? null; }, setItem(k,v) { values.set(k,v); } };
  const context = { window, document, location, localStorage, URL, Date, Event,
    process: { env: { NEXT_PUBLIC_ANALYTICS_ENABLED: enabled, NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-TEST123" } } };
  const modules = {};
  function load(name) {
    if (modules[name]) return modules[name].exports;
    const source = readFileSync(new URL("../app/lib/" + name + ".ts", import.meta.url), "utf8");
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    const mod = { exports: {} }; modules[name] = mod;
    runInNewContext(js, { ...context, module: mod, exports: mod.exports, require: n => load(n.replace("./", "")) });
    return mod.exports;
  }
  return { api: load("analytics-client"), core: load("analytics-core"), window, location, document, scripts, values, dispatched };
}

test("no script or events before consent, or on preview and local hosts", () => {
  for (const options of [{}, { enabled: "false", stored: "yes" }, { host: "preview.vercel.app", stored: "yes" }, { host: "localhost", stored: "yes" }]) {
    const h = harness(options);
    h.api.activate(); h.api.pageView("/min-okonomi"); h.api.track("budget_created");
    assert.equal(h.scripts.length, 0);
    assert.equal(h.window.dataLayer, undefined);
  }
});
test("consented events contain only fixed names and sanitized URLs", () => {
  const h = harness();
  h.api.setConsent("yes"); h.api.activate(); h.api.activate();
  h.api.pageView("/min-okonomi"); h.api.pageView("/min-okonomi");
  h.api.track("budget_created"); h.api.track("private amount 5000");
  h.location.pathname = "/min-okonomi/secret"; h.api.track("budget_created");
  const commands = Array.from(h.window.dataLayer, command => Array.from(command));
  assert.equal(h.scripts.length, 1);
  assert.equal(commands.filter(c => c[0] === "event" && c[1] === "page_view").length, 1);
  assert.equal(commands.filter(c => c[0] === "event" && c[1] === "budget_created").length, 1);
  assert.doesNotMatch(JSON.stringify(commands), /private|5000|secret|search\?q/);
  assert.equal(h.core.safeReferrer("https://evil.example/?secret=1", h.location.origin), "");
});
test("revocation disables the tag and removes its cookies", () => {
  const h = harness({ stored: "yes" });
  h.api.activate(); h.api.setConsent("no");
  assert.equal(h.window["ga-disable-G-TEST123"], true);
  assert.equal(h.location.reloaded, true);
  const length = h.window.dataLayer.length;
  h.api.track("budget_created"); assert.equal(h.window.dataLayer.length, length);
  assert.match(h.document.cookie, /_ga=; Max-Age=0/);
});
