import Numerix from "@/features/games/numerix/game";
import { SearchGuide } from "@/features/games/components/search-guide";
import { gameMetadata } from "@/features/games/config/seo";
export const metadata = gameMetadata("/spill/numerix");
export default async function Page({ searchParams }: { searchParams: Promise<{ modus?: string | string[] }> }) {
  const { modus } = await searchParams;
  return <><Numerix daily={modus === "dagens"} /><SearchGuide path="/spill/numerix" /></>;
}
