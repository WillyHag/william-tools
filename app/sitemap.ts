import type { MetadataRoute } from "next";
import { canonical } from "./lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/min-okonomi", "/budget", "/valgkompass", "/verdensquiz"].map(path => ({ url: canonical(path) }));
}

