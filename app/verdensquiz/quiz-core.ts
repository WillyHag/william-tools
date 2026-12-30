import type { Country } from "../lib/countries";

export function normalizeAnswer(value: string) {
  return value.toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function names(country: Country) {
  return [country.english, country.norwegian, ...(country.aliases ?? [])];
}

export function findAnswer(countries: Country[], value: string) {
  const normalized = normalizeAnswer(value);
  if (!normalized) return undefined;
  return countries.find(country => names(country)
    .some(name => normalizeAnswer(name) === normalized));
}

export function elapsedSeconds(now: number, startedAt: number, penalties: number) {
  return Math.max(0, Math.floor((now - startedAt) / 1000)) + penalties;
}

// Keep a shared prefix even when the longer country has also been guessed.
// Enter explicitly commits the shorter name.
export function hasCountryContinuation(countries: Country[], value: string, matchedId: string) {
  const normalized=normalizeAnswer(value);
  if (!normalized) return false;
  return countries.some(country=>country.id !== matchedId && names(country).some(name=>{
    const candidate=normalizeAnswer(name);
    return candidate.length > normalized.length && candidate.startsWith(normalized);
  }));
}
