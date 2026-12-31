"use client";
import Link from "next/link";
import WorldQuiz from "../../../app/verdensquiz/world-quiz";
import { usePlatform } from "../components/platform";
import { GeographySettingsLink } from "./settings";
import { useGeographyHistory } from "./history-context";
import { useGeographyMastery } from "./mastery-context";

export default function GeographyGame({daily}:{daily:boolean}) {
  const {theme}=usePlatform();
  const {record,rounds}=useGeographyHistory();
  const mastery=useGeographyMastery();
  return <section className="gp-section geo-integrated">
    <nav className="gp-actions geo-nav" aria-label="Geografinavigasjon">
      <Link href="/spill/arkade" prefetch={false}>← Arkade</Link>
      <Link href="/spill" prefetch={false}>I dag</Link>
      <Link href="/spill/min-profil#land-for-land-statistikk" prefetch={false}>Min statistikk</Link>
      <Link href="/spill/land-for-land/mestring" prefetch={false}>Mestringskart</Link>
      <Link href="/spill/land-for-land/oving" prefetch={false}>Øv på det du ikke kan</Link>
      <Link href="/spill/land-for-land/mestring?demo=ny" prefetch={false}>Eksempelprofiler</Link>
      <GeographySettingsLink/>
    </nav>
    <WorldQuiz integrated platformTheme={theme} onRound={r=>{record(r);mastery.recordRound(r);}} previousRounds={rounds} initialDaily={daily}/>
  </section>;
}
