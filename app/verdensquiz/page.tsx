import type { Metadata } from "next";
import PlatformNav from "../components/platform-nav";
import WorldQuiz from "./world-quiz";

export const metadata: Metadata = {
  title: "Land for land — William Tools",
  description: "Hvor mange land klarer du å navngi på norsk eller engelsk? Spill hele verden eller velg et kontinent.",
};

export default function Page() {
  return <><WorldQuiz /><PlatformNav /></>;
}
