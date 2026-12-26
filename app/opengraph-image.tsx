import { shareImage } from "./lib/share-image";

export const alt = "Digitale verktøy og geografiquiz";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage("Digitale verktøy og geografiquiz", "William Hagen", "tools.williamhagen.no");
}
