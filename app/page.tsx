import Image from "next/image";
import { pageMetadata, canonical } from "./lib/seo";
import StructuredData from "./components/structured-data";
import { Arrow, BirdMark } from "./components/artwork";
import { tools, financeModules } from "./lib/products";
import Link from "next/link";
import { gameRoutesEnabled } from "@/features/games/config/release";
import { games } from "@/features/games/config/registry";

export const metadata = pageMetadata("Digitale verktøy og geografiquiz", "Åpne Min økonomi, sammenlign alternativer med Valgkompass eller spill Land for land.", "/");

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
            <div className="catalogue-entry"><Link href={tool.href}>
              <Icon />
              <div>
                <span className="caption">{tool.label}</span>
                <h2>{tool.title}</h2>
                <p>{tool.description}</p>
              </div>
              <span className="link">{tool.action} <Arrow /></span>
            </Link>{tool.guide && <a className="link catalogue-guide" href={tool.guide}>Les om Min økonomi <Arrow /></a>}</div>
          </li>
        ))}
      </ul>
      <section className="module-links" aria-labelledby="finance-modules">
        <h2 id="finance-modules">Direkte til økonomiverktøyene</h2>
        <p>Åpne den delen du trenger.</p>
        <ul>{financeModules.filter(module => module.href !== "/min-okonomi").map(module => <li key={module.href}><Link className="link" href={module.href}>{module.title} <Arrow /></Link></li>)}</ul>
      </section>
      {gameRoutesEnabled(process.env) && <section className="games-catalogue" aria-labelledby="games-title">
        <header className="games-catalogue-heading">
          <h2 id="games-title">Spill</h2>
          <Link className="link" href="/spill" prefetch={false}>Utforsk alle spill →</Link>
        </header>
        <ul className="catalogue">{(["land-for-land", "numerix"] as const).map(id => {
          const game = games.find(item => item.id === id)!;
          return <li key={game.id}><div className="catalogue-entry">
            <Link href={game.href} prefetch={false}>
              <Image unoptimized src={game.artwork} alt="" width={600} height={258} className="catalogue-game-art" />
              <div><span className="caption">{game.category}</span><h2>{game.name}</h2>
                <p>{id === "land-for-land" ? "Test hvor godt du kjenner verden." : "Bruk tallene og finn løsningen."}</p></div>
              <span className="link">Spill {game.name} <Arrow /></span>
            </Link>
          </div></li>;
        })}</ul>
      </section>}
      <aside className="note">
        <div className="signature">
          <Image unoptimized src="/elephant-320.webp" alt="" width={320} height={213} />
          <BirdMark />
        </div>
        <p>Min økonomi lagrer tallene lokalt i nettleseren din. Du kan utforske et eget eksempel først.</p>
      </aside>
    </div>
  );
}

