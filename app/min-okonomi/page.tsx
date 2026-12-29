import { FinanceFrame } from "../finance/finance-frame";
import FinanceWorkspace from "../finance/finance-workspace";
import { pageMetadata } from "../lib/seo";
const overviewMetadata = pageMetadata("Min økonomi – økonomisk oversikt", "Åpne den lokale økonomioversikten din, eller utforsk et isolert eksempel.", "/min-okonomi");
export const metadata = { ...overviewMetadata, robots: { index: false, follow: true } };
export default function Page() { return <FinanceFrame><FinanceWorkspace section="overview"/></FinanceFrame>; }
