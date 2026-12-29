import { FinanceFrame } from "../finance/finance-frame";
import { FinanceGuide } from "../components/finance-guide";
import { pageMetadata } from "../lib/seo";
import AnnualPlanner from "./planner";
import "./annual.css";

export const metadata = pageMetadata("Årsplan – økonomi måned for måned", "Planlegg inntekter, utgifter og sparing for de neste tolv månedene med årsplanen i Min økonomi.", "/aarsplan");

export default function AnnualPage() {
  return <>
    <FinanceFrame><AnnualPlanner /></FinanceFrame>
    <FinanceGuide topic="årsplan" />
    <script dangerouslySetInnerHTML={{ __html: `try{var p=document.getElementById("annual-initial-theme");if(p&&localStorage.getItem("william-world-quiz-theme")==="dark")p.setAttribute("data-theme","dark")}catch(e){}` }} />
  </>;
}

