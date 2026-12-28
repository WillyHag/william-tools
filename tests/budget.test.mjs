import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Use the project's TypeScript compiler so tests also run on Node 20.
const require = createRequire(import.meta.url);
const ts = require("typescript");
const filename = fileURLToPath(new URL("../app/budget/budget-core.ts", import.meta.url));
const compiled = new Module(filename);
compiled.filename = filename;
compiled._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const {
  STORAGE_KEY, isBudgetData, parseBudget, readBudget, saveBudget, exportBudget,
  budgetTotals, scenarioTotals, goalProgress, monthsToGoal, formatKr, parseKrInput,
} = compiled.exports;

const goal = { id: "g1", name: "Reise", target: 12000, saved: 2000, deadline: "2027-01-26", icon: "✈️" };
const budget = {
  monthlyIncome: 30000,
  expenses: [{ id: "1", name: "Leie", amount: 18000, category: "Bolig", date: "2026-12-01", recurring: true }],
  savingsGoals: [goal],
};

function storage(initial = null) {
  let raw = initial;
  let writes = 0;
  const instance = {
    getItem(key) { assert.equal(key, STORAGE_KEY); return raw; },
    setItem(key, value) { assert.equal(key, STORAGE_KEY); raw = value; writes++; },
  };
  return { instance, access: () => instance, raw: () => raw, writes: () => writes, change: (value) => { raw = value; } };
}

test("budget-v2 loads without writing or dropping optional and extra fields", () => {
  const old = { ...budget, expenses: [{ id: "2", name: "Mat", amount: 1000, category: "Mat", date: "" }], extra: "bevares" };
  const raw = JSON.stringify(old);
  const store = storage(raw);
  assert.deepEqual(readBudget(store.access), { kind: "valid", raw, data: old });
  assert.equal(store.writes(), 0);
  assert.deepEqual(parseBudget(exportBudget(old)), old);
});

test("corrupted JSON and invalid structures are preserved", () => {
  for (const raw of ["", "{oops", "null", "[]", "{}", JSON.stringify({ ...budget, expenses: [null] }),
    JSON.stringify({ ...budget, monthlyIncome: -1 }),
    JSON.stringify({ ...budget, expenses: [{ ...budget.expenses[0], category: "Ukjent" }] }),
    JSON.stringify({ ...budget, savingsGoals: [{ ...goal, target: 0 }] }),
    JSON.stringify({ ...budget, savingsGoals: [{ ...goal, deadline: "2027-02-30" }] }),
    JSON.stringify({ ...budget, expenses: [budget.expenses[0], budget.expenses[0]] })]) {
    const store = storage(raw);
    const snapshot = readBudget(store.access);
    assert.equal(snapshot.kind, "invalid");
    assert.equal(saveBudget(store.access, snapshot, budget).kind, "conflict");
    assert.equal(store.raw(), raw);
    assert.equal(store.writes(), 0);
  }
  assert.equal(isBudgetData({ ...budget, monthlyIncome: Infinity }), false);
  assert.equal(isBudgetData({ ...budget, monthlyIncome: NaN }), false);
});

test("unavailable storage and failed writes never erase the old budget", () => {
  const unavailable = () => { throw new Error("blocked"); };
  assert.equal(readBudget(unavailable).kind, "unavailable");
  assert.equal(saveBudget(unavailable, { kind: "empty", raw: null }, budget).kind, "unavailable");
  const raw = JSON.stringify(budget);
  const store = storage(raw);
  const snapshot = readBudget(store.access);
  store.instance.setItem = () => { throw new Error("quota"); };
  assert.equal(saveBudget(store.access, snapshot, { ...budget, monthlyIncome: 31000 }).kind, "write-failed");
  assert.equal(store.raw(), raw);
});

test("concurrent changes and explicit replacement are guarded", () => {
  const store = storage(JSON.stringify(budget));
  const snapshot = readBudget(store.access);
  store.change("{broken");
  assert.equal(saveBudget(store.access, snapshot, budget).kind, "conflict");
  const invalid = readBudget(store.access);
  assert.equal(saveBudget(store.access, invalid, budget).kind, "conflict");
  assert.equal(saveBudget(store.access, invalid, budget, true).kind, "saved");
  assert.deepEqual(parseBudget(store.raw()), budget);
  assert.equal(store.writes(), 1);
});

test("backup round trip validates before replacement and restores empty budgets", () => {
  const empty = { monthlyIncome: 0, expenses: [], savingsGoals: [] };
  const store = storage();
  const parsed = parseBudget(exportBudget(budget));
  assert.ok(parsed);
  assert.equal(saveBudget(store.access, readBudget(store.access), parsed).kind, "saved");
  assert.deepEqual(readBudget(store.access).data, budget);
  assert.equal(parseBudget('{"monthlyIncome":"10"}'), null);
  assert.deepEqual(parseBudget(exportBudget(empty)), empty);
  assert.throws(() => exportBudget({ ...budget, monthlyIncome: -1 }));
});

