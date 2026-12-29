import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const { NextRequest } = require("next/server");
function load(file) {
  const filename = fileURLToPath(new URL(file, import.meta.url));
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  const resolve = name => name === "../../lib/countries" ? load("../app/lib/countries.ts")
    : name === "../../lib/leaderboard-retention" ? load("../app/lib/leaderboard-retention.ts")
    : name === "../../lib/daily-cookie" ? load("../app/lib/daily-cookie.ts") : require(name);
  new Function("exports", "require", "process", code)(exports, resolve, {
    env: { UPSTASH_REDIS_REST_URL:"https://mock.invalid", UPSTASH_REDIS_REST_TOKEN:"synthetic" },
  });
  return exports;
}

test("no public removal actions, controlled failures, expired attempts and Redis POST bodies", async t => {
  const route = load("../app/api/leaderboard/route.ts");
  assert.equal(route.DELETE, undefined);
  const { POST, GET } = route;
  const calls = [];
  const server = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://mock.invalid");
    assert.equal(init.method, "POST");
    const parts = JSON.parse(init.body);
    calls.push(parts);
    return Response.json({ result: parts[0] === "set" ? "OK" : [] });
  });
  const send = body => POST(new NextRequest("https://local.invalid/api/leaderboard", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const score = { name:"Test", mode:"World", found:4, total:197, seconds:10 };
  const oldForm = { action:"deletion-request", name:"Test", mode:"World", date:"2026-01-01" };
  assert.equal((await send(oldForm)).status,400);
  for (const action of ["deletion-request", "delete", "remove"]) {
    assert.equal((await send({ ...score, action })).status,400);
  }
  assert.equal((await send({...score,mode:"Daily-2000-01-01",total:30})).status,403);
  assert.equal(calls.length,0);
  assert.equal((await send(score)).status,200);
  assert.deepEqual(calls.map(parts => parts[0]), ["set", "eval", "zremrangebyscore", "zrange"]);
  assert.deepEqual(calls[0].slice(2), ["1", "ex", "15", "nx"]);
  const publicList = await GET(new NextRequest("https://local.invalid/api/leaderboard?mode=World"));
  assert.deepEqual(await publicList.json(),{entries:[]});
  assert.equal(calls[4][1], "william:world-quiz:leaderboard-v2:v2:World");
  server.mock.mockImplementation(() => { throw Error("private upstream details"); });
  const error = await send(score);
  assert.equal(error.status,502);
  assert.doesNotMatch(await error.text(),/private upstream details/);
});

test("daily cookie is issued only on daily start and expires at UTC midnight", async t => {
  const { POST, GET } = load("../app/api/leaderboard/route.ts");
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    const command = JSON.parse(init.body);
    calls.push(command);
    return Response.json({ result: command[0] === "set" ? "OK" : [] });
  });
  const today = new Date().toISOString().slice(0, 10);
  const send = body => POST(new NextRequest("https://local.invalid/api/leaderboard", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const list = await GET(new NextRequest("https://local.invalid/api/leaderboard?mode=World"));
  assert.equal(list.headers.get("set-cookie"), null);
  const ordinary = await send({ name: "Synthetic", mode: "World", found: 1, total: 197, seconds: 1 });
  assert.equal(ordinary.status, 200);
  assert.equal(ordinary.headers.get("set-cookie"), null);
  const daily = await send({ action: "daily-start", mode: "Daily-" + today });
  assert.equal(daily.status, 200);
  const cookie = daily.headers.get("set-cookie");
  assert.match(cookie, /quiz-browser=/);
  const expires = cookie.match(/Expires=([^;]+)/i)?.[1];
  assert.ok(expires);
  const midnight = Date.parse(today + "T00:00:00Z") + 86400000;
  assert.equal(Date.parse(expires), midnight);
  assert.ok(calls.some(command => command[0] === "set" && String(command[1]).includes("daily-attempt:")));
});
