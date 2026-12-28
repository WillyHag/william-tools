import { FinanceFrame } from "../finance/finance-frame";
import FinanceWorkspace from "../finance/finance-workspace";
import { canonical } from "../lib/seo";
export const metadata = { title:"Min økonomi", description:"Planlegg personlig økonomi med lokalt lagret budsjett og årsplan.", alternates:{canonical:canonical("/min-okonomi")} };
export default function Page() { return <FinanceFrame><FinanceWorkspace section="overview"/></FinanceFrame>; }
