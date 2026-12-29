import { useId, useState, type CSSProperties } from "react";
import { limits, initialPlan, type Plan, type Quantity } from "./projection";
import { number, parseQuantity } from "./numbers";

const icons = {
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  info: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 11v6M12 7v.5",
  down: "M6 9l6 6 6-6",
  right: "M4 12h16M14 6l6 6-6 6",
  settings: "M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6h4V4zM13 14v6h4v-6z",
  chart: "M3 4v16h18M6 16l5-6 4 2 6-8",
  table: "M3 4h18v16H3zM3 10h18M3 15h18M9 4v16",
  close: "M5 5l14 14M5 19 19 5",
  plus: "M12 4v16M4 12h16",
  copy: "M9 9h12v12H9zM15 6V3H3v12h3",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7",
  plans: "M3 19h18M5 15l5-6 4 3 6-9M5 19v-1m5 1v-4m5 4v-2m5 2v-9",
  more: "M12 4v16M4 12h16M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20",
  delay: "M5 2h14M5 22h14M7 2v5l5 5-5 5v5m10 0v-5l-5-5 5-5V2M9 19h6",
  fees: "M5 19 19 5M7 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6M17 14a3 3 0 1 0 0 6 3 3 0 1 0 0-6",
  goal: "M5 22V3c6-4 9 4 15 0v10c-6 4-9-4-15 0",
  cross: "M2 16h20M3 21Q15 21 20 3m-6 3 6-3 1 6",
};
export function Icon({ name, size = 18 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
    >
      <path d={icons[name]} />
    </svg>
  );
}
const labels: Record<Quantity, string> = {
  start: "Startkapital",
  monthly: "Månedlig sparing",
  rate: "Årlig avkastning",
  years: "Spareperiode",
  increase: "Årlig økning i sparebeløp",
  fee: "Årlig fondsgebyr",
  inflation: "Forventet inflasjon",
  amount: "Ekstra innskudd",
  month: "Fra måned",
  length: "Varighet",
  delay: "Ventetid",
  goal: "Sparemål",
  more: "Ekstra per måned",
};
const units: Partial<Record<Quantity, string>> = {
  rate: "%",
  increase: "%",
  fee: "%",
  inflation: "%",
  years: "år",
  month: "",
  length: "md.",
  delay: "år",
};
const rails: Partial<Record<Quantity, [number, number, number]>> = {
  start: [0, 500000, 5000],
  monthly: [0, 20000, 100],
  rate: [-5, 15, 0.1],
  years: [1, 60, 1],
};

type FieldProps = {
  kind: Quantity;
  value: number;
  change: (v: number) => void;
  label?: string;
  reset?: number;
};
export function Field({ kind, value, change, label = labels[kind], reset }: FieldProps) {
  const id = useId(),
    [draft, setDraft] = useState<string | null>(null);
  const unit = units[kind] ?? "kr",
    rail = rails[kind],
    [lo, hi, whole] = limits[kind];
  const invalid = draft !== null && parseQuantity(draft, kind) === null;
  const apply = (v: number) => {
    setDraft(null);
    change(v);
  };
  const display = draft ?? number(value);
  const name =
    (kind === "rate" ? "Forventet årlig avkastning" : label) +
    (unit ? " i " + (unit === "%" ? "prosent" : unit) : "");
  // Utvid skalaen ved manuell inntasting, men behold den nøyaktige verdien i feltet.
  const min = rail && value < rail[0] ? lo : (rail?.[0] ?? 0);
  const max = rail && value > rail[1] ? Math.min(hi, 10 ** Math.ceil(Math.log10(value))) : (rail?.[1] ?? 1);
  return (
    <div className={"field" + (rail ? " slider" : "")} data-kind={kind}>
      {kind === "rate" && (
        <button
          className="sign"
          aria-label="Bytt fortegn på avkastningen"
          disabled={value > 99}
          onClick={() => apply(-value)}
        >
          ±
        </button>
      )}
      <label>
        <span>{label}</span>
        <span className={"box" + (display.length > 10 ? " largeNumber" : "")}>
          <input
            inputMode={whole ? "numeric" : "decimal"}
            type="text"
            aria-label={name}
            aria-invalid={invalid}
            aria-describedby={invalid ? id : undefined}
            value={display}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              const text = e.target.value;
              setDraft(text);
              const next = parseQuantity(text, kind);
              if (next !== null) change(next);
            }}
            onBlur={() => {
              if (!invalid) setDraft(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape" && draft !== null) {
                e.preventDefault();
                e.stopPropagation();
                setDraft(null);
              }
            }}
          />
          <span>{unit}</span>
        </span>
      </label>
      {rail && (
        <input
          type="range"
          aria-label={name + ", glidebryter"}
          aria-valuetext={number(value) + " " + unit}
          min={min}
          max={max}
          step={rail[2]}
          value={value}
          onChange={(e) => apply(e.target.valueAsNumber)}
          style={{ "--pos": (100 * (value - min)) / (max - min) + "%" } as CSSProperties}
        />
      )}
      {invalid && (
        <div className="error" id={id} role="alert">
          Bruk {whole ? "hele tall" : "tall med inntil to desimaler"} fra {number(lo)} til {number(hi)}. Vi
          regner med {number(value)} {unit}.{" "}
          <button className="text" onClick={() => setDraft(null)}>
            Angre
          </button>
        </div>
      )}
      {reset !== undefined && (
        <button
          className="text undo"
          onClick={() => apply(reset)}
          aria-label={"Nullstill " + label.toLowerCase()}
        >
          <Icon name="reset" size={16} />
        </button>
      )}
    </div>
  );
}

