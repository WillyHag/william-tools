import type { MetadataRoute } from "next";
import { canonical } from "./lib/seo";
import { publicBetaEnabled } from "@/features/games/config/release";
import { publicGamePages } from "@/features/games/config/seo";

export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/personvern", "/budget", "/aarsplan", "/rentes-rente", "/valgkompass", "/verdensquiz",
    ...(publicBetaEnabled(process.env) ? Object.keys(publicGamePages) : [])].map(path => ({ url: canonical(path) }));
}

