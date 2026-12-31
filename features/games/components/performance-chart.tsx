"use client";
import { useState } from "react";
import type { GameResult } from "../types";
import { decimal, formatTime, recordAt, recordFlags, rolling } from "../progression/performance";

export function PerformanceChart({ rows, priorBest = Infinity, recordsEnabled = true }: { rows: GameResult[]; priorBest?:number; recordsEnabled?:boolean }) {
  const [selected,setSelected]=useState(0);
  const [page,setPage]=useState(0);
  const [table,setTable]=useState(false);
  const [large,setLarge]=useState(false);
  const index=Math.min(selected,Math.max(0,rows.length-1));
  const max=Math.max(1000,...rows.map(r=>r.durationMs));
  const x=(i:number)=>54+(rows.length <= 1 ? 0 : i/(rows.length-1))*648;
  const y=(ms:number)=>190-ms/max*158;
  const line=rows.map((r,i)=>(i ? "L" : "M")+x(i).toFixed(2)+" "+y(r.durationMs).toFixed(2)).join(" ");
  const avgLine=rows.map((_,i)=>(i ? "L" : "M")+x(i).toFixed(2)+" "+y(rolling(rows,i) ?? 0).toFixed(2)).join(" ");
  const flags=recordFlags(rows,priorBest);
  const dots=rows.map((r,i)=>"M"+(x(i)-2).toFixed(2)+" "+y(r.durationMs).toFixed(2)+"a2 2 0 1 0 4 0a2 2 0 1 0 -4 0").join(" ");
  const marks=recordsEnabled ? rows.map((r,i)=>{
    if(!flags[i]) return "";
    return "M"+(x(i)-3).toFixed(2)+" "+y(r.durationMs).toFixed(2)+"a3 3 0 1 0 6 0a3 3 0 1 0 -6 0";
  }).join(" ") : "";
  const current=rows[index];
  const describe=(i:number)=>"Oppgave "+(i+1)+" · "+formatTime(rows[i].durationMs)+" · "+rows[i].completedAt.slice(0,10)+(recordsEnabled && recordAt(rows,i) && rows[i].durationMs < priorBest ? " · Personlig rekord" : "");
  if (!rows.length) return <p className="gp-empty-stat">Ingen kvalifiserte tider for dette utvalget ennå. Fullfør en oppgave uten konkrete hint for å se utviklingen.</p>;
  return <div className={"gp-chart"+(large?" gp-chart-large":"")}>
    <p className="gp-note">Lavere tid er bedre. Velg et punkt eller bruk skyveknappen.</p>
    <div className="gp-chart-legend"><span><i className="gp-chart-dot"/> Tid</span><span><i className="gp-chart-line"/> Snitt av opptil 5</span>{recordsEnabled && <span><i className="gp-chart-record"/> Rekord</span>}</div>
    <svg viewBox="0 0 720 222" role="img" aria-label="Utvikling i løsningstid. Bruk skyveknappen under for å utforske punktene."
      onPointerDown={e=>{const rect=e.currentTarget.getBoundingClientRect(); const pos=(e.clientX-rect.left)/rect.width*720; setSelected(Math.max(0,Math.min(rows.length-1,Math.round((pos-54)/648*(rows.length-1)))));}}
      onPointerMove={e=>{if(e.pointerType !== "mouse" && !e.buttons) return; const rect=e.currentTarget.getBoundingClientRect(); const pos=(e.clientX-rect.left)/rect.width*720; setSelected(Math.max(0,Math.min(rows.length-1,Math.round((pos-54)/648*(rows.length-1)))));}}>
      {[0,.5,1].map(f=><g key={f}><line x1="54" x2="702" y1={y(max*f)} y2={y(max*f)} className="gp-chart-grid"/>
        <text x="47" y={y(max*f)+4} textAnchor="end">{decimal(max*f/1000)} s</text></g>)}
      <path d={line} className="gp-chart-series"/><path d={avgLine} className="gp-chart-average"/>
      <path d={dots} className="gp-chart-dots"/><path d={marks} className="gp-chart-mark"/>
      <line x1={x(index)} x2={x(index)} y1="20" y2="190" className="gp-chart-cursor"/>
      <circle cx={x(index)} cy={y(current.durationMs)} r="5" className="gp-chart-selected"/>
      <text x="54" y="214">1</text><text x="702" y="214" textAnchor="end">{rows.length}</text>
    </svg>
    <label className="gp-chart-scrub">Utforsk oppgaver
      <input type="range" min="0" max={Math.max(1,rows.length-1)} value={index} disabled={rows.length < 2}
        aria-valuetext={describe(index)} onChange={e=>setSelected(Number(e.target.value))}/>
    </label>
    <p className="gp-chart-detail" aria-live="polite">{describe(index)} · Snitt {formatTime(rolling(rows,index))}</p>
    <button type="button" className="gp-text-button" aria-expanded={large} onClick={()=>setLarge(!large)}>{large?"Vis mindre":"Vis større"}</button>
    <button type="button" className="gp-text-button" aria-expanded={table} onClick={()=>setTable(!table)}>{table ? "Skjul tekstoversikt" : "Vis tekstoversikt"}</button>
    {table && <div className="gp-chart-table"><ol start={page*25+1}>{rows.slice(page*25,page*25+25).map((r,i)=>
      <li key={r.id}>{formatTime(r.durationMs)} · {r.completedAt.slice(0,10)} · Oppgave {page*25+i+1}</li>)}</ol>
      <div className="gp-actions"><button className="gp-secondary" disabled={page===0} onClick={()=>setPage(n=>n-1)}>Forrige</button>
        <span>Side {page+1} av {Math.ceil(rows.length/25)}</span>
        <button className="gp-secondary" disabled={(page+1)*25>=rows.length} onClick={()=>setPage(n=>n+1)}>Neste</button></div></div>}
  </div>;
}
