import { notFound } from "next/navigation";
import { gamePreviewEnabled } from "@/features/games/config/release";
import GeographyGame from "@/features/games/geography/game";

export const metadata = { title: "Land for land" };
export default async function Page({searchParams}:{searchParams:Promise<{modus?:string|string[]}>}) {
  if (!gamePreviewEnabled(process.env)) notFound();
  const {modus}=await searchParams;
  return <GeographyGame key={modus==="dagens"?"daily":"world"} daily={modus==="dagens"}/>;
}
