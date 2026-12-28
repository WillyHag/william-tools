"use client";

import { useLayoutEffect, useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import {
  CATEGORIES, STORAGE_KEY, addKr, budgetTotals, exportBudget, formatKr, goalProgress,
  monthsToGoal, parseBudget, editKr, parseEditedKr, readBudget, saveBudget, scenarioTotals,
  type BudgetData, type Category, type Expense, type SavingsGoal, type Snapshot,
} from "./budget-core";

// ─── Types ────────────────────────────────────────────────────────────────────

type Tab = "dashboard" | "budsjett" | "mål" | "scenario";

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORY_COLORS: Record<Category, string> = {
  Bolig: "#203E32",
  Mat: "#895719",
  Transport: "#35695e",
  Underholdning: "#99482D",
  Helse: "#28546C",
  Klær: "#705174",
  Abonnementer: "#68562b",
  Annet: "#505454",
};

const amountHelp = "Bruk for eksempel 12 345,50 eller 12345.50. Maks to desimaler i nye beløp.";

const GOAL_ICONS = ["🏠", "🚗", "✈️", "💻", "💍", "🎓", "🏦", "⛵"];

const EMPTY: BudgetData = { monthlyIncome: 0, expenses: [], savingsGoals: [] };

const DEFAULT_DATA: BudgetData = {
  monthlyIncome: 52000,
  expenses: [
    { id: "1", name: "Husleie", amount: 14500, category: "Bolig", date: "2026-12-01", recurring: true },
    { id: "2", name: "Dagligvarer", amount: 4200, category: "Mat", date: "2026-12-05" },
    { id: "3", name: "Kollektivt", amount: 850, category: "Transport", date: "2026-12-02", recurring: true },
    { id: "4", name: "Netflix / Spotify", amount: 350, category: "Abonnementer", date: "2026-12-01", recurring: true },
    { id: "5", name: "Treningssenter", amount: 499, category: "Helse", date: "2026-12-01", recurring: true },
    { id: "6", name: "Restaurant", amount: 1800, category: "Mat", date: "2026-12-03" },
    { id: "7", name: "Klær", amount: 1200, category: "Klær", date: "2026-12-04" },
    { id: "8", name: "Kino / aktiviteter", amount: 600, category: "Underholdning", date: "2026-12-05" },
  ],
  savingsGoals: [
    { id: "g1", name: "Egenkapital bolig", target: 500000, saved: 187000, deadline: "2027-12-01", icon: "🏠" },
    { id: "g2", name: "Drømmeferie Japan", target: 35000, saved: 12400, deadline: "2027-10-01", icon: "✈️" },
    { id: "g3", name: "Ny laptop", target: 18000, saved: 5500, deadline: "2027-06-01", icon: "💻" },
  ],
};

// ─── Utility helpers ──────────────────────────────────────────────────────────

type Deletion = { kind: "expense" | "goal"; id: string; name: string };

function newId(items: { id: string }[]) {
  const base = crypto.randomUUID?.() ?? Date.now().toString(36);
  const ids = new Set(items.map(item => item.id));
  let id: string = base;
  for (let i = 1; ids.has(id); i++) id = base + "-" + i;
  return id;
}

function formatDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short", year: "numeric" }).format(new Date(year, month - 1, day));
}

function formatKrCompact(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(".", ",") + " M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + " k";
  return n.toFixed(0);
}

// ─── SVG Donut Chart ──────────────────────────────────────────────────────────

interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

function DonutChart({ slices, size = 200 }: { slices: DonutSlice[]; size?: number }) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.38;
  const ir = size * 0.24;
  const total = slices.reduce((s, x) => s + x.value, 0);
  const [hovered, setHovered] = useState<number | null>(null);

  if (total === 0) {
    return (
      <svg width={size} height={size}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#E8E6DE" strokeWidth={r - ir} />
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fill="#506151" fontSize={size * 0.07}>
          Ingen data
        </text>
      </svg>
    );
  }

  const paths = slices.map((slice, i) => {
    const frac = slice.value / total;
    const startAngle = -Math.PI / 2 + slices.slice(0, i).reduce((sum, previous) => sum + (previous.value / total) * 2 * Math.PI, 0);
    const endAngle = startAngle + frac * 2 * Math.PI;

    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const ix1 = cx + ir * Math.cos(endAngle);
    const iy1 = cy + ir * Math.sin(endAngle);
    const ix2 = cx + ir * Math.cos(startAngle);
    const iy2 = cy + ir * Math.sin(startAngle);
    const large = frac > 0.5 ? 1 : 0;

    const d = `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${ir} ${ir} 0 ${large} 0 ${ix2} ${iy2} Z`;
    const scale = hovered === i ? 1.04 : 1;
    const midAngle = startAngle + (endAngle - startAngle) / 2;
    const tx = Math.cos(midAngle) * (scale - 1) * ((r + ir) / 2);
    const ty = Math.sin(midAngle) * (scale - 1) * ((r + ir) / 2);

    return (
      <path
        key={i}
        d={d}
        fill={slice.color}
        opacity={hovered === null || hovered === i ? 1 : 0.55}
        style={{
          transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
          transformOrigin: `${cx}px ${cy}px`,
          transition: "all 0.2s ease",
          cursor: "pointer",
        }}
        onMouseEnter={() => setHovered(i)}
        onMouseLeave={() => setHovered(null)}
      />
    );
  });

  const hovSlice = hovered !== null ? slices[hovered] : null;

  return (
    <svg width={size} height={size} aria-hidden="true" style={{ overflow: "visible" }}>
      {paths}
      <circle cx={cx} cy={cy} r={ir - 2} fill="#FFFCF3" />
      {hovSlice ? (
        <>
          <text x={cx} y={cy - size * 0.045} textAnchor="middle" fill="#203E32" fontSize={size * 0.065} fontWeight="700">
            {formatKrCompact(hovSlice.value)}
          </text>
          <text x={cx} y={cy + size * 0.045} textAnchor="middle" fill="#506151" fontSize={size * 0.055}>
            {hovSlice.label}
          </text>
        </>
      ) : (
        <>
          <text x={cx} y={cy - size * 0.045} textAnchor="middle" fill="#203E32" fontSize={size * 0.07} fontWeight="800">
            {formatKrCompact(total)}
          </text>
          <text x={cx} y={cy + size * 0.048} textAnchor="middle" fill="#506151" fontSize={size * 0.055}>
            total
          </text>
        </>
      )}
    </svg>
  );
}

// ─── Modal ─────────────────────────────────────────────────────────────────────

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

