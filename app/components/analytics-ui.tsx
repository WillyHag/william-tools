"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { activate, available, consent, pageView, setConsent, settingsEvent, consentChanged, stop } from "../lib/analytics-client";
import styles from "./analytics.module.css";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(consentChanged, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(consentChanged, callback);
  };
}
function snapshot() { return available() ? consent() ?? "unset" : "off"; }
const serverSnapshot = () => "off";
function useConsent() { return useSyncExternalStore(subscribe, snapshot, serverSnapshot); }

export function Analytics() {
  const path = usePathname();
  const status = useConsent();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(settingsEvent, show);
    return () => window.removeEventListener(settingsEvent, show);
  }, []);
  useEffect(() => {
    if (status === "yes") { activate(); pageView(path); }
    else if (status !== "off") stop();
  }, [path, status]);
  function choose(value: "yes" | "no") {
    if (!setConsent(value)) { setError("Kunne ikke lagre analysevalget."); return; }
    setOpen(false); setError("");
  }
  if (status === "off" || (status !== "unset" && !open)) return null;
  return <section className={styles.notice} aria-label="Valg for besøksanalyse">
    <p>Vil du tillate Google Analytics for å måle sidevisninger og utvalgte handlinger og forbedre innhold og verktøy på dette domenet? Analysen bruker informasjonskapsler og en sesjons-ID. Økonomitall og tekst fra verktøyene inngår ikke i våre målehendelser.</p>
    <p>Behandlingsansvarlig er William H. Breivik. Du kan trekke samtykket tilbake under Personvern. Kontakt <a href="mailto:kontakt@williamhagen.no">kontakt@williamhagen.no</a>.</p>
    <div className={styles.actions}>
      <button type="button" onClick={() => choose("no")}>Avslå analyse</button>
      <button type="button" onClick={() => choose("yes")}>Tillat analyse</button>
      <Link href="/personvern">Les om personvern</Link>
    </div>
    {error && <p role="alert">{error}</p>}
  </section>;
}
export function AnalyticsSettingsButton() {
  const status = useConsent();
  if (status === "off") return null;
  return <button type="button" onClick={() => window.dispatchEvent(new Event(settingsEvent))}>Endre analysevalg</button>;
}
