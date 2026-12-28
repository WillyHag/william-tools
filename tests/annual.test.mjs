import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require("typescript");
function compile(relative, dependencies = {}) {
  const filename = fileURLToPath(new URL(relative, import.meta.url));
  const m = new Module(filename);
  m.filename = filename;
  m.require = id => Object.hasOwn(dependencies, id) ? dependencies[id] : require(id);
  m._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, filename);
  return m.exports;
}
const budget = compile("../app/budget/budget-core.ts");
const a = compile("../app/aarsplan/annual-core.ts", { "../budget/budget-core": budget });
const start = "2027-01";
const sample = () => ({ ...a.emptyPlan(start), balance: 1000000, entries: [
  a.entry("Lønn", "income", 3500000, start),
  a.entry("Bolig", "expense", 1500000, start),
  a.entry("Sparing", "saving", 400000, start),
] });

test("twelve months, startsaldo once and savings separate", () => {
  const p = sample(), months = a.project(p), t = a.summarize(months);
  assert.equal(months.length, 12);
  assert.equal(months[0].balance, 2600000);
  assert.equal(t.income, 42000000);
  assert.equal(t.expense, 18000000);
  assert.equal(t.saving, 4800000);
  assert.equal(t.flow, 19200000);
  assert.equal(t.end, p.balance + t.flow);
  assert.equal(t.negative, 0);
});
test("irregular income, large expense, negative balance and monthly isolation", () => {
  const p = sample();
  p.entries[0] = a.updateAmount(p.entries[0], "2027-06", 4000000, "forward");
  p.entries[1] = a.updateAmount(p.entries[1], "2027-03", 1900000, "month");
  p.entries.push(a.entry("Bilreparasjon", "expense", 12000000, "2027-04", "once"));
  p.entries.push(a.entry("Feriepenger", "income", 800000, "2027-06", "once"));
  const m = a.project(p);
  assert.equal(m[2].expense, 1900000);
  assert.equal(m[3].expense, 13500000);
  assert.equal(m[4].expense, 1500000);
  assert.equal(m[4].income, 3500000);
  assert.equal(m[5].income, 4800000);
  assert.equal(m[6].income, 4000000);
  assert.ok(a.summarize(m).firstOverdraft);
  assert.equal(a.summarize(m).negative, 1);
});
test("editing, replacing a month override and deleting only one record", () => {
  const p = sample(), e = p.entries[0];
  const one = a.updateAmount(e, "2027-04", 12345, "month");
  assert.equal(a.amountAt(one, "2027-03"), e.amount);
  assert.equal(a.amountAt(one, "2027-04"), 12345);
  assert.equal(a.amountAt(one, "2027-05"), e.amount);
  const forward = a.updateAmount(one, "2027-04", 4200000, "forward");
  assert.equal(a.amountAt(forward, "2027-04"), 4200000);
  assert.equal(a.amountAt(forward, "2027-12"), 4200000);
  assert.equal(e.amount, 3500000);
  const once = a.entry("Gave", "expense", 50000, "2027-12", "once");
  p.entries.push(once);
  const edited = a.updateAmount(once, "2027-12", 60000, "month");
  assert.equal(a.amountAt(edited, "2027-12"), 60000);
  p.entries = p.entries.filter(x => x.id !== once.id);
  assert.equal(p.entries.length, 3);
});
test("empty plan, annual occurrence, moving period and reload", () => {
  const p = a.emptyPlan("2027-12");
  assert.equal(a.summarize(a.project(p)).end, 0);
  p.entries.push(a.entry("Forsikring", "expense", 99999, "2028-02", "annual"));
  const moved = a.movePlan(p, "2028-01");
  assert.equal(moved.entries[0].start, "2028-03");
  assert.equal(a.project(moved).filter(m => m.expense).length, 1);
  assert.deepEqual(a.parsePlan(JSON.stringify(moved)), moved);
  assert.equal(a.parsePlan("{broken"), null);
  assert.equal(a.parsePlan(JSON.stringify({ ...p, entries: [p.entries[0], p.entries[0]] })), null);
});
test("read-only import respects explicit recurrence choice and skips goals", () => {
  const raw = JSON.stringify({ monthlyIncome: 30000.25, expenses: [
    { id: "1", name: "Leie", amount: 12000, category: "Bolig", date: "2026-12-01", recurring: true },
    { id: "2", name: "Gave", amount: 500.5, category: "Annet", date: "2027-05-01" },
    { id: "3", name: "Udatert", amount: 100, category: "Annet", date: "" },
  ], savingsGoals: [{ id: "g", name: "Mål", target: 10000, saved: 10, deadline: "", icon: "" }] });
  const before = raw, result = a.importBudget(raw, start, "first");
  assert.ok(result);
  assert.equal(raw, before);
  assert.equal(result.plan.entries.length, 4);
  assert.equal(a.project(result.plan)[0].expense, 1260050);
  assert.equal(a.project(result.plan)[4].expense, 1200000);
  assert.equal(a.project(result.plan)[0].saving, 0);
  assert.match(result.note, /startmåneden/);
  const monthly = a.importBudget(raw, start, "monthly");
  assert.equal(a.project(monthly.plan)[4].expense, 1260050);
  assert.equal(a.importBudget("{bad", start, "first"), null);
});
test("Norwegian decimal input, ambiguity, repeated edits and CSV", () => {
  for (const [input, value] of [["12 345,50",1234550],["1.234,50",123450],["0",0],["0,29",29]])
    assert.equal(a.parseMoney(input), value);
  for (const input of ["1.234","1,234","1e3","1 2","-2","1,234.56",""])
    assert.equal(a.parseMoney(input), null);
  assert.equal(a.parseMoney("-12 345,50", true), -1234550);
  for (const n of [0, 1, 10, 100, 10050, 1234550]) assert.equal(a.parseMoney(a.editMoney(n)), n);
  const p = sample();
  p.entries.push(a.entry("Bøker; æøå", "expense", 12550, start, "once"));
  p.entries.push(a.entry("=1+1", "expense", 10, start, "once"));
  const csv = a.exportCsv(p);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /Bøker; æøå/);
  assert.match(csv, /125,50/);
  assert.match(csv, /'=1\+1/);
});