function Modal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector("input")?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      // A deleted row also removes its trigger.
      queueMicrotask(() => {
        if (document.activeElement === document.body) {
          document.querySelector<HTMLElement>('.budget-bar [aria-selected="true"]')?.focus();
        }
      });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="budget-dialog"
      aria-labelledby="budget-modal-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      onKeyDown={event => {
        if (event.key !== "Tab") return;
        const controls = event.currentTarget.querySelectorAll<HTMLElement>("button:enabled, input:enabled, select:enabled");
        const first = controls[0], last = controls[controls.length - 1];
        if (document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}
    >
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 id="budget-modal-title" className="subhead">{title}</h2>
          <button onClick={onClose} aria-label="Lukk dialog" className="size-11 text-xl hover:text-rust">×</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// ─── Expense Form ─────────────────────────────────────────────────────────────

interface ExpenseFormProps {
  initial?: Expense;
  onSave: (e: Expense) => void;
  onClose: () => void;
}

function ExpenseForm({ initial, onSave, onClose }: ExpenseFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [amount, setAmount] = useState(initial ? editKr(initial.amount) : "");
  const [category, setCategory] = useState<Category>(initial?.category ?? "Annet");
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10));
  const [recurring, setRecurring] = useState(initial?.recurring ?? false);
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const amt = parseEditedKr(amount, initial?.amount);
    if (!name.trim() || amt === null || (amt === 0 && initial?.amount !== 0)) {
      setError("Fyll inn et navn og et beløp større enn 0. " + amountHelp);
      return;
    }
    onSave({
      ...initial,
      id: initial?.id ?? "",
      name: name === initial?.name ? name : name.trim(),
      amount: amt,
      category,
      date,
      ...(initial && initial.recurring === undefined && !recurring ? {} : { recurring }),
    });
    onClose();
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="expense-name" className="mb-1.5 block text-sm font-medium text-muted">Navn</label>
        <input
          id="expense-name"
          className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink placeholder-muted transition focus:border-ink focus:ring-2 focus:ring-ink/20"
          placeholder="f.eks. Husleie"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="expense-amount" className="mb-1.5 block text-sm font-medium text-muted">Beløp per måned (kr)</label>
        <input
          id="expense-amount"
          className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink placeholder-muted transition focus:border-ink focus:ring-2 focus:ring-ink/20"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          type="text"
          inputMode="decimal"
        />
      </div>
      <div>
        <label htmlFor="expense-category" className="mb-1.5 block text-sm font-medium text-muted">Kategori</label>
        <select
          id="expense-category"
          className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink transition focus:border-ink focus:ring-2 focus:ring-ink/20"
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-md border border-rule bg-sage px-4 py-3">
        <input
          type="checkbox"
          checked={recurring}
          onChange={(e) => setRecurring(e.target.checked)}
          className="mt-1 h-4 w-4 accent-ink"
        />
        <span>
          <span className="block text-sm font-medium text-ink">Fast utgift hver måned</span>
          <span className="mt-0.5 block text-xs leading-5 text-muted">For eksempel husleie eller abonnement.</span>
        </span>
      </label>
      <div>
        <label htmlFor="expense-date" className="mb-1.5 block text-sm font-medium text-muted">Dato (merknad)</label>
        <input
          id="expense-date"
          className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink transition focus:border-ink focus:ring-2 focus:ring-ink/20"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      {error && <p role="alert" className="text-sm text-rust">{error}</p>}
      <div className="flex gap-3 pt-2">
        <button
          onClick={onClose}
          className="flex-1 rounded-md border border-rule py-3 text-sm font-semibold text-muted transition hover:bg-panel hover:text-ink"
        >
          Avbryt
        </button>
        <button
          onClick={handleSubmit}
          className="flex-1 rounded-md bg-ink py-3 text-sm font-semibold text-paper transition hover:bg-rust"
        >
          {initial ? "Lagre endringer" : "Legg til"}
        </button>
      </div>
    </div>
  );
}

// ─── Goal Form ────────────────────────────────────────────────────────────────

interface GoalFormProps {
  initial?: SavingsGoal;
  onSave: (g: SavingsGoal) => void;
  onClose: () => void;
}

