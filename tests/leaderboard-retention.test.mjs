import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { retentionExpiry, compareResults, saveResultLua, saveDailyResultLua, migrateLua } from "../app/lib/leaderboard-retention.ts";

test("individual expiry is 12 calendar months in UTC, including leap day", () => {
  assert.equal(retentionExpiry("2024-02-29T12:34:56.789Z"), Date.parse("2025-02-28T12:34:56Z") / 1000);
  assert.equal(retentionExpiry("2025-12-31T23:59:59Z"), Date.parse("2026-12-31T23:59:59Z") / 1000);
  assert.throws(() => retentionExpiry("unknown"));
});
test("ranking uses countries, time and then earliest submission", () => {
  const a = { found: 10, seconds: 20, createdAt: "2025-01-01T00:00:00.000Z" };
  const b = { ...a, createdAt: "2025-02-01T00:00:00.000Z" };
  const c = { ...a, seconds: 19 };
  const d = { ...a, found: 11 };
  assert.deepEqual([b, a, c, d].sort(compareResults), [d, c, a, b]);
});

const container = process.env.REDIS_TEST_CONTAINER;
test("isolated Redis: expiry, daily token, migration and independent retention", { skip: !container }, async () => {
  assert.match(container, /^[a-f0-9]{64}$/);
  const redis = (...args) => {
    const out = execFileSync("docker", ["exec", container, "redis-cli", "--json", ...args.map(String)], { encoding: "utf8" }).trim();
    return JSON.parse(out);
  };
  const now = Math.floor(Date.now() / 1000);
  const key = "synthetic:result:1", index = "synthetic:index", attempt = "synthetic:attempt";
  const save = (key, expiry, id) => redis("EVAL", saveResultLua, 2, key, index, expiry, JSON.stringify({ name: id }), id, now);
  assert.equal(save(key, now + 2, "first"), 1);
  assert.equal(save("synthetic:result:2", now + 100, "second"), 1);
  assert.equal(redis("EXPIRETIME", key), now + 2);
  assert.equal(redis("EXPIRETIME", index), now + 100);
  assert.equal(save("synthetic:result:3", now + 30, "third"), 1);
  assert.equal(redis("EXPIRETIME", index), now + 100);
  redis("SET", attempt, "token");
  assert.equal(redis("EVAL", saveDailyResultLua, 3, attempt, "synthetic:daily", index, "wrong", now + 50, "{}", "daily", now), 0);
  assert.equal(redis("GET", "synthetic:daily"), null);
  assert.equal(redis("EVAL", saveDailyResultLua, 3, attempt, "synthetic:daily", index, "token", now + 50, "{}", "daily", now), 1);
  assert.equal(redis("EVAL", saveDailyResultLua, 3, attempt, "synthetic:daily2", index, "token", now + 50, "{}", "daily2", now), 0);
  redis("ZADD", "synthetic:legacy", 1, "legacy");
  assert.equal(redis("EVAL", migrateLua, 3, "synthetic:legacy", "synthetic:migrated", index, "legacy", now + 60, "{}", "migrated", now), 1);
  assert.equal(redis("GET", "synthetic:migrated"), "{}");
  assert.equal(redis("EVAL", migrateLua, 3, "synthetic:legacy", "synthetic:migrated", index, "legacy", now + 60, "{}", "migrated", now), 0);
  redis("ZADD", "synthetic:legacy", 1, "expired");
  assert.equal(redis("EVAL", migrateLua, 3, "synthetic:legacy", "synthetic:expired", index, "expired", now - 1, "{}", "expired", now), 1);
  assert.equal(redis("GET", "synthetic:expired"), null);
  await delay(2200);
  assert.equal(redis("GET", key), null);
  assert.notEqual(redis("GET", "synthetic:result:2"), null);
});
