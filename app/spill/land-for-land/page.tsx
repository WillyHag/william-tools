import { notFound } from "next/navigation";
import { gameRoutesEnabled } from "@/features/games/config/release";
import GeographyGame from "@/features/games/geography/game";
import {previewInputVariant} from "@/features/games/geography/input-variants";

export const metadata = { title: "Land for land" };
export default async function Page({searchParams}:{searchParams:Promise<{modus?:string|string[];inputTest?:string|string[]}>}) {
  if (!gameRoutesEnabled(process.env)) notFound();
  const {modus,inputTest}=await searchParams;
  const variant=previewInputVariant(inputTest,process.env);
  return <GeographyGame key={(modus==="dagens"?"daily":"world")+variant} daily={modus==="dagens"} inputVariant={variant}/>;
}
