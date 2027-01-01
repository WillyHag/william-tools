import { notFound } from "next/navigation";
import { gameRoutesEnabled } from "@/features/games/config/release";
import GeographyGame from "@/features/games/geography/game";
import { SearchGuide } from "@/features/games/components/search-guide";
import { gameMetadata } from "@/features/games/config/seo";

export const metadata = gameMetadata("/spill/land-for-land");
export default async function Page({searchParams}:{searchParams:Promise<{modus?:string|string[]}>}) {
  if (!gameRoutesEnabled(process.env)) notFound();
  const {modus}=await searchParams;
  return <><GeographyGame key={modus==="dagens"?"daily":"world"} daily={modus==="dagens"}/><SearchGuide path="/spill/land-for-land" /></>;
}
