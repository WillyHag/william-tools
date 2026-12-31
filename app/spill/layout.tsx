import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brand } from "@/features/games/config/brand";
import { gameRoutesEnabled, publicBetaEnabled } from "@/features/games/config/release";
import { utcDay } from "@/features/games/config/daily";
import PlatformBoundary from "@/features/games/components/platform-boundary";
import "./platform.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: brand.name, template: "%s | " + brand.name },
  description: brand.description,
  metadataBase: new URL(brand.publicBaseUrl),
  robots: { index: false, follow: false },
  icons: { icon: brand.favicon },
  openGraph: { title: brand.name, description: brand.description, siteName: brand.name,
    locale: "nb_NO", images: [{ url: new URL(brand.socialImage, brand.publicBaseUrl).toString(), width: 1200, height: 630 }] },
};
export default function SpillLayout({ children }: { children: React.ReactNode }) {
  if (!gameRoutesEnabled(process.env)) notFound();
  return <PlatformBoundary publicBeta={publicBetaEnabled(process.env)} initialDay={utcDay()}>{children}</PlatformBoundary>;
}
