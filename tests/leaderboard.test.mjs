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
  const resolve = name => name === "../../lib/countries" ? load("../app/lib/countries.ts") : require(name);
  new Function("exports", "require", "process", code)(exports, resolve, {
    env: { UPSTASH_REDIS_REST_URL:"https://mock.invalid", UPSTASH_REDIS_REST_TOKEN:"synthetic" },
  });
  return exports;
}

test("private requests, controlled failures, expired attempts and Redis POST bodies", async t => {
  const { POST, GET } = load("../app/api/leaderboard/route.ts");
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
  const request = { action:"deletion-request", name:"Test", mode:"World", date:"2026-01-01" };
  assert.equal((await send({...request,date:"2026-02-30"})).status,400);
  assert.equal((await send({...request,mode:"Daily-2026-01-02"})).status,400);
  assert.equal((await send({name:"Test",mode:"Daily-2000-01-01",found:4,total:30,seconds:10})).status,403);
  assert.equal(calls.length,0);
  assert.equal((await send(request)).status,202);
  assert.equal(calls.length,2);
  const [,key,record,...limits] = calls[1];
  assert.match(key,/^william:world-quiz:removal:/);
  assert.equal(JSON.parse(record).name,"Test");
  assert.deepEqual(limits,["ex","2592000","nx"]);
  const publicList = await GET(new NextRequest("https://local.invalid/api/leaderboard?mode=World"));
  assert.deepEqual(await publicList.json(),{entries:[]});
  assert.equal(calls[2][1], "william:world-quiz:v2:World");
  server.mock.mockImplementation(() => { throw Error("private upstream details"); });
  const error = await send(request);
  assert.equal(error.status,502);
  assert.doesNotMatch(await error.text(),/private upstream details/);
});
