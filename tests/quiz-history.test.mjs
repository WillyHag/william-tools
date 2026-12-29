import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url), ts = require("typescript");
function load(file, dependencies = {}) {
  const filename = fileURLToPath(new URL(file, import.meta.url));
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  new Function("exports", "require", code)(exports, name => {
    if (Object.hasOwn(dependencies, name)) return dependencies[name];
    throw Error("Unexpected import: " + name);
  });
  return exports;
}

test("history requires explicit opt-in and deletion is narrowly scoped", () => {
  const values = new Map([["william-quiz-misses-v1", "old"], ["william-min-okonomi-v1", "finance"]]);
  const reads = [];
  const store = {
    readStored: key => { reads.push(key); return values.get(key) ?? null; },
    writeStored: (key, value) => values.set(key, value),
    removeStoredMatching: predicate => { for (const key of values.keys()) if (predicate(key)) values.delete(key); return true; },
  };
  const history = load("../app/lib/quiz-history.ts", { "./browser-store": store });
  assert.equal(history.readHistory("william-quiz-misses-v1"), null);
  history.writeHistory("william-quiz-misses-v1", "new");
  assert.deepEqual(reads, [history.HISTORY_SETTING, history.HISTORY_SETTING]);
  assert.equal(values.get("william-quiz-misses-v1"), "old");
  history.setHistoryEnabled(true);
  assert.equal(history.readHistory("william-quiz-misses-v1"), "old");
  history.writeHistory("william-world-quiz-best-v2-World", "10");
  history.setHistoryEnabled(false);
  assert.equal(history.readHistory("william-quiz-misses-v1"), null);
  assert.equal(values.get("william-quiz-misses-v1"), "old");
  assert.equal(history.deleteHistory(), true);
  assert.equal(values.has("william-quiz-misses-v1"), false);
  assert.equal(values.has("william-world-quiz-best-v2-World"), false);
  assert.equal(values.get("william-min-okonomi-v1"), "finance");
  assert.equal(values.get(history.HISTORY_SETTING), "no");
});
