import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { continents, countries, isInContinent } from "../../lib/countries";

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

async function allowRequest(request: NextRequest, purpose: string, seconds: number) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const clientKey = createHash("sha256").update(ip).digest("hex").slice(0, 24);
  return await command(["set", "william:world-quiz:" + purpose + ":" + clientKey, "1", "ex", String(seconds), "nx"]) === "OK";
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
  } catch {
    return errorResponse();
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null) as { date?: unknown; action?: unknown; attemptToken?: unknown; name?: unknown; mode?: unknown; found?: unknown; total?: unknown; seconds?: unknown };
    if (!body || typeof body !== "object") return NextResponse.json({error:"Ugyldig forespørsel."}, {status:400});
    const mode = typeof body.mode === "string" ? body.mode : "";
    const today="Daily-"+new Date().toISOString().slice(0,10);
    const cookie=request.cookies.get("quiz-browser")?.value;
    const browserId=cookie && /^[0-9a-f-]{36}$/.test(cookie)?cookie:null;
    if(body.action==="daily-start"){
      if(mode!==today)return NextResponse.json({error:"Dagens utfordring har skiftet. Oppdater siden."},{status:400});
      const id=browserId??randomUUID(),token=randomUUID();
      const key="william:world-quiz:daily-attempt:"+mode+":"+id;
      const eligible=await command(["set",key,token,"ex","172800","nx"])==="OK";
      const response=NextResponse.json({eligible,attemptToken:eligible?token:null});
      response.cookies.set("quiz-browser",id,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",maxAge:31536000,path:"/"});
      return response;
    }
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    const found = Number(body.found);
    const total = Number(body.total);
    const seconds = Number(body.seconds);
    const expected = expectedTotal(mode);
    if (expected === null || (body.action !== "deletion-request" && total !== expected)) {
      return NextResponse.json({ error: "Quizmodusen stemmer ikke." }, { status: 400 });
    }
    if (!name || name.length > 24 || /[^\p{L}\p{N} ._'’\-]/u.test(name)) {
      return NextResponse.json({ error: "Bruk et navn på 1–24 bokstaver eller tegn." }, { status: 400 });
    }
    if (body.action === "deletion-request") {
      const date = typeof body.date === "string" ? body.date : "";
      const day = new Date(date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(day.getTime()) ||
          day.toISOString().slice(0, 10) !== date || date > today.slice(6) ||
          (mode.startsWith("Daily-") && mode !== "Daily-" + date)) {
        return NextResponse.json({ error: "Kontroller dato og spillmodus." }, {status:400});
      }
      if (!await allowRequest(request, "removal-rate", 60)) {
        return NextResponse.json({ error: "Vent ett minutt før du sender en ny forespørsel." }, {status:429});
      }
      // Separate private inbox. Never let a public request remove a score.
      const message = JSON.stringify({ name, mode, date, receivedAt: new Date().toISOString() });
      const saved = await command(["set", "william:world-quiz:removal:" + randomUUID(), message, "ex", "2592000", "nx"]);
      if (saved !== "OK") return errorResponse();
      return NextResponse.json({ received: true }, {status:202});
    }
    const limit = mode === "World" ? 900 : mode === "Map60" ? 60 : mode.startsWith("Daily-") ? 90 : 360;
    if (!Number.isInteger(found) || found < 0 || found > total || !Number.isInteger(seconds) || seconds < 0 || seconds > limit) {
      return NextResponse.json({ error: "Resultatet ser ugyldig ut." }, { status: 400 });
    }

    if (mode.startsWith("Daily-") && mode !== today) {
      return NextResponse.json({ error: "Døgnet er over. Resultatet gjelder bare lokalt." }, {status:403});
    }
    if (!await allowRequest(request, "rate", 15)) return NextResponse.json({ error: "Vent litt før du sender et nytt resultat." }, { status: 429 });

    const percent = Math.round((found / total) * 100);
    const entry = { name, mode, found, total, percent, seconds, createdAt: new Date().toISOString() };
    const rankScore = percent * 10000 + (900 - seconds);
    if(mode.startsWith("Daily-")){
      if(!browserId || mode!==today || typeof body.attemptToken!=="string" || !/^[0-9a-f-]{36}$/.test(body.attemptToken)){
        return NextResponse.json({error:"Bare første forsøk i dagens utfordring kan sendes inn."},{status:403});
      }
      const recorded=await command(["eval",
        "if redis.call('GET',KEYS[1]) ~= ARGV[1] then return 0 end redis.call('ZADD',KEYS[2],ARGV[2],ARGV[3]) redis.call('SET',KEYS[1],'submitted','EX',172800) return 1",
        "2","william:world-quiz:daily-attempt:"+mode+":"+browserId,"william:world-quiz:"+storageMode(mode),
        body.attemptToken,String(rankScore),JSON.stringify(entry)]);
      if(recorded!==1)return NextResponse.json({error:"Forsøket er allerede registrert, eller dette er en øvingsrunde."},{status:403});
    }else{
      await command(["zadd", "william:world-quiz:" + storageMode(mode), String(rankScore), JSON.stringify(entry)]);
    }
    return NextResponse.json({ entries: await readLeaders(mode) });
  } catch {
    return errorResponse();
  }
}
