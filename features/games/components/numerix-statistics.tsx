"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Player } from "../types";
import { difficulties, difficultyLabel, type Difficulty } from "../config/registry";
import { comparable, decimal, eligible, formatTime, improvement, numerixPerformance, performanceSummary, type Mode } from "../progression/performance";
import { PerformanceChart } from "./performance-chart";
import { bestTime } from "../progression/progression";

export function NumerixStatistics({ player }: { player: Player }) {
  const stats=useMemo(()=>numerixPerformance(player),[player]);
  return <section id="numerix-statistikk" className="gp-numerix-stats">
    <div className="gp-stats-heading"><div><p className="gp-eyebrow">Din utvikling</p><h2>Numerix-statistikk</h2></div>
      <Link href="/spill/numerix" prefetch={false} className="gp-text-link">Spill Numerix →</Link></div>
    <div className="gp-stat-totals">
      {[["Fullført",stats.total],["Uten konkret hjelp",stats.independent],["Med konkret hjelp",stats.assisted],
        ["Vist løsning",stats.revealed],["Med strategitips",stats.strategy],["Numerix-XP",stats.xp],
        ["På rad nå",stats.current],["Beste rekke",stats.longest]].map(([label,value])=>
        <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    <p className="gp-note">Strategitips inngår i oppgaver uten konkret hjelp. Eldre resultater kan mangle opplysning om strategitips. Rekker teller kvalifiserte fullføringer i rekkefølge og nullstilles ved konkret hjelp eller avbrudd.</p>
    <p className="gp-note">Målt tid for fullførte, uavbrutte forsøk · {stats.rows.some(r=>r.recordEligible !== false) ? formatTime(stats.measuredMs) : "Ingen målinger ennå"}</p>
    <section className="gp-panel gp-records"><h3>Personlige rekorder</h3>
      <ul className="gp-list">{difficulties.map(d=><li key={d}><span>{difficultyLabel(d)}</span>
        <strong>{bestTime(player,d) === null ? "Ingen rekord" : formatTime(bestTime(player,d))}</strong></li>)}</ul>
      <p className="gp-note">Klassisk · uten konkrete hint og avbrudd</p>
    </section>
    <div className="gp-panel"><h3>Nyeste resultater</h3>
      {stats.rows.length ? <ul className="gp-list">{stats.rows.slice(-5).reverse().map(r=><li key={r.id}>
        <span>{difficultyLabel(r.difficulty)} · {r.mode === "daily" ? "Dagens" : "Klassisk"} · {r.solutionRevealed ? "Vist løsning" : r.usedHint ? "Konkret hjelp" : !eligible(r) ? "Avbrutt" : "Uten konkret hjelp"}</span>
        <small>{formatTime(r.durationMs)}</small></li>)}</ul> : <p>Fullfør en oppgave for å fylle inn historikken.</p>}
    </div>
  </section>;
}

export function NumerixDevelopment({player}:{player:Player}) {
  const [difficulty,setDifficulty]=useState<Difficulty>("easy");
  const [mode,setMode]=useState<Mode>("practice");
  const [limit,setLimit]=useState("10");
  const stats=useMemo(()=>numerixPerformance(player),[player]);
  const rows=useMemo(()=>comparable(player,difficulty,mode),[player,difficulty,mode]);
  const shown=useMemo(()=>limit === "all" ? rows : rows.slice(-Number(limit)),[rows,limit]);
  const prior=rows.slice(0,rows.length-shown.length);
  const priorBest=prior.length ? Math.min(...prior.map(r=>r.durationMs)) : Infinity;
  const summary=performanceSummary(stats.rows.filter(r=>r.difficulty===difficulty && r.mode===mode));
  const change=improvement(rows);
  return <section id="utvikling-over-tid" className="gp-section">
    <h2>Utvikling over tid</h2>
    <div className="gp-panel gp-performance-panel">
      <h3>Numerix · løsningstid</h3>
      <div className="gp-chart-filters">
        <label>Vanskelighetsgrad<select value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)}>
          {difficulties.map(d=><option key={d} value={d}>{difficultyLabel(d)}</option>)}</select></label>
        <label>Spillmodus<select value={mode} onChange={e=>setMode(e.target.value as Mode)}>
          <option value="practice">Klassisk</option><option value="daily">Dagens utfordring</option></select></label>
        <label>Vis historikk<select value={limit} onChange={e=>setLimit(e.target.value)}>
          {["10","50","100"].map(n=><option key={n} value={n}>Siste {n}</option>)}<option value="all">Alle</option></select></label>
      </div>
      <div className="gp-stat-totals gp-stat-small">
        {[["Fullført",summary.count],["Uten konkret hjelp og avbrudd",summary.eligible],
          ["Beste tid",summary.best === null ? "Ingen tid ennå" : formatTime(summary.best)],
          ["Gjennomsnitt",summary.average === null ? "Ingen tid ennå" : formatTime(summary.average)],
          ["Beste rekke",summary.longest]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <PerformanceChart key={difficulty+"-"+mode+"-"+limit} rows={shown} priorBest={priorBest} recordsEnabled={mode === "practice"}/>
      <p className="gp-note">{change ? Math.abs(change.percent) < .05 ? "Snittet er omtrent uendret mellom de to periodene." : change.percent > 0
        ? "Snittet for de siste 10 er "+decimal(change.percent)+" % raskere enn de 10 før: fra "+decimal(change.previous/1000)+" til "+decimal(change.recent/1000)+" sekunder."
        : "Snittet for de siste 10 er "+decimal(Math.abs(change.percent))+" % langsommere enn de 10 før: fra "+decimal(change.previous/1000)+" til "+decimal(change.recent/1000)+" sekunder."
        : "Du trenger minst 20 kvalifiserte oppgaver i samme modus og vanskelighetsgrad for å sammenligne perioder."}</p>
      <p className="gp-note">Tidene varierer med den enkelte oppgaven. Sammenligningen beskriver spillhistorikken din.</p>
    </div>
  </section>;
}
