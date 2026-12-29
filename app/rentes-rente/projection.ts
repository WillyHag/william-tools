// Beløp i kroner, satser i prosent. Måned 0 er før første innbetaling.
export type Plan = {
  start: number;
  monthly: number;
  rate: number;
  years: number;
  increase: number;
  fee: number;
  inflation: number;
  early: boolean;
  extras: { month: number; amount: number }[];
  pauses: { month: number; length: number }[];
};

export const initialPlan: Plan = {
  start: 100000,
  monthly: 5000,
  rate: 7,
  years: 30,
  increase: 0,
  fee: 0,
  inflation: 2,
  early: false,
  extras: [],
  pauses: [],
};

export const limits = {
  start: [0, 1e12],
  monthly: [0, 1e9],
  rate: [-99, 100],
  years: [1, 100, true],
  increase: [0, 50],
  fee: [0, 99],
  inflation: [0, 100],
  amount: [0, 1e12],
  month: [1, 1200, true],
  length: [1, 1200, true],
  delay: [0, 100, true],
  goal: [1, 1e12],
  more: [0, 1e9],
} as const;
export type Quantity = keyof typeof limits;
export function valid(key: Quantity, value: number) {
  const [min, max, whole] = limits[key];
  return Number.isFinite(value) && value >= min && value <= max && (!whole || Number.isInteger(value));
}

export type Point = {
  month: number;
  value: number;
  real: number;
  paid: number;
  net: number;
  fees: number;
  lost: number;
  yearPaid: number;
  yearNet: number;
  yearFees: number;
};
export type Projection = {
  plan: Plan;
  months: Point[];
  years: Point[];
  last: Point;
  crossover: Point | null;
  realRate: number;
  share: number | null;
};

function check(plan: Plan, delay: number) {
  const keys = ["start", "monthly", "rate", "years", "increase", "fee", "inflation"] as const;
  if (
    !keys.every((k) => valid(k, plan[k])) ||
    !valid("delay", delay) ||
    !plan.extras.every((e) => valid("month", e.month) && valid("amount", e.amount)) ||
    !plan.pauses.every((p) => valid("month", p.month) && valid("length", p.length))
  )
    throw new RangeError("Ugyldig spareplan");
}

// Ved venting er kapital og ekstrainnskudd kontanter til sparestart.
// Opptrapping, pauser og sluttdato følger alltid den opprinnelige kalenderen.
export function project(plan: Plan, delay = 0): Projection {
  check(plan, delay);
  const gain = Math.expm1(Math.log1p(plan.rate / 100) / 12);
  const charge = -Math.expm1(Math.log1p(-plan.fee / 100) / 12);
  const price = Math.log1p(plan.inflation / 100) / 12;
  const end = 12 * plan.years;
  const extra = new Float64Array(end + 1),
    paused = new Uint8Array(end + 1);
  for (const e of plan.extras) if (e.month <= end) extra[e.month] += e.amount;
  for (const p of plan.pauses) paused.fill(1, p.month, p.month + p.length);
  let value = plan.start,
    paid = plan.start,
    net = 0,
    fees = 0,
    lost = 0;
  let yearPaid = 0,
    yearNet = 0,
    yearFees = 0,
    crossover: Point | null = null;
  const months: Point[] = [
    { month: 0, value, paid, real: value, net, fees, lost, yearPaid, yearNet, yearFees },
  ];
  const years = [months[0]];
  for (let month = 1; month <= end; month++) {
    const waiting = month <= delay * 12;
    const regular =
      waiting || paused[month] ? 0 : plan.monthly * (1 + plan.increase / 100) ** Math.floor((month - 1) / 12);
    const deposit = regular + extra[month];
    if (plan.early) value += deposit;
    const growth = waiting ? 0 : value * gain;
    const fee = waiting ? 0 : (value + growth) * charge;
    // Uten gebyr ville også tidligere trekk og deres tapte vekst fått avkastning.
    if (!waiting) lost += (fees + lost) * gain;
    const delta = growth - fee;
    value += delta;
    if (!plan.early) value += deposit;
    paid += deposit;
    net += delta;
    fees += fee;
    yearPaid += deposit;
    yearNet += delta;
    yearFees += fee;
    const point = {
      month,
      value,
      paid,
      net,
      fees,
      lost,
      yearPaid,
      yearNet,
      yearFees,
      real: value / Math.exp(price * month),
    };
    months.push(point);
    if (month % 12 === 0) {
      years.push(point);
      if (!crossover && yearNet > yearPaid + 1e-12 * Math.max(1, yearPaid)) crossover = point;
      yearPaid = yearNet = yearFees = 0;
    }
  }
  const last = months[end];
  return {
    plan,
    months,
    years,
    last,
    crossover,
    share: value > 0 && net >= 0 ? (100 * net) / value : null,
    realRate: 100 * (((1 + plan.rate / 100) * (1 - plan.fee / 100)) / (1 + plan.inflation / 100) - 1),
  };
}

export function difference(a: Point, b: Point) {
  return {
    value: a.value - b.value,
    paid: a.paid - b.paid,
    net: a.net - b.net,
    fees: a.fees - b.fees,
    real: a.real - b.real,
  };
}

export const milestones = [100000, 500000, 1000000, 2500000, 5000000, 10000000];
const reached = (value: number, target: number) => value >= target - Number.EPSILON * 128 * target;
export function firstMonth(projection: Projection, target: number) {
  if (!valid("goal", target)) throw new RangeError("Ugyldig mål");
  return projection.months.find((p) => reached(p.value, target))?.month ?? null;
}

// Innskudd og vekst er lineære i første månedsbeløp, også ved opptrapping og pauser.
// Skille mellom første treff (saldoen kan falle igjen) og kravet på sluttdatoen.
export function solveGoal(plan: Plan, target: number) {
  const when = firstMonth(project({ ...plan, years: 100 }), target);
  const fixed = project({ ...plan, monthly: 0 }).last.value;
  const unit = project({ ...plan, start: 0, extras: [], monthly: 1 }).last.value;
  if (reached(fixed, target)) return { when, need: 0, overLimit: false };
  if (!unit) return { when, need: null, overLimit: false };
  const cents = ((target - fixed) * 100) / unit;
  const floor = Math.floor(cents);
  const need = (reached(fixed + (floor / 100) * unit, target) ? floor : Math.ceil(cents)) / 100;
  const overLimit = !valid("monthly", need);
  return { when, need: overLimit ? null : need, overLimit };
}

export function experiment(plan: Plan, choice: "delay" | "more" | "fees", amount: number, secondFee = 0) {
  if (choice === "more" && (!valid("more", amount) || !valid("monthly", plan.monthly + amount))) return null;
  const a =
    choice === "fees"
      ? project({ ...plan, fee: amount })
      : choice === "more"
        ? project({ ...plan, monthly: plan.monthly + amount })
        : project(plan);
  const b =
    choice === "fees" ? project({ ...plan, fee: secondFee }) : project(plan, choice === "delay" ? amount : 0);
  return { a, b, diff: difference(a.last, b.last) };
}
