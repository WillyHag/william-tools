import Link from "next/link";

const tools = [
  {
    number: "01",
    label: "HVERDAGSØKONOMI",
    title: "Budsjettplanlegger",
    description:
      "Få oversikt over inntekter, utgifter, sparemål og mulige endringer i månedsbudsjettet.",
    href: "/budget",
    action: "Åpne planleggeren",
    accent: "bg-[#52654b] text-[#f2f0e9]",
  },
  {
    number: "02",
    label: "INVESTERINGER",
    title: "Porteføljen min",
    description:
      "Et øyeblikksbilde av investeringene mine, med fordeling og notater om hvordan jeg tenker.",
    href: "/portfolio",
    action: "Se porteføljen",
    accent: "bg-[#e8e6de] text-[#171916]",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f2f0e9] text-[#171916]">
      <header className="mx-auto flex min-h-[84px] w-[min(100%-40px,1120px)] items-center justify-between border-b border-[#171916]/20">
        <Link href="/" className="text-lg font-semibold tracking-[-0.06em]">
          WILLIAMHAGEN<span className="text-[#52654b]">.NO</span>
          <span className="ml-3 hidden text-xs font-normal tracking-normal text-[#62665c] sm:inline">VERKTØYROM</span>
        </Link>
        <a
          href="https://www.williamhagen.no"
          className="text-xs text-[#52654b] underline decoration-[#52654b]/40 underline-offset-4 transition hover:decoration-[#52654b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52654b]"
        >
          Til williamhagen.no <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="mx-auto grid min-h-[470px] w-[min(100%-40px,1120px)] grid-cols-1 items-end gap-12 py-16 sm:py-20 md:grid-cols-[1.5fr_.5fr] md:gap-16 md:py-24">
        <div>
          <p className="mb-8 text-[11px] uppercase tracking-[.17em] text-[#62665c]">
            Et personlig verktøyrom · under utvikling
          </p>
          <h1 className="max-w-4xl text-[clamp(3.5rem,11vw,8.75rem)] font-medium leading-[.84] tracking-[-.095em]">
            Små verktøy,<br />
            <span className="font-serif font-normal italic text-[#52654b]">bedre oversikt.</span>
          </h1>
        </div>
        <p className="max-w-sm pb-2 text-base leading-7 text-[#555950]">
          Her samler jeg digitale hjelpemidler for økonomi og investering. De er laget for å gjøre det enklere å utforske tall og egne valg.
        </p>
      </section>

      <section className="bg-[#52654b] text-[#f2f0e9]">
        <div className="mx-auto w-[min(100%-40px,1120px)] py-14 sm:py-20">
          <div className="mb-10 flex items-end justify-between border-b border-[#f2f0e9]/30 pb-5">
            <h2 className="text-xs uppercase tracking-[.14em] text-[#f2f0e9]/75">Verktøykassa</h2>
            <span className="text-xs text-[#f2f0e9]/65">02 verktøy</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {tools.map((tool) => (
              <Link
                href={tool.href}
                key={tool.number}
                className={`group flex min-h-[310px] flex-col p-6 transition duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f2f0e9] sm:p-8 ${tool.accent}`}
              >
                <div className="flex items-center justify-between text-[10px] tracking-[.14em] opacity-70">
                  <span>{tool.label}</span>
                  <span>{tool.number}</span>
                </div>
                <div className="mt-auto pt-14">
                  <h3 className="text-3xl font-medium tracking-[-.06em] sm:text-4xl">{tool.title}</h3>
                  <p className="mt-3 max-w-md text-sm leading-6 opacity-75">{tool.description}</p>
                  <span className="mt-8 inline-flex items-center gap-4 border-b border-current/40 pb-2 text-xs transition-all group-hover:gap-6 group-hover:border-current">
                    {tool.action}<span aria-hidden="true">↗</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <aside className="mx-auto grid w-[min(100%-40px,1120px)] gap-3 border-b border-[#171916]/20 py-8 text-sm leading-6 text-[#555950] sm:grid-cols-[1fr_auto] sm:items-center">
        <p>Budsjettplanleggeren bruker eksempelverdier ved første besøk. Tall du legger inn, lagres lokalt i nettleseren din.</p>
        <p className="text-xs">Porteføljen er sist oppdatert april 2026.</p>
      </aside>

      <footer className="mx-auto flex min-h-[100px] w-[min(100%-40px,1120px)] flex-wrap items-center justify-between gap-4 text-xs text-[#62665c]">
        <span>William Hagen · Verktøy under utvikling</span>
        <a className="transition hover:text-[#52654b]" href="https://www.williamhagen.no">Til hovedsiden ↗</a>
      </footer>
    </main>
  );
}
