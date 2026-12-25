import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const totals: Record<string, number> = {
  World: 197,
  Africa: 54,
  Asia: 49,
  Europe: 47,
  "North America": 23,
  "South America": 12,
  Oceania: 14,
  Map60: 197,
};
function storageMode(mode: string) {
  if (mode === "Map60") return "map-v1:Map60";
  return mode === "World" || mode === "Asia" || mode === "Europe" || mode.startsWith("Daily-") ? "v2:" + mode : mode;
}

function expectedTotal(mode: string): number | null {
  if (Object.hasOwn(totals, mode)) return totals[mode];
  return /^Daily-\d{4}-\d{2}-\d{2}$/.test(mode) ? 30 : null;
}
const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

async function command(parts: string[]) {
  if (!redisUrl || !redisToken) throw new Error("Topplisten er ikke koblet til Upstash ennå.");
  const response = await fetch(redisUrl.replace(/\/+$/, "") + "/" + parts.map(encodeURIComponent).join("/"), {
    headers: { Authorization: "Bearer " + redisToken },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Lagringstjenesten svarte ikke.");
  const data = await response.json() as { result?: unknown; error?: string };
  if (data.error) throw new Error("Lagringstjenesten svarte ikke.");
  return data.result;
}

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Topplisten er midlertidig utilgjengelig.";
  const status = message.includes("ikke koblet") ? 503 : 502;
  return NextResponse.json({ error: message }, { status });
}

type Entry = { found: number; seconds: number; createdAt: string };

async function readLeaders(mode: string) {
  const key = "william:world-quiz:" + storageMode(mode);
  // Existing scores group results by rounded percent. Include all entries
  // in the last group before comparing the exact number of countries.
  const first = await command(["zrevrange", key, "0", "19", "withscores"]);
  if (!Array.isArray(first)) return [];
  const rows = first.length === 40
    ? await command(["zrevrangebyscore", key, "+inf", String(Math.floor(Number(first[39]) / 10000) * 10000)])
    : first.filter((_, index) => index % 2 === 0);
  if (!Array.isArray(rows)) return [];
  const entries: Entry[] = [];
  for (const row of rows) {
    try {
      const entry = JSON.parse(String(row));
      if (Number.isInteger(entry?.found) && Number.isInteger(entry.seconds)) entries.push(entry);
    } catch { continue; }
  }
  return entries.sort((a,b) => b.found-a.found || a.seconds-b.seconds ||
    String(a.createdAt).localeCompare(String(b.createdAt))).slice(0,20);
}

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("mode") ?? "World";
  if (expectedTotal(mode) === null) return NextResponse.json({ error: "Ukjent quizmodus." }, { status: 400 });
  try {
    return NextResponse.json({ entries: await readLeaders(mode) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { name?: unknown; mode?: unknown; found?: unknown; total?: unknown; seconds?: unknown };
    const mode = typeof body.mode === "string" ? body.mode : "";
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    const found = Number(body.found);
    const total = Number(body.total);
    const seconds = Number(body.seconds);
    const expected = expectedTotal(mode);
    if (expected === null || total !== expected) {
      return NextResponse.json({ error: "Quizmodusen stemmer ikke." }, { status: 400 });
    }
    if (!name || name.length > 24 || /[^\p{L}\p{N} ._'’\-]/u.test(name)) {
      return NextResponse.json({ error: "Bruk et navn på 1–24 bokstaver eller tegn." }, { status: 400 });
    }
    const limit = mode === "World" ? 900 : mode === "Map60" ? 60 : mode.startsWith("Daily-") ? 90 : 360;
    if (!Number.isInteger(found) || found < 0 || found > total || !Number.isInteger(seconds) || seconds < 0 || seconds > limit) {
      return NextResponse.json({ error: "Resultatet ser ugyldig ut." }, { status: 400 });
    }

    const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const clientKey = createHash("sha256").update(forwardedFor).digest("hex").slice(0, 24);
    const allowed = await command(["set", "william:world-quiz:rate:" + clientKey, "1", "ex", "15", "nx"]);
    if (allowed !== "OK") return NextResponse.json({ error: "Vent litt før du sender et nytt resultat." }, { status: 429 });

    const percent = Math.round((found / total) * 100);
    const entry = { name, mode, found, total, percent, seconds, createdAt: new Date().toISOString() };
    const rankScore = percent * 10000 + (900 - seconds);
    await command(["zadd", "william:world-quiz:" + storageMode(mode), String(rankScore), JSON.stringify(entry)]);
    return NextResponse.json({ entries: await readLeaders(mode) });
  } catch (error) {
    return errorResponse(error);
  }
}
