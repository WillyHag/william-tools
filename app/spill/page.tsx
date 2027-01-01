import { Today } from "@/features/games/components/sections";
import { SearchGuide } from "@/features/games/components/search-guide";
import { gameMetadata } from "@/features/games/config/seo";
export const metadata = gameMetadata("/spill");
export default function Page() { return <><Today /><SearchGuide path="/spill" /></>; }
