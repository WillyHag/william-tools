"use client";
import { useMemo, useSyncExternalStore } from "react";
import { ANNUAL_KEY } from "../aarsplan/annual-core";
import { STORAGE_KEY } from "../budget/budget-core";
import { FINANCE_KEY, LEGACY_BACKUP_KEY, parseFinance, type Finance } from "./finance-core";

const EVENT = "min-okonomi-lagring";
const DEMO = "william-min-okonomi-eksempel-v1";
export const RESTORE_BACKUP_KEY = "william-min-okonomi-for-gjenoppretting-v1";
const server = () => "loading";
function subscribe(fn: () => void) {
  window.addEventListener("storage",fn); window.addEventListener(EVENT,fn);
  return () => { window.removeEventListener("storage",fn); window.removeEventListener(EVENT,fn); };
}
function snapshot() {
  try {
    const demo = sessionStorage.getItem(DEMO);
    return JSON.stringify({ demo: demo !== null, raw: demo ?? localStorage.getItem(FINANCE_KEY) });
  } catch { return "unavailable"; }
}
function notify() { window.dispatchEvent(new Event(EVENT)); }
export function legacyData() {
  try { return { budget: localStorage.getItem(STORAGE_KEY), annual: localStorage.getItem(ANNUAL_KEY) }; }
  catch { return null; }
}
export function useFinance() {
  const rawSnapshot = useSyncExternalStore(subscribe,snapshot,server);
  const state = useMemo(() => {
    if (rawSnapshot === "loading" || rawSnapshot === "unavailable")
      return { status: rawSnapshot, data: null, demo: false, raw: null };
    const { demo, raw } = JSON.parse(rawSnapshot) as {demo:boolean;raw:string|null};
    const data = raw === null ? null : parseFinance(raw);
    return { status: raw === null ? "empty" : data ? "ready" : "invalid", data, demo, raw };
  },[rawSnapshot]);
  function save(next: Finance): string | null {
    const raw = JSON.stringify(next);
    if (!parseFinance(raw)) return "Tallene er ugyldige. Endringene ble ikke lagret.";
    try {
      if (snapshot() !== rawSnapshot) { notify(); return "Økonomien er endret i en annen fane. Kontroller de nye tallene og prøv igjen."; }
      if (state.status !== "ready") return "Åpne en gyldig økonomi først.";
      const storage = state.demo ? sessionStorage : localStorage;
      storage.setItem(state.demo ? DEMO : FINANCE_KEY,raw);
      if (storage.getItem(state.demo ? DEMO : FINANCE_KEY) !== raw) return "Lagringen kunne ikke bekreftes.";
      notify(); return null;
    } catch { return "Kunne ikke lagre i nettleseren. Endringen ble ikke gjort."; }
  }
  function initialize(next: Finance, demo = false, replaceInvalid = false): string | null {
    const raw = JSON.stringify(next);
    if (!parseFinance(raw)) return "Filen inneholder ugyldige økonomidata.";
    try {
      if (snapshot() !== rawSnapshot) { notify(); return "Lagringen er endret. Last inn på nytt."; }
      if (demo) { sessionStorage.setItem(DEMO,raw); notify(); return null; }
      if (state.status !== "empty" && !(replaceInvalid && state.status === "invalid")) return "Eksisterende data må bevares.";
      const legacy = legacyData();
      if (!legacy) return "Kunne ikke lese tidligere lagring.";
      const backup = JSON.stringify({ ...legacy, finance: state.raw });
      if (legacy.budget !== null || legacy.annual !== null || state.raw !== null) {
        const existing = localStorage.getItem(LEGACY_BACKUP_KEY);
        if (existing !== null && existing !== backup) return "En tidligere sikkerhetskopi finnes. Last ned den før ny migrering.";
        localStorage.setItem(LEGACY_BACKUP_KEY,backup);
        if (localStorage.getItem(LEGACY_BACKUP_KEY) !== backup) return "Sikkerhetskopien kunne ikke bekreftes.";
      }
      localStorage.setItem(FINANCE_KEY,raw);
      if (localStorage.getItem(FINANCE_KEY) !== raw) return "Lagringen kunne ikke bekreftes.";
      sessionStorage.removeItem(DEMO); notify(); return null;
    } catch { return "Kunne ikke lagre eller sikkerhetskopiere data. Tidligere lagring er beholdt."; }
  }
  function exitDemo() {
    try { sessionStorage.removeItem(DEMO); notify(); } catch { notify(); }
  }
  function restore(next: Finance): string | null {
    if (state.demo || state.status !== "ready" || !state.raw) return "Avslutt eksempelmodus og åpne en gyldig økonomi først.";
    try {
      if (snapshot() !== rawSnapshot) { notify(); return "Lagringen er endret i en annen fane. Prøv igjen."; }
      localStorage.setItem(RESTORE_BACKUP_KEY,state.raw);
      if (localStorage.getItem(RESTORE_BACKUP_KEY) !== state.raw) return "Sikkerhetskopien kunne ikke bekreftes.";
      return save(next);
    } catch { return "Kunne ikke sikkerhetskopiere gjeldende data. Ingen gjenoppretting ble utført."; }
  }
  return { ...state, save, initialize, restore, exitDemo };
}
export function downloadJson(name: string, data: unknown, raw = false) {
  const blob = new Blob([raw ? String(data) : JSON.stringify(data,null,2)],{type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=url; a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
