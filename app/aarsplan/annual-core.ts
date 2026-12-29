import { parseBudget, parseKrInput, type BudgetData } from "../budget/budget-core";

export const ANNUAL_KEY = "william-annual-plan-v1";
export const MAX_ORE = 100_000_000_000;
export type Kind = "income" | "expense" | "saving";
export type Frequency = "monthly" | "quarterly" | "semiannual" | "annual" | "once";
export type ImportMode = "first" | "monthly";
export interface Entry {
  id: string;
  name: string;
  kind: Kind;
  frequency: Frequency;
  start: string;
  amount: number;
  changes: Record<string, number>;
  overrides: Record<string, number>;
  nameChanges?: Record<string, string>;
  nameOverrides?: Record<string, string>;
  omitted?: string[];
  category?: string;
  variable?: boolean;
  principal?: number;
  noteDate?: string;
  legacyRecurring?: boolean;
}
export interface Plan {
  version: 1;
  start: string;
  balance: number;
  entries: Entry[];
  origin: "empty" | "example" | "budget";
}
export const kindNames: Record<Kind, string> = { income: "Inntekt", expense: "Utgift", saving: "Sparing" };
export function validMonth(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s) && +s.slice(0, 4) >= 1900 && +s.slice(0, 4) <= 9998;
}
export function monthNumber(s: string) {
  const [y, m] = s.split("-").map(Number);
  return y * 12 + m - 1;
}
export function shiftMonth(s: string, n: number) {
  const v = monthNumber(s) + n;
  return String(Math.floor(v / 12)).padStart(4, "0") + "-" + String(v % 12 + 1).padStart(2, "0");
}
export function monthName(s: string, withYear = false) {
  const [y, m] = s.split("-").map(Number);
  return new Intl.DateTimeFormat("nb-NO", { month: "long", ...(withYear ? { year: "numeric" as const } : {}), timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}
export function money(n: number, decimals = false) {
  return new Intl.NumberFormat("nb-NO", { minimumFractionDigits: decimals || n % 100 !== 0 ? 2 : 0, maximumFractionDigits: 2 }).format(n / 100) + " kr";
}
export function editMoney(n: number) {
  return (n / 100).toFixed(2).replace(/,?0+$/, "").replace(/\.$/, "").replace(".", ",") || "0";
}
export function parseMoney(s: string, signed = false): number | null {
  const trimmed = s.trim();
  const negative = signed && trimmed.startsWith("-");
  const n = parseKrInput(negative ? trimmed.slice(1) : trimmed);
  if (n === null) return null;
  const cents = Math.round(n * 100);
  return Number.isSafeInteger(cents) && cents <= MAX_ORE && cents / 100 === n ? (negative ? -cents : cents) : null;
}
export function uid() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
}
export function entry(name: string, kind: Kind, amount: number, start: string, frequency: Frequency = "monthly"): Entry {
  return { id: uid(), name, kind, amount, start, frequency, changes: {}, overrides: {} };
}
export function interval(frequency: Frequency): number {
  return { monthly: 1, quarterly: 3, semiannual: 6, annual: 12, once: 0 }[frequency];
}
export function scheduled(e: Entry, month: string) {
  const delta = monthNumber(month) - monthNumber(e.start);
  const step = interval(e.frequency);
  return delta >= 0 && (step === 0 ? delta === 0 : delta % step === 0);
}
export function amountAt(e: Entry, month: string) {
  if (!scheduled(e, month) || e.omitted?.includes(month)) return 0;
  if (Object.hasOwn(e.overrides, month)) return e.overrides[month];
  let amount = e.amount;
  for (const key of Object.keys(e.changes).sort()) if (key <= month) amount = e.changes[key];
  return amount;
}
export function updateAmount(e: Entry, month: string, amount: number, scope: "month" | "forward"): Entry {
  if (scope === "month" || e.frequency === "once") return { ...e, overrides: { ...e.overrides, [month]: amount } };
  const changes = Object.fromEntries(Object.entries(e.changes).filter(([key]) => key < month));
  const overrides = { ...e.overrides };
  delete overrides[month];
  return { ...e, changes: { ...changes, [month]: amount }, overrides };
}
export type EditScope = "month" | "forward" | "all";
export function nameAt(e: Entry, month: string) {
  if (e.nameOverrides && Object.hasOwn(e.nameOverrides, month)) return e.nameOverrides[month];
  let name = e.name;
  for (const key of Object.keys(e.nameChanges ?? {}).sort()) if (key <= month) name = e.nameChanges![key];
  return name;
}
// The series and its independent month exceptions are stored separately.
export function editEntryAt(e: Entry, month: string, name: string, amount: number, scope: EditScope, replaceOverrides = false): Entry {
  if (e.frequency === "once") {
    return { ...e, name, amount, changes: {}, overrides: {}, nameChanges: {}, nameOverrides: {}, omitted: [] };
  }
  const nameChanged = name !== nameAt(e, month);
  const amountChanged = amount !== amountAt(e, month);
  if (scope === "all") {
    return { ...e,
      ...(nameChanged ? { name, nameChanges: {} } : {}),
      ...(amountChanged ? { amount, changes: {} } : {}),
      overrides: replaceOverrides ? {} : { ...e.overrides },
      nameOverrides: replaceOverrides ? {} : { ...e.nameOverrides },
      omitted: replaceOverrides ? [] : [...(e.omitted ?? [])] };
  }
  if (scope === "forward") {
    const next = amountChanged ? updateAmount(e, month, amount, "forward") : { ...e };
    const nameChanges = Object.fromEntries(Object.entries(e.nameChanges ?? {}).filter(([key]) => key < month));
    const nameOverrides = { ...e.nameOverrides };
    delete nameOverrides[month];
    return { ...next,
      ...(nameChanged ? { nameChanges: { ...nameChanges, [month]: name }, nameOverrides } : {}),
      omitted: amountChanged ? e.omitted?.filter(m => m !== month) : e.omitted };
  }
  return { ...e, omitted: amountChanged ? e.omitted?.filter(m => m !== month) : e.omitted,
    overrides: amountChanged ? { ...e.overrides, [month]: amount } : { ...e.overrides },
    nameOverrides: nameChanged ? { ...e.nameOverrides, [month]: name } : { ...e.nameOverrides },
  };
}
export function restoreEntryMonth(e: Entry, month: string): Entry {
  const overrides = { ...e.overrides }, nameOverrides = { ...e.nameOverrides };
  delete overrides[month]; delete nameOverrides[month];
  return { ...e, overrides, nameOverrides, omitted: e.omitted?.filter(m => m !== month) };
}
export function hasMonthOverride(e: Entry, month: string) {
  return Object.hasOwn(e.overrides, month) || Object.hasOwn(e.nameOverrides ?? {}, month);
}
export function omitEntryMonth(e: Entry, month: string): Entry {
  return { ...e, overrides: { ...e.overrides, [month]: 0 }, omitted: [...new Set([...(e.omitted ?? []), month])] };
}
export function project(plan: Plan) {
  let balance = plan.balance;
  return Array.from({ length: 12 }, (_, i) => {
    const month = shiftMonth(plan.start, i);
    let income = 0, expense = 0, saving = 0;
    const items = plan.entries.map(e => ({ ...e, name: nameAt(e, month), value: amountAt(e, month) })).filter(e => e.value !== 0);
    for (const e of items) {
      if (e.kind === "income") income += e.value;
      else if (e.kind === "expense") expense += e.value;
      else saving += e.value;
    }
    const flow = income - expense - saving;
    balance += flow;
    return { month, income, expense, saving, flow, balance, items };
  });
}
export function summarize(months: ReturnType<typeof project>) {
  const totals = months.reduce((a, m) => ({ income: a.income + m.income, expense: a.expense + m.expense, saving: a.saving + m.saving, flow: a.flow + m.flow }), { income: 0, expense: 0, saving: 0, flow: 0 });
  return { ...totals, end: months[11].balance, low: months.reduce((a, b) => b.balance < a.balance ? b : a), negative: months.filter(m => m.flow < 0).length, firstOverdraft: months.find(m => m.balance < 0) };
}
function obj(v: unknown): v is Record<string, unknown> { return typeof v === "object" && v !== null && !Array.isArray(v); }
function amount(v: unknown): v is number { return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= MAX_ORE; }
function names(v: unknown): v is Record<string, string> {
  return obj(v) && Object.keys(v).length <= 1200 && Object.entries(v).every(([k, n]) =>
    validMonth(k) && typeof n === "string" && !!n.trim() && n.length <= 100);
}
function amounts(v: unknown): v is Record<string, number> {
  return obj(v) && Object.keys(v).length <= 1200 && Object.entries(v).every(([k, n]) => validMonth(k) && amount(n));
}
export function parsePlan(raw: string): Plan | null {
  try {
    const p: unknown = JSON.parse(raw);
    if (!obj(p) || p.version !== 1 || !validMonth(p.start) || !validMonth(shiftMonth(p.start, 11)) ||
      typeof p.balance !== "number" || !Number.isSafeInteger(p.balance) || Math.abs(p.balance) > MAX_ORE ||
      !["empty", "example", "budget"].includes(String(p.origin)) || !Array.isArray(p.entries) || p.entries.length > 200) return null;
    const ids = new Set<string>();
    for (const e of p.entries) {
      if (!obj(e) || typeof e.id !== "string" || !e.id || ids.has(e.id) || typeof e.name !== "string" || !e.name.trim() || e.name.length > 100 ||
        !["income", "expense", "saving"].includes(String(e.kind)) || !["monthly", "quarterly", "semiannual", "once", "annual"].includes(String(e.frequency)) ||
        !validMonth(e.start) || !amount(e.amount) || !amounts(e.changes) || !amounts(e.overrides) ||
        (e.nameChanges !== undefined && !names(e.nameChanges)) || (e.nameOverrides !== undefined && !names(e.nameOverrides)) ||
        (e.omitted !== undefined && (!Array.isArray(e.omitted) || e.omitted.length > 1200 || !e.omitted.every(validMonth)))) return null;
      ids.add(e.id);
    }
    return p as unknown as Plan;
  } catch { return null; }
}
export function emptyPlan(start: string): Plan {
  return { version: 1, start, balance: 0, entries: [], origin: "empty" };
}
export function examplePlan(start: string): Plan {
  const at = (n: number) => shiftMonth(start, n);
  const calendar = (m: number) => at((m - Number(start.slice(5)) + 12) % 12);
  const salary = entry("Nettolønn", "income", 3800000, start);
  salary.changes[at(5)] = 4000000;
  return { ...emptyPlan(start), origin: "example", balance: 2500000, entries: [
    salary, entry("Bolig", "expense", 1350000, start), entry("Mat og husholdning", "expense", 460000, start),
    entry("Transport", "expense", 190000, start), entry("Andre utgifter", "expense", 320000, start),
    entry("Fast sparing", "saving", 400000, start),
    entry("Feriepenger", "income", 1200000, calendar(6), "once"),
    entry("Forsikring", "expense", 720000, calendar(3), "annual"),
    entry("Sommerferie", "expense", 1800000, calendar(7), "once"),
    entry("Julegaver", "expense", 350000, calendar(12), "once"),
  ] };
}
export function importBudget(raw: string | null, start: string, mode: ImportMode): { plan: Plan; note: string } | null {
  if (!raw) return null;
  const b: BudgetData | null = parseBudget(raw);
  if (!b) return null;
  const convert = (n: number) => {
    const v = Math.round(n * 100);
    return Number.isSafeInteger(v) && v >= 0 && v <= MAX_ORE && v / 100 === n ? v : null;
  };
  const income = convert(b.monthlyIncome);
  if (income === null) return null;
  const entries = [entry("Månedsinntekt", "income", income, start)];
  for (const e of b.expenses) {
    const cents = convert(e.amount);
    if (cents === null || e.name.length > 100) return null;
    entries.push(entry(e.name, "expense", cents, start, e.recurring || mode === "monthly" ? "monthly" : "once"));
  }
  if (entries.length > 200) return null;
  return { plan: { ...emptyPlan(start), origin: "budget", entries },
    note: `Månedsinntekt og ${entries.length - 1} utgiftsposter kopiert. Poster uten fast merking ${mode === "monthly" ? "gjentas hver måned" : "ligger i startmåneden"}. Sparemål og startsaldo må legges inn separat.` };
}
export function movePlan(plan: Plan, start: string): Plan {
  const delta = monthNumber(start) - monthNumber(plan.start);
  const move = (s: string) => shiftMonth(s, delta);
  const moveMap = (m: Record<string, number>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [move(k), v]));
  const moveNames = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [move(k), v]));
  return { ...plan, start, entries: plan.entries.map(e => ({ ...e, start: move(e.start), changes: moveMap(e.changes), overrides: moveMap(e.overrides),
    ...(e.nameChanges ? { nameChanges: moveNames(e.nameChanges) } : {}),
    ...(e.nameOverrides ? { nameOverrides: moveNames(e.nameOverrides) } : {}),
    ...(e.omitted ? { omitted: e.omitted.map(move) } : {}),
  })) };
}
function csvText(s: string) {
  const safe = /^[\s]*[=+@\-\t\r]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function exportCsv(plan: Plan) {
  const decimal = (n: number) => (n / 100).toFixed(2).replace(".", ",");
  const rows: string[][] = [
    ["Årsplan", "Beløp i kroner"],
    ["Startmåned", plan.start], ["Startsaldo", decimal(plan.balance)],
    ["Forutsetning", "Sparing trekkes fra tilgjengelig saldo. Beløp er manuelt oppgitt."],
    [], ["Måned", "Inntekt", "Utgifter", "Sparing", "Kontantstrøm", "Tilgjengelig saldo"],
    ...project(plan).map(m => [m.month, decimal(m.income), decimal(m.expense), decimal(m.saving), decimal(m.flow), decimal(m.balance)]),
    [], ["Måned", "Type", "Post", "Beløp"],
    ...project(plan).flatMap(m => m.items.map(e => [m.month, kindNames[e.kind], e.name, decimal(e.value)])),
  ];
  // Numeric cells remain numeric, including negative balances.
  return "\uFEFF" + rows.map(row => row.map(s => /^-?\d+(?:,\d+)?$/.test(s) ? s : csvText(s)).join(";")).join("\r\n");
}

