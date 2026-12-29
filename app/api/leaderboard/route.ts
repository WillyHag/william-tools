import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { continents, countries, isInContinent } from "../../lib/countries";
import { INDEX_PREFIX, RESULT_PREFIX, retentionExpiry, compareResults, saveResultLua, saveDailyResultLua } from "../../lib/leaderboard-retention";
import { makeDailyCookie, readDailyCookie, readLegacyDailyCookie, utcDay } from "../../lib/daily-cookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const totals: Record<string, number> = {
  World: countries.length,
  Map60: countries.length,
  ...Object.fromEntries(continents.slice(1).map(continent => [
    continent.id, countries.filter(country => isInContinent(country, continent.id)).length,
  ])),
};
function storageMode(mode: string) {
  if (mode === "Map60") return "map-v2:Map60";
  if(mode.startsWith("Daily-")) return "daily-first-v1:"+mode;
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
  const response = await fetch(redisUrl.replace(/\/+$/, ""), {
    method: "POST",
    body: JSON.stringify(parts),
    headers: { Authorization: "Bearer " + redisToken, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Lagringstjenesten svarte ikke.");
  const data = await response.json() as { result?: unknown; error?: string };
  if (data.error) throw new Error("Lagringstjenesten svarte ikke.");
  return data.result;
}

function errorResponse() {
  return NextResponse.json({ error: "Topplisten er midlertidig utilgjengelig." },
    { status: redisUrl && redisToken ? 502 : 503 });
}

async function allowScore(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const clientKey = createHash("sha256").update(ip).digest("hex").slice(0, 24);
  return await command(["set", "william:world-quiz:rate:" + clientKey, "1", "ex", "15", "nx"]) === "OK";
}

type Entry = { found: number; seconds: number; createdAt: string };

async function readLeaders(mode: string) {
  const key = INDEX_PREFIX + storageMode(mode);
  const entries: Entry[] = [];
  // The index holds only opaque IDs and expiry times. Expired results are removed
  // independently by Redis TTL, even when the site has no traffic.
  await command(["zremrangebyscore", key, "-inf", String(Math.floor(Date.now() / 1000))]);
  let offset = 0;
  for (let batch = 0; batch < 100; batch++) {
    const ids = await command(["zrange", key, String(offset), String(offset + 99)]);
    if (!Array.isArray(ids) || !ids.length) return entries.sort(compareResults).slice(0, 20);
    const rows = await command(["mget", ...ids.map(id => RESULT_PREFIX + String(id))]);
    if (!Array.isArray(rows)) throw new Error("Topplisten er midlertidig utilgjengelig.");
    const stale = ids.filter((_, index) => rows[index] === null).map(String);
    if (stale.length) await command(["zrem", key, ...stale]);
    for (const row of rows) {
      if (row === null) continue;
      try {
        const entry = JSON.parse(String(row));
        if (Number.isInteger(entry?.found) && Number.isInteger(entry.seconds) &&
          typeof entry.createdAt === "string") entries.push(entry);
      } catch { continue; }
    }
    if (ids.length < 100) return entries.sort(compareResults).slice(0, 20);
    offset += ids.length - stale.length;
  }
  throw new Error("Topplisten overskrider lesegrensen.");
}

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get("mode") ?? "World";
  if (expectedTotal(mode) === null) return NextResponse.json({ error: "Ukjent quizmodus." }, { status: 400 });
  try {
    return NextResponse.json({ entries: await readLeaders(mode) });
  } catch {
    return errorResponse();
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null) as { action?: unknown; attemptToken?: unknown; name?: unknown; mode?: unknown; found?: unknown; total?: unknown; seconds?: unknown };
    if (!body || typeof body !== "object") return NextResponse.json({error:"Ugyldig forespørsel."}, {status:400});
    const mode = typeof body.mode === "string" ? body.mode : "";
    const now = new Date();
    const today="Daily-"+utcDay(now);
    const cookie=request.cookies.get("quiz-browser")?.value;
    const browserId=readDailyCookie(cookie, now);
    if(body.action==="daily-start"){
      if(mode!==today)return NextResponse.json({error:"Dagens utfordring har skiftet. Oppdater siden."},{status:400});
      const id=browserId??readLegacyDailyCookie(cookie)??randomUUID(),token=randomUUID();
      const key="william:world-quiz:daily-attempt:"+mode+":"+id;
      const eligible=await command(["set",key,token,"ex","172800","nx"])==="OK";
      const response=NextResponse.json({eligible,attemptToken:eligible?token:null});
      const dailyCookie=makeDailyCookie(id,now);
      response.cookies.set("quiz-browser",dailyCookie.value,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",expires:dailyCookie.expires,path:"/"});
      return response;
    }
    // Score submissions have no action. Reject unsupported actions before any write.
    if (body.action !== undefined) {
      return NextResponse.json({ error: "Ukjent handling." }, { status: 400 });
    }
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

    if (mode.startsWith("Daily-") && mode !== today) {
      return NextResponse.json({ error: "Døgnet er over. Resultatet gjelder bare lokalt." }, {status:403});
    }
    if (!await allowScore(request)) return NextResponse.json({ error: "Vent litt før du sender et nytt resultat." }, { status: 429 });

    const percent = Math.round((found / total) * 100);
    const entry = { name, mode, found, total, percent, seconds, createdAt: new Date().toISOString() };
    const id = randomUUID();
    const expires = retentionExpiry(entry.createdAt);
    const resultKey = RESULT_PREFIX + id;
    const indexKey = INDEX_PREFIX + storageMode(mode);
    const args = [String(expires), JSON.stringify(entry), id, String(Math.floor(Date.now() / 1000))];
    if(mode.startsWith("Daily-")){
      if(!browserId || mode!==today || typeof body.attemptToken!=="string" || !/^[0-9a-f-]{36}$/.test(body.attemptToken)){
        return NextResponse.json({error:"Bare første forsøk i dagens utfordring kan sendes inn."},{status:403});
      }
      const recorded = await command(["eval", saveDailyResultLua, "3",
        "william:world-quiz:daily-attempt:" + mode + ":" + browserId, resultKey, indexKey,
        body.attemptToken, ...args]);
      if(recorded!==1)return NextResponse.json({error:"Forsøket er allerede registrert, eller dette er en øvingsrunde."},{status:403});
    }else{
      await command(["eval", saveResultLua, "2", resultKey, indexKey, ...args]);
    }
    return NextResponse.json({ entries: await readLeaders(mode) });
  } catch {
    return errorResponse();
  }
}
