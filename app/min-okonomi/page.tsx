import { FinanceFrame } from "../finance/finance-frame";
import FinanceWorkspace from "../finance/finance-workspace";
import { canonical, seo } from "../lib/seo";
export const metadata = { title:"Min økonomi", description:"Planlegg personlig økonomi med lokalt lagret budsjett, årsplan, sparemål og scenarioer.", alternates:{canonical:canonical("/min-okonomi")}, robots:{index:!seo.preview,follow:true} };
export default function Page() { return <FinanceFrame><FinanceWorkspace section="overview"/></FinanceFrame>; }
