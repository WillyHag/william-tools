import type { MetadataRoute } from "next";
import { seo } from "./lib/seo";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: seo.base + "/sitemap.xml" };
}
