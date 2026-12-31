import type { Country } from "../lib/countries";

export function normalizeAnswer(value: string) {
  return value.toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function names(country: Country) {
  return [country.english, country.norwegian, ...(country.aliases ?? [])];
}
const normalizedNames = new WeakMap<Country, string[]>();
function searchableNames(country: Country) {
  let result=normalizedNames.get(country);
  if (!result) {
    result=names(country).map(normalizeAnswer);
    normalizedNames.set(country,result);
  }
  return result;
}

export function findAnswer(countries: Country[], value: string) {
  const normalized = normalizeAnswer(value);
  if (!normalized) return undefined;
  return countries.find(country => searchableNames(country).includes(normalized));
}

export function elapsedSeconds(now: number, startedAt: number, penalties: number) {
  return Math.max(0, Math.floor((now - startedAt) / 1000)) + penalties;
}

// Keep a shared prefix even when the longer country has also been guessed.
// Enter explicitly commits the shorter name.
export function hasCountryContinuation(countries: Country[], value: string, matchedId: string) {
  const normalized=normalizeAnswer(value);
  if (!normalized) return false;
  return countries.some(country=>country.id !== matchedId && searchableNames(country).some(candidate=>{
    return candidate.length > normalized.length && candidate.startsWith(normalized);
  }));
}

// Keep a recognized prefix in the field while a longer unguessed name is possible.
// Once typing diverges, the caller can reuse the remaining text as the next answer.
export function canExtendAnswer(countries: Country[], value: string, registered: ReadonlySet<string>) {
  const normalized=normalizeAnswer(value);
  return Boolean(normalized) && countries.some(c=>!registered.has(c.id) &&
    searchableNames(c).some(n=>n.startsWith(normalized) && n.length>normalized.length));
}
