import {notFound} from "next/navigation";
import {gamePreviewEnabled} from "@/features/games/config/release";
import {DailyDemo} from "@/features/games/components/daily-demo";
export const metadata={title:"Daglig demonstrasjon"};
export default async function Page({searchParams}:{searchParams:Promise<{scenario?:string}>}) {
  if(!gamePreviewEnabled(process.env))notFound();
  const {scenario}=await searchParams;
  return <DailyDemo initialScenario={scenario}/>;
}
