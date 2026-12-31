import {notFound} from "next/navigation";
import {gamePreviewEnabled} from "@/features/games/config/release";
import {ProgressionDemo} from "@/features/games/components/progression-demo";
export const metadata={title:"Feiringsdemo"};
export default function Page(){
  if(!gamePreviewEnabled(process.env))notFound();
  return <ProgressionDemo celebrations/>;}
