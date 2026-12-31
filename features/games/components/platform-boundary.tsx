"use client";
import {usePathname} from "next/navigation";
import GamePlatform from "./platform";
export default function PlatformBoundary({children,initialDay}:{children:React.ReactNode;initialDay:string}){
  const path=usePathname();
  return path==="/spill/daglig-demo"?children:<GamePlatform initialDay={initialDay}>{children}</GamePlatform>;
}
