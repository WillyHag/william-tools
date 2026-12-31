"use client";
import { useGeographyHistory } from "./history-context";
export function GeographyHistoryControls() {
  const {enabled,ready,enable,remove,notice}=useGeographyHistory();
  return <section className="gp-panel geo-history-controls">
    <h3>Detaljert geografihistorikk</h3>
    <p>Valgfritt. Lagre inntil 50 nye runder og landvalg i denne nettleseren. Uten lagring beholdes rundene bare mens spillflaten er åpen. Eldre rekorder har et eget valg. Sletting fjerner også lokal mestring.</p>
    {enabled ? <button type="button" className="gp-secondary" onClick={()=>{
      if(window.confirm("Slette detaljert geografihistorikk og mestring, og slå av begge lagringsvalg?")) remove();
    }}>Slå av og slett detaljert historikk</button> :
      <button type="button" className="gp-secondary" disabled={!ready} onClick={enable}>Lagre nye geografirunder</button>}
    {!enabled && notice && <button type="button" className="gp-secondary" onClick={()=>{
      if(window.confirm("Slette eventuell lokal kopi av detaljert geografihistorikk?")) remove();
    }}>Slett eventuell lokal kopi</button>}
    <p role="status" className="gp-note">{notice}</p>
  </section>;
}
