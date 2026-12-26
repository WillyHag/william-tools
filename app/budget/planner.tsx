"use client";

import PlatformNav from "../components/platform-nav";

import Link from "next/link";
import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import {
  CATEGORIES, STORAGE_KEY, budgetTotals, exportBudget, formatKr, goalProgress,
  monthsToGoal, parseBudget, parseKrInput, readBudget, saveBudget, scenarioTotals,
  type BudgetData, type Category, type Expense, type SavingsGoal, type Snapshot,
} from "./budget-core";

// ─── Types ────────────────────────────────────────────────────────────────────

type Tab = "dashboard" | "budsjett" | "mål" | "scenario";

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORY_COLORS: Record<Category, string> = {
  Bolig: "#52654B",
  Mat: "#B07834",
  Transport: "#7A9582",
  Underholdning: "#A7654A",
  Helse: "#6F9188",
  Klær: "#99795F",
  Abonnementer: "#8C8062",
  Annet: "#7C8077",
};

const GOAL_ICONS = ["🏠", "🚗", "✈️", "💻", "💍", "🎓", "🏦", "⛵"];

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

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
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
        <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fill="#858A80" fontSize={size * 0.07}>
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
    <svg width={size} height={size} style={{ overflow: "visible" }}>
      {paths}
      <circle cx={cx} cy={cy} r={ir - 2} fill="#F2F0E9" />
      {hovSlice ? (
        <>
          <text x={cx} y={cy - size * 0.045} textAnchor="middle" fill="#171916" fontSize={size * 0.065} fontWeight="700">
            {formatKrCompact(hovSlice.value)}
          </text>
          <text x={cx} y={cy + size * 0.045} textAnchor="middle" fill="#60665C" fontSize={size * 0.055}>
            {hovSlice.label}
          </text>
        </>
      ) : (
        <>
          <text x={cx} y={cy - size * 0.045} textAnchor="middle" fill="#171916" fontSize={size * 0.07} fontWeight="800">
            {formatKrCompact(total)}
          </text>
          <text x={cx} y={cy + size * 0.048} textAnchor="middle" fill="#73786E" fontSize={size * 0.055}>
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
  useEffect(() => {
    const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="budget-modal-title" className="w-full max-w-md rounded-2xl border border-[#171916]/10 bg-[#F8F7F2] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="budget-modal-title" className="text-lg font-bold text-[#171916]">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Lukk dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#60665C] transition hover:bg-[#F8F7F2] hover:text-[#2D322B]"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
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
  const [amount, setAmount] = useState(initial?.amount.toString() ?? "");
  const [category, setCategory] = useState<Category>(initial?.category ?? "Annet");
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10));
  const [recurring, setRecurring] = useState(initial?.recurring ?? false);
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const amt = parseKrInput(amount);
    if (!name.trim() || amt === null || amt <= 0) {
      setError("Fyll inn et navn og et beløp større enn 0.");
      return;
    }
    onSave({
      id: initial?.id ?? uid(),
      name: name.trim(),
      amount: amt,
      category,
      date,
      recurring,
    });
    onClose();
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="expense-name" className="mb-1.5 block text-sm font-medium text-[#60665C]">Navn</label>
        <input
          id="expense-name"
          className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] placeholder-[#73786E] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
          placeholder="f.eks. Husleie"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </div>
      <div>
        <label htmlFor="expense-amount" className="mb-1.5 block text-sm font-medium text-[#60665C]">Beløp per måned (kr)</label>
        <input
          id="expense-amount"
          className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] placeholder-[#73786E] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          type="text"
          inputMode="decimal"
        />
      </div>
      <div>
        <label htmlFor="expense-category" className="mb-1.5 block text-sm font-medium text-[#60665C]">Kategori</label>
        <select
          id="expense-category"
          className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#171916]/10 bg-white/50 px-4 py-3">
        <input
          type="checkbox"
          checked={recurring}
          onChange={(e) => setRecurring(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[#52654B]"
        />
        <span>
          <span className="block text-sm font-medium text-[#41463E]">Fast utgift hver måned</span>
          <span className="mt-0.5 block text-xs leading-5 text-[#73786E]">For eksempel husleie eller abonnement.</span>
        </span>
      </label>
      <div>
        <label htmlFor="expense-date" className="mb-1.5 block text-sm font-medium text-[#60665C]">Dato (merknad)</label>
        <input
          id="expense-date"
          className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>
      {error && <p role="alert" className="text-sm text-[#B24736]">{error}</p>}
      <div className="flex gap-3 pt-2">
        <button
          onClick={onClose}
          className="flex-1 rounded-xl border border-[#171916]/15 py-3 text-sm font-semibold text-[#60665C] transition hover:bg-[#F8F7F2] hover:text-[#2D322B]"
        >
          Avbryt
        </button>
        <button
          onClick={handleSubmit}
          className="flex-1 rounded-xl bg-[#52654B] py-3 text-sm font-semibold text-white transition hover:bg-[#45563F]"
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
  const [target, setTarget] = useState(initial?.target.toString() ?? "");
  const [saved, setSaved] = useState(initial?.saved.toString() ?? "0");
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "🏦");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const t = parseKrInput(target);
    const s = parseKrInput(saved);
    if (!name.trim() || t === null || t <= 0 || s === null) {
      setError("Fyll inn et navn, et mål over 0 og et gyldig beløp spart.");
      return;
    }
    onSave({
      id: initial?.id ?? uid(),
      name: name.trim(),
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
        <label htmlFor="goal-name" className="mb-1.5 block text-sm font-medium text-[#60665C]">Mål</label>
        <input
          id="goal-name"
          className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] placeholder-[#73786E] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
          placeholder="f.eks. Egenkapital bolig"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="goal-target" className="mb-1.5 block text-sm font-medium text-[#60665C]">Målbeløp (kr)</label>
          <input
            id="goal-target"
            className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] placeholder-[#73786E] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
            placeholder="500000"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            inputMode="decimal"
          />
        </div>
        <div>
          <label htmlFor="goal-saved" className="mb-1.5 block text-sm font-medium text-[#60665C]">Spart hittil (kr)</label>
          <input
            id="goal-saved"
            className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] placeholder-[#73786E] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
            placeholder="0"
            value={saved}
            onChange={(e) => setSaved(e.target.value)}
            inputMode="decimal"
          />
        </div>
      </div>
      <div>
        <label htmlFor="goal-deadline" className="mb-1.5 block text-sm font-medium text-[#60665C]">Frist</label>
        <input
          id="goal-deadline"
          className="w-full rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-4 py-3 text-[#171916] outline-none transition focus:border-[#52654B] focus:ring-2 focus:ring-[#52654B]/20"
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
        />
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-medium text-[#60665C]">Ikon</label>
        <div className="flex flex-wrap gap-2">
          {GOAL_ICONS.map((ic) => (
            <button
              key={ic}
              onClick={() => setIcon(ic)}
              aria-label={`Velg ikon ${ic}`}
              aria-pressed={icon === ic}
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl transition ${
                icon === ic
                  ? "bg-[#52654B] ring-2 ring-[#52654B]"
                  : "bg-[#F8F7F2] hover:bg-[#E8E6DE]"
              }`}
            >
              {ic}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-[#B24736]">{error}</p>}
      <div className="flex gap-3 pt-2">
        <button
          onClick={onClose}
          className="flex-1 rounded-xl border border-[#171916]/15 py-3 text-sm font-semibold text-[#60665C] transition hover:bg-[#F8F7F2] hover:text-[#2D322B]"
        >
          Avbryt
        </button>
        <button
          onClick={handleSubmit}
          className="flex-1 rounded-xl bg-[#52654B] py-3 text-sm font-semibold text-white transition hover:bg-[#45563F]"
        >
          {initial ? "Lagre endringer" : "Opprett mål"}
        </button>
      </div>
    </div>
  );
}

// ─── Insights ─────────────────────────────────────────────────────────────────

function generateInsights(data: BudgetData, today: string | null): { icon: string; text: string; type: "good" | "warn" | "info" }[] {
  const totalExp = data.expenses.reduce((s, e) => s + e.amount, 0);
  const savings = data.monthlyIncome - totalExp;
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
  data.expenses.forEach((e) => { byCat[e.category] = (byCat[e.category] ?? 0) + e.amount; });
  const sortedCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (sortedCats.length > 0) {
    const [topCat, topAmt] = sortedCats[0];
    const pct = totalExp > 0 ? ((topAmt / totalExp) * 100).toFixed(0) : "0";
    insights.push({ icon: "📊", text: `${topCat} er din største utgiftspost (${pct}% av totalen, ${formatKr(topAmt)}/mnd).`, type: "info" });
  }

  const recurringTotal = data.expenses.filter((expense) => expense.recurring).reduce((sum, expense) => sum + expense.amount, 0);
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
  icon: string;
}

function StatCard({ label, value, sub, color = "#52654B", icon }: StatCardProps) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-[#171916]/10 bg-white/60 p-5 transition hover:border-[#52654B]/40">
      <div
        className="absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100"
        style={{ background: `radial-gradient(circle at 0% 0%, ${color}15 0%, transparent 60%)` }}
      />
      <div className="relative">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-2xl">{icon}</span>
          <span className="text-xs font-medium text-[#73786E] uppercase tracking-wider">{label}</span>
        </div>
        <div className="text-2xl font-bold tracking-tight" style={{ color }}>
          {value}
        </div>
        {sub && <div className="mt-1 text-xs text-[#73786E]">{sub}</div>}
      </div>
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
  const [data, setData] = useState<BudgetData>(() => initialSnapshot.kind === "valid" ? initialSnapshot.data : DEFAULT_DATA);
  const loaded = hydrated;
  const currentTime = useSyncExternalStore(subscribeDay, clientDay, serverDay);

  // Modals
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Scenario sliders
  const [scenarioSalary, setScenarioSalary] = useState(0);
  const [scenarioExtra, setScenarioExtra] = useState(0);
  const [scenarioCutPct, setScenarioCutPct] = useState(0);

  // Income edit
  const [editingIncome, setEditingIncome] = useState(false);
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
    snapshotRef.current = snapshot;
    blockedRef.current = false;
    setStorageBlocked(false);
    dataRef.current = snapshot.data;
    setData(snapshot.data);
    setStorageWarning("");
  };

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
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const replaceBudget = (next: BudgetData, confirmation: string) => {
    const current = readBudget(accessStorage);
    if (current.kind === "unavailable") {
      setStorageWarning("Kan ikke erstatte lagret budsjett mens nettleserlagringen er utilgjengelig.");
      return;
    }
    if (!window.confirm(confirmation)) return;
    const result = saveBudget(accessStorage, current, next, true);
    if (result.kind !== "saved") {
      setStorageWarning("Kunne ikke erstatte budsjettet. Eksisterende data er bevart. Prøv igjen eller eksporter en sikkerhetskopi.");
      return;
    }
    snapshotRef.current = result.snapshot;
    blockedRef.current = false;
    setStorageBlocked(false);
    dataRef.current = next;
    setData(next);
    setStorageWarning("");
  };

  const importBackup = async (file: File) => {
    try {
      const next = parseBudget(await file.text());
      if (!next) {
        setStorageWarning("Filen har ugyldig JSON eller en ugyldig budsjettstruktur. Ingen data ble erstattet.");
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
  data.expenses.forEach((e) => { byCat[e.category] = (byCat[e.category] ?? 0) + e.amount; });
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
    updateBudget((d) => ({ ...d, expenses: [...d.expenses, e] }));
  }, [updateBudget]);

  const updateExpense = useCallback((e: Expense) => {
    updateBudget((d) => ({ ...d, expenses: d.expenses.map((x) => x.id === e.id ? e : x) }));
  }, [updateBudget]);

  const deleteExpense = useCallback((id: string) => {
    updateBudget((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }));
    setDeleteConfirm(null);
  }, [updateBudget]);

  const addGoal = useCallback((g: SavingsGoal) => {
    updateBudget((d) => ({ ...d, savingsGoals: [...d.savingsGoals, g] }));
  }, [updateBudget]);

  const updateGoal = useCallback((g: SavingsGoal) => {
    updateBudget((d) => ({ ...d, savingsGoals: d.savingsGoals.map((x) => x.id === g.id ? g : x) }));
  }, [updateBudget]);

  const deleteGoal = useCallback((id: string) => {
    updateBudget((d) => ({ ...d, savingsGoals: d.savingsGoals.filter((g) => g.id !== id) }));
    setDeleteConfirm(null);
  }, [updateBudget]);

  const saveIncome = () => {
    const v = parseKrInput(incomeInput);
    if (v === null) return;
    updateBudget((d) => ({ ...d, monthlyIncome: v }));
    setEditingIncome(false);
  };

  // ── Tabs ──────────────────────────────────────────────────────────────────

  const TABS: { id: Tab; label: string; icon: string }[] = [
    { id: "dashboard", label: "Dashboard", icon: "◈" },
    { id: "budsjett", label: "Budsjett", icon: "≡" },
    { id: "mål", label: "Mål", icon: "◎" },
    { id: "scenario", label: "Scenario", icon: "⟳" },
  ];

  // ── Render ────────────────────────────────────────────────────────────────

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F2F0E9]">
        <div className="text-[#73786E]">Laster...</div>
      </div>
    );
  }

  return (
    <>
    <div className="min-h-screen bg-[#F2F0E9] text-[#171916]" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* ── Header ── */}
      <header className="sticky top-0 z-40 border-b border-[#171916]/10 bg-[#F2F0E9]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-3 py-4 sm:px-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#52654B] to-[#45563F] text-lg font-black shadow-lg shadow-[#52654B]/15">
              W
            </div>
            <div>
              <div className="text-base font-bold leading-none tracking-tight">Budsjettplanlegger</div>
              <div className="mt-0.5 text-xs text-[#73786E]">William Hagen · personlig verktøy</div>
            </div>
          </div>

          {/* Income display/edit */}
          <div className="flex items-center gap-3">
            {editingIncome ? (
              <div className="flex items-center gap-2">
                <input
                  className="w-36 rounded-lg border border-[#52654B] bg-[#F8F7F2] px-3 py-1.5 text-sm text-[#171916] outline-none"
                  value={incomeInput}
                  onChange={(e) => setIncomeInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") saveIncome(); if (e.key === "Escape") setEditingIncome(false); }}
                  autoFocus
                  placeholder="Månedsinntekt"
                />
                <button onClick={saveIncome} className="rounded-lg bg-[#52654B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#45563F]">OK</button>
              </div>
            ) : (
              <button
                onClick={() => { setIncomeInput(data.monthlyIncome.toString()); setEditingIncome(true); }}
                className="group flex items-center gap-2 rounded-xl border border-[#171916]/10 bg-white/60 px-4 py-2 transition hover:border-[#52654B]/40"
              >
                <span className="text-xs text-[#73786E]">Inntekt</span>
                <span className="text-sm font-bold text-[#52654B]">{formatKr(data.monthlyIncome)}</span>
                <span className="text-xs text-[#858A80] transition group-hover:text-[#60665C]">✎</span>
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <nav aria-label="Budsjettverktøy" className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-0">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              role="tab"
              aria-selected={tab === t.id}
              className={`relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-medium transition ${
                tab === t.id ? "text-[#52654B]" : "text-[#73786E] hover:text-[#41463E]"
              }`}
            >
              <span className="text-base leading-none">{t.icon}</span>
              {t.label}
              {tab === t.id && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-t-full bg-[#45563F]" />
              )}
            </button>
          ))}
        </nav>
      </header>

      {/* ── Content ── */}
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link href="/" className="mb-4 inline-flex text-xs text-[#60665C] underline decoration-[#52654B]/40 underline-offset-4 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52654B]">
          ← Verktøykassa
        </Link>
        <aside className="mb-7 rounded-2xl border border-[#171916]/15 bg-white/60 px-5 py-4 text-sm leading-6 text-[#41463E]" aria-label="Om tallene og lagringen">
          <p>Startbudsjettet inneholder eksempeldata. Du kan redigere tallene eller importere en sikkerhetskopi.</p>
          <p className="mt-1 text-xs text-[#60665C]">Budsjettet lagres lokalt i nettleseren på denne enheten.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => downloadJson(exportBudget(dataRef.current), "budsjett.json")} className="rounded-lg border border-[#52654B]/40 px-3 py-2 font-medium text-[#344432]">Eksporter budsjett (JSON)</button>
            <button onClick={() => importRef.current?.click()} className="rounded-lg border border-[#52654B]/40 px-3 py-2 font-medium text-[#344432]">Importer sikkerhetskopi</button>
            <input ref={importRef} type="file" accept=".json,application/json" className="hidden" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void importBackup(file);
            }} />
          </div>
          {storageWarning && (
            <div role="alert" className="mt-3 rounded-xl border border-[#B24736]/35 bg-[#B24736]/10 p-3 text-[#792E23]">
              <p>{storageWarning}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {storageBlocked && <>
                  <button onClick={retrySave} className="rounded-lg border border-current px-3 py-1.5">Prøv å lagre igjen</button>
                  <button onClick={loadStored} className="rounded-lg border border-current px-3 py-1.5">Last inn lagret budsjett</button>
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
                    }} className="rounded-lg border border-current px-3 py-1.5">Eksporter lagrede rådata</button>
                    <button onClick={() => replaceBudget(
                      { monthlyIncome: 0, expenses: [], savingsGoals: [] },
                      "Vil du erstatte både budsjettet i denne fanen og alle lagrede data med et tomt budsjett? Dette kan ikke angres."
                    )} className="rounded-lg border border-current px-3 py-1.5">Start med tomt budsjett</button>
                  </>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* ═══════════════════════════════ DASHBOARD ═══════════════════════════════ */}
        {tab === "dashboard" && (
          <div className="space-y-8">

            {/* Stat cards */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <StatCard
                icon="💰"
                label="Inntekt"
                value={formatKr(data.monthlyIncome)}
                sub="per måned"
                color="#52654B"
              />
              <StatCard
                icon="📤"
                label="Utgifter"
                value={formatKr(totalExpenses)}
                sub={`${data.expenses.length} månedsbeløp`}
                color="#B24736"
              />
              <StatCard
                icon="🏦"
                label="Overskudd"
                value={formatKr(savings)}
                sub="denne måneden"
                color={savings >= 0 ? "#52654B" : "#B24736"}
              />
              <StatCard
                icon="📈"
                label="Sparerate"
                value={savingsRate !== null ? `${savingsRate.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : "—"}
                sub="av registrert inntekt"
                color={savingsRate === null || savingsRate >= 0 ? "#52654B" : "#B24736"}
              />
            </div>

            <aside className="rounded-2xl border border-[#171916]/15 bg-white/60 p-5" aria-labelledby="savings-rate-note">
              <h2 id="savings-rate-note" className="text-sm font-semibold text-[#171916]">Sparerate som referanse</h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#60665C]">
                Spareraten viser inntekten minus postene du har lagt inn, delt på månedsinntekten. Den er en enkel oversikt, ikke en anbefaling.
              </p>
            </aside>

            {/* Chart + legend */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <div className="flex flex-col items-center justify-center rounded-2xl border border-[#171916]/10 bg-white/60 p-6 lg:col-span-2">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#60665C]">
                  Fordeling
                </h2>
                <DonutChart slices={donutSlices} size={200} />
              </div>
              <div className="rounded-2xl border border-[#171916]/10 bg-white/60 p-6 lg:col-span-3">
                <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#60665C]">Per kategori</h2>
                <div className="space-y-3">
                  {donutSlices.map((s) => (
                    <div key={s.label}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                          <span className="text-[#41463E]">{s.label}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-[#73786E]">
                            {totalExpenses > 0 ? ((s.value / totalExpenses) * 100).toFixed(0) : 0}%
                          </span>
                          <span className="w-24 text-right font-semibold text-[#2D322B]">
                            {formatKr(s.value)}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#52654B]/10">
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

          <div className="rounded-2xl border border-[#171916]/10 bg-white/60 p-6 lg:col-span-3">
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#60665C]">Slik leser du oversikten</h2>
            <p className="text-sm leading-6 text-[#60665C]">Alle postene summeres som månedsbeløp. Marker faste kostnader som gjentas hver måned. Datoen er kun en merknad på posten; her vises ikke historiske kontobevegelser eller bankdata.</p>
          </div>
              </div>
            </div>

            {/* Insights */}
            <div className="rounded-2xl border border-[#171916]/10 bg-white/60 p-6">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#60665C]">
                💡 Smarte innsikter
              </h2>
              <div className="space-y-3">
                {insights.map((ins, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-3 rounded-xl p-3.5 text-sm ${
                      ins.type === "good"
                        ? "border border-[#52654B]/20 bg-[#52654B]/10 text-[#52654B]"
                        : ins.type === "warn"
                        ? "border border-[#B07834]/25 bg-[#B07834]/10 text-[#855B1D]"
                        : "border border-[#52654B]/20 bg-[#52654B]/10 text-[#52654B]"
                    }`}
                  >
                    <span className="mt-0.5 text-base">{ins.icon}</span>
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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-3 py-2 text-sm text-[#41463E] outline-none transition focus:border-[#52654B]"
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value as Category | "Alle")}
                >
                  <option value="Alle">Alle kategorier</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select
                  className="rounded-xl border border-[#171916]/15 bg-[#F8F7F2] px-3 py-2 text-sm text-[#41463E] outline-none transition focus:border-[#52654B]"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "amount" | "date" | "name")}
                >
                  <option value="amount">Størst beløp</option>
                  <option value="date">Nyeste dato</option>
                  <option value="name">Navn A–Å</option>
                </select>
              </div>
              <button
                onClick={() => setShowAddExpense(true)}
                className="flex items-center gap-2 rounded-xl bg-[#52654B] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-[#52654B]/15 transition hover:bg-[#45563F]"
              >
                <span className="text-base leading-none">+</span> Legg til
              </button>
            </div>

            {/* Summary bar */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Totalt", value: formatKr(totalExpenses), color: "text-[#2D322B]" },
                { label: "Viser", value: `${visibleExpenses.length} poster`, color: "text-[#60665C]" },
                { label: "Synlig sum", value: formatKr(visibleExpenses.reduce((s, e) => s + e.amount, 0)), color: "text-[#52654B]" },
              ].map((x) => (
                <div key={x.label} className="rounded-xl border border-[#171916]/10 bg-white/60 px-4 py-3 text-center">
                  <div className="text-xs text-[#73786E]">{x.label}</div>
                  <div className={`mt-0.5 text-sm font-bold ${x.color}`}>{x.value}</div>
                </div>
              ))}
            </div>

            {/* Expense list */}
            <div className="space-y-2">
              {visibleExpenses.length === 0 && (
                <div className="py-16 text-center text-[#73786E]">
                  Ingen utgifter. Trykk «Legg til» for å starte.
                </div>
              )}
              {visibleExpenses.map((e) => (
                <div
                  key={e.id}
                  className="group flex items-center gap-4 rounded-xl border border-[#171916]/10 bg-white/60 px-4 py-3.5 transition hover:border-[#52654B]/40 hover:bg-[#E7E5DD]"
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                    style={{ background: CATEGORY_COLORS[e.category] + "33", color: CATEGORY_COLORS[e.category] }}
                  >
                    {e.category.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-[#2D322B]">{e.name}</div>
                    <div className="flex items-center gap-2 text-xs text-[#73786E]">
                      <span
                        className="rounded-full px-1.5 py-0.5 text-xs font-medium"
                        style={{ background: CATEGORY_COLORS[e.category] + "22", color: CATEGORY_COLORS[e.category] }}
                      >
                        {e.category}
                      </span>
                      <span>{formatDate(e.date)}</span>
                      {e.recurring && <span className="rounded-full bg-[#52654B]/10 px-1.5 py-0.5 text-[#52654B]">Fast hver måned</span>}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#171916]">{formatKr(e.amount)}</div>
                    <div className="text-xs text-[#73786E]">
                      {totalExpenses > 0 ? ((e.amount / totalExpenses) * 100).toLocaleString("nb-NO", { maximumFractionDigits: 1 }) : 0}%
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <button
                      onClick={() => setEditingExpense(e)}
                      className="rounded-lg p-2 text-[#73786E] transition hover:bg-[#E8E6DE] hover:text-[#2D322B]"
                      title="Rediger"
                      aria-label={`Rediger ${e.name}`}
                    >
                      ✎
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(e.id)}
                      className="rounded-lg p-2 text-[#73786E] transition hover:bg-[#B24736]/10 hover:text-[#B24736]"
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

            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#171916]">Sparemål</h2>
                <p className="mt-0.5 text-sm text-[#73786E]">
                  {data.savingsGoals.length} aktive mål · Totalt spart{" "}
                  {formatKr(data.savingsGoals.reduce((s, g) => s + g.saved, 0))}
                </p>
              </div>
              <button
                onClick={() => setShowAddGoal(true)}
                className="flex items-center gap-2 rounded-xl bg-[#52654B] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-[#52654B]/15 transition hover:bg-[#45563F]"
              >
                <span className="text-base leading-none">+</span> Nytt mål
              </button>
            </div>

            {data.savingsGoals.length === 0 && (
              <div className="py-16 text-center text-[#73786E]">
                Ingen sparemål enda. Opprett ditt første!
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
                    className={`group relative rounded-2xl border p-5 transition ${
                      isComplete
                        ? "border-[#52654B]/25 bg-[#52654B]/10"
                        : "border-[#171916]/10 bg-white/60 hover:border-[#52654B]/40"
                    }`}
                  >
                    <div className="mb-4 flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{g.icon}</span>
                        <div>
                          <div className="font-semibold text-[#171916]">{g.name}</div>
                          {g.deadline && (
                            <div className={`text-xs ${daysLeft && daysLeft < 60 ? "text-[#855B1D]" : "text-[#73786E]"}`}>
                              {isComplete ? "Målet er fullført" : daysLeft === 0 ? "Fristen er i dag" : daysLeft !== null && daysLeft > 0
                                ? `${daysLeft} dager igjen`
                                : daysLeft !== null && daysLeft <= 0
                                ? "Fristen er passert"
                                : g.deadline}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                        <button
                          onClick={() => setEditingGoal(g)}
                          aria-label={`Rediger målet ${g.name}`}
                          className="rounded-lg p-1.5 text-[#73786E] transition hover:bg-[#E8E6DE] hover:text-[#2D322B]"
                        >
                          ✎
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(`goal-${g.id}`)}
                          aria-label={`Slett målet ${g.name}`}
                          className="rounded-lg p-1.5 text-[#73786E] transition hover:bg-[#B24736]/10 hover:text-[#B24736]"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {/* Progress */}
                    <div className="mb-3">
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="font-bold" style={{ color: "#52654B" }}>
                          {formatKr(g.saved)}
                        </span>
                        <span className="text-[#73786E]">av {formatKr(g.target)}</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-[#52654B]/10">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${pct}%`,
                            background: isComplete
                              ? "linear-gradient(90deg, #52654B, #75866B)"
                              : "linear-gradient(90deg, #52654B, #8b5cf6)",
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span
                        className="rounded-full px-2 py-0.5 font-semibold"
                        style={{
                          background: isComplete ? "#52654B20" : "#52654B20",
                          color: isComplete ? "#52654B" : "#52654B",
                        }}
                      >
                        {isComplete ? "✓ Fullført!" : `${pct.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% fullført`}
                      </span>
                      {!isComplete && monthlyNeeded && (
                        <span className="text-[#73786E]">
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
              <h2 className="text-lg font-bold text-[#171916]">Scenarioanalyse</h2>
              <p className="mt-1 text-sm text-[#73786E]">
                Utforsk hva som skjer med sparingen din ved ulike endringer.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

              {/* Sliders */}
              <div className="space-y-6 rounded-2xl border border-[#171916]/10 bg-white/60 p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-[#60665C]">Juster parametre</h3>

                {/* Salary increase */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-medium text-[#41463E]">Lønnsøkning</label>
                    <span className="rounded-lg bg-[#52654B]/10 px-2.5 py-1 text-sm font-bold text-[#52654B]">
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
                    className="w-full accent-[#52654B]"
                  />
                  <div className="mt-1.5 flex justify-between text-xs text-[#858A80]">
                    <span>0%</span>
                    <span>+{formatKr(Math.round(data.monthlyIncome * scenarioSalary / 100))}/mnd</span>
                    <span>50%</span>
                  </div>
                </div>

                {/* Extra savings */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-medium text-[#41463E]">Ekstra nettoinntekt</label>
                    <span className="rounded-lg bg-[#52654B]/10 px-2.5 py-1 text-sm font-bold text-[#52654B]">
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
                    className="w-full accent-[#52654B]"
                  />
                  <div className="mt-1.5 flex justify-between text-xs text-[#858A80]">
                    <span>0 kr</span>
                    <span>15 000 kr</span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#73786E]">Forutsetter ekstra inntekt hver måned. Hele overskuddet kan spares når utgiftene er trukket fra.</p>
                </div>

                {/* Cut expenses */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-medium text-[#41463E]">Kutt i utgifter</label>
                    <span className="rounded-lg bg-[#B24736]/10 px-2.5 py-1 text-sm font-bold text-[#B24736]">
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
                    className="w-full accent-[#B24736]"
                  />
                  <div className="mt-1.5 flex justify-between text-xs text-[#858A80]">
                    <span>0%</span>
                    <span>-{formatKr(Math.round(totalExpenses * scenarioCutPct / 100))}/mnd</span>
                    <span>50%</span>
                  </div>
                </div>

                <button
                  onClick={() => { setScenarioSalary(0); setScenarioExtra(0); setScenarioCutPct(0); }}
                  className="w-full rounded-xl border border-[#171916]/15 py-2.5 text-sm font-medium text-[#73786E] transition hover:bg-[#F8F7F2] hover:text-[#41463E]"
                >
                  Nullstill scenario
                </button>
              </div>

              {/* Results */}
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#52654B]/25 bg-[#52654B]/10 p-6">
                  <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[#52654B]">Nytt scenario</h3>
                  <div className="space-y-3">
                    {[
                      { label: "Månedsinntekt", current: data.monthlyIncome, next: Math.round(scenIncome), color: "#52654B" },
                      { label: "Månedlige utgifter", current: totalExpenses, next: Math.round(Math.max(0, scenExpenses)), color: "#B24736" },
                      { label: "Månedlig overskudd / underskudd", current: savings, next: Math.round(scenSavings), color: scenSavings < 0 ? "#B24736" : "#52654B" },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between text-sm">
                        <span className="text-[#60665C]">{row.label}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-[#73786E] line-through">{formatKr(row.current)}</span>
                          <span className="font-bold" style={{ color: row.color }}>{formatKr(row.next)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[#171916]/10 bg-white/60 p-4 text-center">
                    <div className="text-xs text-[#73786E]">Årlig overskudd / underskudd (nå)</div>
                    <div className="mt-1 text-xl font-bold text-[#41463E]">{formatKr(currentSavingsYear)}</div>
                  </div>
                  <div className="rounded-2xl border border-[#52654B]/25 bg-[#52654B]/10 p-4 text-center">
                    <div className="text-xs text-[#52654B]">Årlig overskudd / underskudd (scenario)</div>
                    <div className={`mt-1 text-xl font-bold ${scenSavingsYear < 0 ? "text-[#B24736]" : "text-[#52654B]"}`}>{formatKr(Math.round(scenSavingsYear))}</div>
                  </div>
                </div>

                <div
                  className={`rounded-2xl p-5 text-center ${
                    scenDiff > 0
                      ? "border border-[#52654B]/25 bg-[#52654B]/10"
                      : "border border-[#171916]/10 bg-white/60"
                  }`}
                >
                  <div className="text-sm text-[#60665C]">Endring i årlig saldo</div>
                  <div
                    className={`mt-1 text-3xl font-black tracking-tight ${
                      scenDiff > 0 ? "text-[#52654B]" : scenDiff < 0 ? "text-[#B24736]" : "text-[#60665C]"
                    }`}
                  >
                    {scenDiff > 0 ? "+" : ""}{formatKr(Math.round(scenDiff))}
                  </div>
                  {scenDiff > 0 && (
                    <div className="mt-2 text-xs text-[#52654B]">
                      Over 10 år uten avkastning: {formatKr(Math.round(scenDiff * 10))} ekstra
                    </div>
                  )}
                </div>

                {/* Goal projection */}
                {data.savingsGoals.length > 0 && (
                  <div className="rounded-2xl border border-[#171916]/10 bg-white/60 p-5">
                    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-[#73786E]">
                      Hvis hele overskuddet går til ett mål
                    </h4>
                    <p className="mb-3 text-xs leading-5 text-[#73786E]">Omtrentlig tid per mål, uten å fordele sparingen mellom flere mål.</p>
                    {data.savingsGoals.slice(0, 3).map((g) => {
                      const remaining = Math.max(g.target - g.saved, 0);
                      const currentMonths = monthsToGoal(g, savings);
                      const scenMonths = monthsToGoal(g, scenSavings);
                      const diff = currentMonths !== null && scenMonths !== null ? currentMonths - scenMonths : null;
                      return (
                        <div key={g.id} className="mb-3 flex items-center justify-between text-sm last:mb-0">
                          <span className="flex items-center gap-2 text-[#60665C]">
                            <span>{g.icon}</span> {g.name}
                          </span>
                          {remaining === 0 ? (
                            <span className="font-semibold text-[#52654B]">Fullført</span>
                          ) : diff !== null && diff > 0 ? (
                            <span className="font-semibold text-[#52654B]">{diff} mnd raskere</span>
                          ) : scenMonths !== null ? (
                            <span className="text-[#73786E]">om {scenMonths} mnd</span>
                          ) : (
                            <span className="text-[#858A80]">—</span>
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
      </main>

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
          <p className="mb-6 text-[#60665C]">
            Er du sikker på at du vil slette dette? Handlingen kan ikke angres.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setDeleteConfirm(null)}
              className="flex-1 rounded-xl border border-[#171916]/15 py-3 text-sm font-semibold text-[#60665C] transition hover:bg-[#F8F7F2]"
            >
              Avbryt
            </button>
            <button
              onClick={() => {
                if (deleteConfirm.startsWith("goal-")) {
                  deleteGoal(deleteConfirm.replace("goal-", ""));
                } else {
                  deleteExpense(deleteConfirm);
                }
              }}
              className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white transition hover:bg-red-500"
            >
              Slett
            </button>
          </div>
        </Modal>
      )}
    </div>
    <PlatformNav />
    </>
  );
}
