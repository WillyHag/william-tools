import { pageMetadata } from "../lib/seo";
import PrivacyInformation from "../components/privacy-information";

export const metadata = pageMetadata("Personvern", "Informasjon om behandling av opplysninger og lagring på nettstedet.", "/personvern");

export default function PrivacyPage() {
  return <>
    
    <article  className="wrap max-w-3xl py-16 [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-2xl [&_p]:mb-4 [&_a]:underline">
      <h1>Personvern</h1>
      <div><PrivacyInformation /></div>
    </article>
    
  </>;
}
