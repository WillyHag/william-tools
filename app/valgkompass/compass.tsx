"use client";

import PlatformNav from "../components/platform-nav";
import Link from "next/link";
import { useState } from "react";

type Criterion = { id: number; name: string; weight: number; a: number; b: number };
const initial: Criterion[] = [
  { id: 1, name: "Pris", weight: 3, a: 3, b: 3 },
  { id: 2, name: "Hvor lett det er å bruke", weight: 2, a: 3, b: 3 },
  { id: 3, name: "Hvor godt det passer meg", weight: 3, a: 3, b: 3 },
];
function score(rows: Criterion[], side: "a" | "b") {
  const weights = rows.reduce((sum, row) => sum + row.weight, 0);
  return weights ? rows.reduce((sum, row) => sum + row[side] * row.weight, 0) / weights : 0;
}
export default function ValgkompassPage() {
  const [nameA, setNameA] = useState("Alternativ A");
  const [nameB, setNameB] = useState("Alternativ B");
  const [rows, setRows] = useState(initial);
  const change = (id: number, key: "name" | "weight" | "a" | "b", value: string | number) =>
    setRows((items) => items.map((row) => row.id === id ? { ...row, [key]: value } : row));
  const aScore = score(rows, "a"), bScore = score(rows, "b");
  const winner = Math.abs(aScore - bScore) < .01 ? "Det står likt" : aScore > bScore ? nameA : nameB;
  return <><main className="min-h-screen bg-[#f2f0e9] text-[#171916]">
    <header className="mx-auto flex min-h-[76px] w-[min(100%-40px,1000px)] items-center justify-between border-b border-[#171916]/20">
      <Link href="/" className="text-sm font-semibold tracking-[-.04em]">WILLIAMHAGEN<span className="text-[#52654b]">.NO</span></Link>
      <Link href="/" className="text-xs text-[#52654b] underline underline-offset-4">Alle verktøy</Link>
    </header>
    <section className="mx-auto w-[min(100%-40px,1000px)] py-12 sm:py-16">
      <p className="text-[11px] uppercase tracking-[.17em] text-[#62665c]">William Tools · valg og vurderinger</p>
      <h1 className="mt-4 max-w-3xl text-5xl font-medium leading-[.96] tracking-[-.075em] sm:text-7xl">Valgkompass – når du har to valg.</h1>
      <p className="mt-5 max-w-2xl text-base leading-7 text-[#555950]">Sammenlign det som betyr noe for deg. Gi hvert kriterium en betydning, vurder begge alternativene, og se hva vektingen viser.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {[[nameA,setNameA,"Alternativ A"],[nameB,setNameB,"Alternativ B"]].map(([name,setter,label],i)=><label key={i} className="block bg-white p-5">
          <span className="text-xs uppercase tracking-wider text-[#62665c]">{label as string}</span>
          <input aria-label={label as string} value={name as string} onChange={e=>(setter as (v:string)=>void)(e.target.value)} className="mt-2 w-full border-b border-[#171916]/20 bg-transparent py-2 text-xl outline-none focus:border-[#52654b]"/>
        </label>)}
      </div>
      <section className="mt-8 bg-white p-5 sm:p-8" aria-labelledby="criteria">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-[#171916]/15 pb-4">
          <div><h2 id="criteria" className="text-2xl font-medium tracking-[-.04em]">Det jeg bryr meg om</h2><p className="mt-1 text-sm text-[#62665c]">Betydning og vurdering går fra 1 til 5.</p></div>
          <button onClick={()=>setRows(items=>[...items,{id:Date.now(),name:"",weight:2,a:3,b:3}])} className="shrink-0 border border-[#52654b] px-4 py-2 text-sm text-[#52654b] hover:bg-[#52654b] hover:text-white">+ Legg til</button>
        </div>
        <div className="space-y-3">{rows.map(row=><div key={row.id} className="grid gap-3 bg-[#f2f0e9]/65 p-3 sm:grid-cols-[minmax(130px,1.4fr)_100px_1fr_1fr_34px] sm:items-center sm:gap-4">
          <input aria-label="Kriterium" placeholder="For eksempel: tid" value={row.name} onChange={e=>change(row.id,"name",e.target.value)} className="min-w-0 border-b border-[#171916]/20 bg-transparent px-1 py-2 text-sm outline-none focus:border-[#52654b]"/>
          {(["weight","a","b"] as const).map((key,i)=><label key={key} className="flex items-center justify-between gap-2 text-xs text-[#62665c] sm:block"><span className="sm:hidden">{i===0?"Betydning":i===1?nameA:nameB}</span><select aria-label={i===0?"Betydning":`Vurdering ${i===1?nameA:nameB}`} value={row[key]} onChange={e=>change(row.id,key,Number(e.target.value))} className="bg-transparent px-2 py-2 text-sm text-[#171916]">{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label>)}
          <button aria-label="Fjern kriterium" onClick={()=>setRows(items=>items.filter(item=>item.id!==row.id))} className="justify-self-end px-2 py-1 text-lg text-[#62665c] hover:text-[#171916]">×</button>
        </div>)}</div>
      </section>
      <section className="mt-4 grid gap-4 sm:grid-cols-2" aria-live="polite">{[[nameA,aScore],[nameB,bScore]].map(([name,value],i)=><div key={i} className="bg-[#52654b] p-6 text-[#f2f0e9]"><p className="text-xs uppercase tracking-wider text-white/70">{name as string}</p><p className="mt-2 text-5xl font-medium tracking-[-.07em]">{(value as number).toFixed(1)}<span className="ml-2 text-base font-normal text-white/65">/ 5</span></p></div>)}</section>
      <p className="mt-4 text-sm text-[#555950]"><strong>{winner}</strong> får høyest vektet score akkurat nå. Bruk vurderingen som støtte til å tenke gjennom valget, ikke som en fasit. Ingenting lagres.</p>
    </section>
    <footer className="mx-auto flex min-h-[80px] w-[min(100%-40px,1000px)] items-center justify-between border-t border-[#171916]/20 text-xs text-[#62665c]"><span>William Hagen · Et lite verktøy for store og små valg</span><Link href="/" className="text-[#52654b] underline underline-offset-4">Til verktøykassa</Link></footer>
  </main><PlatformNav /></>;
}
