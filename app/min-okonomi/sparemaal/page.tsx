import { FinanceFrame } from "../../finance/finance-frame";
import FinanceWorkspace from "../../finance/finance-workspace";
import { canonical } from "../../lib/seo";
export const metadata = { title:"Sparemål · Min økonomi", description:"Planlegg sparemål med beløp, frister og månedlige bidrag.", alternates:{canonical:canonical("/min-okonomi/sparemaal")}, robots:{index:false,follow:true} };
export default function Page() { return <FinanceFrame><FinanceWorkspace section="goals"/></FinanceFrame>; }
