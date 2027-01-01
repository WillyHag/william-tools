import { Arcade } from "@/features/games/components/sections";
import { SearchGuide } from "@/features/games/components/search-guide";
import { gameMetadata } from "@/features/games/config/seo";
export const metadata = gameMetadata("/spill/arkade");
export default function Page() { return <><Arcade /><SearchGuide path="/spill/arkade" /></>; }
