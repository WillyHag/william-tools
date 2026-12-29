import { Sprout } from "../components/sprout";
import { Ledger, Compass, Globe } from "../components/illustrations";

export const productGuide = "https://www.williamhagen.no/min-okonomi";
export const financeModules = [
  { title: "Oversikt", href: "/min-okonomi" },
  { title: "Budsjett", href: "/budget" },
  { title: "Årsplan", href: "/aarsplan" },
  { title: "Scenarioer", href: "/min-okonomi/scenarioer" },
  { title: "Sparemål", href: "/min-okonomi/sparemaal" },
  { title: "Historikk", href: "/min-okonomi/historikk" },
] as const;

export const tools = [
  { Icon: Ledger, label: "Økonomi", title: "Min økonomi", description: "Samle budsjett, årsplan, sparemål og økonomiske scenarioer.", href: "/min-okonomi", action: "Åpne Min økonomi", guide: productGuide },
  { Icon: Sprout, label: "Sparing", title: "Rentes rente-kalkulator", description: "Se hva sparingen kan bli verdt, sammenlign fondskostnader og regn baklengs fra et sparemål.", href: "/rentes-rente", action: "Beregn sparing" },
  { Icon: Compass, label: "Beslutninger", title: "Valgkompass", description: "Sammenlign to alternativer med kriterier og vekting du velger selv.", href: "/valgkompass", action: "Sammenlign alternativer" },
  { Icon: Globe, label: "Spill", title: "Land for land", description: "Test geografikunnskapene dine med en quiz for hele verden eller ett kontinent.", href: "/verdensquiz", action: "Start quizen" },
];
