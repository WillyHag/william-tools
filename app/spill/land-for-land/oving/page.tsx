import {notFound} from "next/navigation";
import {gamePreviewEnabled} from "@/features/games/config/release";
import {PracticeView} from "@/features/games/geography/practice-view";
import {demoFrom} from "@/features/games/geography/demo";
export const metadata={title:"Tilpasset øving"};
export default async function Page({searchParams}:{searchParams:Promise<{demo?:string|string[];skill?:string|string[];country?:string|string[]}>}){
  if(!gamePreviewEnabled(process.env))notFound();
  const {demo,skill,country}=await searchParams;
  return <PracticeView key={[demo,skill,country].join(":")} demo={demoFrom(demo)}
    initialSkill={typeof skill==="string"?skill:"name"} initialCountry={typeof country==="string"?country:""}/>;
}
