import { readStored, removeStoredMatching, writeStored } from "./browser-store";

export const HISTORY_SETTING = "william-quiz-history-enabled-v1";

export function isGameHistoryKey(key: string): boolean {
  return key === "william-quiz-misses-v1" ||
    key === "william-world-quiz-daily-streak-v1" ||
    key.startsWith("william-world-quiz-best-") ||
    key.startsWith("william-world-quiz-best-v2-") ||
    key.startsWith("william-world-quiz-practice-");
}

export function setHistoryEnabled(enabled: boolean) {
  writeStored(HISTORY_SETTING, enabled ? "yes" : "no");
}

export function readHistory(key: string): string | null {
  return readStored(HISTORY_SETTING) === "yes" && isGameHistoryKey(key) ? readStored(key) : null;
}

export function writeHistory(key: string, value: string) {
  if (readStored(HISTORY_SETTING) === "yes" && isGameHistoryKey(key)) writeStored(key, value);
}

export function deleteHistory(): boolean {
  return removeStoredMatching(isGameHistoryKey);
}
