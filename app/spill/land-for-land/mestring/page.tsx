import {notFound} from "next/navigation";
import {gameRoutesEnabled} from "@/features/games/config/release";
import {MasteryView} from "@/features/games/geography/mastery-view";
import {demoFrom} from "@/features/games/geography/demo";
export const metadata={title:"Mestringskart"};
export default async function Page({searchParams}:{searchParams:Promise<{demo?:string|string[]}>}){
  const {demo}=await searchParams;
  if(!gameRoutesEnabled(process.env,demo))notFound();
  return <MasteryView key={String(demo??"")} demo={demoFrom(demo)}/>;
}
