export const CATEGORIES = [
  "Bolig", "Mat", "Transport", "Underholdning",
  "Helse", "Klær", "Abonnementer", "Annet",
] as const;

export type Category = typeof CATEGORIES[number];

export interface Expense {
  id: string;
  name: string;
  amount: number;
  category: Category;
  date: string;
  recurring?: boolean;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  deadline: string;
  icon: string;
}

export interface BudgetData {
  monthlyIncome: number;
  expenses: Expense[];
  savingsGoals: SavingsGoal[];
}

export const STORAGE_KEY = "budget-v2";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function money(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) &&
    value >= 0 && value <= Number.MAX_SAFE_INTEGER;
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// Existing forms allow an empty date or deadline.
function dateString(value: unknown): value is string {
  if (value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function expense(value: unknown): value is Expense {
  return record(value) && nonempty(value.id) && nonempty(value.name) &&
    money(value.amount) && CATEGORIES.some((category) => category === value.category) &&
    dateString(value.date) && (value.recurring === undefined || typeof value.recurring === "boolean");
}

function goal(value: unknown): value is SavingsGoal {
  return record(value) && nonempty(value.id) && nonempty(value.name) &&
    money(value.target) && value.target > 0 && money(value.saved) &&
    dateString(value.deadline) && typeof value.icon === "string";
}

function uniqueIds(items: { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length;
}

export function isBudgetData(value: unknown): value is BudgetData {
  return record(value) && money(value.monthlyIncome) &&
    Array.isArray(value.expenses) && value.expenses.every(expense) && uniqueIds(value.expenses) &&
    Array.isArray(value.savingsGoals) && value.savingsGoals.every(goal) && uniqueIds(value.savingsGoals);
}

// Compare decimal values without first converting the input to a JS number.
// JSON.parse has already checked syntax, but loses duplicate keys and can round.
function decimalKey(text: string) {
  const [base, exponent = "0"] = text.split(/e/i);
  const [whole, fraction = ""] = base.replace(/^-/, "").split(".");
  const digits = (whole + fraction).replace(/^0+/, "");
  if (!digits) return "0";
  const significant = digits.replace(/0+$/, "");
  return significant + "e" + (Number(exponent) - fraction.length + digits.length - significant.length);
}

export function losslessJson(raw: string) {
  const objects: Set<string>[] = [];
  const tokens = /"(?:[^"\\]|\\.)*"\s*:?|[{}]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  for (const [token] of raw.matchAll(tokens)) {
    if (token === "{") objects.push(new Set());
    else if (token === "}") objects.pop();
    else if (token.endsWith(":")) {
      const key = JSON.parse(token.slice(0, -1));
      const keys = objects[objects.length - 1];
      if (keys.has(key)) return false;
      keys.add(key);
    } else if (!token.startsWith('"')) {
      const number = Number(token);
      if (!Number.isFinite(number) || decimalKey(token) !== decimalKey(String(number))) return false;
    }
  }
  return true;
}

export function parseBudget(raw: string): BudgetData | null {
  try {
    const value: unknown = JSON.parse(raw);
    return isBudgetData(value) && losslessJson(raw) ? value : null;
  } catch {
    return null;
  }
}

export function formatKr(amount: number): string {
  return amount.toLocaleString("nb-NO", { maximumFractionDigits: 0 }) + " kr";
}

// The display rounds to whole kroner. Never use it as the editor's source.
export function editKr(value: number): string {
  return String(value).replace(".", ",");
}

export function parseEditedKr(text: string, original?: number): number | null {
  if (original !== undefined && text === editKr(original)) return original;
  return parseKrInput(text);
}

export function parseKrInput(value: string): number | null {
  const text = value.trim().replace(/[\u00a0\u202f]/g, " ");
  // A dot is unambiguously a group separator only with a decimal comma.
  const grouped = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(text);
  if (!grouped && !/^(?:\d+|\d{1,3}(?: \d{3})+)(?:[.,]\d{1,2})?$/.test(text)) return null;
  const normalized = text.replace(grouped ? /\./g : / /g, "").replace(",", ".");
  const amount = Number(normalized);
  return money(amount) && decimalKey(normalized) === decimalKey(String(amount)) ? amount : null;
}

