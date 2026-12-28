import type { Country } from "../lib/countries";

export function normalizeAnswer(value: string) {
  return value.toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function names(country: Country) {
  return [country.english, country.norwegian, ...(country.aliases ?? [])];
}

// Include aliases for the same country too: accepting "US" while typing
// "USA" would otherwise leave the last letter in the next answer.
export function ambiguousAnswers(countries: Country[]) {
  const variants = new Set(countries.flatMap(names).map(normalizeAnswer));
  const prefixes = new Set<string>();
  for (const name of variants) {
    for (let i = 1; i < name.length; i++) {
      const prefix = name.slice(0, i);
      if (variants.has(prefix)) prefixes.add(prefix);
    }
  }
  return prefixes;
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
