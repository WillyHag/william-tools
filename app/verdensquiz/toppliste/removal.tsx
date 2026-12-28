"use client";

import { useState, type FormEvent } from "react";

export default function Removal({ modes }: { modes: { id: string; detail: string }[] }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const date = fields.get("date");
    const mode = fields.get("mode");
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deletion-request", name: fields.get("name"), date,
          mode: mode === "Daily" ? "Daily-" + date : mode }),
      });
      const result = await response.json();
      if (response.ok && result.received === true) {
        setNotice("Forespørselen er mottatt for manuell vurdering. Resultatet er fortsatt synlig til det er fjernet.");
        form.reset();
      } else setNotice(result.error || "Kunne ikke sende. Prøv igjen.");
    } catch {
      setNotice("Kunne ikke bekrefte at forespørselen ble mottatt. Prøv igjen senere.");
    } finally {
      setBusy(false);
    }
  }

  return <section id="sletting" className="mt-8 border-t border-rule pt-5">
    <h2 className="subhead">Be om sletting</h2>
    <p>Navn, spillmodus, resultat og tidspunkt lagres uten automatisk utløp på serveren hos Upstash. De 20 beste vises offentlig. Sletting av nettleserdata fjerner ikke innsendte resultater.</p>
    <p>Send en privat forespørsel til William med kallenavn, modus og spilledato i UTC. Forespørselen lagres separat i opptil 30 dager. Den publiseres ikke. William må kontrollere treffet før han kan slette det.</p>
    <form className="mt-4 grid max-w-lg gap-3 text-sm" onSubmit={send} method="post">
      <label>Kallenavn på topplisten
        <input name="name" required maxLength={24} autoComplete="off" className="block w-full border border-rule bg-panel p-2"/>
      </label>
      <label>Spillmodus
        <select name="mode" className="block w-full border border-rule bg-panel p-2">
          {modes.map(item => <option key={item.id} value={item.id}>{item.detail}</option>)}
        </select>
      </label>
      <label>Dato for spillet (UTC)
        <input type="date" name="date" required className="block w-full border border-rule bg-panel p-2"/>
      </label>
      <button disabled={busy} type="submit">{busy ? "Sender …" : "Send privat forespørsel"}</button>
      {notice && <p role="status">{notice}</p>}
    </form>
  </section>;
}
