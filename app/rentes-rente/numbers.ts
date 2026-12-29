import { formatKr, parseKrInput } from "../budget/budget-core";
import { valid, type Quantity } from "./projection";

const decimals = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 2 });
export function number(v: number) {
  return decimals.format(v === 0 ? 0 : v);
}
export function kr(v: number, precise = false) {
  if (Math.abs(v) >= Number.MAX_SAFE_INTEGER) return "ca. " + v.toExponential(3).replace(".", ",") + " kr";
  if (precise) return number(v) + " kr";
  return formatKr(Math.abs(v) < 0.5 ? 0 : v);
}
export const signed = (v: number) => (v >= 0.5 ? "+" : "") + kr(v);
export function percent(v: number) {
  return number(Math.abs(v) < 0.005 ? 0 : v) + " %";
}
export function duration(m: number) {
  return m === 0
    ? "Ved start"
    : [m >= 12 ? Math.floor(m / 12) + " år" : "", m % 12 ? (m % 12) + " md." : ""]
        .filter(Boolean)
        .join(" og ");
}
export function short(v: number) {
  if (Math.abs(v) >= 1e15) return v.toExponential(1).replace(".", ",");
  for (const [size, suffix] of [
    [1e12, " bill."],
    [1e9, " mrd."],
    [1e6, " mill."],
    [1e3, " k"],
  ] as const)
    if (Math.abs(v) >= size) return number(v / size) + suffix;
  return number(v);
}
export function parseQuantity(text: string, key: Quantity) {
  const raw = text.trim().replace(/^−/, "-");
  const negative = key === "rate" && raw.startsWith("-");
  const parsed = parseKrInput(negative ? raw.slice(1) : raw);
  if (parsed === null) return null;
  const v = negative ? -parsed : parsed;
  return valid(key, v) ? v : null;
}