test("Norwegian numbers and cash flow including zero income", () => {
  assert.equal(parseKrInput("12 345,50"), 12345.5);
  assert.equal(parseKrInput("12.345,50"), 12345.5);
  assert.equal(parseKrInput("12\u00a0345"), 12345);
  assert.equal(parseKrInput("-10"), null);
  assert.equal(parseKrInput("1e3"), null);
  assert.match(formatKr(12345), /^12\s345 kr$/);
  assert.deepEqual(budgetTotals({ ...budget, monthlyIncome: 0 }), { expenses: 18000, balance: -18000, savingsRate: null });
  assert.equal(budgetTotals({ ...budget, monthlyIncome: 15000 }).savingsRate, -20);
});

test("scenario counts extra income and cuts once and preserves deficits", () => {
  const result = scenarioTotals(budget, 10, 1000, 20);
  assert.deepEqual(result, { income: 34000, expenses: 14400, balance: 19600,
    annualBalance: 235200, currentAnnualBalance: 144000, annualDifference: 91200 });
  assert.equal(scenarioTotals({ ...budget, monthlyIncome: 0 }, 50, 0, 0).balance, -18000);
  assert.equal(scenarioTotals(budget, 0, 0, 0).annualDifference, 0);
});

test("completed, expired, same-day and unfunded goals", () => {
  const completed = { ...goal, saved: 13000 };
  assert.equal(goalProgress(completed, "2027-02-01").complete, true);
  assert.equal(goalProgress(completed, "2027-02-01").monthlyNeeded, null);
  assert.equal(monthsToGoal(completed, -100), 0);
  assert.equal(goalProgress(goal, "2027-01-27").monthlyNeeded, null);
  assert.equal(goalProgress(goal, "2027-01-26").monthlyNeeded, 10000);
  assert.equal(goalProgress(goal, "2026-12-27").monthlyNeeded, 10000);
  assert.equal(monthsToGoal(goal, 0), null);
  assert.equal(monthsToGoal(goal, -100), null);
  assert.equal(monthsToGoal(goal, 3000), 4);
});

test("B2: reject ambiguous grouping, unsupported precision and lossy conversions", () => {
  for (const text of ["12,345", "12.345", "1.000", "1,000", "0.001", "1,9999", "1,234.56",
    "1 2", "1\t000", "1.23,55", "kr 1", "1,2,3", "-1", "1e6", "99999999999999.99", "", "."]) {
    assert.equal(parseKrInput(text), null, text);
  }
  for (const [text, value] of [["0",0], ["0.00",0], ["02.01",2.01], ["12 345,50",12345.5],
    ["12\u202f345.5",12345.5], ["1.234.567,89",1234567.89], ["0,29",.29]]) {
    assert.equal(parseKrInput(text), value);
  }
});

test("B2: unchanged legacy precision survives repeated edits, storage and exports", () => {
  const { editKr, parseEditedKr } = compiled.exports;
  for (const value of [0, .01, 12.345, 12345, 1e-9, 1234.567891, Number.MAX_SAFE_INTEGER]) {
    const store = storage();
    let data = { ...budget, monthlyIncome: value };
    for (let i = 0; i < 4; i++) {
      data.monthlyIncome = parseEditedKr(editKr(data.monthlyIncome), data.monthlyIncome);
      assert.equal(saveBudget(store.access, readBudget(store.access), data).kind, "saved");
      data = parseBudget(exportBudget(readBudget(store.access).data));
      assert.equal(data.monthlyIncome, value);
    }
  }
  assert.equal(parseEditedKr("12.345", 12.34), null);
  assert.equal(parseEditedKr("12,34", 12.345), 12.34);
});

test("reject incomplete or duplicate records and JSON amounts that would lose digits", () => {
  const raw = JSON.stringify(budget);
  for (const bad of [raw.replace("30000","9007199254740991.1"),raw.replace("30000","1e-500"),
    raw.replace("30000",'1,"monthlyIncome":2'), JSON.stringify({...budget, savingsGoals:[goal,goal]}),
    JSON.stringify({...budget, expenses:[{id:"1"}]})]) {
    assert.equal(parseBudget(bad), null);
  }
  assert.deepEqual(parseBudget(raw.replace("30000","3.0000e4")), budget);
});

test("whole øre do not create fictitious deficits or add a month to a goal", () => {
  const data = { ...budget, monthlyIncome: 0.3, expenses: [0.1, 0.2].map(amount => ({amount})) };
  assert.deepEqual(budgetTotals(data), {expenses:0.3, balance:0, savingsRate:0});
  assert.equal(scenarioTotals(data, 0, 0, 0).balance, 0);
  assert.equal(monthsToGoal({...goal,target:0.07,saved:0},0.01),7);
  assert.equal(goalProgress({...goal,target:0.3,saved:0.1},"2026-12-28").remaining,0.2);
  assert.equal(budgetTotals({...budget, monthlyIncome:0.001, expenses:[]}).balance,0.001);
});
