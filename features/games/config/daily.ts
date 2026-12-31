export function utcDay(now = new Date()): string { return now.toISOString().slice(0, 10); }
export function dailyId(game: string, day: string): string { return game + ":daily:v1:" + day; }
export const NUMERIX_DAILY_V2_START = "2027-02-01";
export function numerixDailyId(day: string): string {
  return day < NUMERIX_DAILY_V2_START ? dailyId("numerix",day) : "numerix:daily:v2:" + day;
}
export function stableHash(value: string): number {
  let hash = 2166136261;
  for (const char of value) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}
