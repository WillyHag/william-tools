import type { MetadataRoute } from "next";
import { canonical } from "./lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/min-okonomi", "/budget", "/aarsplan", "/valgkompass", "/verdensquiz"].map(path => ({ url: canonical(path) }));
}

