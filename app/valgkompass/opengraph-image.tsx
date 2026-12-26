import { shareImage } from "../lib/share-image";

export const alt = "Valgkompass";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage("Valgkompass", "Beslutningsstøtte", "tools.williamhagen.no");
}
