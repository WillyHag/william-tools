"use client";

import { useSyncExternalStore } from "react";

const changeEvent = "william-tools-storage-change";
const fallback = new Map<string, string>();

export function subscribeStored(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(changeEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(changeEvent, callback);
  };
}

export function readStored(key: string): string | null {
  if (fallback.has(key)) return fallback.get(key) ?? null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    fallback.delete(key);
  } catch {
    fallback.set(key, value);
  }
  window.dispatchEvent(new Event(changeEvent));
}

const serverValue = () => null;

export function useStoredValue(key: string, enabled = true) {
  return useSyncExternalStore(subscribeStored, () => enabled ? readStored(key) : null, serverValue);
}

// Remove only explicitly selected keys, including the in-memory fallback.
export function removeStoredMatching(matches: (key: string) => boolean): boolean {
  try {
    const keys = Array.from({ length: window.localStorage.length }, (_, i) => window.localStorage.key(i))
      .filter((key): key is string => key !== null && matches(key));
    for (const key of keys) window.localStorage.removeItem(key);
    for (const key of fallback.keys()) if (matches(key)) fallback.delete(key);
    window.dispatchEvent(new Event(changeEvent));
    return true;
  } catch {
    return false;
  }
}

const utcDay = () => new Date().toISOString().slice(0, 10);
const emptyDay = () => "";
function subscribeDay(callback: () => void) {
  const timer = window.setInterval(callback, 60_000);
  window.addEventListener("focus", callback);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", callback);
  };
}

export function useUtcDay() {
  return useSyncExternalStore(subscribeDay, utcDay, emptyDay);
}

export function parseStored<T>(raw: string | null, fallbackValue: T): T {
  try { return raw ? JSON.parse(raw) as T : fallbackValue; } catch { return fallbackValue; }
}
