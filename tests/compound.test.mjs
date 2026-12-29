import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url),
  ts = require("typescript");
function compile(relative, dependencies = {}) {
  const filename = fileURLToPath(new URL(relative, import.meta.url)),
    m = new Module(filename);
  m.filename = filename;
  m.require = (id) => (Object.hasOwn(dependencies, id) ? dependencies[id] : require(id));
  m._compile(
    ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
    filename,
  );
  return m.exports;
}
const budget = compile("../app/budget/budget-core.ts");

const core = compile("../app/rentes-rente/projection.ts");
const { project, initialPlan: std, firstMonth, solveGoal: goal, difference, experiment } = core;
const { parseQuantity: parse } = compile("../app/rentes-rente/numbers.ts", {
  "../budget/budget-core": budget,
  "./projection": core,
});
const zero = { ...std, start: 0, monthly: 0, years: 1, rate: 0 };
function near(actual, expected, id) {
  const tol = 1e-8 + Math.abs(expected) * 3e-11;
  assert(Number.isFinite(actual) && Math.abs(actual - expected) <= tol, id + " " + actual + " ≠ " + expected);
}
// Uavhengig kontantstrømmetode. Hvert beløp flyttes direkte til sluttdatoen.
// Gebyr per innskudd er en geometrisk sum. Ingen månedlig saldorekurrens.
function reference(p, end = p.years * 12, delay = 0) {
  const q = ((1 + p.rate / 100) * (1 - p.fee / 100)) ** (1 / 12),
    g = (1 + p.rate / 100) ** (1 / 12);
  let value = 0,
    paid = 0,
    fees = 0,
    gross = 0;
  const add = (amount, at) => {
    const periods = Math.max(0, end - Math.max(at, 12 * delay));
    value += amount * q ** periods;
    paid += amount;
    gross += amount * g ** periods;
    const geometric = q === 1 ? periods : (1 - q ** periods) / (1 - q);
    fees += amount * (g - q) * geometric;
  };
  add(p.start, 0);
  for (const e of p.extras) if (e.month <= end) add(e.amount, e.month - Number(p.early));
  let skipped = new Set();
  p.pauses.forEach((e) => {
    for (let i = 0; i < e.length; i++) skipped.add(e.month + i);
  });
  for (let y = delay; y < Math.ceil(end / 12); y++) {
    const amount = p.monthly * Math.pow(1 + p.increase / 100, y);
    for (let j = 1; j <= 12; j++) {
      const m = y * 12 + j;
      if (m <= end && !skipped.has(m)) add(amount, m - Number(p.early));
    }
  }
  return {
    value,
    paid,
    fees,
    net: value - paid,
    lost: gross - value - fees,
    real: value * (1 + p.inflation / 100) ** (-end / 12),
  };
}
function check(p, delay = 0) {
  const s = project(p, delay);
  for (const m of new Set([
    0,
    1,
    11,
    12,
    Math.min(s.last.month, 13),
    Math.floor(s.last.month / 2),
    s.last.month,
  ])) {
    const r = reference(p, m, delay);
    for (const [key, v] of Object.entries(r)) near(s.months[m][key], v, key + " i måned " + m);
  }
}
const custom = {
  ...std,
  start: 13500.5,
  rate: -1.75,
  years: 12,
  monthly: 3500,
  fee: 2.1,
  inflation: 6,
  increase: 3,
  early: true,
  extras: [{ month: 22, amount: 10000 }],
  pauses: [{ month: 1, length: 3 }],
};
const mix = {
  ...std,
  increase: 4,
  fee: 1.32,
  inflation: 10,
  extras: [
    { month: 2, amount: 50000 },
    { month: 36, amount: 20000 },
  ],
  pauses: [
    { month: 10, length: 17 },
    { month: 24, length: 8 },
  ],
};
test("Fremskriv hvert innskudd separat og kontroller alle komponenter", () => {
  for (const p of [
    std,
    zero,
    custom,
    mix,
    { ...std, monthly: 0 },
    { ...std, start: 0 },
    { ...std, early: true },
    { ...std, rate: 0 },
    { ...std, rate: -25 },
    { ...std, fee: 0.15 },
    { ...std, fee: 1.5 },
    { ...std, fee: 9 },
    { ...std, inflation: 60 },
    { ...std, years: 100 },
    { ...std, start: 1e9, monthly: 1e6 },
    { ...std, years: 1, early: true },
    { ...mix, early: true },
  ])
    check(p);
  for (const delay of [0, 1, 3, 5, 10, 29, 35]) check(mix, delay);
});
test("Etterskudd, forskudd og tall fra fase 3.3.3.3A", () => {
  const factor = 1.07 ** (1 / 12),
    annuity = (5000 * (1.07 ** 30 - 1)) / (factor - 1);
  near(project(std).last.value, 1e5 * 1.07 ** 30 + annuity, "Etterskuddsvis");
  near(project({ ...std, early: true }).last.value, 1e5 * 1.07 ** 30 + annuity * factor, "Forskuddsvis");
  near(project({ ...std, rate: 0 }).last.value, 1900000, "Nullrente");
  near(project(custom).last.value, 490635.040210133, "Nettlesereksempel");
  near(project(std, 5).last.value, project({ ...std, years: 25 }).last.value, "Fem år senere");
  near(project(std).crossover.month, 120, "Kryssing");
  assert.equal(project(zero).crossover, null);
  assert.equal(project({ ...std, fee: 10 }).crossover, null);
  near(project(std).last.value, 6608488.520699204, "Standardverdi i A, B og C");
  near(project(std).last.real, 3648354.132435953, "Kjøpekraft");
  near(firstMonth(project(std), 1e6), 116, "Millionen");
  assert.equal(firstMonth(project(zero), 1e6), null);
});
test("Sparemål, negativ vekst, allerede oppnådd mål og sperrede måneder", () => {
  for (const [p, t] of [
    [std, 1e6],
    [{ ...std, rate: 0 }, 1e6],
    [mix, 5e6],
    [custom, 2e6],
    [{ ...zero, early: true, rate: -5 }, 2e5],
  ]) {
    const { need, when } = goal(p, t);
    assert(need >= 0 && reference({ ...p, monthly: need }).value >= t - 1e-5);
    if (need > 0) assert(reference({ ...p, monthly: need - 0.01 }).value < t);
    if (when !== null) {
      assert(reference(p, when).value >= t - 1e-4);
      if (when) assert(reference(p, when - 1).value < t);
    }
  }
  assert.deepEqual(goal(std, 1000000), { need: 204.18, when: 116, overLimit: false });
  assert.deepEqual(goal(zero, 1200), { need: 100, when: null, overLimit: false });
  assert.equal(goal({ ...zero, monthly: 100 }, 1200).when, 12);
  assert.equal(goal(std, 100000).when, 0);
  assert.equal(goal({ ...zero, pauses: [{ month: 1, length: 12 }] }, 500000).need, null);
  assert.equal(goal({ ...zero, start: 125000, rate: -20 }, 100000).when, 0);
  assert.equal(goal({ ...std, rate: 0, monthly: 0 }, 500000).when, null);
  assert.equal(goal({ ...zero, monthly: 0 }, 1e12).overLimit, true);
  assert.equal(goal({ ...zero, start: 125000, rate: -25 }, 100000).need > 0, true);
});
test("Ugyldige felt og store beløp", () => {
  for (const bad of [
    "",
    "0x10",
    "12..3",
    "1.234",
    "-101",
    "1e4",
    "4,301",
    "NaN",
    "Infinity",
    "1 23",
    "100,01",
  ])
    assert.equal(parse(bad, "rate"), null, bad);
  assert.equal(parse("−4,25", "rate"), -4.25);
  assert.equal(parse("1.200,25", "start"), 1200.25);
  assert.equal(parse("2,5", "years"), null);
  for (const p of [
    { ...std, years: 100, rate: 100, monthly: 1e9, start: 1e12, increase: 50 },
    { ...std, years: 100, rate: -99, fee: 99, inflation: 100, monthly: 0 },
  ]) {
    assert(project(p).months.every((r) => Object.values(r).every(Number.isFinite)));
  }

  for (const plan of [
    { ...std, rate: NaN },
    { ...std, years: Infinity },
    { ...std, fee: 100 },
    { ...std, monthly: -1 },
    { ...std, extras: [{ amount: -10, month: 2 }] },
    { ...std, pauses: [{ month: 1, length: 0 }] },
  ])
    assert.throws(() => project(plan), RangeError);
  assert.equal(parse("10 003,42", "start"), 10003.42);
  assert.equal(parse("1.234", "start"), null);
});
test("Sammenligninger og eksperimenter bruker samme kontantstrøm", () => {
  const a = project(std),
    b = project({ ...std, monthly: 6000 }),
    c = project({ ...std, years: 10, rate: -4 });
  assert.equal(c.years.length, 11);
  const delta = difference(b.last, a.last);
  near(delta.paid, 360000, "Innskuddsforskjell");
  near(delta.net, 1000 * ((1.07 ** 30 - 1) / (1.07 ** (1 / 12) - 1) - 360), "Avkastningsforskjell");
  near(delta.net + delta.paid, delta.value, "Sluttverdi");
  const fees = experiment(std, "fees", 0.15, 1.5);
  near(fees.diff.value, 1549015.14446564, "Gebyreksempel");
  for (const fund of [fees.a, fees.b])
    near(fund.last.lost + fund.last.fees, a.last.value - fund.last.value, "Ingen dobbeltelling");
  near(experiment(std, "more", 500).diff.value, delta.value / 2, "Halv økning");
  near(experiment(std, "delay", 5).diff.paid, 300000, "Manglende innskudd");
  assert.equal(experiment({ ...std, monthly: 1e9 }, "more", 100), null);
});
