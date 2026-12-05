import Link from "next/link";

interface Stock {
  name: string;
  ticker: string;
  percentage: number;
  status: "Bygger" | "Holder";
  category: string;
}

const stocks: Stock[] = [
  { name: "Constellation Energy", ticker: "CEG", percentage: 19.93, status: "Bygger", category: "Energi / kraft" },
  { name: "NVIDIA", ticker: "NVDA", percentage: 19.77, status: "Bygger", category: "AI / halvledere" },
  { name: "Vistra Corp", ticker: "VST", percentage: 13.97, status: "Bygger", category: "Energi" },
  { name: "Alphabet", ticker: "GOOGL", percentage: 12.86, status: "Holder", category: "Teknologi / AI" },
  { name: "Taiwan Semiconductor", ticker: "TSM", percentage: 12.85, status: "Bygger", category: "Chip-produksjon" },
  { name: "Vertiv Holdings", ticker: "VRT", percentage: 12.46, status: "Bygger", category: "Datasenter" },
];

export default function PortfolioPage() {
  return (
    <main className="min-h-screen bg-[#f2f0e9] text-[#171916]">
      <header className="mx-auto flex min-h-[84px] w-[min(100%-40px,1120px)] items-center justify-between border-b border-[#171916]/20">
        <Link href="/" className="text-lg font-semibold tracking-[-0.06em]">
          WILLIAMHAGEN<span className="text-[#52654b]">.NO</span>
        </Link>
        <Link href="/" className="text-xs text-[#52654b] underline decoration-[#52654b]/40 underline-offset-4 hover:decoration-[#52654b]">
          ← Verktøykassa
        </Link>
      </header>

      <section className="mx-auto grid min-h-[390px] w-[min(100%-40px,1120px)] grid-cols-1 items-end gap-10 py-16 sm:py-20 md:grid-cols-[1.3fr_.7fr] md:gap-16 md:py-24">
        <div>
          <p className="mb-8 text-[11px] uppercase tracking-[.16em] text-[#62665c]">Personlig oversikt · oppdatert april 2026</p>
          <h1 className="text-[clamp(3.5rem,10vw,8rem)] font-medium leading-[.86] tracking-[-.09em]">
            Porteføljen<br /><span className="font-serif font-normal italic text-[#52654b]">min.</span>
          </h1>
        </div>
        <p className="max-w-md pb-2 text-base leading-7 text-[#555950]">
          Et øyeblikksbilde av enkeltaksjene jeg hadde i porteføljen ved siste oppdatering. Fordelingen kan ha endret seg siden.
        </p>
      </section>

      <section className="bg-[#52654b] text-[#f2f0e9]">
        <div className="mx-auto w-[min(100%-40px,1120px)] py-12 sm:py-16">
          <div className="mb-8 flex items-center justify-between border-b border-[#f2f0e9]/30 pb-5">
            <h2 className="text-xs uppercase tracking-[.14em]">Enkeltaksjer</h2>
            <span className="text-xs text-[#f2f0e9]/70">06 posisjoner</span>
          </div>
          <div className="divide-y divide-[#f2f0e9]/25 border-t border-[#f2f0e9]/25">
            {stocks.map((stock, index) => (
              <article key={stock.ticker} className="grid gap-3 py-5 sm:grid-cols-[44px_1fr_150px] sm:items-center sm:gap-5 sm:py-6">
                <span className="text-xs text-[#f2f0e9]/55">{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="text-xl font-medium tracking-[-.04em] sm:text-2xl">{stock.name} <span className="text-sm font-normal text-[#f2f0e9]/65">{stock.ticker}</span></h3>
                  <p className="mt-1 text-xs text-[#f2f0e9]/65">{stock.category} · {stock.status}</p>
                  <div className="mt-3 h-px w-full bg-[#f2f0e9]/20" aria-hidden="true">
                    <div className="h-px bg-[#d3d9c6]" style={{ width: `${stock.percentage}%` }} />
                  </div>
                </div>
                <p className="text-sm tabular-nums text-[#f2f0e9]/85 sm:text-right">{stock.percentage.toLocaleString("nb-NO", { minimumFractionDigits: 2 })} %</p>
              </article>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-[#f2f0e9]/70">Visningen beskriver mine egne valg på oppgitt dato. Den er ikke en anbefaling om hva andre bør kjøpe.</p>
        </div>
      </section>

      <aside className="mx-auto grid w-[min(100%-40px,1120px)] gap-6 py-12 sm:grid-cols-[1fr_auto] sm:items-center sm:py-16">
        <div>
          <p className="text-[11px] uppercase tracking-[.14em] text-[#62665c]">Slik tenker jeg</p>
          <h2 className="mt-3 text-2xl font-medium tracking-[-.05em]">AI, energi og infrastruktur</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#555950]">Dette var områdene jeg fulgte med på da oversikten sist ble oppdatert. En slik konsentrasjon gir også risiko, og verdiene kan svinge mye.</p>
        </div>
        <Link href="/" className="inline-flex items-center gap-4 border-b border-[#52654b]/50 pb-2 text-xs text-[#344432] transition-all hover:gap-6 hover:border-[#52654b]">
          Tilbake til verktøykassa <span aria-hidden="true">↗</span>
        </Link>
      </aside>

      <footer className="mx-auto flex min-h-[90px] w-[min(100%-40px,1120px)] items-center justify-between border-t border-[#171916]/20 text-xs text-[#62665c]">
        <span>William Hagen · egne notater</span>
        <Link href="https://www.williamhagen.no" className="hover:text-[#52654b]">Hovedsiden ↗</Link>
      </footer>
    </main>
  );
}
