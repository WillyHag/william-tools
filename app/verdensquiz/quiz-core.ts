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
