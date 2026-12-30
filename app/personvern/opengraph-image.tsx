import { shareImage } from "../lib/share-image";

export const alt = "Personvern for William Hagens verktøy";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage("Personvern", "Digitale verktøy", "tools.williamhagen.no");
}
