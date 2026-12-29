import { useState, type ReactNode } from "react";
import { Chart, CompareChart, DataTable, Dot, colors, series } from "./chart";
import { Field, Editor, Icon, type EditorProps } from "./controls";
import {
  initialPlan,
  experiment,
  difference,
  project,
  solveGoal,
  type Plan,
  type Projection,
} from "./projection";
import { kr, signed, percent, duration, number } from "./numbers";

export const questions = {
  more: "Hva om jeg sparer litt mer?",
  delay: "Hva koster det å vente?",
  fees: "Hva koster fondsgebyrene?",
  goal: "Hvor mye må jeg spare?",
  cross: "Når jobber pengene mer enn deg?",
  plans: "Sammenlign scenarioer",
};
export type Topic = keyof typeof questions;
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="row">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  );
}
export function Metric({ label, amount, note }: { label: string; amount: string; note?: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <b>{amount}</b>
      {note && <small>{note}</small>}
    </div>
  );
}
function Choices({
  values,
  value,
  choose,
  unit = "kr",
}: {
  values: number[];
  value: number;
  choose: (v: number) => void;
  unit?: string;
}) {
  return (
    <div className="chips">
      {values.map((v) => (
        <button key={v} aria-pressed={value === v} onClick={() => choose(v)}>
          {number(v)} {unit}
        </button>
      ))}
    </div>
  );
}
function Goal({ plan, update }: EditorProps) {
  const [target, setTarget] = useState(1000000);
  const { need, when, overLimit } = solveGoal(plan, target);
  const lines = [series(project(plan), 0, "Som i dag")];
  if (need !== null) lines.push(series(project({ ...plan, monthly: need }), 1, "Med målbeløpet"));
  return (
    <div className="experiment">
      <div className="question">
        <h2>{questions.goal}</h2>
        <Choices values={[100000, 500000, 1000000, 5000000]} value={target} choose={setTarget} />
        <Field kind="goal" value={target} change={setTarget} />
        <p className="small">
          Målet er i fremtidige kroner ved utgangen av år {plan.years}. Vi beholder årlige økninger, pauser og
          ekstra innskudd. Endre spareplanen øverst for å prøve en annen tid eller avkastning.
        </p>
        {need !== null && need !== plan.monthly && (
          <button className="solid" onClick={() => update({ ...plan, monthly: need })}>
            Bruk {kr(need, true)} i spareplanen
          </button>
        )}
      </div>
      <div className="answer">
        <span>Nødvendig månedsbeløp fra start</span>
        <strong aria-live="polite">
          {need !== null
            ? kr(need, true)
            : overLimit
              ? "Over 1 mrd. kr per måned"
              : "Ingen aktive innskuddsmåneder"}
        </strong>
        <h3>Når når jeg sparemålet mitt?</h3>
        <Row label={"Med " + kr(plan.monthly, true) + " per måned fra start"}>
          {when === null ? "Ikke nådd på 100 år" : when === 0 ? "Allerede nådd" : duration(when)}
        </Row>
        <p className="small">
          Vi sjekker første månedsslutt med minst målsummen, også etter valgt spareperiode. Verdien kan senere
          falle under målet.
        </p>
        <CompareChart title="Utvikling mot sparemålet" lines={lines} reference={target} />
      </div>
    </div>
  );
}
function Cross({ s }: { s: Projection }) {
  const f = s.crossover;
  return (
    <div className="experiment">
      <div className="question">
        <h2>{questions.cross}</h2>
        <p>
          Vi sammenligner årlig avkastning etter gebyr med faste og ekstra innskudd i samme spareår.
          Startkapitalen teller ikke som innskudd det første året.
        </p>
        <p className="small">
          En pause kan gi et tidlig krysningspunkt. Avkastningen er usikker, og tallene sier ikke om du kan
          leve av sparingen.
        </p>
      </div>
      <div className="answer">
        <span>Første år med høyere avkastning enn innskudd</span>
        <strong aria-live="polite">{f ? "År " + f.month / 12 : "Ikke i perioden"}</strong>
        <p>
          {f
            ? "I år " +
              f.month / 12 +
              " er beregnet avkastning " +
              kr(f.yearNet, true) +
              ". Du setter selv inn " +
              kr(f.yearPaid, true) +
              " det året."
            : "Med disse tallene overstiger avkastningen aldri innskuddene i et helt spareår."}
        </p>
        <CompareChart
          title="Avkastning og innskudd per år"
          annual
          marker={f ? { index: f.month / 12, label: "År " + f.month / 12 } : undefined}
          lines={[
            { rows: s.years, key: "yearNet", name: "Avkastning", color: "pine" },
            { rows: s.years, key: "yearPaid", name: "Innskudd", color: "clay", dash: "7 4" },
          ]}
        />
      </div>
    </div>
  );
}
function TryChange({ topic, plan }: { topic: "more" | "delay" | "fees"; plan: Plan }) {
  const waiting = topic === "delay",
    fees = topic === "fees";
  const [amount, setAmount] = useState(fees ? 0.15 : waiting ? 5 : 500);
  const [second, setSecond] = useState(1.5);
  const comparison = experiment(plan, topic, amount, second);
  const aName = fees ? "Fond A" : waiting ? "Starter nå" : "Sparer mer",
    bName = fees ? "Fond B" : waiting ? "Venter" : "Som i dag";
  return (
    <div className="experiment">
      <div className="question">
        <h2>{questions[topic]}</h2>
        {fees ? (
          <>
            <Field kind="fee" label="Fond A per år" value={amount} change={setAmount} />
            <Field kind="fee" label="Fond B per år" value={second} change={setSecond} />
            <p className="small">
              Begge fond får {number(plan.rate)} % årlig avkastning før gebyr. Satsene erstatter planens
              gebyr. Tapt vekst er avkastningen gebyrene kunne ha gitt i et fond uten kostnader.
            </p>
          </>
        ) : (
          <>
            <Choices
              values={waiting ? [1, 3, 5, 10] : [100, 250, 500, 1000]}
              value={amount}
              choose={setAmount}
              unit={waiting ? "år" : "kr"}
            />
            <Field kind={waiting ? "delay" : "more"} value={amount} change={setAmount} />
            <p className="small">
              {waiting
                ? "Begge slutter etter " +
                  plan.years +
                  " år. Mens du venter, står startkapital og ekstra innskudd uten rente eller gebyr. Faste innskudd uteblir. Økninger og pauser følger den opprinnelige kalenderen." +
                  (amount >= plan.years ? " Ventetiden dekker hele perioden." : "")
                : "Det ekstra beløpet følger samme årlige økning og samme pauser som resten av sparingen."}
            </p>
          </>
        )}
      </div>
      {comparison ? (
        <div className="answer">
          <span>
            {fees
              ? "Fond A minus fond B"
              : waiting
                ? "Forskjell ved å starte nå"
                : "Ekstra ved slutten av perioden"}
          </span>
          <strong aria-live="polite">{signed(comparison.diff.value)}</strong>
          {fees ? (
            <DataTable
              caption="Kostnader og sluttverdier"
              headers={["Etter " + plan.years + " år", aName, bName]}
              rows={[
                ["Sluttverdi", kr(comparison.a.last.value), kr(comparison.b.last.value)],
                ["Trukket i gebyr", kr(comparison.a.last.fees), kr(comparison.b.last.fees)],
                ["Tapt vekst", kr(comparison.a.last.lost), kr(comparison.b.last.lost)],
              ]}
            />
          ) : (
            <div className="ledger">
              <Row label={aName}>{kr(comparison.a.last.value)}</Row>
              <Row label={bName}>{kr(comparison.b.last.value)}</Row>
              <Row label={waiting ? "Innskudd du går glipp av" : "Ekstra innskudd"}>
                {kr(comparison.diff.paid)}
              </Row>
              <Row label={waiting ? "Forskjell i avkastning" : "Ekstra avkastning"}>
                {signed(comparison.diff.net)}
              </Row>
            </div>
          )}
          <CompareChart
            title={questions[topic]}
            lines={[series(comparison.a, 0, aName), series(comparison.b, 1, bName)]}
          />
        </div>
      ) : (
        <p role="alert">Samlet månedsbeløp kan ikke overstige én milliard kroner.</p>
      )}
    </div>
  );
}
export function Explore({ topic, plan, update }: EditorProps & { topic: Exclude<Topic, "plans"> }) {
  return (
    <>
      <details className="assumptions">
        <summary>
          <Icon name="settings" />
          Endre spareplan · {kr(plan.start, true)} ved start · {kr(plan.monthly, true)}/md. · {plan.years} år
          · {percent(plan.rate)} avkastning · {percent(plan.fee)} gebyr
          <Icon name="down" />
        </summary>
        <div className="assumeFields">
          <Editor plan={plan} update={update} />
        </div>
      </details>
      {topic === "goal" ? (
        <Goal plan={plan} update={update} />
      ) : topic === "cross" ? (
        <Cross s={project(plan)} />
      ) : (
        <TryChange topic={topic} plan={plan} />
      )}
    </>
  );
}

