"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { STORAGE_KEY } from "../budget/budget-core";
import { useStoredValue } from "../lib/browser-store";
import {
  ANNUAL_KEY, type Plan, type Entry, type Kind, type Frequency, type ImportMode, amountAt, editMoney, emptyPlan,
  entry, examplePlan, exportCsv, importBudget, kindNames, money, monthName, movePlan,
  parseMoney, parsePlan, project, shiftMonth, summarize, validMonth, type EditScope,
  editEntryAt, hasMonthOverride, nameAt, omitEntryMonth, restoreEntryMonth,
} from "./annual-core";

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const kinds: Kind[] = ["income", "expense", "saving"];
const frequencies: Record<Frequency, string> = { monthly: "Hver måned", once: "Én gang", annual: "Årlig" };
function currentMonth() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
function Arrow({ direction = "right" }: { direction?: "left" | "right" }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d={direction === "right" ? "M4 12h15m-6-6 6 6-6 6" : "M20 12H5m6-6-6 6 6 6"} />
  </svg>;
}

function Pencil() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="m4 16 12-12 4 4L8 20H4zM13 7l4 4"/>
  </svg>;
}
function Plus() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    <path d="M12 5v14M5 12h14"/>
  </svg>;
}

export default function AnnualPlanner() {
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  return ready ? <Planner /> : <div id="annual-initial-theme" className="annual-shell wrap" suppressHydrationWarning><h1>Årsplan</h1><p>Laster årsplanen …</p></div>;
}

type DialogState =
  | { type: "settings" }
  | { type: "import" }
  | { type: "entry"; id?: string; kind?: Kind }
  | { type: "edit"; id: string }
  | { type: "delete"; id: string }
  | { type: "replace"; mode: "empty" | "example" | "budget" };

function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className="annual-dialog" onCancel={close} aria-labelledby="annual-dialog-title">
    <div className="dialog-inner">
      <div className="dialog-head"><h2 id="annual-dialog-title">{title}</h2>
        <button type="button" className="icon-button" onClick={close} aria-label="Lukk">×</button></div>
      {children}
    </div>
  </dialog>;
}

