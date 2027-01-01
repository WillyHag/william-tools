import type { Metadata } from "next";
import { canonical } from "@/app/lib/seo";

export const publicGamePages = {
  "/spill": {
    title: "Spill – gratis geografispill og hjernetrim",
    description: "Spill dagens utfordringer i Numerix og Land for land, eller velg en klassisk runde. Gratis spill på norsk uten innlogging.",
    image: "spill",
  },
  "/spill/arkade": {
    title: "Arkade – velg spill og øv i eget tempo",
    description: "Velg mellom tallpuslespillet Numerix og geografispillet Land for land. Spill klassiske runder eller prøv dagens utfordring gratis.",
    image: "spill",
  },
  "/spill/numerix": {
    title: "Numerix – gratis matematisk hjernetrim",
    description: "Kombiner fire tall med regnearter og treff måltallet i Numerix. Velg vanskelighetsgrad, øv fritt eller spill dagens oppgave.",
    image: "numerix",
  },
  "/spill/land-for-land": {
    title: "Land for land – gratis geografispill",
    description: "Skriv landnavn eller finn land på kartet. Spill dagens geografiutfordring eller øv i eget tempo med personlig fremdrift.",
    image: "land-for-land",
  },
} as const;

export type PublicGamePath = keyof typeof publicGamePages;
export function gameMetadata(path: PublicGamePath): Metadata {
  const { title, description, image } = publicGamePages[path];
  const url = canonical(path);
  const imageUrl = canonical("/game-platform/seo/" + image + ".png");
  const preview = process.env.VERCEL_ENV === "preview";
  return {
    title: { absolute: title + " | Spill" }, description,
    alternates: { canonical: url },
    robots: { index: !preview, follow: !preview },
    openGraph: { type: "website", title, description, url, siteName: "Spill",
      locale: "nb_NO", images: [{ url: imageUrl, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [imageUrl] },
  };
}
