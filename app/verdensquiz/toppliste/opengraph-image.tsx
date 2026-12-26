import { shareImage } from "../../lib/share-image";

export const alt = "Toppliste for Land for land";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage("Toppliste for Land for land", "Geografiquiz", "tools.williamhagen.no");
}
