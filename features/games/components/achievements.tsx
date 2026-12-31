"use client";
import Link from "next/link";
import {usePlatform} from "./platform";
import {medals,medalProgress,type Ledger} from "../progression/balance";
import {formatDay} from "../i18n/messages";

export function MedalArt({asset,locked=false,small=false,description=""}:{asset:string;locked?:boolean;small?:boolean;description?:string}){
  return <span className={"gp-medal-art"+(locked?" locked":"")}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={"/game-platform/medals/enamel/"+asset+(small?"-small":"")+".svg"} alt={description} width={small?64:124} height={small?64:124}/>
  </span>;
}
export function AchievementCards({ledger,compact=false}:{ledger:Ledger;compact?:boolean}){
  const list=compact?medals.filter(m=>ledger.unlocked[m.id]).sort((a,b)=>
    ledger.unlocked[b.id]!.localeCompare(ledger.unlocked[a.id]!)).slice(0,3):medals;
  return <div className={compact?"gp-medal-grid compact":"gp-medal-grid"}>
    {list.map(m=>{
      const date=ledger.unlocked[m.id],p=medalProgress(ledger,m.id);
      return <article key={m.id} className={"gp-medal-card"+(date?" earned":"")}>
        <MedalArt asset={m.asset} locked={!date} small description={m.description}/>
        <div><p className="gp-eyebrow">{date?"Opptjent":"Låst"} · {m.rarity}</p><h3>{m.name}</h3>
          {!compact&&<><p>{m.description}</p><p className="gp-note">{m.condition}</p></>}
          {date?<p className="gp-note">Opptjent {formatDay(date)}</p>:
            p.target>1?<><progress value={p.value} max={p.target} aria-label={"Fremdrift for "+m.name}/>
              <p className="gp-note">{p.value} av {p.target}</p></>:null}
        </div>
      </article>;
    })}
  </div>;
}
export function AchievementCollection(){
  const {progression}=usePlatform();
  return <section className="gp-section">
    <Link href="/spill/min-profil" className="gp-text-link" prefetch={false}>← Min profil</Link>
    <div className="gp-heading"><div><p className="gp-eyebrow">Spillerprofil · samling</p><h1>Prestasjoner</h1>
      <p>{Object.keys(progression.unlocked).length} av 8 opptjent. Utforsk medaljene og se hvordan de låses opp.</p></div></div>
    <AchievementCards ledger={progression}/>
  </section>;
}