export type Scenario = { id: number; name: string; plan: Plan };
export function starterPlans(plan: Plan): Scenario[] {
  return [
    { id: 1, name: "Plan A", plan },
    {
      id: 2,
      name: "Plan B",
      plan: { ...plan, monthly: plan.monthly <= 999999000 ? plan.monthly + 1000 : plan.monthly },
    },
  ];
}
export function Compare({
  plans,
  setPlans,
  base,
}: {
  plans: Scenario[];
  setPlans: (p: Scenario[]) => void;
  base: Plan;
}) {
  const [active, select] = useState(0),
    [real, setReal] = useState(false),
    [version, reset] = useState(0);
  const selected = plans[active];
  const change = (patch: Partial<Scenario>) =>
    setPlans(plans.map((s, i) => (i === active ? { ...s, ...patch } : s)));
  const copy = () => {
    const id = [1, 2, 3].find((i) => !plans.some((s) => s.id === i));
    if (id) {
      setPlans([...plans, { id, name: "Plan " + ["A", "B", "C"][id - 1], plan: selected.plan }]);
      select(plans.length);
    }
  };
  const names = plans.map((s, i) => s.name.trim() || "Plan " + (i + 1));
  const labels = names.map((name, i) =>
    names.filter((n) => n === name).length > 1 ? name + " (" + (i + 1) + ")" : name,
  );
  const sims = plans.map((s) => project(s.plan));
  const lines = sims.map((s, i) => series(s, i, labels[i], real));
  const baseResult = sims[0].last;
  return (
    <>
      <h2>{questions.plans}</h2>
      <p className="small">Planene er egne kopier. Du kan endre dem uten å påvirke hovedberegningen.</p>
      <div className="compare">
        <div className="controls">
          <div className="picker">
            {plans.map((s, i) => (
              <button key={s.id} aria-pressed={active === i} onClick={() => select(i)}>
                <Dot color={colors[i]} />
                {labels[i]}
              </button>
            ))}
            {plans.length < 3 && (
              <button className="text" onClick={copy}>
                <Icon name="plus" />
                Ny
              </button>
            )}
          </div>
          <label className="rename">
            Navn på plan
            <input
              type="text"
              maxLength={28}
              value={selected.name}
              autoComplete="off"
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <Editor
            key={selected.id + "-" + version}
            plan={selected.plan}
            update={(plan) => change({ plan })}
          />
          <div className="manage">
            {plans.length < 3 && (
              <button className="text" onClick={copy}>
                <Icon name="copy" size={16} />
                Dupliser
              </button>
            )}
            <button
              className="text"
              onClick={() => {
                change({ plan: initialPlan, name: "Plan " + ["A", "B", "C"][selected.id - 1] });
                reset(version + 1);
              }}
            >
              <Icon name="reset" size={16} />
              Nullstill
            </button>
            {plans.length > 1 && (
              <button
                className="text"
                onClick={() => {
                  setPlans(plans.filter((_, i) => i !== active));
                  select(Math.max(0, active - 1));
                }}
              >
                <Icon name="trash" size={16} />
                Fjern
              </button>
            )}
          </div>
          <button
            className="text"
            onClick={() => {
              change({ plan: base });
              reset(version + 1);
            }}
          >
            Hent tall fra hovedberegningen
          </button>
        </div>
        <div className="output">
          <div className="comparehead">
            <h3>Sluttverdi</h3>
            <div className="segment">
              <button aria-pressed={!real} onClick={() => setReal(false)}>
                Nominelt
              </button>
              <button aria-pressed={real} onClick={() => setReal(true)}>
                Dagens kroner
              </button>
            </div>
          </div>
          <div className={"totals count" + plans.length} aria-live="polite">
            {sims.map((s, i) => (
              <div key={i}>
                <span>
                  <Dot color={colors[i]} dashed={i > 0} />
                  {labels[i]} · {s.plan.years} år
                </span>
                <b>{kr(real ? s.last.real : s.last.value)}</b>
              </div>
            ))}
          </div>
          <Chart title={real ? "Planer i dagens kroner" : "Nominell verdi per plan"} lines={lines} />
          {new Set(plans.map((s) => s.plan.years)).size > 1 && (
            <p className="warning">
              Ulike sluttdatoer. Hver kurve stopper ved sin egen sluttdato. Vi sammenligner sluttsummene på
              disse datoene.
            </p>
          )}
          {sims.slice(1).map((s, i) => {
            const diff = difference(s.last, baseResult);
            return (
              <div className="delta" key={i}>
                <b>
                  {labels[i + 1]} mot {labels[0]}
                </b>
                <Metric
                  label={real ? "Kjøpekraft" : "Sluttverdi"}
                  amount={signed(real ? diff.real : diff.value)}
                />
                <Metric label="Innskudd" amount={signed(diff.paid)} />
                <Metric label="Avkastning" amount={signed(diff.net)} />
              </div>
            );
          })}
          {real && <p className="small">Innskudd og avkastning vises nominelt.</p>}
        </div>
      </div>
      <div className="overview">
        <h3>Planene i tall</h3>
        <DataTable
          caption="Spareplaner og sluttverdier"
          headers={["Forutsetning", ...labels]}
          rows={[
            ["Startkapital", ...plans.map((s) => kr(s.plan.start, true))],
            ["Per måned", ...plans.map((s) => kr(s.plan.monthly, true))],
            ["Spareperiode", ...plans.map((s) => s.plan.years + " år")],
            ["Årlig avkastning", ...plans.map((s) => percent(s.plan.rate))],
            ["Årlig økning", ...plans.map((s) => percent(s.plan.increase))],
            ["Fondsgebyr", ...plans.map((s) => percent(s.plan.fee))],
            ["Inflasjon", ...plans.map((s) => percent(s.plan.inflation))],
            ["Sluttverdi", ...sims.map((s) => kr(s.last.value))],
            ["Totalt innskutt", ...sims.map((s) => kr(s.last.paid))],
            ["Avkastning", ...sims.map((s) => kr(s.last.net))],
            ["Trukket i gebyr", ...sims.map((s) => kr(s.last.fees))],
            ["Dagens kroner", ...sims.map((s) => kr(s.last.real))],
          ]}
        />
        <details>
          <summary>
            År for år · alle planer
            <Icon name="down" />
          </summary>
          <DataTable
            caption="Utvikling per plan"
            headers={["År", ...labels]}
            rows={Array.from({ length: Math.max(...sims.map((s) => s.years.length)) }, (_, i) => [
              i,
              ...sims.map((s) => (s.years[i] ? kr(real ? s.years[i].real : s.years[i].value) : "–")),
            ])}
          />
        </details>
      </div>
    </>
  );
}
