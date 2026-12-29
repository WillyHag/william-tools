import { shareImage } from "../lib/share-image";
export const alt = "Årsplan · Min økonomi";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return shareImage("Årsplan – økonomi måned for måned", "Personlig økonomi", "tools.williamhagen.no");
}
