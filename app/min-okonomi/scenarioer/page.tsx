import { FinanceFrame } from "../../finance/finance-frame";
import FinanceWorkspace from "../../finance/finance-workspace";
import { canonical } from "../../lib/seo";
export const metadata = { title:"Scenarioer · Min økonomi", description:"Sammenlign økonomiske valg med grunnbudsjettet uten å endre det.", alternates:{canonical:canonical("/min-okonomi/scenarioer")}, robots:{index:false,follow:true} };
export default function Page() { return <FinanceFrame><FinanceWorkspace section="scenarios"/></FinanceFrame>; }