function Planner() {
  const initial = useMemo(() => {
    let raw: string | null = null;
    let unavailable = false;
    try { raw = localStorage.getItem(ANNUAL_KEY); } catch { unavailable = true; }
    const parsed = raw ? parsePlan(raw) : null;
    return { raw, plan: parsed ?? examplePlan(currentMonth()), invalid: raw !== null && !parsed, unavailable };
  }, []);
  const [plan, setPlan] = useState<Plan>(initial.plan);
  const expected = useRef(initial.raw);
  const [invalid, setInvalid] = useState(initial.invalid);
  const [saved, setSaved] = useState(!!initial.raw && !initial.invalid);
  const [notice, setNotice] = useState(initial.unavailable ? "Nettleserlagring er utilgjengelig. Endringer kan ikke lagres." :
    initial.invalid ? "En lagret årsplan kunne ikke leses. Den er bevart. Velg en ny plan for å erstatte den." : "");
  const [selected, setSelected] = useState(0);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const dark = useStoredValue("william-world-quiz-theme") === "dark";
  const months = useMemo(() => project(plan), [plan]);
  const total = useMemo(() => summarize(months), [months]);
  const month = months[selected];
  const close = () => setDialog(null);

  function commit(next: Plan, replaceInvalid = false) {
    if (!parsePlan(JSON.stringify(next))) { setNotice("Planen inneholder ugyldige verdier og ble ikke lagret."); return false; }
    try {
      if (localStorage.getItem(ANNUAL_KEY) !== expected.current) {
        setNotice("Årsplanen er endret i en annen fane. Last siden på nytt før du fortsetter.");
        return false;
      }
      if (invalid && !replaceInvalid) {
        setNotice("Velg en ny plan for å erstatte den uleselige lagringen.");
        return false;
      }
      const raw = JSON.stringify(next);
      localStorage.setItem(ANNUAL_KEY, raw);
      expected.current = raw;
      setSaved(true); setInvalid(false);
    } catch {
      setNotice("Kunne ikke lagre i nettleseren. Endringen ble ikke gjort. Kontroller lagringstilgangen.");
      return false;
    }
    setPlan(next);
    setNotice("");
    return true;
  }
  function replace(mode: "empty" | "example" | "budget", importMode: ImportMode = "first") {
    let next: Plan;
    let message = mode === "empty" ? "Tom årsplan opprettet." : "Eksempelplan åpnet.";
    if (mode === "budget") {
      let raw: string | null;
      try { raw = localStorage.getItem(STORAGE_KEY); } catch { setNotice("Kunne ikke lese budsjettet fra nettleseren."); close(); return; }
      const imported = importBudget(raw, plan.start, importMode);
      if (!imported) { setNotice("Fant ingen gyldige budsjettdata som kan kopieres. Åpne budsjettplanleggeren og lagre et budsjett først."); close(); return; }
      next = imported.plan; message = imported.note;
    } else next = mode === "empty" ? emptyPlan(plan.start) : examplePlan(plan.start);
    if (commit(next, true)) { setSelected(0); setNotice(message); close(); }
  }
  function requestReplace(mode: "empty" | "example" | "budget") {
    if (mode === "budget") { setDialog({ type: "import" }); return; }
    if (saved || invalid) setDialog({ type: "replace", mode });
    else replace(mode);
  }
  function exportPlan() {
    const blob = new Blob([exportCsv(plan)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "aarsplan-" + plan.start + ".csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const active = plan.entries.filter(e => {
    const d = (Number(month.month.slice(0, 4)) - Number(e.start.slice(0, 4))) * 12 + Number(month.month.slice(5)) - Number(e.start.slice(5));
    return d >= 0 && (e.frequency === "monthly" || (e.frequency === "once" ? d === 0 : d % 12 === 0));
  });
  const insights = [
    total.firstOverdraft ? `Saldoen går under null i ${monthName(total.firstOverdraft.month)}.` :
      `Laveste saldo ved månedsslutt er ${money(total.low.balance)} i ${monthName(total.low.month)}.`,
    total.negative ? `${total.negative} av 12 måneder har negativ kontantstrøm etter sparing.` : "Alle 12 måneder har null eller positiv kontantstrøm etter sparing.",
  ];
  return <div className="annual-shell" data-theme={dark ? "dark" : "light"}>
    <div className="wrap annual-wrap">
      <div className="annual-crumb"><Link href="/budget">Budsjett</Link><span aria-hidden="true">/</span><span>Årsplan</span>
      </div>
      <header className="annual-heading">
        <div><p className="annual-kicker">Personlig økonomi</p><h1>Årsplan<span>.</span></h1></div>
        <p>Se hvordan inntekter, utgifter og sparing påvirker de neste 12 månedene.</p>
      </header>
      <section className="start-options" aria-label="Velg utgangspunkt">
        <span className="option-label">Utgangspunkt</span>
        <div className="option-buttons">
          <button onClick={() => requestReplace("empty")}>Start med et tomt budsjett</button>
          <button onClick={() => requestReplace("example")}>Utforsk et eksempel</button>
          <button onClick={() => requestReplace("budget")}>Hent fra budsjettplanleggeren</button>
        </div>
      </section>
      {notice && <div className="annual-notice" role="status">{notice}
        <button className="text-action" onClick={() => setNotice("")} aria-label="Skjul beskjed">×</button></div>}
      <div className="plan-toolbar">
        <button className="text-action" onClick={() => setDialog({ type: "settings" })}>Startmåned og startsaldo <span aria-hidden="true">↗</span></button>
        <span>{cap(monthName(plan.start, true))} – {monthName(months[11].month, true)}</span>
        <button className="text-action export-action" onClick={exportPlan}>Eksporter CSV <span aria-hidden="true">↓</span></button>
      </div>
      <section className="balance-section" aria-labelledby="balance-heading">
        <div className="balance-head">
          <div><p className="annual-kicker">Forventet sluttsaldo</p><h2 id="balance-heading" className={total.end < 0 ? "negative" : ""}>{money(total.end)}</h2>
            <p className="balance-caption">Tilgjengelig ved utgangen av {monthName(months[11].month, true)}</p></div>
          <div className="balance-stat"><span>Laveste månedssaldo</span><strong className={total.low.balance < 0 ? "negative" : ""}>{money(total.low.balance)}</strong><span>{cap(monthName(total.low.month, true))}</span></div>
        </div>
        <BalanceChart months={months} selected={selected} select={setSelected} start={plan.balance} />
        <div className="chart-key"><span className="key-line"/> Tilgjengelig saldo ved månedsslutt <span className="key-zero"/> Nullgrense</div>
        <div className="month-strip" aria-label="Velg måned">
          {months.map((m, i) => <button key={m.month} aria-pressed={selected === i} onClick={() => setSelected(i)}
            aria-label={cap(monthName(m.month, true))}>{monthName(m.month).slice(0, 3)}</button>)}
        </div>
      </section>
      <section className="year-totals" aria-label="Oppsummering for perioden">
        {[["Startsaldo", plan.balance], ["Inntekter", total.income], ["Utgifter", total.expense], ["Planlagt sparing", total.saving], ["Årsresultat", total.flow]].map(([label, value]) =>
          <div key={String(label)}><span>{label}</span><strong className={Number(value) < 0 ? "negative" : ""}>{money(Number(value))}</strong></div>)}
      </section>
      <p className="annual-help">Årsresultatet er inntekter minus utgifter og sparing. Sluttsaldoen inkluderer startsaldoen én gang.</p>
      <section className="month-detail" aria-labelledby="month-heading">
        <div className="detail-heading"><div><p className="annual-kicker">Månedsdetaljer</p><h2 id="month-heading">{cap(monthName(month.month, true))}</h2></div>
          <div className="month-arrows">
            <button className="icon-button" aria-label="Forrige måned" disabled={selected === 0} onClick={() => setSelected(selected - 1)}><Arrow direction="left"/></button>
            <button className="icon-button" aria-label="Neste måned" disabled={selected === 11} onClick={() => setSelected(selected + 1)}><Arrow/></button>
          </div>
        </div>
        <div className="detail-grid">
          <div className="entry-list">
            {kinds.map(kind => <div className="entry-group" key={kind}>
              <div className="group-head"><h3>{kindNames[kind]}</h3>
                <div className="group-tools"><strong>{money(month[kind])}</strong>
                  <button className="text-action add-kind" aria-label={`Legg til ${kindNames[kind].toLowerCase()}`} onClick={() => setDialog({ type: "entry", kind })}><Plus/></button>
                </div>
              </div>
              {active.filter(e => e.kind === kind).map(e => <button className="entry-row month-entry" key={e.id}
                onClick={() => setDialog({ type: "edit", id: e.id })} aria-label={`Rediger ${nameAt(e, month.month)}`}>
                <span>{nameAt(e, month.month)}<small>{frequencies[e.frequency]}{e.omitted?.includes(month.month) ? " · Utelatt denne måneden" : hasMonthOverride(e, month.month) ? " · Egen månedsverdi" : ""}</small></span>
                <span className="month-entry-end">{e.omitted?.includes(month.month) ? "Utelatt" : money(amountAt(e, month.month))}
                  <span className="edit-indicator" aria-hidden="true"><Pencil/></span>
                </span>
              </button>)}
              {!active.some(e => e.kind === kind) && <p className="annual-help">Ingen poster denne måneden.</p>}
            </div>)}
          </div>
          <aside className="month-summary">
            <h3>Denne måneden</h3>
            <div><span>Kontantstrøm</span><strong className={month.flow < 0 ? "negative" : ""}>{month.flow < 0 ? "− " + money(-month.flow) : money(month.flow)}</strong></div>
            <div><span>Saldo ved månedsslutt</span><strong className={month.balance < 0 ? "negative" : ""}>{money(month.balance)}</strong></div>
            <p className="annual-help">Kontantstrømmen er beløpet som er igjen etter utgifter og sparing.</p>
          </aside>
        </div>
      </section>
      <section className="observations"><h2>Dette viser planen</h2><ul>{insights.map(s => <li key={s}>{s}</li>)}</ul></section>
      <details className="all-entries"><summary>Alle poster i planen ({plan.entries.length})</summary>
        {plan.entries.map(e => <div className="entry-row" key={e.id}><span>{e.name}<small>{kindNames[e.kind]} · {frequencies[e.frequency]} · fra {monthName(e.start, true)}</small></span>
          <div className="row-actions"><button className="text-action entry-icon" aria-label={`Rediger ${e.name}`} onClick={() => setDialog({ type: "entry", id: e.id })}><Pencil/></button>
            <button className="text-action" onClick={() => setDialog({ type: "delete", id: e.id })}>Slett</button></div></div>)}
        <button className="text-action entry-icon" aria-label="Legg til post" onClick={() => setDialog({ type: "entry" })}><Plus/></button>
      </details>
      <p className="privacy-note">Planen lagres lokalt i denne nettleseren. Ingen tall sendes til en server. Eksporter en kopi hvis du vil beholde den.</p>
    </div>
    {dialog && <Editor key={JSON.stringify(dialog) + month.month} state={dialog} plan={plan} month={month.month} close={close}
      save={next => { if (commit(next)) close(); }} replace={replace} />}
  </div>;
}

function compact(n: number) {
  const abs = Math.abs(n) / 100;
  const sign = n < 0 ? "−" : "";
  if (abs >= 1000000) return sign + (abs / 1000000).toLocaleString("nb-NO", { maximumFractionDigits: 1 }) + " mill.";
  if (abs >= 1000) return sign + (abs / 1000).toLocaleString("nb-NO", { maximumFractionDigits: 1 }) + " tus.";
  return sign + abs.toLocaleString("nb-NO", { maximumFractionDigits: 1 });
}
function BalanceChart({ months, selected, select, start }: {
  months: ReturnType<typeof project>; selected: number; select: (i: number) => void; start: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const values = [start, ...months.map(m => m.balance), 0];
  const min = Math.min(...values), max = Math.max(...values);
  const range = max - min || 10000;
  const bottom = min - range * .12, top = max + range * .12;
  const x = (i: number) => 8 + i / 12 * 784;
  const y = (n: number) => 10 + (top - n) / (top - bottom) * 190;
  const points = [start, ...months.map(m => m.balance)];
  const line = points.map((v, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(v)}`).join(" ");
  const index = hover ?? selected;
  const ticks = [top, (top + bottom) / 2, bottom];
  const locate = (clientX: number, rect: DOMRect) => Math.max(0, Math.min(11, Math.round(((clientX - rect.left) / rect.width * 800 - 8) / 784 * 12) - 1));
  return <div className="balance-chart">
    <div className="chart-readout" aria-live="polite"><span>{cap(monthName(months[index].month, true))}</span><strong>{money(months[index].balance)}</strong></div>
    <div className="chart-frame">
      <div className="chart-axis" aria-hidden="true">{ticks.map((v, i) => <span key={i}>{compact(v)}</span>)}</div>
      <svg className="chart-plot" viewBox="0 0 800 210" preserveAspectRatio="none" role="img"
        aria-label="Forventet tilgjengelig saldo gjennom tolv måneder. Velg en måned med knappene under."
        onPointerMove={e => { if (e.pointerType === "mouse") setHover(locate(e.clientX, e.currentTarget.getBoundingClientRect())); }}
        onPointerLeave={() => setHover(null)}
        onPointerDown={e => { select(locate(e.clientX, e.currentTarget.getBoundingClientRect())); setHover(null); }}>
        {ticks.map((v, i) => <line key={i} x1="0" x2="800" y1={y(v)} y2={y(v)} className="chart-grid" vectorEffect="non-scaling-stroke"/>)}
        <line x1="0" x2="800" y1={y(0)} y2={y(0)} className="chart-zero" vectorEffect="non-scaling-stroke"/>
        <path d={line + ` L${x(12)},200 L${x(0)},200 Z`} className="chart-area"/>
        <path d={line} className="chart-line" vectorEffect="non-scaling-stroke"/>
        <line x1={x(index + 1)} x2={x(index + 1)} y1="6" y2="202" className="chart-guide" vectorEffect="non-scaling-stroke"/>
        {months.map((m, i) => <circle key={m.month} cx={x(i + 1)} cy={y(m.balance)} r={i === index ? 5 : 2.8}
          className={m.balance < 0 ? "chart-dot below" : "chart-dot"} vectorEffect="non-scaling-stroke"/>)}
      </svg>
    </div>
  </div>;
}

function Editor({ state, plan, month, close, save, replace }: {
  state: DialogState; plan: Plan; month: string; close: () => void; save: (p: Plan) => void;
  replace: (m: "empty" | "example" | "budget", mode?: ImportMode) => void;
}) {
  const original = (state.type === "entry" || state.type === "edit" || state.type === "delete") ?
    plan.entries.find(e => e.id === state.id) : undefined;
  const [name, setName] = useState(state.type === "edit" && original ? nameAt(original, month) : original?.name ?? "");
  const [kind, setKind] = useState<Kind>(original?.kind ?? (state.type === "entry" ? state.kind : undefined) ?? "expense");
  const [frequency, setFrequency] = useState<Frequency>(original?.frequency ?? "once");
  const [start, setStart] = useState(state.type === "settings" ? plan.start : original?.start ?? month);
  const [value, setValue] = useState(editMoney(state.type === "settings" ? plan.balance :
    state.type === "edit" && original ? amountAt(original, month) : original?.amount ?? 0));
  const [scope, setScope] = useState<EditScope>("month");
  const [replaceOverrides, setReplaceOverrides] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [importMode, setImportMode] = useState<ImportMode>("first");
  const [error, setError] = useState("");
  const available = Array.from({ length: 12 }, (_, i) => shiftMonth(plan.start, i));
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state.type === "settings") {
      const n = parseMoney(value, true);
      if (!validMonth(start) || !validMonth(shiftMonth(start, 11)) || n === null) {
        setError("Oppgi en gyldig startmåned og startsaldo, for eksempel 12 500,50."); return;
      }
      const moved = movePlan(plan, start);
      if (!parsePlan(JSON.stringify(moved))) { setError("Perioden kan ikke flyttes så langt."); return; }
      save({ ...moved, balance: n }); return;
    }
    const n = parseMoney(value);
    if (n === null) { setError("Oppgi et entydig, positivt beløp eller null, for eksempel 1 250,50."); return; }
    if (state.type === "edit" && original) {
      if (!name.trim() || name.trim().length > 100) { setError("Oppgi en beskrivelse på inntil 100 tegn."); return; }
      const edited = editEntryAt(original, month, name.trim(), n, scope, replaceOverrides);
      save({ ...plan, entries: plan.entries.map(item => item.id === original.id ? edited : item) }); return;
    }
    if (state.type === "entry") {
      if (!name.trim() || name.trim().length > 100 || !available.includes(start)) { setError("Oppgi navn og en måned i planen."); return; }
      if (original) {
        const scheduleChanged = start !== original.start || frequency !== original.frequency;
        const edited: Entry = { ...original, name: name.trim(), kind, frequency, start, amount: n,
          ...(scheduleChanged ? { changes: {}, overrides: {}, nameChanges: {}, nameOverrides: {}, omitted: [] } : {}) };
        save({ ...plan, entries: plan.entries.map(item => item.id === original.id ? edited : item) });
      } else {
        if (plan.entries.length >= 200) { setError("Planen kan ha inntil 200 poster."); return; }
        save({ ...plan, entries: [...plan.entries, entry(name.trim(), kind, n, start, frequency)] });
      }
    }
  }
  if (state.type === "edit" && original && deleting) return <Modal title="Fjerne posten?" close={close}>
    <p>«{nameAt(original, month)}» i {monthName(month, true)}.</p>
    <p className="annual-help">{original.frequency === "once" ? "Engangsposten fjernes fra planen." : "Velg om posten skal fjernes bare denne måneden eller fra hele planen."}</p>
    <div className="dialog-actions">
      <button className="secondary-action" onClick={() => setDeleting(false)}>Tilbake</button>
      {original.frequency !== "once" && <button className="secondary-action" onClick={() => save({ ...plan, entries: plan.entries.map(e => e.id === original.id ? omitEntryMonth(e, month) : e) })}>Fjern denne måneden</button>}
      <button className="primary-action" onClick={() => save({ ...plan, entries: plan.entries.filter(e => e.id !== original.id) })}>Slett {original.frequency === "once" ? "post" : "hele posten"}</button>
    </div>
  </Modal>;
  if (state.type === "import") return <Modal title="Hent fra budsjettplanleggeren" close={close}>
    <div className="annual-form">
      <p>Inntekt og utgifter kopieres til årsplanen. Faste utgifter gjentas hver måned. Datoer i budsjettet er merknader og brukes ikke som betalingsdatoer.</p>
      <fieldset><legend>Poster uten fast merking</legend>
        <label className="radio-label"><input type="radio" name="import-mode" checked={importMode === "first"} onChange={() => setImportMode("first")}/> Legg i startmåneden</label>
        <label className="radio-label"><input type="radio" name="import-mode" checked={importMode === "monthly"} onChange={() => setImportMode("monthly")}/> Gjenta hver måned</label>
      </fieldset>
      <p className="annual-help">Du kan flytte enkeltposter etterpå. Sparemål kopieres ikke som månedlig sparing. En eventuell lagret årsplan erstattes. Månedsbudsjettet beholdes uendret.</p>
      <div className="dialog-actions"><button className="secondary-action" onClick={close}>Avbryt</button>
        <button className="primary-action" onClick={() => replace("budget", importMode)}>Kopier budsjett</button></div>
    </div>
  </Modal>;
  if (state.type === "replace") return <Modal title="Erstatte årsplanen?" close={close}>
    <p>Den gjeldende årsplanen erstattes med {state.mode === "empty" ? "en tom plan" : state.mode === "example" ? "et eksempel" : "en kopi av budsjettet"}. Det eksisterende månedsbudsjettet endres ikke.</p>
    <div className="dialog-actions"><button className="secondary-action" onClick={close}>Avbryt</button>
      <button className="primary-action" onClick={() => replace(state.mode)}>Erstatt årsplan</button></div>
  </Modal>;
  if (state.type === "delete" && original) return <Modal title="Slette posten?" close={close}>
    <p>«{original.name}» slettes fra hele årsplanen, inkludert månedlige endringer.</p>
    <div className="dialog-actions"><button className="secondary-action" onClick={close}>Avbryt</button>
      <button className="primary-action" onClick={() => save({ ...plan, entries: plan.entries.filter(e => e.id !== original.id) })}>Slett post</button></div>
  </Modal>;
  const title = state.type === "settings" ? "Startmåned og startsaldo" : state.type === "edit" ? "Rediger " + original?.name :
    original ? "Rediger post" : "Legg til post";
  return <Modal title={title} close={close}>
    <form className="annual-form" onSubmit={submit}>
      {state.type === "settings" ? <>
        <label>Startmåned<input type="month" value={start} min="1900-01" max="9997-12" onChange={e => setStart(e.target.value)} required /></label>
        <label>Startsaldo (kr)<input inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} required /></label>
        <p className="annual-help">Når startmåneden endres, flyttes alle poster og månedlige endringer like mange måneder.</p>
      </> : state.type === "edit" ? <>
        <p className="dialog-month">{cap(monthName(month, true))} · {original ? kindNames[original.kind] : ""}</p>
        <label>Beskrivelse<input value={name} maxLength={100} onChange={e => setName(e.target.value)} required /></label>
        <label>Beløp (kr)<input inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} required /></label>
        {original && original.frequency !== "once" && <fieldset className="entry-scope"><legend>Endringen gjelder</legend>
          <label className="radio-label"><input type="radio" name="scope" checked={scope === "month"} onChange={() => setScope("month")}/>
            <span>Kun denne måneden<small>Andre måneder beholdes.</small></span></label>
          {original.frequency === "monthly" && <label className="radio-label"><input type="radio" name="scope" checked={scope === "forward"} onChange={() => setScope("forward")}/>
            <span>Denne og fremtidige måneder<small>Senere serieendringer erstattes. Egne månedsverdier beholdes.</small></span></label>}
          <label className="radio-label"><input type="radio" name="scope" checked={scope === "all"} onChange={() => setScope("all")}/>
            <span>Hele perioden<small>Grunnbeløp og beskrivelse endres for hele serien. Tidligere serieendringer erstattes.</small></span></label>
          {scope === "all" && <label className="check-label"><input type="checkbox" checked={replaceOverrides} onChange={e => setReplaceOverrides(e.target.checked)}/> Erstatt også egne månedsverdier</label>}
        </fieldset>}
        {original && hasMonthOverride(original, month) && <button type="button" className="text-action" onClick={() =>
          save({ ...plan, entries: plan.entries.map(e => e.id === original.id ? restoreEntryMonth(e, month) : e) })}>Gjenopprett månedens grunnverdi</button>}
      </> : <>
        <label>Navn<input value={name} maxLength={100} onChange={e => setName(e.target.value)} placeholder="For eksempel bilreparasjon" required /></label>
        <label>Type<select value={kind} onChange={e => setKind(e.target.value as Kind)}>
          {kinds.map(k => <option key={k} value={k}>{kindNames[k]}</option>)}</select></label>
        <label>Beløp (kr)<input inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} required /></label>
        <label>Første måned<select value={start} onChange={e => setStart(e.target.value)}>
          {available.map(m => <option key={m} value={m}>{cap(monthName(m, true))}</option>)}</select></label>
        <label>Gjentakelse<select value={frequency} onChange={e => setFrequency(e.target.value as Frequency)}>
          {(Object.keys(frequencies) as Frequency[]).map(f => <option key={f} value={f}>{frequencies[f]}</option>)}</select></label>
        {original && <p className="annual-help">Endring av første måned eller gjentakelse fjerner tidligere beløpsoverstyringer for posten.</p>}
      </>}
      <p className="annual-help">Bruk for eksempel 12 345,50 eller 12345.50.</p>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="dialog-actions">
        {state.type === "edit" && original && <button type="button" className="text-action delete-action" onClick={() => setDeleting(true)}>Slett</button>}
        {state.type === "entry" && original && <button type="button" className="text-action" onClick={() => {
          if (window.confirm(`Slette «${original.name}» fra hele planen?`)) save({ ...plan, entries: plan.entries.filter(e => e.id !== original.id) });
        }}>Slett post</button>}
        <button type="button" className="secondary-action" onClick={close}>Avbryt</button>
        <button type="submit" className="primary-action">Lagre</button>
      </div>
    </form>
  </Modal>;
}