function GoalForm({ initial, onSave, onClose }: GoalFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [target, setTarget] = useState(initial ? editKr(initial.target) : "");
  const [saved, setSaved] = useState(initial ? editKr(initial.saved) : "0");
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "🏦");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const t = parseEditedKr(target, initial?.target);
    const s = parseEditedKr(saved, initial?.saved);
    if (!name.trim() || t === null || t <= 0 || s === null) {
      setError("Fyll inn et navn, et mål over 0 og et gyldig beløp spart. " + amountHelp);
      return;
    }
    onSave({
      ...initial,
      id: initial?.id ?? "",
      name: name === initial?.name ? name : name.trim(),
      target: t,
      saved: s,
      deadline,
      icon,
    });
    onClose();
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="goal-name" className="mb-1.5 block text-sm font-medium text-muted">Mål</label>
        <input
          id="goal-name"
          className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink placeholder-muted transition focus:border-ink focus:ring-2 focus:ring-ink/20"
          placeholder="f.eks. Egenkapital bolig"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="goal-target" className="mb-1.5 block text-sm font-medium text-muted">Målbeløp (kr)</label>
          <input
            id="goal-target"
            className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink placeholder-muted transition focus:border-ink focus:ring-2 focus:ring-ink/20"
            placeholder="500000"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            inputMode="decimal"
          />
        </div>
        <div>
          <label htmlFor="goal-saved" className="mb-1.5 block text-sm font-medium text-muted">Spart hittil (kr)</label>
          <input
            id="goal-saved"
            className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink placeholder-muted transition focus:border-ink focus:ring-2 focus:ring-ink/20"
            placeholder="0"
            value={saved}
            onChange={(e) => setSaved(e.target.value)}
            inputMode="decimal"
          />
        </div>
      </div>
      <div>
        <label htmlFor="goal-deadline" className="mb-1.5 block text-sm font-medium text-muted">Frist</label>
        <input
          id="goal-deadline"
          className="w-full rounded-md border border-rule bg-panel px-4 py-3 text-ink transition focus:border-ink focus:ring-2 focus:ring-ink/20"
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
        />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-muted">Ikon</label>
        <div className="flex flex-wrap gap-2">
          {GOAL_ICONS.map((ic) => (
            <button
              key={ic}
              onClick={() => setIcon(ic)}
              aria-label={`Velg ikon ${ic}`}
              aria-pressed={icon === ic}
              className={`flex h-10 w-10 items-center justify-center rounded-md text-xl transition ${
                icon === ic
                  ? "bg-ink ring-2 ring-ink"
                  : "bg-panel hover:bg-sage"
              }`}
            >
              {ic}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-rust">{error}</p>}
      <div className="flex gap-3 pt-2">
        <button
          onClick={onClose}
          className="flex-1 rounded-md border border-rule py-3 text-sm font-semibold text-muted transition hover:bg-panel hover:text-ink"
        >
          Avbryt
        </button>
        <button
          onClick={handleSubmit}
          className="flex-1 rounded-md bg-ink py-3 text-sm font-semibold text-paper transition hover:bg-rust"
        >
          {initial ? "Lagre endringer" : "Opprett mål"}
        </button>
      </div>
    </div>
  );
}

// ─── Insights ─────────────────────────────────────────────────────────────────

function generateInsights(data: BudgetData, today: string | null): { icon: string; text: string; type: "good" | "warn" | "info" }[] {
  const { expenses: totalExp, balance: savings } = budgetTotals(data);
  const savingsRate = data.monthlyIncome > 0 ? (savings / data.monthlyIncome) * 100 : 0;
  const insights: { icon: string; text: string; type: "good" | "warn" | "info" }[] = [];

  // Show the calculation without presenting a general savings target as a rule.
  if (data.monthlyIncome <= 0) {
    insights.push({ icon: "ℹ️", text: savings < 0
      ? `Med registrert inntekt er det et månedlig underskudd på ${formatKr(Math.abs(savings))}. Spareraten kan ikke beregnes uten inntekt.`
      : "Legg inn månedsinntekten din for å beregne spareraten.", type: "info" });
  } else if (savings < 0) {
    insights.push({ icon: "↗", text: `De registrerte utgiftene er ${formatKr(Math.abs(savings))} høyere enn inntekten per måned.`, type: "warn" });
  } else {
    insights.push({ icon: savingsRate >= 20 ? "🎯" : "📈", text: `Med de registrerte postene er spareraten ${savingsRate.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%.`, type: savingsRate >= 20 ? "good" : "info" });
  }

  // Biggest category
  const byCat: Partial<Record<Category, number>> = {};
  data.expenses.forEach((e) => { byCat[e.category] = addKr(byCat[e.category] ?? 0, e.amount); });
  const sortedCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (sortedCats.length > 0) {
    const [topCat, topAmt] = sortedCats[0];
    const pct = totalExp > 0 ? ((topAmt / totalExp) * 100).toFixed(0) : "0";
    insights.push({ icon: "📊", text: `${topCat} er din største utgiftspost (${pct}% av totalen, ${formatKr(topAmt)}/mnd).`, type: "info" });
  }

  const recurringTotal = data.expenses.filter((expense) => expense.recurring).reduce((sum, expense) => addKr(sum, expense.amount), 0);
  if (recurringTotal > 0) {
    const recurringShare = totalExp > 0 ? Math.round((recurringTotal / totalExp) * 100) : 0;
    insights.push({ icon: "↻", text: `Faste poster er ${formatKr(recurringTotal)} per måned (${recurringShare}% av registrerte utgifter).`, type: "info" });
  }

  // Housing ratio
  const housingAmt = byCat["Bolig"] ?? 0;
  const housingRatio = data.monthlyIncome > 0 ? housingAmt / data.monthlyIncome : 0;
  if (housingAmt > 0 && data.monthlyIncome > 0) {
    insights.push({ icon: "🏠", text: `Boligpostene utgjør ${(housingRatio * 100).toFixed(0)}% av den registrerte månedsinntekten.`, type: "info" });
  }

  // Goals progress
  const closeGoal = today ? data.savingsGoals.find((g) => {
    const progress = goalProgress(g, today);
    return !progress.complete && progress.daysLeft !== null && progress.daysLeft >= 0 &&
      progress.daysLeft < 180 && progress.percent < 80;
  }) : undefined;
  if (closeGoal && today) {
    const progress = goalProgress(closeGoal, today);
    if (progress.monthlyNeeded !== null) {
      insights.push({ icon: "⏳", text: `«${closeGoal.name}» mangler ${formatKr(progress.remaining)}. Du trenger omtrent ${formatKr(progress.monthlyNeeded)}/mnd for å nå fristen.`, type: "warn" });
    }
  }

  // Entertainment
  const entAmt = byCat["Underholdning"] ?? 0;
  if (data.monthlyIncome > 0 && entAmt > data.monthlyIncome * 0.1) {
    insights.push({ icon: "🎬", text: `Underholdning er registrert til ${formatKr(entAmt)}/mnd (${(entAmt / data.monthlyIncome * 100).toFixed(0)}% av inntekten).`, type: "info" });
  }

  if (savings > 0) {
    insights.push({ icon: "💡", text: `Med ${formatKr(savings)} i månedlig overskudd kan du bygge ${formatKr(savings * 12)} i sparing per år.`, type: "info" });
  }

  return insights.slice(0, 5);
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}

function StatCard({ label, value, sub, color }: StatCardProps) {
  return (
    <div>
      <span>{label}</span>
      <strong style={{ color }}>{value}</strong>
      <span>{sub}</span>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;
function subscribeDay(callback: () => void) {
  const timer = window.setInterval(callback, 60_000);
  window.addEventListener("focus", callback);
  return () => { window.clearInterval(timer); window.removeEventListener("focus", callback); };
}
const clientDay = () => {
  const date = new Date();
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
};
const serverDay = () => null;

export default function BudgetPage() {
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  return <BudgetPlanner key={String(hydrated)} hydrated={hydrated} />;
}

function BudgetPlanner({ hydrated }: { hydrated: boolean }) {
  const [initialSnapshot] = useState<Snapshot>(() => hydrated
    ? readBudget(() => window.localStorage) : { kind: "unavailable" });
  const [tab, setTab] = useState<Tab>("dashboard");
  const [data, setData] = useState<BudgetData>(() => initialSnapshot.kind === "valid" ? initialSnapshot.data : EMPTY);
  const [firstVisit, setFirstVisit] = useState(initialSnapshot.kind === "empty");
  const [example, setExample] = useState(false);
  const loaded = hydrated;
  const currentTime = useSyncExternalStore(subscribeDay, clientDay, serverDay);

  // Modals
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Deletion | null>(null);

  // Scenario sliders
  const [scenarioSalary, setScenarioSalary] = useState(0);
  const [scenarioExtra, setScenarioExtra] = useState(0);
  const [scenarioCutPct, setScenarioCutPct] = useState(0);

  // Income edit
  const [editingIncome, setEditingIncome] = useState(false);
  const [incomeError, setIncomeError] = useState(false);
  const [backupNotice, setBackupNotice] = useState("");
  const [incomeInput, setIncomeInput] = useState("");

  // Filter / sort for expense list
  const [filterCat, setFilterCat] = useState<Category | "Alle">("Alle");
  const [sortBy, setSortBy] = useState<"amount" | "date" | "name">("amount");

  // Storage is read once after mounting. Never write on initial load.
  const dataRef = useRef(data);
  const snapshotRef = useRef<Snapshot>(initialSnapshot);
  const blockedRef = useRef(initialSnapshot.kind === "invalid" || initialSnapshot.kind === "unavailable");
  const [storageBlocked, setStorageBlocked] = useState(initialSnapshot.kind === "invalid" || initialSnapshot.kind === "unavailable");
  const [storageWarning, setStorageWarning] = useState(() =>
    !hydrated ? "" : initialSnapshot.kind === "invalid"
      ? "Det lagrede budsjettet kunne ikke leses. Det er bevart i nettleseren. Automatisk lagring er stanset."
      : initialSnapshot.kind === "unavailable"
        ? "Nettleserlagringen er utilgjengelig. Endringer lagres foreløpig bare i denne fanen." : "");
  const importRef = useRef<HTMLInputElement>(null);
  const accessStorage = () => window.localStorage;

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      blockedRef.current = true;
      setStorageBlocked(true);
      setStorageWarning("Budsjettet i nettleseren er endret i en annen fane. Automatisk lagring er stanset. Last inn lagret budsjett eller bruk sikkerhetskopi.");
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const updateBudget = useCallback((update: (previous: BudgetData) => BudgetData) => {
    setFirstVisit(false);
    const next = update(dataRef.current);
    dataRef.current = next;
    setData(next);
    if (blockedRef.current) return;
    const result = saveBudget(() => window.localStorage, snapshotRef.current, next);
    if (result.kind === "saved") {
      snapshotRef.current = result.snapshot;
      setStorageWarning("");
    } else {
      blockedRef.current = true;
      setStorageBlocked(true);
      setStorageWarning(result.kind === "conflict"
        ? "Det lagrede budsjettet er endret eller kan ikke erstattes automatisk. Endringene finnes bare i denne fanen."
        : "Kunne ikke lagre budsjettet i nettleseren. Endringene finnes bare i denne fanen. Eksporter en sikkerhetskopi før du lukker den.");
    }
  }, []);

  // An editor opened before a restore must never write to a replacement record.
  function closeEditors() {
    setFirstVisit(false);
    setExample(false);
    setEditingIncome(false);
    setEditingGoal(null);
    setEditingExpense(null);
    setShowAddGoal(false);
    setShowAddExpense(false);
    setDeleteConfirm(null);
    setFilterCat("Alle");
  }

  const loadStored = () => {
    const snapshot = readBudget(accessStorage);
    if (snapshot.kind !== "valid") {
      setStorageWarning(snapshot.kind === "invalid"
        ? "Det lagrede budsjettet er ugyldig. Du kan eksportere rådata eller importere en gyldig sikkerhetskopi."
        : snapshot.kind === "empty" ? "Det finnes ikke noe lagret budsjett i nettleseren."
        : "Nettleserlagringen er fortsatt utilgjengelig.");
      return;
    }
    if (!window.confirm("Vil du erstatte innholdet i denne fanen med budsjettet som er lagret i nettleseren?")) return;
    closeEditors();
    snapshotRef.current = snapshot;
    blockedRef.current = false;
    setStorageBlocked(false);
    dataRef.current = snapshot.data;
    setData(snapshot.data);
    setStorageWarning("");
  };

  function startBudget(withExample: boolean) {
    if (snapshotRef.current.kind !== "empty" || blockedRef.current) return;
    closeEditors();
    if (withExample) {
      setExample(true);
      dataRef.current = DEFAULT_DATA;
      setData(DEFAULT_DATA);
    } else {
      updateBudget(() => EMPTY);
    }
  }

  const retrySave = () => {
    const current = readBudget(accessStorage);
    const previous = snapshotRef.current;
    const unchanged = current.kind !== "unavailable" && previous.kind !== "unavailable" && current.raw === previous.raw;
    const emptyAfterUnavailable = previous.kind === "unavailable" && current.kind === "empty";
    if (!((unchanged && (current.kind === "valid" || current.kind === "empty")) || emptyAfterUnavailable)) {
      setStorageWarning("Lagret innhold kan være endret eller ugyldig. Last inn lagret budsjett eller importer en sikkerhetskopi før du erstatter det.");
      return;
    }
    const result = saveBudget(accessStorage, current, dataRef.current);
    if (result.kind === "saved") {
      snapshotRef.current = result.snapshot;
      setFirstVisit(false);
      blockedRef.current = false;
      setStorageBlocked(false);
      setStorageWarning("");
    } else {
      setStorageWarning("Kunne fortsatt ikke lagre. Eksporter en sikkerhetskopi før du lukker fanen.");
    }
  };

  const downloadJson = (text: string, name: string) => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setBackupNotice("Nedlastingen av " + name + " er startet.");
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const replaceBudget = (next: BudgetData, confirmation: string) => {
    const current = readBudget(accessStorage);
    if (current.kind === "unavailable") {
      setStorageWarning("Kan ikke erstatte lagret budsjett mens nettleserlagringen er utilgjengelig.");
      return;
    }
    const previous = snapshotRef.current;
    const changed = previous.kind === "unavailable" || current.raw !== previous.raw;
    if (!window.confirm((changed ? "Lagringen er endret siden du åpnet siden. " : "") + confirmation)) return;
    const result = saveBudget(accessStorage, current, next, true);
    if (result.kind !== "saved") {
      setStorageWarning("Kunne ikke erstatte budsjettet. Eksisterende data er bevart. Prøv igjen eller eksporter en sikkerhetskopi.");
      return;
    }
    snapshotRef.current = result.snapshot;
    blockedRef.current = false;
    setStorageBlocked(false);
    closeEditors();
    dataRef.current = next;
    setData(next);
    setStorageWarning("");
    setBackupNotice("Budsjettet er erstattet og lagret i denne nettleseren.");
  };

  const importBackup = async (file: File) => {
    setBackupNotice("");
    try {
      const next = parseBudget(await file.text());
      if (!next) {
        setStorageWarning("Filen har ugyldig JSON, gjentatte nøkler, tall med presisjonstap eller ugyldig budsjettstruktur. Ingen data ble erstattet.");
        return;
      }
      replaceBudget(next, "Vil du erstatte både budsjettet i denne fanen og eventuelle lagrede data med den importerte sikkerhetskopien?");
    } catch {
      setStorageWarning("Kunne ikke lese sikkerhetskopien. Ingen data ble erstattet.");
    }
  };

  // ── Derived values ────────────────────────────────────────────────────────
  const { expenses: totalExpenses, balance: savings, savingsRate } = budgetTotals(data);

  const byCat: Partial<Record<Category, number>> = {};
  data.expenses.forEach((e) => { byCat[e.category] = addKr(byCat[e.category] ?? 0, e.amount); });
  const donutSlices: DonutSlice[] = Object.entries(byCat).map(([cat, val]) => ({
    label: cat,
    value: val,
    color: CATEGORY_COLORS[cat as Category],
  })).sort((a, b) => b.value - a.value);

  const today = currentTime === null ? null : `${Math.floor(currentTime / 10000)}-${String(Math.floor(currentTime / 100) % 100).padStart(2, "0")}-${String(currentTime % 100).padStart(2, "0")}`;
  const insights = generateInsights(data, today);

  // Scenario
  const {
    income: scenIncome, expenses: scenExpenses, balance: scenSavings,
    annualBalance: scenSavingsYear, currentAnnualBalance: currentSavingsYear,
    annualDifference: scenDiff,
  } = scenarioTotals(data, scenarioSalary, scenarioExtra, scenarioCutPct);

  // Filtered / sorted expenses
  const visibleExpenses = data.expenses
    .filter((e) => filterCat === "Alle" || e.category === filterCat)
    .sort((a, b) => {
      if (sortBy === "amount") return b.amount - a.amount;
      if (sortBy === "date") return new Date(b.date).getTime() - new Date(a.date).getTime();
      return a.name.localeCompare(b.name);
    });

  // ── Handlers ──────────────────────────────────────────────────────────────

  const addExpense = useCallback((e: Expense) => {
    updateBudget((d) => ({ ...d, expenses: [...d.expenses, { ...e, id: newId(d.expenses) }] }));
  }, [updateBudget]);

  const updateExpense = useCallback((e: Expense) => {
    updateBudget((d) => ({ ...d, expenses: d.expenses.map((x) => x.id === e.id ? e : x) }));
  }, [updateBudget]);

  const deleteExpense = useCallback((id: string) => {
    updateBudget((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }));
    setDeleteConfirm(null);
  }, [updateBudget]);

  const addGoal = useCallback((g: SavingsGoal) => {
    updateBudget((d) => ({ ...d, savingsGoals: [...d.savingsGoals, { ...g, id: newId(d.savingsGoals) }] }));
  }, [updateBudget]);

  const updateGoal = useCallback((g: SavingsGoal) => {
    updateBudget((d) => ({ ...d, savingsGoals: d.savingsGoals.map((x) => x.id === g.id ? g : x) }));
  }, [updateBudget]);

  const deleteGoal = useCallback((id: string) => {
    updateBudget((d) => ({ ...d, savingsGoals: d.savingsGoals.filter((g) => g.id !== id) }));
    setDeleteConfirm(null);
  }, [updateBudget]);

  const saveIncome = () => {
    const v = parseEditedKr(incomeInput, data.monthlyIncome);
    if (v === null) { setIncomeError(true); return; }
    updateBudget((d) => ({ ...d, monthlyIncome: v }));
    setEditingIncome(false);
  };

  // ── Tabs ──────────────────────────────────────────────────────────────────

  const TABS: { id: Tab; label: string }[] = [
    { id: "dashboard", label: "Oversikt" },
    { id: "budsjett", label: "Budsjett" },
    { id: "mål", label: "Mål" },
    { id: "scenario", label: "Scenario" },
  ];

  // ── Render ────────────────────────────────────────────────────────────────

  if (!loaded) {
    return (
      <div role="status" className="min-h-screen py-12">
        <div className="text-muted">Henter budsjettet …</div>
      </div>
    );
  }

  return (
    <div className="planner">
      <header className="budget-bar">
          {/* Income display/edit */}
          <div className="flex items-center gap-3">
            {editingIncome ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="w-36 rounded-md border border-ink bg-panel px-3 py-1.5 text-sm text-ink"
                  value={incomeInput}
                  aria-invalid={incomeError}
                  onChange={(e) => { setIncomeError(false); setIncomeInput(e.target.value); }}
                  onKeyDown={(e) => { if (e.key === "Enter") saveIncome(); if (e.key === "Escape") setEditingIncome(false); }}
                  autoFocus
                  aria-label="Månedsinntekt" inputMode="decimal" placeholder="Månedsinntekt"
                />
                <button onClick={saveIncome} className="rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-paper hover:bg-rust">OK</button>
                <button onClick={() => setEditingIncome(false)} className="text-sm underline">Avbryt</button>
                {incomeError && <p className="w-full text-sm text-rust" role="alert">Skriv et gyldig beløp i kroner, minst 0. {amountHelp}</p>}
              </div>
            ) : (
              <button
                onClick={() => { setIncomeError(false); setIncomeInput(editKr(data.monthlyIncome)); setEditingIncome(true); }}
                className="group flex items-center gap-2 rounded-md border border-rule bg-panel px-4 py-2 transition hover:border-ink/40"
              >
                <span className="text-xs text-muted">Inntekt</span>
                <span className="text-sm font-bold text-ink">{formatKr(data.monthlyIncome)}</span>
                <span className="text-xs text-muted transition group-hover:text-muted">Endre</span>
              </button>
            )}
          </div>

        <div role="tablist" aria-label="Budsjettverktøy">
          {TABS.map((t, index) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              role="tab"
              id={`tab-${t.id}`}
              aria-controls="budget-panel"
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              onKeyDown={event => {
                const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: TABS.length - 1 }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                const id = TABS[(next + TABS.length) % TABS.length].id;
                setTab(id);
                document.getElementById(`tab-${id}`)?.focus();
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div role="tabpanel" id="budget-panel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
        <aside className="backups" aria-label="Om tallene og lagringen">
          <p>{example ? "Eksempelbudsjett. Endringer i eksemplet lagres i nettleseren." : "Budsjettet lagres bare i denne nettleseren."}</p>
          {firstVisit && !storageBlocked && <div className="flex flex-wrap gap-x-4">
            <button onClick={() => startBudget(false)}>Start tomt</button>
            <button onClick={() => startBudget(true)}>Prøv eksempel</button>
          </div>}
          {example && !storageBlocked && <button className="underline" onClick={() => replaceBudget(EMPTY, "Vil du fjerne eksemplet og eventuelle egne endringer og starte med et tomt budsjett?")}>Start tomt</button>}
          <div className="flex flex-wrap gap-x-4">
            <button onClick={() => downloadJson(exportBudget(dataRef.current), "budsjett.json")} className="rounded-md border border-ink/40 px-3 py-2 font-medium text-[#344432]">Eksporter budsjett (JSON)</button>
            <button onClick={() => importRef.current?.click()} className="rounded-md border border-ink/40 px-3 py-2 font-medium text-[#344432]">Importer sikkerhetskopi</button>
            <input ref={importRef} type="file" accept=".json,application/json" className="hidden" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importBackup(file);
            }} />
          </div>
          {backupNotice && !storageWarning && (
            <div role="status" className="flex w-full items-center justify-between gap-2 bg-sage px-3 text-ink">
              {backupNotice}
              <button aria-label="Lukk melding" className="w-10 text-xl" onClick={() => setBackupNotice("")}>×</button>
            </div>
          )}
          {storageWarning && (
            <div role="alert" className="mt-3 rounded-md border border-rust/35 bg-rust/10 p-3 text-[#792E23]">
              <p>{storageWarning}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {storageBlocked && <>
                  <button onClick={retrySave} className="rounded-md border border-current px-3 py-1.5">Prøv å lagre igjen</button>
                  <button onClick={loadStored} className="rounded-md border border-current px-3 py-1.5">Last inn lagret budsjett</button>
                </>}
                {storageBlocked && (
                  <>
                    <button onClick={() => {
                      const snapshot = readBudget(accessStorage);
                      if (snapshot.kind === "valid" || snapshot.kind === "invalid") {
                        downloadJson(snapshot.raw, "budsjett-original.txt");
                      } else {
                        setStorageWarning("Det finnes ingen tilgjengelige rådata å eksportere.");
                      }
                    }} className="rounded-md border border-current px-3 py-1.5">Eksporter lagrede rådata</button>
                    <button onClick={() => replaceBudget(
                      EMPTY,
                      "Vil du erstatte både budsjettet i denne fanen og alle lagrede data med et tomt budsjett? Dette kan ikke angres."
                    )} className="rounded-md border border-current px-3 py-1.5">Start med tomt budsjett</button>
                  </>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* ═══════════════════════════════ DASHBOARD ═══════════════════════════════ */}
        {tab === "dashboard" && (
          <div className="space-y-5">

            {/* Stat cards */}
            <div className="totals">
              <StatCard
                label="Inntekt"
                value={formatKr(data.monthlyIncome)}
                sub="per måned"
                color="#203E32"
              />
              <StatCard
                label="Utgifter"
                value={formatKr(totalExpenses)}
                sub={`${data.expenses.length} månedsbeløp`}
                color="#984029"
              />
              <StatCard
                label={savings < 0 ? "Underskudd" : "Overskudd"}
                value={formatKr(savings)}
                sub="denne måneden"
                color={savings >= 0 ? "#203E32" : "#984029"}
              />
              <StatCard
                label="Sparerate"
                value={savingsRate !== null ? `${savingsRate.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : "—"}
                sub="av registrert inntekt"
                color={savingsRate === null || savingsRate >= 0 ? "#203E32" : "#984029"}
              />
            </div>

            {/* Chart + legend */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <div className="flex flex-col items-center justify-center rounded-md border border-rule bg-panel p-6 lg:col-span-2">
                <h2 className="mb-4 text-sm font-semibold tracking-wide text-muted">
                  Fordeling
                </h2>
                <DonutChart slices={donutSlices} size={200} />
              </div>
              <div className="rounded-md border border-rule bg-panel p-6 lg:col-span-3">
                <h2 className="mb-4 text-sm font-semibold tracking-wide text-muted">Per kategori</h2>
                <div className="space-y-3">
                  {!donutSlices.length && <p className="text-sm text-muted">Legg til utgifter under «Budsjett» for å se fordelingen her.</p>}
                  {donutSlices.map((s) => (
                    <div key={s.label}>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                          <span className="text-ink">{s.label}</span>
                        </div>
                        <div className="ml-auto flex items-center gap-2">
                          <span className="text-xs text-muted">
                            {totalExpenses > 0 ? ((s.value / totalExpenses) * 100).toFixed(0) : 0}%
                          </span>
                          <span className="min-w-18 text-right font-semibold text-ink">
                            {formatKr(s.value)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-sage">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${totalExpenses > 0 ? (s.value / totalExpenses) * 100 : 0}%`,
                            background: s.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
            <aside className="rounded-md border border-rule bg-panel p-5" aria-labelledby="savings-rate-note">
              <h2 id="savings-rate-note" className="text-sm font-semibold text-ink">Sparerate som referanse</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
                Spareraten viser inntekten minus postene du har lagt inn, delt på månedsinntekten. Den er en enkel oversikt, ikke en anbefaling.
              </p>
            </aside>
          <div className="rounded-md border border-rule bg-panel p-6">
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted">Slik leser du oversikten</h2>
            <p className="text-sm leading-6 text-muted">Alle postene summeres som månedsbeløp. Marker faste kostnader som gjentas hver måned. Datoen er kun en merknad på posten. Oversikten viser ingen bankbevegelser.</p>
          </div>
            </div>

            {/* Insights */}
            <div className="rounded-md border border-rule bg-panel p-6">
              <h2 className="mb-4 text-sm font-semibold tracking-wide text-muted">
                Om budsjettet ditt
              </h2>
              <div className="space-y-3">
                {insights.map((ins, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-3 rounded-md p-3.5 text-sm ${
                      ins.type === "good"
                        ? "border border-ink/20 bg-sage text-ink"
                        : ins.type === "warn"
                        ? "border border-[#895719]/25 bg-[#895719]/10 text-rust"
                        : "border border-ink/20 bg-sage text-ink"
                    }`}
                  >
                    <span aria-hidden="true">—</span>
                    <p className="leading-relaxed">{ins.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════ BUDSJETT ════════════════════════════════ */}
        {tab === "budsjett" && (
          <div className="space-y-6">

            {/* Toolbar */}
            <div className="expense-toolbar flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="rounded-md border border-rule bg-panel px-3 py-2 text-sm text-ink transition focus:border-ink"
                  aria-label="Filtrer etter kategori" value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value as Category | "Alle")}
                >
                  <option value="Alle">Alle kategorier</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select
                  className="rounded-md border border-rule bg-panel px-3 py-2 text-sm text-ink transition focus:border-ink"
                  aria-label="Sorter utgifter" value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "amount" | "date" | "name")}
                >
                  <option value="amount">Størst beløp</option>
                  <option value="date">Nyeste dato</option>
                  <option value="name">Navn A–Å</option>
                </select>
              </div>
              <button
                onClick={() => setShowAddExpense(true)}
                className="flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-rust"
              >
                <span className="text-base leading-none">+</span> Legg til
              </button>
            </div>

            {/* Summary bar */}
            <div className="expense-summary grid grid-cols-3 gap-3">
              {[
                { label: "Totalt", value: formatKr(totalExpenses), color: "text-ink" },
                { label: "Viser", value: `${visibleExpenses.length} poster`, color: "text-muted" },
                { label: "Synlig sum", value: formatKr(visibleExpenses.reduce((s, e) => addKr(s, e.amount), 0)), color: "text-ink" },
              ].map((x) => (
                <div key={x.label} className="rounded-md border border-rule bg-panel px-4 py-3 text-center">
                  <div className="text-xs text-muted">{x.label}</div>
                  <div className={`mt-0.5 text-sm font-bold ${x.color}`}>{x.value}</div>
                </div>
              ))}
            </div>

            {/* Expense list */}
            <div className="space-y-2">
              {visibleExpenses.length === 0 && (
                <div className="py-16 text-center text-muted">
                  {data.expenses.length ? "Ingen utgifter i denne kategorien. Velg en annen kategori." : "Velg «Legg til» for å registrere din første utgift."}
                </div>
              )}
              {visibleExpenses.map((e) => (
                <div
                  key={e.id}
                  className="expense-row group flex items-center gap-4 rounded-md border border-rule bg-panel px-4 py-3.5 transition hover:border-ink/40 hover:bg-sage"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-xs font-bold text-paper"
                    style={{ background: CATEGORY_COLORS[e.category] + "33", color: "var(--ink)" }}
                  >
                    {e.category.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="expense-name font-medium text-ink">{e.name}</div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span
                        className="rounded-full px-1.5 py-0.5 text-xs font-medium"
                        style={{ background: CATEGORY_COLORS[e.category] + "22", color: "var(--ink)" }}
                      >
                        {e.category}
                      </span>
                      <span>{formatDate(e.date)}</span>
                      {e.recurring && <span className="rounded-full bg-sage px-1.5 py-0.5 text-ink">Fast hver måned</span>}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-ink">{formatKr(e.amount)}</div>
                    <div className="text-xs text-muted">
                      {totalExpenses > 0 ? ((e.amount / totalExpenses) * 100).toLocaleString("nb-NO", { maximumFractionDigits: 1 }) : 0}%
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => setEditingExpense(e)}
                      className="rounded-md p-2 text-muted transition hover:bg-sage hover:text-ink"
                      title="Rediger"
                      aria-label={`Rediger ${e.name}`}
                    >
                      ✎
                    </button>
                    <button
                      onClick={() => setDeleteConfirm({ kind: "expense", id: e.id, name: e.name })}
                      className="rounded-md p-2 text-muted transition hover:bg-rust/10 hover:text-rust"
                      title="Slett"
                      aria-label={`Slett ${e.name}`}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ════════════════════════════════ MÅL ════════════════════════════════════ */}
        {tab === "mål" && (
          <div className="space-y-6">

            <div className="flex flex-wrap gap-3 items-center justify-between">
              <div>
                <h2 className="subhead">Sparemål</h2>
                <p className="mt-0.5 text-sm text-muted">
                  {data.savingsGoals.length} aktive mål · Totalt spart{" "}
                  {formatKr(data.savingsGoals.reduce((s, g) => addKr(s, g.saved), 0))}
                </p>
              </div>
              <button
                onClick={() => setShowAddGoal(true)}
                className="flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-rust"
              >
                <span className="text-base leading-none">+</span> Nytt mål
              </button>
            </div>

            {data.savingsGoals.length === 0 && (
              <div className="py-16 text-center text-muted">
                Velg «Nytt mål» og legg inn beløpet du vil spare.
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {data.savingsGoals.map((g) => {
                const progress = goalProgress(g, today ?? "1970-01-01");
                const pct = progress.percent;
                const daysLeft = today ? progress.daysLeft : null;
                const monthlyNeeded = today ? progress.monthlyNeeded : null;
                const isComplete = progress.complete;

                return (
                  <div
                    key={g.id}
                    className={`group relative rounded-md border p-5 transition ${
                      isComplete
                        ? "border-ink/25 bg-sage"
                        : "border-rule bg-panel hover:border-ink/40"
                    }`}
                  >
                    <div className="mb-4 flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{g.icon}</span>
                        <div>
                          <div className="font-semibold text-ink">{g.name}</div>
                          {g.deadline && (
                            <div className={`text-xs ${daysLeft && daysLeft < 60 ? "text-rust" : "text-muted"}`}>
                              {isComplete ? "Målet er fullført" : daysLeft === 0 ? "Fristen er i dag" : daysLeft !== null && daysLeft > 0
                                ? `${daysLeft} dager igjen`
                                : daysLeft !== null && daysLeft <= 0
                                ? "Fristen er passert"
                                : g.deadline}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => setEditingGoal(g)}
                          aria-label={`Rediger målet ${g.name}`}
                          className="rounded-md p-1.5 text-muted transition hover:bg-sage hover:text-ink"
                        >
                          ✎
                        </button>
                        <button
                          onClick={() => setDeleteConfirm({ kind: "goal", id: g.id, name: g.name })}
                          aria-label={`Slett målet ${g.name}`}
                          className="rounded-md p-1.5 text-muted transition hover:bg-rust/10 hover:text-rust"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="mb-3">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between text-sm">
                        <span className="font-bold" style={{ color: "#203E32" }}>
                          {formatKr(g.saved)}
                        </span>
                        <span className="text-muted">av {formatKr(g.target)}</span>
                      </div>
                      <div role="progressbar" aria-label={g.name} aria-valuenow={pct} className="h-3 overflow-hidden rounded-full bg-sage">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${pct}%`,
                            background: isComplete
                              ? "linear-gradient(90deg, #203E32, #75866B)"
                              : "linear-gradient(90deg, #203E32, #527d64)",
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className="rounded-full bg-ink/10 px-2 py-0.5 font-semibold text-ink"
                      >
                        {isComplete ? "✓ Fullført!" : `${pct.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% fullført`}
                      </span>
                      {!isComplete && monthlyNeeded && (
                        <span className="text-muted">
                          Trenger {formatKr(Math.round(monthlyNeeded))}/mnd
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ══════════════════════════════ SCENARIO ══════════════════════════════════ */}
        {tab === "scenario" && (
          <div className="space-y-6">

            <div>
              <h2 className="subhead">Scenarioanalyse</h2>
              <p className="mt-1 text-sm text-muted">Prøv endringer uten å påvirke det lagrede budsjettet.</p>
              <output className="mt-3 flex flex-wrap items-center justify-between gap-2 border-y border-ink bg-sage px-4 py-3 text-sm lg:hidden">
                {scenSavings < 0 ? "Nytt underskudd" : "Nytt overskudd"} per måned
                <strong className={scenSavings < 0 ? "text-rust" : "text-ink"}>{formatKr(Math.round(scenSavings))}</strong>
              </output>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

              {/* Sliders */}
              <div className="space-y-6 rounded-md border border-rule bg-panel p-6">
                <h3 className="text-sm font-semibold tracking-wide text-muted">Hva vil du endre?</h3>

                {/* Salary increase */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-medium text-ink">Lønnsøkning</label>
                    <span className="rounded-md bg-sage px-2.5 py-1 text-sm font-bold text-ink">
                      +{scenarioSalary}%
                    </span>
                  </div>
                  <input
                    aria-label="Lønnsøkning i prosent"
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={scenarioSalary}
                    onChange={(e) => setScenarioSalary(Number(e.target.value))}
                    className="w-full accent-ink"
                  />
                  <div className="mt-1.5 flex justify-between text-xs text-muted">
                    <span>0%</span>
                    <span>+{formatKr(Math.round(data.monthlyIncome * scenarioSalary / 100))}/mnd</span>
                    <span>50%</span>
                  </div>
                </div>

                {/* Extra savings */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-medium text-ink">Ekstra nettoinntekt</label>
                    <span className="rounded-md bg-sage px-2.5 py-1 text-sm font-bold text-ink">
                      {formatKr(scenarioExtra)}
                    </span>
                  </div>
                  <input
                    aria-label="Ekstra nettoinntekt per måned"
                    type="range"
                    min={0}
                    max={15000}
                    step={500}
                    value={scenarioExtra}
                    onChange={(e) => setScenarioExtra(Number(e.target.value))}
                    className="w-full accent-ink"
                  />
                  <div className="mt-1.5 flex justify-between text-xs text-muted">
                    <span>0 kr</span>
                    <span>15 000 kr</span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-muted">Forutsetter ekstra inntekt hver måned. Hele overskuddet kan spares når utgiftene er trukket fra.</p>
                </div>

                {/* Cut expenses */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-medium text-ink">Kutt i utgifter</label>
                    <span className="rounded-md bg-rust/10 px-2.5 py-1 text-sm font-bold text-rust">
                      -{scenarioCutPct}%
                    </span>
                  </div>
                  <input
                    aria-label="Kutt i utgifter i prosent"
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={scenarioCutPct}
                    onChange={(e) => setScenarioCutPct(Number(e.target.value))}
                    className="w-full accent-rust"
                  />
                  <div className="mt-1.5 flex justify-between text-xs text-muted">
                    <span>0%</span>
                    <span>-{formatKr(Math.round(totalExpenses * scenarioCutPct / 100))}/mnd</span>
                    <span>50%</span>
                  </div>
                </div>

                <button
                  onClick={() => { setScenarioSalary(0); setScenarioExtra(0); setScenarioCutPct(0); }}
                  className="w-full rounded-md border border-rule py-2.5 text-sm font-medium text-muted transition hover:bg-panel hover:text-ink"
                >
                  Nullstill scenario
                </button>
              </div>

              {/* Results */}
              <div className="space-y-4">
                <div className="rounded-md border border-ink/25 bg-sage p-6">
                  <h3 className="mb-4 text-sm font-semibold tracking-wide text-ink">Nytt scenario</h3>
                  <div className="space-y-3">
                    {[
                      { label: "Månedsinntekt", current: data.monthlyIncome, next: Math.round(scenIncome), color: "#203E32" },
                      { label: "Månedlige utgifter", current: totalExpenses, next: Math.round(Math.max(0, scenExpenses)), color: "#984029" },
                      { label: "Månedlig overskudd / underskudd", current: savings, next: Math.round(scenSavings), color: scenSavings < 0 ? "#984029" : "#203E32" },
                    ].map((row) => (
                      <div key={row.label} className="projection">
                        <span className="text-muted">{row.label}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-muted"><span className="sr-only">Nå </span>{formatKr(row.current)}</span>
                          <span className="font-bold" style={{ color: row.color }}><span aria-hidden="true">→ </span><span className="sr-only">Scenario </span>{formatKr(row.next)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md border border-rule bg-panel p-4 text-center">
                    <div className="text-xs text-muted">Årlig overskudd / underskudd (nå)</div>
                    <div className="mt-1 text-xl font-bold text-ink">{formatKr(currentSavingsYear)}</div>
                  </div>
                  <div className="rounded-md border border-ink/25 bg-sage p-4 text-center">
                    <div className="text-xs text-ink">Årlig overskudd / underskudd (scenario)</div>
                    <div className={`mt-1 text-xl font-bold ${scenSavingsYear < 0 ? "text-rust" : "text-ink"}`}>{formatKr(Math.round(scenSavingsYear))}</div>
                  </div>
                </div>

                <div
                  className={`rounded-md p-5 text-center ${
                    scenDiff > 0
                      ? "border border-ink/25 bg-sage"
                      : "border border-rule bg-panel"
                  }`}
                >
                  <div className="text-sm text-muted">Endring i årlig saldo</div>
                  <div
                    className={`mt-1 text-3xl font-black tracking-tight ${
                      scenDiff > 0 ? "text-ink" : scenDiff < 0 ? "text-rust" : "text-muted"
                    }`}
                  >
                    {scenDiff > 0 ? "+" : ""}{formatKr(Math.round(scenDiff))}
                  </div>
                  {scenDiff > 0 && (
                    <div className="mt-2 text-xs text-ink">
                      Over 10 år uten avkastning: {formatKr(Math.round(scenDiff * 10))} ekstra
                    </div>
                  )}
                </div>

                {/* Goal projection */}
                {data.savingsGoals.length > 0 && (
                  <div className="rounded-md border border-rule bg-panel p-5">
                    <h4 className="mb-1 text-xs font-semibold tracking-wide text-muted">
                      Hvis hele overskuddet går til ett mål
                    </h4>
                    <p className="mb-3 text-xs leading-5 text-muted">Omtrentlig tid per mål, uten å fordele sparingen mellom flere mål.</p>
                    {data.savingsGoals.slice(0, 3).map((g) => {
                      const remaining = Math.max(addKr(g.target, -g.saved), 0);
                      const currentMonths = monthsToGoal(g, savings);
                      const scenMonths = monthsToGoal(g, scenSavings);
                      const diff = currentMonths !== null && scenMonths !== null ? currentMonths - scenMonths : null;
                      return (
                        <div key={g.id} className="mb-3 flex items-center justify-between text-sm last:mb-0">
                          <span className="flex items-center gap-2 text-muted">
                            <span>{g.icon}</span> {g.name}
                          </span>
                          {remaining === 0 ? (
                            <span className="font-semibold text-ink">Fullført</span>
                          ) : diff !== null && diff > 0 ? (
                            <span className="font-semibold text-ink">{diff} mnd raskere</span>
                          ) : scenMonths !== null ? (
                            <span className="text-muted">om {scenMonths} mnd</span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Modals ── */}

      {showAddExpense && (
        <Modal title="Legg til utgift" onClose={() => setShowAddExpense(false)}>
          <ExpenseForm onSave={addExpense} onClose={() => setShowAddExpense(false)} />
        </Modal>
      )}

      {editingExpense && (
        <Modal title="Rediger utgift" onClose={() => setEditingExpense(null)}>
          <ExpenseForm
            initial={editingExpense}
            onSave={updateExpense}
            onClose={() => setEditingExpense(null)}
          />
        </Modal>
      )}

      {showAddGoal && (
        <Modal title="Opprett sparemål" onClose={() => setShowAddGoal(false)}>
          <GoalForm onSave={addGoal} onClose={() => setShowAddGoal(false)} />
        </Modal>
      )}

      {editingGoal && (
        <Modal title="Rediger sparemål" onClose={() => setEditingGoal(null)}>
          <GoalForm
            initial={editingGoal}
            onSave={updateGoal}
            onClose={() => setEditingGoal(null)}
          />
        </Modal>
      )}

      {deleteConfirm && (
        <Modal
          title="Bekreft sletting"
          onClose={() => setDeleteConfirm(null)}
        >
          <p className="mb-6 text-muted">
            Er du sikker på at du vil slette {deleteConfirm.kind === "goal" ? "sparemålet" : "utgiften"} «{deleteConfirm.name}»? Handlingen kan ikke angres.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setDeleteConfirm(null)}
              className="flex-1 rounded-md border border-rule py-3 text-sm font-semibold text-muted transition hover:bg-panel"
            >
              Avbryt
            </button>
            <button
              onClick={() => {
                if (deleteConfirm.kind === "goal") deleteGoal(deleteConfirm.id);
                else deleteExpense(deleteConfirm.id);
              }}
              className="flex-1 rounded-md bg-rust py-3 text-sm font-semibold text-paper transition hover:bg-[#702917]"
            >
              Slett
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
