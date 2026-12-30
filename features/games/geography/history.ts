import { countries } from "../../../app/lib/countries";

export const GEO_HISTORY_KEY = "polymath-geography-history-v1";
export const GEO_RULES = "land-for-land-v1";
export const MAX_ROUNDS = 50;
export type GeoMode = "text" | "map";
export type GeoState = "complete" | "timeout" | "ended" | "abandoned";
export type GeoObservation = {
  countryId: string; kind: "presented" | "identified" | "incorrect" | "skipped" | "recalled" | "assisted";
  utcDate: string; selectedId?: string; responseMs?: number;
};
export type GeoRound = {
  version: 1; rules: string; id: string; mode: GeoMode; scope: string;
  startedAt: string; completedAt: string; durationMs: number; activeMs: number; available: number; correct: number;
  incorrect: number; state: GeoState; assistance: "none" | "practice";
  recordEligible: boolean; xpEligible: boolean; observations: GeoObservation[];
};
const ids = new Set(countries.map(c => c.id));
const scopes = new Set(["World","Daily","Africa","Asia","Europe","North America","South America","Oceania"]);
const kinds = new Set(["presented","identified","incorrect","skipped","recalled","assisted"]);
const states = new Set(["complete","timeout","ended","abandoned"]);
const int = (n: unknown, max: number) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max;
const date = (s: unknown) => typeof s === "string" && /^\d{4}-\d\d-\d\dT/.test(s) && Number.isFinite(Date.parse(s));

export function validRound(value: unknown): value is GeoRound {
  if (!value || typeof value !== "object") return false;
  const r=value as GeoRound;
  if (r.version!==1 || r.rules!==GEO_RULES || typeof r.id!=="string" || !r.id.startsWith("geo:") || r.id.length>100 ||
    !["text","map"].includes(r.mode) || !scopes.has(r.scope) || !date(r.startedAt) || !date(r.completedAt) ||
    Date.parse(r.completedAt)<Date.parse(r.startedAt) || !int(r.durationMs,86400000) || !int(r.activeMs,86400000) ||
    !int(r.available,300) || !r.available || !int(r.correct,r.available) || !int(r.incorrect,10000) ||
    !states.has(r.state) || !["none","practice"].includes(r.assistance) ||
    typeof r.recordEligible!=="boolean" || typeof r.xpEligible!=="boolean" ||
    !Array.isArray(r.observations) || r.observations.length>1000) return false;
  return r.observations.every(o=>o && ids.has(o.countryId) && kinds.has(o.kind) &&
    typeof o.utcDate==="string" && /^\d{4}-\d\d-\d\d$/.test(o.utcDate) && Number.isFinite(Date.parse(o.utcDate)) &&
    (o.selectedId===undefined || ids.has(o.selectedId)) &&
    (o.responseMs===undefined || int(o.responseMs,86400000)));
}
export function appendRound(rows: readonly GeoRound[], round: GeoRound): GeoRound[] {
  if (!validRound(round) || rows.some(r=>r.id===round.id)) return [...rows];
  return [...rows,round].slice(-MAX_ROUNDS);
}
export function parseRounds(raw: string | null): GeoRound[] {
  if (!raw) return [];
  try {
    const data=JSON.parse(raw);
    if (data.version!==1 || !Array.isArray(data.rounds)) return [];
    const seen=new Set<string>();
    return data.rounds.filter((r: unknown): r is GeoRound=>{
      if (!validRound(r) || seen.has(r.id)) return false;
      seen.add(r.id);return true;
    }).slice(-MAX_ROUNDS);
  } catch { return []; }
}
export function comparisonKey(r: GeoRound): string {
  return [r.rules,r.mode,r.scope,r.available,r.assistance,r.scope==="Daily"?r.startedAt.slice(0,10):""].join("|");
}
export function comparableRounds(rows: readonly GeoRound[], round: GeoRound) {
  return rows.filter(r=>r.recordEligible && r.id!==round.id && comparisonKey(r)===comparisonKey(round));
}
