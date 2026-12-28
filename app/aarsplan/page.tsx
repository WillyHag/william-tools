import type { Metadata } from "next";
import { FinanceFrame } from "../finance/finance-frame";
import AnnualPlanner from "./planner";
import "./annual.css";

export const metadata: Metadata = {
  title: "Årsplan – økonomi måned for måned",
  description: "Planlegg inntekter, utgifter og sparing for de neste tolv månedene.",
  robots: { index: false, follow: false },
};

export default function AnnualPage() {
  return <>
    <FinanceFrame><AnnualPlanner /></FinanceFrame>
    <script dangerouslySetInnerHTML={{ __html: `try{var p=document.getElementById("annual-initial-theme");if(p&&localStorage.getItem("william-world-quiz-theme")==="dark")p.setAttribute("data-theme","dark")}catch(e){}` }} />
  </>;
}

