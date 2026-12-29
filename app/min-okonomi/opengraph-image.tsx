import { shareImage } from "../lib/share-image";
export const alt = "Min økonomi · William Hagen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return shareImage("Min økonomi", "Personlig økonomi", "tools.williamhagen.no");
}
