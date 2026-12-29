import { losslessJson, parseBudget, type BudgetData } from "../budget/budget-core";
import { amountAt, scheduled, emptyPlan, entry, examplePlan, interval, parsePlan, shiftMonth, validMonth, type Entry, type Plan, type ImportMode } from "../aarsplan/annual-core";

export const FINANCE_KEY = "william-min-okonomi-v1";
export const LEGACY_BACKUP_KEY = "william-min-okonomi-legacy-backup-v1";
export const CATEGORIES = ["Bolig", "Lån", "Forsikring", "Transport", "Mat og husholdning", "Abonnementer", "Personlig", "Strøm og avgifter", "Annet"];
export const GOAL_ICONS = ["target","shield","plane","home","car","education","gift","investment"] as const;
export type GoalIcon = typeof GOAL_ICONS[number];
export interface Goal { id: string; name: string; target: number; saved: number; monthly: number; deadline: string; entryId?: string; icon?: GoalIcon; legacyIcon?: string }
export interface Observation { id: string; date: string; category: string; name: string; amount: number }
export interface Adjustment { id: string; name: string; kind: "income" | "expense" | "saving"; monthly: number; frequency?: "monthly" | "once"; end?: string; entryId?: string; action?: "remove" | "set" }
export interface Scenario { id: string; name: string; start: string; adjustments: Adjustment[] }
export interface Finance { version: 1; plan: Plan; categories: string[]; goals: Goal[]; history: Observation[]; scenarios: Scenario[] }
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const amount = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= 100_000_000_000;
const name = (x: unknown): x is string => typeof x === "string" && !!x.trim() && x.length <= 100;
const ids = (xs: unknown[]) => xs.every(x => obj(x) && name(x.id)) && new Set(xs.map(x => (x as {id:string}).id)).size === xs.length;
const date = (x: unknown) => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x+"T00:00:00Z")) && new Date(x+"T00:00:00Z").toISOString().slice(0,10) === x;
export function currentMonth() {
  const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0");
}
export function blankFinance(start: string): Finance {
  return { version: 1, plan: emptyPlan(start), categories: [...CATEGORIES], goals: [], history: [], scenarios: [] };
}
export function exampleFinance(start: string): Finance {
  const f=blankFinance(start);
  f.plan=examplePlan(start);
  const categories:Record<string,string>={"Bolig":"Bolig","Forsikring":"Forsikring","Transport":"Transport","Mat og husholdning":"Mat og husholdning"};
  f.plan.entries=f.plan.entries.map(e=>({...e,...(e.kind==="expense"?{category:categories[e.name]??"Annet"}:{}),
    variable:e.name==="Mat og husholdning"||e.name==="Andre utgifter"}));
  const saving=f.plan.entries.find(e=>e.kind==="saving");
  f.goals=[
    {id:"example-goal",name:"Reise",target:6000000,saved:1200000,monthly:0,deadline:"",entryId:saving?.id,icon:"plane"},
    {id:"example-buffer",name:"Buffer",target:10000000,saved:4500000,monthly:150000,deadline:"",icon:"shield"},
    {id:"example-car",name:"Bilbytte",target:15000000,saved:3000000,monthly:100000,deadline:"",icon:"car"},
  ];
  f.scenarios=[{id:"example-salary",name:"Lønnsøkning",start:shiftMonth(start,2),adjustments:[
    {id:"example-salary-adjustment",name:"Økt nettolønn",kind:"income",monthly:250000,frequency:"monthly"}
  ]}];
  f.history=[0,1,2].map((n)=>({id:"example-history-"+n,date:shiftMonth(start,-n)+"-15",category:"Strøm og avgifter",name:"Strøm",amount:[145000,168000,132000][n]}));
  return f;
}
export function parseFinance(raw: string): Finance | null {
  try {
    const f: unknown = JSON.parse(raw);
    if (!losslessJson(raw) || !obj(f) || f.version !== 1 || !obj(f.plan) || !parsePlan(JSON.stringify(f.plan)) ||
      !Array.isArray(f.categories) || f.categories.length > 100 || !f.categories.every(name) || new Set(f.categories).size !== f.categories.length ||
      !Array.isArray(f.goals) || f.goals.length > 200 || !ids(f.goals) ||
      !f.goals.every(g => obj(g) && name(g.name) && amount(g.target) && g.target > 0 && amount(g.saved) && amount(g.monthly) &&
        (g.deadline === "" || date(g.deadline)) && (g.entryId === undefined || name(g.entryId)) &&
        (g.icon === undefined || GOAL_ICONS.includes(g.icon as GoalIcon)) &&
        (g.legacyIcon === undefined || typeof g.legacyIcon === "string")) ||
      !Array.isArray(f.history) || f.history.length > 5000 || !ids(f.history) ||
      !f.history.every(h => obj(h) && date(h.date) && name(h.category) && name(h.name) && amount(h.amount)) ||
      !Array.isArray(f.scenarios) || f.scenarios.length > 200 || !ids(f.scenarios) ||
      !f.scenarios.every(s => obj(s) && name(s.name) && validMonth(s.start) && Array.isArray(s.adjustments) &&
        s.adjustments.length <= 200 && ids(s.adjustments) && s.adjustments.every(a => obj(a) && name(a.name) &&
          ["income","expense","saving"].includes(String(a.kind)) && typeof a.monthly === "number" && Number.isSafeInteger(a.monthly) && Math.abs(a.monthly) <= 100_000_000_000 &&
          (a.entryId === undefined || name(a.entryId)) &&
          (a.action === undefined || ((a.action === "remove" || a.action === "set") && name(a.entryId) && a.monthly >= 0)) &&
          (a.frequency === undefined || a.frequency === "monthly" || a.frequency === "once") &&
          (a.end === undefined || (validMonth(a.end) && a.end >= String(s.start)))))) return null;
    const plan = f.plan as unknown as Plan;
    if (plan.entries.some(e => (e.category !== undefined && !name(e.category)) ||
      (e.variable !== undefined && typeof e.variable !== "boolean") ||
      (e.noteDate !== undefined && e.noteDate !== "" && !date(e.noteDate)) ||
      (e.legacyRecurring !== undefined && typeof e.legacyRecurring !== "boolean") ||
      (e.principal !== undefined && (!amount(e.principal) || e.principal > e.amount)))) return null;
    return f as unknown as Finance;
  } catch { return null; }
}
export function fromBudget(b: BudgetData, start: string, mode: ImportMode = "monthly"): Finance {
  const f = blankFinance(start);
  f.categories = [...new Set([...f.categories, ...b.expenses.map(e=>e.category)])];
  if (b.monthlyIncome > 0) f.plan.entries.push(entry("Nettolønn","income",Math.round(b.monthlyIncome*100),start));
  for (const e of b.expenses) f.plan.entries.push({ ...entry(e.name,"expense",Math.round(e.amount*100),start),
    id:e.id, category:e.category, variable:!e.recurring, noteDate:e.date,
    frequency:mode==="first" && !e.recurring ? "once" : "monthly",
    ...(e.recurring!==undefined?{legacyRecurring:e.recurring}:{}) });
  f.goals = b.savingsGoals.map(g => ({ id:g.id, name:g.name, target:Math.round(g.target*100), saved:Math.round(g.saved*100),
    monthly:0, deadline:g.deadline, legacyIcon:g.icon }));
  return f;
}
export function migrateBudget(raw: string, start: string, mode: ImportMode = "monthly"): Finance | null {
  const b = parseBudget(raw);
  if (!b || [b.monthlyIncome, ...b.expenses.map(e=>e.amount), ...b.savingsGoals.flatMap(g=>[g.target,g.saved])].some(n=>Math.round(n*100)/100 !== n)) return null;
  const f = fromBudget(b,start,mode);
  return parseFinance(JSON.stringify(f));
}
export function migrateAnnual(raw: string): Finance | null {
  const p = parsePlan(raw);
  if (!p || !losslessJson(raw)) return null;
  const f = blankFinance(p.start); f.plan = p;
  return parseFinance(JSON.stringify(f));
}
export function monthlyAmount(e: Entry) {
  const n = interval(e.frequency); return n ? e.amount/n : 0;
}
export function budgetSummary(f: Finance) {
  const t = { income:0, fixed:0, variable:0, saving:0, commitments:0, free:0, principal:0 };
  for (const e of f.plan.entries) {
    const n = monthlyAmount(e);
    if (e.kind === "income") t.income += n;
    else if (e.kind === "saving") t.saving += n;
    else if (e.variable) t.variable += n;
    else { t.fixed += n; t.commitments += n; }
    if (e.kind === "expense" && e.principal) t.principal += e.principal / (interval(e.frequency)||1);
  }
  t.free = t.income - t.fixed - t.variable - t.saving;
  return t;
}
export function goalStats(g: Goal, f: Finance, today: string) {
  const remaining = Math.max(0,g.target-g.saved);
  const linked = g.entryId ? f.plan.entries.find(e=>e.id===g.entryId && e.kind==="saving") : undefined;
  const monthly = g.entryId ? (linked ? monthlyAmount(linked) : 0) : g.monthly;
  const months = remaining === 0 ? 0 : monthly > 0 ? Math.ceil(remaining/monthly) : null;
  const distance = g.deadline ? (Number(g.deadline.slice(0,4))-Number(today.slice(0,4)))*12+Number(g.deadline.slice(5,7))-Number(today.slice(5,7))+1 : null;
  const diff = distance !== null && distance > 0 ? distance : null;
  const completion = months === null || months > 1200 ? null : shiftMonth(today, Math.max(0,months-1));
  return { remaining, monthly, months, percent: Math.min(100,g.saved/g.target*100), required: diff ? Math.ceil(remaining/diff) : null,
    completion };
}
// Monthly observations are aggregated before averaging. Missing months are excluded.
export function historyStats(items: Observation[], category: string, end: string) {
  const start = shiftMonth(end,-11), sums = new Map<string,number>();
  for (const h of items) {
    const m=h.date.slice(0,7);
    if (h.category===category && m>=start && m<=end) sums.set(m,(sums.get(m)??0)+h.amount);
  }
  const values=[...sums.entries()].sort(([a],[b])=>a.localeCompare(b));
  return { values, average: values.length ? Math.round(values.reduce((a,[,v])=>a+v,0)/values.length) : null,
    high: values.length ? values.reduce((a,b)=>b[1]>a[1]?b:a) : null,
    low: values.length ? values.reduce((a,b)=>b[1]<a[1]?b:a) : null };
}
export function simulate(f: Finance, scenario: Scenario): Plan {
  const plan = structuredClone(f.plan);
  function permanent(e: Entry, start: string, delta: number) {
    const adjusted = (n: number) => Math.max(0, Math.min(100_000_000_000,n+delta));
    if (start <= plan.start || start <= e.start) {
      e.amount=adjusted(e.amount);
      for (const m of Object.keys(e.changes)) if (m <= start) e.changes[m]=adjusted(e.changes[m]);
      if (e.principal !== undefined) e.principal=Math.min(e.principal,e.amount);
    } else {
      let value=e.amount;
      for (const m of Object.keys(e.changes).sort()) if(m<=start) value=e.changes[m];
      e.changes[start]=adjusted(value);
    }
  }
  for (const a of scenario.adjustments) {
    if (a.entryId) {
      const e=plan.entries.find(r=>r.id===a.entryId);
      if (!e) continue;
      // Explicit actions operate on the selected post at its payment frequency.
      if (a.action) {
        if (a.frequency!=="once" && !a.end) {
          const value=a.action==="remove"?0:a.monthly;
          const start=scenario.start;
          if (start<=plan.start || start<=e.start) {
            e.amount=value;
            if (e.principal!==undefined) e.principal=Math.min(e.principal,value);
          }
          e.changes=Object.fromEntries(Object.entries(e.changes).filter(([m])=>m<start));
          e.changes[start]=value;
          e.overrides=Object.fromEntries(Object.entries(e.overrides).filter(([m])=>m<start));
          e.omitted=e.omitted?.filter(m=>m<start);
          continue;
        }
        const last=a.frequency==="once"?scenario.start:a.end??shiftMonth(plan.start,11);
        const first=scenario.start < plan.start ? plan.start : scenario.start;
        for (let m=first; m<=last && m<=shiftMonth(plan.start,11); m=shiftMonth(m,1)) {
          if (!scheduled(e,m)) continue;
          if (a.action==="remove") e.omitted=[...new Set([...(e.omitted??[]),m])];
          else {
            e.omitted=e.omitted?.filter(x=>x!==m);
            e.overrides[m]=a.monthly;
          }
        }
        continue;
      }
      if (a.frequency !== "once" && !a.end && e.frequency !== "once") {
        permanent(e,scenario.start,a.monthly);
        continue;
      }
      const last=a.frequency==="once"?scenario.start:a.end??shiftMonth(plan.start,11);
      for (let m=scenario.start; m<=last && m<=shiftMonth(plan.start,11); m=shiftMonth(m,1)) {
        if (scheduled(e,m)) e.overrides[m]=Math.max(0,amountAt(e,m)+a.monthly);
      }
      continue;
    }
    if (a.monthly < 0 && a.frequency !== "once" && !a.end) {
      let left=-a.monthly;
      for (const e of plan.entries.filter(e=>e.kind===a.kind && e.frequency==="monthly" && e.start<=scenario.start)) {
        if (!left) break;
        const value=amountAt(e,scenario.start), take=Math.min(value,left);
        if (take) { permanent(e,scenario.start,-take); left-=take; }
      }
      continue;
    }
    if (a.monthly >= 0) {
      const e = entry(a.name,a.kind,a.monthly,scenario.start,a.frequency === "once" ? "once" : "monthly");
      if (a.end && e.frequency === "monthly") {
        for (let m=shiftMonth(a.end,1); m<=shiftMonth(plan.start,11); m=shiftMonth(m,1)) e.omitted=[...(e.omitted??[]),m];
      }
      plan.entries.push(e);
      continue;
    }
    // Reductions apply to monthly entries of the same kind. Preserve independent overrides.
    const last = a.frequency === "once" ? scenario.start : a.end ?? shiftMonth(plan.start,11);
    for (let m=scenario.start; m<=last && m<=shiftMonth(plan.start,11); m=shiftMonth(m,1)) {
      let left = -a.monthly;
      for (const e of plan.entries.filter(e=>e.kind===a.kind && e.frequency==="monthly")) {
        if (!left) break;
        const value=amountAt(e,m), take=Math.min(value,left);
        if (!take) continue;
        e.overrides[m]=value-take;
        left-=take;
      }
    }
  }
  return plan;
}
