import { Arrow } from "./artwork";
import { productGuide } from "../lib/products";

export function FinanceGuide({ topic }: { topic: "budsjett" | "årsplan" }) {
  return <aside className="wrap module-links">
    <p>{topic === "budsjett" ? "Budsjettet inngår i Min økonomi. Se hvordan du kan bruke det sammen med årsplan og sparemål." : "Årsplanen inngår i Min økonomi. Utforsk hvordan budsjett og scenarioer henger sammen med planen."}</p>
    <a className="link" href={productGuide}>Les om Min økonomi <Arrow /></a>
  </aside>;
}
