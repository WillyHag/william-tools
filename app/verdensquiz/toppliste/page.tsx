import { pageMetadata } from "../../lib/seo";
import Leaderboard from "./leaderboard";

export const metadata = {
  ...pageMetadata("Toppliste for Land for land", "Se resultater fra dagens utfordring og geografiquizens ulike spillmoduser.", "/verdensquiz/toppliste"),
  robots: { index: false, follow: true },
};

export default function Page() {
  return <Leaderboard />;
}
