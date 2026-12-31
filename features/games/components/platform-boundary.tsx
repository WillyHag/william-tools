"use client";
import {usePathname} from "next/navigation";
import {PublicBeta} from "../config/public-beta";
import GamePlatform from "./platform";
export default function PlatformBoundary({children,initialDay,publicBeta}:{publicBeta:boolean;children:React.ReactNode;initialDay:string}){
  const path=usePathname();
  return path==="/spill/daglig-demo"||path==="/spill/land-for-land/tastaturtest"?children:<PublicBeta.Provider value={publicBeta}><GamePlatform initialDay={initialDay}>{children}</GamePlatform></PublicBeta.Provider>;
}