test("monthly description and amount overrides restore without changing other months", () => {
  const e = a.entry("Lønn", "income", 3000000, start);
  const march = a.editEntryAt(e, "2027-03", "Ekstrajobb", 3200000, "month");
  const may = a.editEntryAt(march, "2027-05", "Mai-lønn", 3300000, "month");
  assert.equal(a.nameAt(may, "2027-03"), "Ekstrajobb");
  assert.equal(a.amountAt(may, "2027-04"), 3000000);
  const restored = a.restoreEntryMonth(may, "2027-03");
  assert.equal(a.nameAt(restored, "2027-03"), "Lønn");
  assert.equal(a.amountAt(restored, "2027-03"), 3000000);
  assert.equal(a.nameAt(restored, "2027-05"), "Mai-lønn");
  assert.equal(a.amountAt(restored, "2027-05"), 3300000);
});
test("forward and whole series retain independent overrides unless explicitly replaced", () => {
  let e = a.entry("Lønn", "income", 3000000, start);
  e = a.editEntryAt(e, "2027-03", "Mars", 3100000, "month");
  e = a.editEntryAt(e, "2027-09", "September", 3500000, "month");
  e = a.editEntryAt(e, "2027-06", "Ny lønn", 4000000, "forward");
  assert.equal(a.amountAt(e, "2027-05"), 3000000);
  assert.equal(a.amountAt(e, "2027-07"), 4000000);
  assert.equal(a.amountAt(e, "2027-09"), 3500000);
  e = a.editEntryAt(e, "2027-07", "Grunnlønn", 4200000, "all");
  assert.equal(a.amountAt(e, "2027-02"), 4200000);
  assert.equal(a.amountAt(e, "2027-03"), 3100000);
  assert.equal(a.nameAt(e, "2027-09"), "September");
  const replaced = a.editEntryAt(e, "2027-07", "Alle", 4400000, "all", true);
  assert.equal(a.amountAt(replaced, "2027-03"), 4400000);
  assert.equal(a.nameAt(replaced, "2027-09"), "Alle");
  const skipped = a.omitEntryMonth(replaced, "2027-04");
  assert.equal(a.amountAt(skipped, "2027-04"), 0);
  assert.equal(a.amountAt(skipped, "2027-05"), 4400000);
  assert.equal(a.amountAt(a.restoreEntryMonth(skipped, "2027-04"), "2027-04"), 4400000);
});
test("legacy plans and new name overrides reload and move safely", () => {
  const p = sample();
  assert.deepEqual(a.parsePlan(JSON.stringify(p)), p);
  p.entries[0] = a.editEntryAt(p.entries[0], "2027-03", "Bonus", 12345, "month");
  p.entries[0] = a.omitEntryMonth(p.entries[0], "2027-04");
  const moved = a.movePlan(p, "2027-02");
  assert.ok(a.parsePlan(JSON.stringify(moved)));
  assert.equal(a.nameAt(moved.entries[0], "2027-04"), "Bonus");
  assert.deepEqual(moved.entries[0].omitted, ["2027-05"]);
  assert.match(a.exportCsv(p), /Bonus/);
});
test("editing only one field never propagates another field's month override", () => {
  let e = a.entry("Lønn", "income", 3000000, start);
  e = a.editEntryAt(e, "2027-03", "Midlertidig navn", 3000000, "month");
  e = a.editEntryAt(e, "2027-03", "Midlertidig navn", 4000000, "forward");
  assert.equal(a.nameAt(e, "2027-04"), "Lønn");
  assert.equal(a.nameAt(e, "2027-03"), "Midlertidig navn");
  e = a.editEntryAt(e, "2027-03", "Midlertidig navn", 4500000, "all");
  assert.equal(a.nameAt(e, "2027-04"), "Lønn");
  assert.equal(a.nameAt(e, "2027-03"), "Midlertidig navn");
  assert.equal(a.amountAt(e, "2027-04"), 4500000);
});