export type EditorProps = { plan: Plan; update: (p: Plan) => void };
export function Editor({ plan, update }: EditorProps) {
  const input = (
    k: "start" | "monthly" | "rate" | "years" | "increase" | "fee" | "inflation",
    reset?: number,
  ) => <Field key={k} kind={k} value={plan[k]} change={(v) => update({ ...plan, [k]: v })} reset={reset} />;
  return (
    <>
      <div className="inputs">
        {input("start")}
        {input("monthly")}
        {input("rate")}
        {input("years")}
      </div>
      <details className="advanced">
        <summary>
          <Icon name="settings" />
          Flere innstillinger
          <Icon name="down" />
        </summary>
        <div className="advbody">
          {input("increase", initialPlan.increase)}
          <p className="small">Første økning kommer i måned 13. Den gjelder bare faste innskudd.</p>
          {input("fee", initialPlan.fee)}
          <p className="small">Bruk avkastning før gebyr. Vi trekker kostnaden hver måned.</p>
          {input("inflation", initialPlan.inflation)}
          <p className="small">Prisveksten bestemmer hvor mye du kan kjøpe for pengene.</p>
          <div className="timing">
            <label>
              Innskudd
              <select
                value={plan.early ? "start" : "end"}
                onChange={(e) => update({ ...plan, early: e.target.value === "start" })}
              >
                <option value="end">Månedsslutt</option>
                <option value="start">Månedsstart</option>
              </select>
            </label>
            <button
              className="text"
              aria-label="Nullstill innskuddstidspunkt"
              onClick={() => update({ ...plan, early: false })}
            >
              <Icon name="reset" size={16} />
            </button>
          </div>
          <p className="small">Ved månedsstart får innskuddet avkastning allerede samme måned.</p>
          {(["extras", "pauses"] as const).map((key) => {
            const extra = key === "extras",
              title = extra ? "innskudd" : "pause";
            const entries = plan[key];
            return (
              <section key={key} className="events">
                <h3>{extra ? "Ekstra innskudd" : "Sparepauser"}</h3>
                <p className="small">
                  {extra
                    ? "Måned 1 er den første sparemåneden."
                    : "En pause stopper bare faste innskudd. Årlig økning følger kalenderen."}
                </p>
                {entries.map((entry, i) => {
                  const modify = (k: string, v: number) =>
                    update({
                      ...plan,
                      [key]: entries.map((item, j) => (i === j ? { ...item, [k]: v } : item)),
                    });
                  return (
                    <div key={i} role="group" aria-label={title + " " + (i + 1)}>
                      <div className="event">
                        <Field
                          kind="month"
                          label={extra ? "Måned" : "Fra måned"}
                          value={entry.month}
                          change={(v) => modify("month", v)}
                        />
                        {"amount" in entry ? (
                          <Field
                            kind="amount"
                            label="Beløp"
                            value={entry.amount}
                            change={(v) => modify("amount", v)}
                          />
                        ) : (
                          <Field kind="length" value={entry.length} change={(v) => modify("length", v)} />
                        )}
                        <button
                          className="text"
                          aria-label={"Fjern " + title + " " + (i + 1)}
                          onClick={() => update({ ...plan, [key]: entries.filter((_, j) => i !== j) })}
                        >
                          <Icon name="close" />
                        </button>
                      </div>
                      {entry.month > plan.years * 12 && (
                        <p className="warning">Starter etter spareperioden.</p>
                      )}
                    </div>
                  );
                })}
                <button
                  className="text"
                  onClick={() =>
                    update(
                      extra
                        ? { ...plan, extras: [...plan.extras, { month: 1, amount: 10000 }] }
                        : { ...plan, pauses: [...plan.pauses, { month: 1, length: 3 }] },
                    )
                  }
                >
                  <Icon name="plus" />
                  Legg til {title}
                </button>
              </section>
            );
          })}
        </div>
      </details>
    </>
  );
}
