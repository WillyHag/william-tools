import {notFound} from "next/navigation";
import {gamePreviewEnabled} from "@/features/games/config/release";
import {MasteryView} from "@/features/games/geography/mastery-view";
import {demoFrom} from "@/features/games/geography/demo";
export const metadata={title:"Mestringskart"};
export default async function Page({searchParams}:{searchParams:Promise<{demo?:string|string[]}>}){
  if(!gamePreviewEnabled(process.env))notFound();
  const {demo}=await searchParams;
  return <MasteryView key={String(demo??"")} demo={demoFrom(demo)}/>;
}
