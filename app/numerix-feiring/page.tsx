import { notFound } from "next/navigation";
import { gamePreviewEnabled } from "@/features/games/config/release";
import RewardDemo from "@/features/games/feedback/reward-demo";
import "../spill/platform.css";
export const dynamic = "force-dynamic";
export const metadata = { title:"Feiringer", robots:{index:false,follow:false} };
export default function Page() {
  if (!gamePreviewEnabled(process.env)) notFound();
  return <main className="game-platform"><div className="gp-content"><RewardDemo/></div></main>;
}
