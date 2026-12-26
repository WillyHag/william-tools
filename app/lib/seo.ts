import type { Metadata } from "next";

export const seo = {
  base: "https://tools.williamhagen.no",
  name: "William Hagen · Verktøy",
  author: "William Hagen",
  personId: "https://www.williamhagen.no/#person",
  language: "nb",
  locale: "nb_NO",
  defaultTitle: "Digitale verktøy og geografiquiz",
  defaultDescription: "Planlegg budsjettet, sammenlign alternativer eller test geografikunnskapene.",
  preview: process.env.VERCEL_ENV === "preview",
} as const;

export function canonical(path = "/") {
  return new URL(path, seo.base).toString();
}

export function pageMetadata(title: string, description: string, path: string, type: "website" | "article" = "website"): Metadata {
  const url = canonical(path);
  const image = canonical((path === "/" ? "" : path) + "/opengraph-image");
  const fullTitle = title === seo.name || title.startsWith(seo.name + " –") ? title : title + " | " + seo.name;
  return {
    title: fullTitle, description, alternates: { canonical: url },
    robots: { index: !seo.preview, follow: true },
    openGraph: {
      title: fullTitle, description, url, siteName: seo.name, locale: seo.locale,
      ...(type === "article" ? { type: "article" as const } : { type: "website" as const }), images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [image] },
  };
}

export function person() {
  return { "@type": "Person", "@id": seo.personId, name: seo.author, url: "https://www.williamhagen.no" };
}

export function breadcrumbs(items: { name: string; path: string }[]) {
  return { "@type": "BreadcrumbList", itemListElement: items.map((item, index) => ({
    "@type": "ListItem", position: index + 1, name: item.name, item: canonical(item.path),
  })) };
}

export function jsonLd(data: object) {
  return JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c");
}
