import { t } from "../i18n/messages";

export type Difficulty = "easy" | "medium" | "hard" | "expert";
export type GameId = "numerix" | "land-for-land";
export type GameMode = "daily" | "practice";
export type GameDefinition = {
  id: GameId; name: string; description: string; category: string;
  artwork: string; style: string; modes: readonly GameMode[];
  href: string; dailyHref: string; status: "playable" | "external";
  capabilities: readonly ("daily" | "practice" | "hints" | "records")[];
};
export const games: readonly GameDefinition[] = [
  { id: "numerix", name: t.num, description: t.numDescription, category: "Tall",
    artwork: "/game-platform/nordic/numerix.svg", style: "num", modes: ["daily", "practice"],
    href: "/spill/numerix", dailyHref: "/spill/numerix?modus=dagens", status: "playable",
    capabilities: ["daily", "practice", "hints", "records"] },
  { id: "land-for-land", name: t.geo, description: t.geoDescription, category: "Geografi",
    artwork: "/game-platform/nordic/geography.webp", style: "geo", modes: ["daily", "practice"],
    href: "/verdensquiz?fra=arkade", dailyHref: "/verdensquiz?modus=dagens&fra=arkade#spillbrett", status: "external", capabilities: ["daily", "practice", "records"] }
];
export const difficulties: readonly Difficulty[] = ["easy", "medium", "hard", "expert"];
export const difficultyLabel = (d: Difficulty) => t[d];
