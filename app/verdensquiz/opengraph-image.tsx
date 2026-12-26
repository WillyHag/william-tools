import { shareImage } from "../lib/share-image";

export const alt = "Land for land – verdensquiz";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage("Land for land – verdensquiz", "Geografi", "tools.williamhagen.no");
}
