import type { MetadataRoute } from "next";
import { canonical } from "./lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/personvern", "/budget", "/aarsplan", "/valgkompass", "/verdensquiz"].map(path => ({ url: canonical(path) }));
}