// Compute in whole øre only when this is reversible. A legacy amount may
// have more precision, or exceed the safe range for integer cents.
function ore(value: number) {
  const scaled = Math.round(value * 100);
  return Number.isSafeInteger(scaled) && scaled / 100 === value ? scaled : null;
}

export function addKr(left: number, right: number) {
  const a = ore(left), b = ore(right);
  return a !== null && b !== null && Number.isSafeInteger(a + b) ? (a + b) / 100 : left + right;
}

export function budgetTotals(data: BudgetData) {
  const expenses = data.expenses.reduce((sum, item) => addKr(sum, item.amount), 0);
  const balance = addKr(data.monthlyIncome, -expenses);
  return { expenses, balance, savingsRate: data.monthlyIncome > 0 ? balance / data.monthlyIncome * 100 : null };
}

// Extra savings are funded by additional net income. Expense cuts and salary
// increases are counted once, and a deficit remains visible as a negative balance.
export function scenarioTotals(data: BudgetData, salaryPercent: number, extraIncome: number, cutPercent: number) {
  const base = budgetTotals(data);
  const income = data.monthlyIncome * (1 + salaryPercent / 100) + extraIncome;
  const expenses = base.expenses * (1 - cutPercent / 100);
  const balance = addKr(income, -expenses);
  return {
    income, expenses, balance,
    annualBalance: balance * 12,
    currentAnnualBalance: base.balance * 12,
    annualDifference: (balance - base.balance) * 12,
  };
}

export function goalProgress(goal: SavingsGoal, today: string) {
  const remaining = Math.max(addKr(goal.target, -goal.saved), 0);
  const daysLeft = goal.deadline
    ? Math.round((Date.parse(goal.deadline + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000)
    : null;
  const complete = remaining === 0;
  return {
    remaining, complete, daysLeft,
    percent: Math.min(100, Math.max(0, goal.saved / goal.target * 100)),
    // A deadline today is still actionable. Past deadlines have no monthly estimate.
    monthlyNeeded: !complete && daysLeft !== null && daysLeft >= 0
      ? remaining / Math.max(1, daysLeft / 30) : null,
  };
}

export function monthsToGoal(goal: SavingsGoal, monthlyBalance: number): number | null {
  const remaining = Math.max(addKr(goal.target, -goal.saved), 0);
  if (remaining === 0) return 0;
  if (monthlyBalance <= 0) return null;
  const cents = ore(remaining), perMonth = ore(monthlyBalance);
  return Math.ceil(cents !== null && perMonth !== null ? cents / perMonth : remaining / monthlyBalance);
}

export interface BudgetStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type StorageAccess = () => BudgetStorage;
export type Snapshot =
  | { kind: "empty"; raw: null }
  | { kind: "valid"; raw: string; data: BudgetData }
  | { kind: "invalid"; raw: string }
  | { kind: "unavailable" };

export function readBudget(access: StorageAccess): Snapshot {
  try {
    const raw = access().getItem(STORAGE_KEY);
    if (raw === null) return { kind: "empty", raw };
    const data = parseBudget(raw);
    return data ? { kind: "valid", raw, data } : { kind: "invalid", raw };
  } catch {
    return { kind: "unavailable" };
  }
}

export type SaveResult =
  | { kind: "saved"; snapshot: Extract<Snapshot, { kind: "valid" }> }
  | { kind: "conflict" | "unavailable" | "write-failed" | "invalid" };

export function saveBudget(access: StorageAccess, expected: Snapshot, data: BudgetData, allowReplacement = false): SaveResult {
  if (!isBudgetData(data)) return { kind: "invalid" };
  if (expected.kind === "unavailable" || (expected.kind === "invalid" && !allowReplacement)) {
    return { kind: "conflict" };
  }
  let storage: BudgetStorage;
  try {
    storage = access();
    if (storage.getItem(STORAGE_KEY) !== expected.raw) return { kind: "conflict" };
  } catch {
    return { kind: "unavailable" };
  }
  try {
    const raw = JSON.stringify(data);
    storage.setItem(STORAGE_KEY, raw);
    return { kind: "saved", snapshot: { kind: "valid", raw, data } };
  } catch {
    return { kind: "write-failed" };
  }
}

export function exportBudget(data: BudgetData): string {
  if (!isBudgetData(data)) throw new Error("Ugyldig budsjett");
  return JSON.stringify(data, null, 2);
}

