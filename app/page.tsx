import Image from "next/image";
import { pageMetadata, canonical } from "./lib/seo";
import StructuredData from "./components/structured-data";
import { Arrow, BirdMark } from "./components/artwork";
import { Ledger, Compass, Globe } from "./components/illustrations";
import Link from "next/link";

const tools = [
  { Icon: Ledger, label: "Økonomi", title: "Budsjettplanlegger", description: "Samle inntekter, utgifter og sparemål, og prøv ulike økonomiske scenarioer.", href: "/budget", action: "Åpne budsjettet" },
  { Icon: Compass, label: "Beslutninger", title: "Valgkompass", description: "Sammenlign to alternativer med kriterier og vekting du velger selv.", href: "/valgkompass", action: "Sammenlign alternativer" },
  { Icon: Globe, label: "Spill", title: "Land for land", description: "Test geografikunnskapene dine med en quiz for hele verden eller ett kontinent.", href: "/verdensquiz", action: "Start quizen" },
];

export const metadata = pageMetadata("Digitale verktøy og geografiquiz", "Åpne budsjettplanleggeren, sammenlign alternativer med Valgkompass eller spill Land for land.", "/");

export default function HomePage() {
  return (
    <div className="wrap library">
      <StructuredData data={{ "@type": "WebSite", "@id": canonical("/#website"), name: "William Hagen · Verktøy", url: canonical(), author: { "@id": "https://www.williamhagen.no/#person" }, inLanguage: "nb" }} />
      <header className="page-heading">
        <h1>Verktøy <em>og spill</em></h1>
        <p>Få oversikt over økonomien, sammenlign valg eller test geografikunnskapene dine.</p>
      </header>
      <ul className="catalogue">
        {tools.map(({ Icon, ...tool }) => (
          <li key={tool.href}>
            <Link href={tool.href}>
              <Icon />
              <div>
                <span className="caption">{tool.label}</span>
                <h2>{tool.title}</h2>
                <p>{tool.description}</p>
              </div>
              <span className="link">{tool.action} <Arrow /></span>
            </Link>
          </li>
        ))}
      </ul>
      <aside className="note">
        <div className="signature">
          <Image unoptimized src="/elephant-320.webp" alt="" width={320} height={213} />
          <BirdMark />
        </div>
        <p>Budsjettplanleggeren bruker eksempelverdier ved første besøk. Tall du legger inn, lagres lokalt i nettleseren din.</p>
      </aside>
    </div>
  );
}
