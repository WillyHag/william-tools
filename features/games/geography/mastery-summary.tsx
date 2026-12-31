import Link from "next/link";
import {countries} from "../../../app/lib/countries";
import {masteryStats,summary,type Mastery} from "./mastery";
export function GeographyMasterySummary({model}:{model:Mastery}){
  const recall=summary(model,"recall"),locate=summary(model,"locate");
  const both=countries.filter(c=>masteryStats(model.countries[c.id]?.recall).level===4&&masteryStats(model.countries[c.id]?.locate).level===4).length;
  return <section className="gp-panel geo-mastery-summary">
    <p className="gp-eyebrow">Geografi</p><h2>Mestring</h2>
    <p><strong>{both} / {countries.length}</strong> mestret i både fri gjenkalling og kartplassering</p>
    <div className="geo-summary-metrics">
      <span>Landnavn <b>{recall.mastered} / {recall.total}</b></span>
      <span>Kartplassering <b>{locate.mastered} / {locate.total}</b></span>
    </div>
    <div className="gp-actions"><Link className="gp-secondary" href="/spill/land-for-land/mestring" prefetch={false}>Se mestringskart</Link>
      <Link className="gp-text-link" href="/spill/land-for-land/oving" prefetch={false}>Øv på det du ikke kan →</Link></div>
  </section>;
}
