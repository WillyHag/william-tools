// Run with Node 22+: node --experimental-strip-types scripts/leaderboard-retention.mjs
// Default is read-only. Never run --apply against production without an owner-approved migration window.
import { createHash } from "node:crypto";
import { INDEX_PREFIX, RESULT_PREFIX, retentionExpiry, migrateLua } from "../app/lib/leaderboard-retention.ts";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const deleting = args.includes("--delete");
if (args.some(a => !["--apply", "--confirm-migration", "--delete", "--confirm-delete", "--list"].includes(a) &&
  !a.startsWith("--mode=") && !a.startsWith("--id="))) throw new Error("Ukjent argument");
if (apply && (!args.includes("--confirm-migration") || deleting)) throw new Error("Migrering krever --confirm-migration");
if (deleting && (!args.includes("--confirm-delete") || apply)) throw new Error("Sletting krever --confirm-delete");
const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
if (!url || !token) throw new Error("Upstash-miljøvariabler mangler");
async function command(parts) {
  const response = await fetch(url.replace(/\/+$/, ""), {
    method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(parts), signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Upstash svarte ikke");
  const body = await response.json();
  if (body.error) throw new Error("Upstash-kommando feilet");
  return body.result;
}
const modes = ["World", "Africa", "Asia", "Europe", "North America", "South America", "Oceania", "Map60"];
function storageMode(mode) {
  if (mode === "Map60") return "map-v2:Map60";
  if (/^Daily-\d{4}-\d{2}-\d{2}$/.test(mode)) return "daily-first-v1:" + mode;
  return ["World", "Asia", "Europe"].includes(mode) ? "v2:" + mode : mode;
}
function validMode(mode) {
  return modes.includes(mode) || /^Daily-\d{4}-\d{2}-\d{2}$/.test(mode);
}
if (args.includes("--list")) {
  if (apply || deleting) throw new Error("Liste kan ikke kombineres med endringer");
  const mode = args.find(a => a.startsWith("--mode="))?.slice(7);
  if (!mode || !validMode(mode)) throw new Error("Oppgi gyldig --mode");
  const ids = await command(["zrange", INDEX_PREFIX + storageMode(mode), "0", "99"]);
  for (const id of ids) {
    const value = await command(["get", RESULT_PREFIX + id]);
    if (value) console.log(JSON.stringify({ id, result: JSON.parse(value) }));
  }
  console.log("Viser opptil 100 eldste indeksoppføringer. Bruk Upstash ZRANGE med offset for resten.");
  process.exit(0);
}
if (deleting) {
  const mode = args.find(a => a.startsWith("--mode="))?.slice(7);
  const id = args.find(a => a.startsWith("--id="))?.slice(5);
  if (!mode || !validMode(mode) || !id || !/^(?:[0-9a-f-]{36}|[0-9a-f]{64})$/.test(id))
    throw new Error("Oppgi gyldig --mode og --id");
  const result = await command(["eval", "if redis.call('ZSCORE',KEYS[2],ARGV[1]) then redis.call('DEL',KEYS[1]); return redis.call('ZREM',KEYS[2],ARGV[1]) end return 0",
    "2", RESULT_PREFIX + id, INDEX_PREFIX + storageMode(mode), id]);
  console.log("Slettede resultater:", result);
  process.exit(0);
}
let cursor = "0", valid = 0, expired = 0, unresolved = 0, moved = 0;
do {
  const scan = await command(["scan", cursor, "match", "william:world-quiz:*", "count", "100"]);
  cursor = String(scan[0]);
  for (const key of scan[1]) {
    const suffix = key.slice("william:world-quiz:".length);
    const mode = [...modes].find(m => storageMode(m) === suffix)
      ?? (/^daily-first-v1:Daily-\d{4}-\d{2}-\d{2}$/.test(suffix) ? suffix.slice("daily-first-v1:".length) : null);
    const type = await command(["type", key]);
    if (!mode) {
      if (type === "zset" && !suffix.startsWith("leaderboard-v2:")) unresolved++;
      continue;
    }
    if (type !== "zset") continue;
    let position = "0";
    do {
      const page = await command(["zscan", key, position, "count", "100"]);
      position = String(page[0]);
      for (let i = 0; i < page[1].length; i += 2) {
        const member = String(page[1][i]);
        let entry, expiry;
        try {
          const raw = JSON.parse(member);
          if (raw.mode !== mode || typeof raw.name !== "string" || !raw.name.length || raw.name.length > 24 ||
            !Number.isInteger(raw.found) || raw.found < 0 || raw.found > 300 ||
            !Number.isInteger(raw.total) || raw.total < raw.found ||
            !Number.isInteger(raw.percent) || raw.percent < 0 || raw.percent > 100 ||
            !Number.isInteger(raw.seconds) || raw.seconds < 0 || raw.seconds > 900 ||
            typeof raw.createdAt !== "string" || !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(raw.createdAt) ||
            Date.parse(raw.createdAt) > Date.now()) throw new Error("Ugyldig");
          entry = { name: raw.name, mode, found: raw.found, total: raw.total, percent: raw.percent,
            seconds: raw.seconds, createdAt: raw.createdAt };
          expiry = retentionExpiry(entry.createdAt);
        } catch { unresolved++; continue; }
        const now = Math.floor(Date.now() / 1000);
        if (expiry <= now) expired++; else valid++;
        if (apply) {
          const id = createHash("sha256").update(key + "\0" + member).digest("hex");
          moved += Number(await command(["eval", migrateLua, "3", key, RESULT_PREFIX + id, INDEX_PREFIX + suffix,
            member, String(expiry), JSON.stringify(entry), id, String(now)]));
        }
      }
    } while (position !== "0");
  }
} while (cursor !== "0");
console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", valid, expired, unresolved, moved }));
if (unresolved) process.exitCode = 2;
