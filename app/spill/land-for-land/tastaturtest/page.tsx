import {notFound} from "next/navigation";
import {gamePreviewEnabled} from "@/features/games/config/release";
import {DiagnosticInput,type DiagnosticVariant} from "./diagnostic-input";
import "./test.css";

export const dynamic="force-dynamic";
export const metadata={title:"Tastaturtest",robots:{index:false,follow:false}};
const variants:Record<DiagnosticVariant,string>={
  baseline:"A · Dagens tekstfelt i skjema",
  standalone:"B · Tekstfelt uten skjema",
  neutral:"C · Tekstfelt med nøytral etikett",
  search:"D · Søkefelt med nøytral etikett"
};

export default async function Page({searchParams}:{searchParams:Promise<{variant?:string|string[]}>}){
  if(!gamePreviewEnabled(process.env))notFound();
  const {variant:requested}=await searchParams;
  const variant:DiagnosticVariant=typeof requested==="string"&&Object.hasOwn(variants,requested)
    ? requested as DiagnosticVariant : "baseline";
  return <section className="keyboard-test">
    <h1>Tastaturtest for Safari</h1>
    <p>Velg én variant om gangen. Skriv <strong>kuqait</strong> og se etter «kuwait» og «Autofyll kontakt». Velg eventuelt ordforslaget og se om feltet oppdateres.</p>
    <nav aria-label="Testvarianter">{(Object.keys(variants) as DiagnosticVariant[]).map(v=>
      <a key={v} href={"?variant="+v} aria-current={v===variant?"page":undefined}>{variants[v]}</a>)}</nav>
    <h2>{variants[variant]}</h2>
    <DiagnosticInput key={variant} variant={variant}/>
    <p>Feltet sender eller lagrer ingen svar. Bruk bare testord, og noter selv hva tastaturet viser.</p>
  </section>;
}
