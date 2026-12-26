export default function PlatformNav() {
  return (
    <footer className="border-t border-[#171916]/20 bg-[#F2F0E9] px-5 py-6 text-[#344432]">
      <nav aria-label="William Hagen og andre verktøy" className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <a className="font-semibold focus-visible:outline-2 focus-visible:outline-offset-4" href="https://www.williamhagen.no">wh· William Hagen</a>
        <a className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4" href="https://www.williamhagen.no/verktoy">Alle verktøy</a>
        <a className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4" href="/budget">Budsjettplanlegger</a>
        <a className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4" href="/valgkompass">Valgkompass</a>
        <a className="underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4" href="/verdensquiz">Land for land</a>
      </nav>
    </footer>
  );
}
