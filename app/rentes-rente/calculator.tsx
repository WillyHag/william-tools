"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { useStoredValue } from "../lib/browser-store";
import { useDialogFocus, trapDialogTab } from "../lib/dialog-focus";
import { Sprout } from "../components/sprout";
import { type Plan, type Projection, initialPlan, project, firstMonth, milestones } from "./projection";
import { kr, percent, duration } from "./numbers";
import { Editor, Icon, Field } from "./controls";
import { Chart, AnnualTable, Legend, series } from "./chart";
import { Metric, Row, Compare, Explore, starterPlans, questions, type Topic, type Scenario } from "./explore";

function Dialog({ label, close, children }: { label: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useDialogFocus(ref);
  return (
    <dialog
      className={label === "Nullstill alle tall" ? "confirm" : undefined}
      ref={ref}
      aria-label={label}
      onKeyDown={trapDialogTab}
      onCancel={close}
    >
      <div className="dialogtop">
        <button className="text" onClick={close}>
          Lukk
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function Results({ s, open }: { s: Projection; open: (t: Topic) => void }) {
  const [table, showTable] = useState(false),
    [real, showReal] = useState(false);
  const [selected, select] = useState<number | null>(null),
    [custom, customize] = useState(1000000);
  const r = s.last;
  const choices = milestones.filter((m) => m > s.plan.start && firstMonth(s, m) !== null);
  const suggested = choices.includes(1000000)
    ? 1000000
    : (choices[0] ?? milestones.find((m) => m > s.plan.start) ?? milestones.at(-1)!);
  const target = selected === -1 ? custom : (selected ?? suggested);
  const hit = firstMonth(s, target);
  const lines = [
    series(s, 0, "Verdi"),
    { ...series(s, 1, "Innskudd"), key: "paid" as const, color: "gold", dash: "" },
  ];
  if (real) lines.push({ ...series(s, 2, "Dagens kroner", true), dash: "5 5" });
  return (
    <div className="output">
      <div className="summary">
        <div aria-live="polite" aria-atomic="true">
          <h2>Beregnet sluttverdi etter {s.plan.years} år</h2>
          <div className={"big" + (kr(r.value).length > 14 ? " long" : "")} data-result={r.value}>
            {kr(r.value).slice(0, -3)}
            <span> kr</span>
          </div>
        </div>
        <div className="segment">
          <button aria-pressed={!table} onClick={() => showTable(false)}>
            <Icon name="chart" size={16} />
            Graf
          </button>
          <button aria-pressed={table} onClick={() => showTable(true)}>
            <Icon name="table" size={16} />
            Tabell
          </button>
        </div>
      </div>
      {table ? (
        <AnnualTable s={s} />
      ) : (
        <>
          <div className="keyline">
            <Legend lines={lines.slice(0, 2)} />
            <button className="real" aria-pressed={real} onClick={() => showReal(!real)}>
              <i aria-hidden="true">{real ? "✓" : ""}</i>Dagens kroner
            </button>
          </div>
          <Chart
            title="Utvikling i spareperioden"
            lines={lines}
            stack
            marker={hit !== null ? { index: hit, label: kr(target, true) } : undefined}
          />
          <div className="mile">
            <label>
              Milepæl
              <select
                aria-label="Velg milepæl"
                value={selected ?? suggested}
                onChange={(e) => select(Number(e.target.value))}
              >
                {milestones.map((m) => (
                  <option key={m} value={m}>
                    {kr(m)}
                  </option>
                ))}
                <option value={-1}>Eget beløp</option>
              </select>
            </label>
            {selected === -1 && <Field kind="goal" label="Egen milepæl" value={custom} change={customize} />}
            <span aria-live="polite">
              {hit === null
                ? "Ikke nådd i perioden"
                : hit === 0
                  ? "Nådd ved start"
                  : "Nås etter " + duration(hit)}
            </span>
          </div>
        </>
      )}
      <div className="metrics">
        <Metric label="Totalt innskutt" amount={kr(r.paid)} />
        <Metric
          label="Samlet avkastning"
          amount={kr(r.net)}
          note={
            s.share !== null
              ? percent(s.share) + " av sluttverdien"
              : r.net < 0
                ? "Tap etter gebyr"
                : "Ingen verdi å fordele"
          }
        />
        <Metric
          label="I dagens kroner"
          amount={kr(r.real)}
          note={percent(s.plan.inflation) + " årlig inflasjon"}
        />
      </div>
      <details className="break">
        <summary>
          Detaljer om sparingen
          <Icon name="down" />
        </summary>
        <div className="ledger">
          <Row label="Startkapital">{kr(s.plan.start, true)}</Row>
          <Row label="Samlede gebyrer">{kr(r.fees)}</Row>
          <Row label="Tapt vekst på gebyrene">{kr(r.lost)}</Row>
          <Row label="Årlig realavkastning etter gebyr">{percent(s.realRate)}</Row>
          <Row label="Beregnet avkastning siste år">{kr(r.yearNet)}</Row>
          <Row label="Milepæler i perioden">
            {choices.length ? choices.map((m) => kr(m)).join(" · ") : "Ingen nye milepæler"}
          </Row>
        </div>
        <button className="text" onClick={() => open("cross")}>
          {questions.cross}
          <Icon name="right" />
        </button>
      </details>
    </div>
  );
}

export default function Calculator() {
  const dark = useStoredValue("william-world-quiz-theme") === "dark";
  const [plan, update] = useState<Plan>(initialPlan),
    [plans, setPlans] = useState<Scenario[]>([]);
  const [topic, setTopic] = useState<Topic | "reset" | null>(null),
    [version, reset] = useState(0);
  const s = useMemo(() => project(plan), [plan]);
  function open(t: Topic) {
    if (t === "plans" && !plans.length) setPlans(starterPlans(plan));
    setTopic(t);
  }
  const close = () => setTopic(null);
  return (
    <div className="compound" data-theme={dark ? "dark" : "light"}>
      <div className="title">
        <Sprout />
        <h1>
          Rentes rente-kalkulator<span>.</span>
        </h1>
        <div className="actions">
          <a className="text" href="#regnemate">
            <Icon name="info" />
            Slik regner vi
          </a>
          <button className="text" onClick={() => setTopic("reset")}>
            <Icon name="reset" />
            Nullstill
          </button>
        </div>
      </div>
      <section key={version} className="simple" aria-label="Spareplan og beregnet resultat">
        <div className="controls">
          <Editor plan={plan} update={update} />
        </div>
        <Results s={s} open={open} />
      </section>
      <p className="risk">Regneeksempel før skatt. Avkastningen kan variere, og du kan tape penger.</p>
      <section className="explore">
        <h2>Utforsk sparingen</h2>
        <div className="links">
          {(Object.keys(questions) as Topic[]).map((k) => (
            <button key={k} aria-haspopup="dialog" onClick={() => open(k)}>
              <Icon name={k} size={23} />
              <span>{questions[k]}</span>
              <Icon name="right" />
            </button>
          ))}
        </div>
      </section>
      {topic === "reset" ? (
        <Dialog label="Nullstill alle tall" close={close}>
          <h2>Nullstille alle tall?</h2>
          <p>Alle planer, pauser og ekstra innskudd går tilbake til startverdiene.</p>
          <button
            className="solid"
            onClick={() => {
              update(initialPlan);
              setPlans([]);
              reset(version + 1);
              close();
            }}
          >
            Nullstill alt
          </button>
          <button className="text" onClick={close}>
            Avbryt
          </button>
        </Dialog>
      ) : (
        topic && (
          <Dialog label={questions[topic]} close={close}>
            {topic === "plans" ? (
              <Compare plans={plans} setPlans={setPlans} base={plan} />
            ) : (
              <Explore topic={topic} plan={plan} update={update} />
            )}
          </Dialog>
        )
      )}
    </div>
  );
}
