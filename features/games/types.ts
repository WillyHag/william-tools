import type { Difficulty, GameId, GameMode } from "./config/registry";
export type GameResult = {
  id: string; game: GameId; mode: GameMode; difficulty: Difficulty;
  durationMs: number; usedHint: boolean; strategyUsed?: boolean; recordEligible?: boolean; solutionRevealed?: boolean; completedAt: string; xp: number;
};
export type Player = {
  version: 1; name: string; avatar: "orbit" | "prism" | "wave" | "spark";
  hideTimer?: boolean; results: GameResult[]; assisted: string[]; seen?: string[]; revealed?: string[]; active?: string[];
};
export type GameCompletion = Omit<GameResult, "xp">;
