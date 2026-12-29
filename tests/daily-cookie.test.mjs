import test from "node:test";
import assert from "node:assert/strict";
import { makeDailyCookie, readDailyCookie } from "../app/lib/daily-cookie.ts";

const id = "123e4567-e89b-42d3-a456-426614174000";
test("daily cookie expires at UTC midnight and is valid only that day", () => {
  const now = new Date("2026-12-29T23:59:00Z");
  const cookie = makeDailyCookie(id, now);
  assert.equal(cookie.maxAge, 60);
  assert.equal(readDailyCookie(cookie.value, now), id);
  assert.equal(readDailyCookie(cookie.value, new Date("2026-12-30T00:00:00Z")), null);
});
test("legacy and malformed identifiers are not reused", () => {
  const now = new Date("2026-12-29T00:00:00Z");
  assert.equal(makeDailyCookie(id, now).maxAge, 86400);
  for (const value of [undefined, id, "2026-12-29.invalid", "2026-12-29." + id + ".extra"])
    assert.equal(readDailyCookie(value, now), null);
});
