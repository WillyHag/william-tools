import { FinanceFrame } from "../../finance/finance-frame";
import FinanceWorkspace from "../../finance/finance-workspace";
import { canonical } from "../../lib/seo";
export const metadata = { title:"Historikk · Min økonomi", description:"Følg registrerte kostnader og sammenlign dem med budsjettet.", alternates:{canonical:canonical("/min-okonomi/historikk")}, robots:{index:false,follow:true} };
export default function Page() { return <FinanceFrame><FinanceWorkspace section="history"/></FinanceFrame>; }
