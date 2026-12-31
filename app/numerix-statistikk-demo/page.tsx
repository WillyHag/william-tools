import { notFound } from "next/navigation";
import { gamePreviewEnabled } from "@/features/games/config/release";
import PerformanceDemo from "@/features/games/components/performance-demo";
import "../spill/platform.css";
export const dynamic = "force-dynamic";
export const metadata = { title:"Numerix-statistikk – demonstrasjon", robots:{index:false,follow:false} };
export default function Page() {
  if (!gamePreviewEnabled(process.env)) notFound();
  return <main className="game-platform"><div className="gp-content"><PerformanceDemo/></div></main>;
}
