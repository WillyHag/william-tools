import {notFound} from "next/navigation";
import {gameRoutesEnabled} from "@/features/games/config/release";
import {PracticeView} from "@/features/games/geography/practice-view";
import {demoFrom} from "@/features/games/geography/demo";
export const metadata={title:"Tilpasset øving"};
export default async function Page({searchParams}:{searchParams:Promise<{demo?:string|string[];skill?:string|string[];country?:string|string[]}>}){
  const {demo,skill,country}=await searchParams;
  if(!gameRoutesEnabled(process.env,demo))notFound();
  return <PracticeView key={[demo,skill,country].join(":")} demo={demoFrom(demo)}
    initialSkill={typeof skill==="string"?skill:"name"} initialCountry={typeof country==="string"?country:""}/>;
}
