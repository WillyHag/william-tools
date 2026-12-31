import { avatars, freshPlayer, xpRules } from "../progression/progression";
import type { Player } from "../types";

export const STORAGE_KEY = "game-platform:profile:v1";
export const CONSENT_KEY = "game-platform:consent:v1";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const validId = (v: unknown): v is string => typeof v === "string" &&
  /^numerix:(daily:v[12]:\d{4}-\d\d-\d\d|practice:v1:(easy|medium|hard|expert):\d{1,3}|practice:v2:(easy|medium|hard|expert):\d{1,2}-\d{1,2}-\d{1,2}-\d{1,2}:\d{1,3})$/.test(v);
export function parsePlayer(raw: string): Player | null {
  try {
    const p: unknown = JSON.parse(raw);
    if (!p || typeof p !== "object") return null;
    const v = p as Player;
    if (v.version !== 1 || typeof v.name !== "string" || v.name.length > 40 ||
      (![undefined,true,false].includes(v.hideTimer)) || !avatars.includes(v.avatar) || !Array.isArray(v.assisted) || v.assisted.length > 10000 ||
      !v.assisted.every(validId) || (v.active !== undefined && (!Array.isArray(v.active) || v.active.length > 10000 || !v.active.every(validId))) || (v.seen !== undefined && (!Array.isArray(v.seen) || v.seen.length > 512 || !v.seen.every(validId))) ||
      (v.revealed !== undefined && (!Array.isArray(v.revealed) || v.revealed.length > 10000 || !v.revealed.every(id => validId(id) && v.assisted.includes(id)))) ||
      !Array.isArray(v.results) || v.results.length > 10000) return null;
    const ids = new Set<string>();
    for (const r of v.results) {
      if (!r || !validId(r.id) || ids.has(r.id) || r.game !== "numerix" ||
        !["daily", "practice"].includes(r.mode) || !Object.hasOwn(xpRules, r.difficulty) ||
        typeof r.usedHint !== "boolean" || (r.strategyUsed !== undefined && typeof r.strategyUsed !== "boolean") || (r.recordEligible !== undefined && typeof r.recordEligible !== "boolean") || (r.solutionRevealed !== undefined && (r.solutionRevealed !== true || !r.usedHint)) ||
        !Number.isFinite(r.durationMs) || r.durationMs < 0 ||
        typeof r.completedAt !== "string" || !/^\d{4}-\d\d-\d\dT/.test(r.completedAt) ||
        !Number.isFinite(Date.parse(r.completedAt)) || r.xp !== (r.usedHint ? 0 : xpRules[r.difficulty])) return null;
      ids.add(r.id);
    }
    return { version: 1, name: v.name, avatar: v.avatar, results: v.results, assisted: v.assisted,
      hideTimer:v.hideTimer, seen:v.seen ?? [], revealed:v.revealed ?? [], active:v.active ?? [] };
  } catch { return null; }
}
export function loadPlayer(store: Store): { enabled: boolean; player: Player; warning: string } {
  try {
    if (store.getItem(CONSENT_KEY) !== "yes") return { enabled: false, player: freshPlayer(), warning: "" };
    const raw = store.getItem(STORAGE_KEY);
    if (raw === null) return { enabled: true, player: freshPlayer(), warning: "" };
    const player = parsePlayer(raw);
    return player ? { enabled: true, player, warning: "" } :
      { enabled: false, player: freshPlayer(), warning: "Lagret spillprofil kunne ikke leses. Den er bevart. Nullstill lokal kopi for å lagre på nytt." };
  } catch { return { enabled: false, player: freshPlayer(), warning: "Lokal lagring er utilgjengelig. Fremdriften beholdes i økten." }; }
}
export function savePlayer(store: Store, player: Player): boolean {
  try { if (player.results.length > 10000 || player.assisted.length > 10000 || (player.active?.length ?? 0) > 10000) return false; store.setItem(STORAGE_KEY, JSON.stringify(player)); return true; } catch { return false; }
}
export function enableStorage(store: Store, player: Player): boolean {
  try {
    // Never overwrite an unreadable or previously saved profile without explicit deletion.
    if (player.results.length > 10000 || player.assisted.length > 10000 || (player.active?.length ?? 0) > 10000) return false;
    const old = store.getItem(STORAGE_KEY);
    if (old !== null) return false;
    const raw=JSON.stringify(player);
    store.setItem(STORAGE_KEY, raw);
    try { store.setItem(CONSENT_KEY, "yes"); }
    catch {
      if(store.getItem(STORAGE_KEY)===raw)store.removeItem(STORAGE_KEY);
      return false;
    }
    return true;
  } catch { return false; }
}
export function deleteStorage(store: Store): boolean {
  try { store.removeItem(CONSENT_KEY); store.removeItem(STORAGE_KEY); return true; } catch { return false; }
}

// Merge gameplay while applying only the profile fields edited in this tab.
export function mergePlayer(stored:Player, local:Player, previous:Player):Player {
  const results=[...new Map([...local.results,...stored.results].map(r=>[r.id,r])).values()]
    .sort((a,b)=>a.completedAt.localeCompare(b.completedAt));
  const union=(a:string[]=[],b:string[]=[])=>[...new Set([...a,...b])];
  const completed=new Set(results.map(r=>r.id));
  return {...local,results,
    name:local.name===previous.name?stored.name:local.name,
    avatar:local.avatar===previous.avatar?stored.avatar:local.avatar,
    hideTimer:local.hideTimer===previous.hideTimer?stored.hideTimer:local.hideTimer,
    assisted:union(stored.assisted,local.assisted),revealed:union(stored.revealed,local.revealed),
    seen:union(stored.seen,local.seen).slice(-512),
    active:union(stored.active,local.active).filter(id=>!completed.has(id))};
}
