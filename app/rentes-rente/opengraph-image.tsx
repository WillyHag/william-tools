import { shareImage } from "../lib/share-image";

export const alt = "Rentes rente-kalkulator";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage("Rentes rente-kalkulator", "Langsiktig sparing", "tools.williamhagen.no");
}
