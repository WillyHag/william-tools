"use client";
import Link from "next/link";
import WorldQuiz from "../../../app/verdensquiz/world-quiz";
import { usePlatform } from "../components/platform";
import { GeographyHistoryControls } from "./history-controls";
import { useGeographyHistory } from "./history-context";

export default function GeographyGame({daily}:{daily:boolean}) {
  const {theme}=usePlatform();
  const {record,rounds}=useGeographyHistory();
  return <section className="gp-section geo-integrated">
    <nav className="gp-actions geo-nav" aria-label="Geografinavigasjon">
      <Link href="/spill/arkade" prefetch={false}>← Arkade</Link>
      <Link href="/spill" prefetch={false}>I dag</Link>
      <Link href="/spill/min-profil#land-for-land-statistikk" prefetch={false}>Min statistikk</Link>
    </nav>
    <WorldQuiz integrated platformTheme={theme} onRound={record} previousRounds={rounds} initialDaily={daily} historyControls={<GeographyHistoryControls/>}/>
  </section>;
}
