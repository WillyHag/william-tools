"use client";

import { Compass, ScaleFigure } from "../components/illustrations";
import "./compass.css";
import { useState } from "react";

type Criterion = { id: number; name: string; weight: number; a: number; b: number };
const initial: Criterion[] = [
  { id: 1, name: "Pris", weight: 3, a: 3, b: 3 },
  { id: 2, name: "Hvor lett det er å bruke", weight: 2, a: 3, b: 3 },
  { id: 3, name: "Hvor godt det passer meg", weight: 3, a: 3, b: 3 },
];
function score(rows: Criterion[], side: "a" | "b") {
  const weights = rows.reduce((sum, row) => sum + row.weight, 0);
  const total = rows.reduce((sum, row) => sum + row[side] * row.weight, 0);
  return weights ? Math.round(total * 100 / weights) / 100 : 0;
}
export default function ValgkompassPage() {
  const [nameA, setNameA] = useState("Alternativ A");
  const [nameB, setNameB] = useState("Alternativ B");
  const [rows, setRows] = useState(initial);
  const change = (id: number, key: "name" | "weight" | "a" | "b", value: string | number) =>
    setRows((items) => items.map((row) => row.id === id ? { ...row, [key]: value } : row));
  const aScore = score(rows, "a"), bScore = score(rows, "b");
  const tie = aScore === bScore;
  const a = nameA.trim() || "Alternativ A", b = nameB.trim() || "Alternativ B";
  const number = (score: number) => score.toLocaleString("nb-NO", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  const alternatives = [
    { name: nameA, setter: setNameA, label: "Alternativ A", value: aScore },
    { name: nameB, setter: setNameB, label: "Alternativ B", value: bScore },
  ];

  return (
    <div className="wrap decision">
      <header className="tool-heading">
        <Compass /><h1>Valg<em>kompass</em></h1>
        <p>Gi alternativene navn og vurder det som betyr mest for deg. Ingenting lagres.</p>
      </header>
      <div className="weigh">
        {alternatives.map(({ name, setter, label, value }) => (
          <label key={label}>
            <input aria-label={label} placeholder={label} value={name} onFocus={e => e.target.select()} onChange={e => setter(e.target.value)} />
            <strong>{rows.length ? number(value) : "–"}</strong> / 5
          </label>
        ))}
        <ScaleFigure angle={tie ? 0 : (bScore - aScore) * 3} />
        <p role="status">
          {!rows.length ? "Legg til et kriterium for å begynne." : <>
            <strong>{tie ? "Det står likt" : (aScore > bScore ? a : b) + " leder"}</strong>
            <span className="sr-only"> {a} får {number(aScore)} og {b} får {number(bScore)} av fem.</span>
            {!tie && <> med {number(Math.abs(aScore - bScore))} poeng</>}
          </>}
        </p>
      </div>
      <section aria-labelledby="criteria">
        <h2 className="subhead" id="criteria">Hva betyr mest?</h2>
        <p>Vekt fra 1 til 5 angir hvor viktig kriteriet er. Gi deretter hvert alternativ poeng fra 1 (dårligst) til 5 (best).</p>
        {rows.map((row, index) => (
          <div className="criterion" key={row.id}>
            <input aria-label={`Kriterium ${index + 1}`} placeholder="F.eks. reisetid" value={row.name} onChange={e => change(row.id, "name", e.target.value)} />
            {(["weight", "a", "b"] as const).map((key, i) => {
              const label = ["Vekt", a, b][i];
              return (
                <label key={key}>
                  <span>{label}</span>
                  <select aria-label={`${label} · ${row.name || index + 1}`} value={row[key]} onChange={e => change(row.id, key, Number(e.target.value))}>
                    {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} / 5</option>)}
                  </select>
                </label>
              );
            })}
            <button aria-label={`Fjern kriterium ${row.name || index + 1}`} onClick={() => setRows(items => items.filter(item => item.id !== row.id))}>×</button>
          </div>
        ))}
        <button className="action" onClick={() => setRows(items => [...items, { id: Date.now(), name: "", weight: 2, a: 3, b: 3 }])}>+ Legg til kriterium</button>
      </section>
    </div>
  );
}
