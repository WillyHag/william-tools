// Only fixed, published routes and event names can leave the application.
export const events = [
  "example_explored", "budget_created", "budget_imported",
  "budget_exported", "scenario_created", "savings_goal_created",
  "history_entry_created", "quiz_started", "quiz_completed",
  "map_game_started", "map_game_completed", "daily_challenge_completed",
  "related_tool_opened", "product_cta_clicked",
] as const;
export type AnalyticsEvent = typeof events[number];
export const isAnalyticsEvent = (value: unknown): value is AnalyticsEvent =>
  typeof value === "string" && (events as readonly string[]).includes(value);

export const origins = ["https://www.williamhagen.no", "https://tools.williamhagen.no"] as const;
export function safePage(origin: string, pathname: string, routes: readonly string[]) {
  if (!(origins as readonly string[]).includes(origin) || !routes.includes(pathname)) return null;
  return origin + pathname;
}
export function safeReferrer(raw: string, ownOrigin: string): string {
  try {
    const ref = new URL(raw);
    if (ref.origin === ownOrigin) return "";
    if ((origins as readonly string[]).includes(ref.origin)) return ref.origin + "/";
    const allowed = ["www.google.com", "www.google.no", "www.bing.com", "duckduckgo.com"];
    return ref.protocol === "https:" && allowed.includes(ref.hostname) ? ref.origin + "/" : "";
  } catch { return ""; }
}
